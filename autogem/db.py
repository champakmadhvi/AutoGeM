import json, sqlite3
from typing import Any
from .config import settings

SCHEMA = """
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS company_profile(id INTEGER PRIMARY KEY CHECK(id=1),data_json TEXT NOT NULL,updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS company_documents(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,doc_type TEXT NOT NULL,path TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'Needs review',issue_date TEXT,expiry_date TEXT,notes TEXT,sha256 TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,brand TEXT DEFAULT '',specification TEXT DEFAULT '',unit TEXT DEFAULT 'Nos',hsn TEXT DEFAULT '',gst_rate TEXT DEFAULT '',unit_price REAL,gst_inclusive_price REAL,currency TEXT DEFAULT 'INR',price_valid_until TEXT,confirmed INTEGER NOT NULL DEFAULT 0,notes TEXT,updated_at TEXT DEFAULT CURRENT_TIMESTAMP,UNIQUE(name,brand,specification,unit));
CREATE TABLE IF NOT EXISTS tenders(id INTEGER PRIMARY KEY AUTOINCREMENT,reference TEXT,title TEXT NOT NULL,buyer TEXT,deadline TEXT,source_url TEXT,folder TEXT NOT NULL,extracted_text TEXT DEFAULT '',analysis_json TEXT DEFAULT '{}',status TEXT NOT NULL DEFAULT 'Imported',created_at TEXT DEFAULT CURRENT_TIMESTAMP,updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS tender_requirements(id INTEGER PRIMARY KEY AUTOINCREMENT,tender_id INTEGER NOT NULL REFERENCES tenders(id) ON DELETE CASCADE,requirement TEXT NOT NULL,category TEXT DEFAULT 'Other',mandatory INTEGER DEFAULT 1,matched_document_id INTEGER REFERENCES company_documents(id),status TEXT DEFAULT 'Missing',notes TEXT);
CREATE TABLE IF NOT EXISTS tender_items(id INTEGER PRIMARY KEY AUTOINCREMENT,tender_id INTEGER NOT NULL REFERENCES tenders(id) ON DELETE CASCADE,item_name TEXT NOT NULL,specification TEXT DEFAULT '',quantity REAL,unit TEXT DEFAULT 'Nos',unit_price REAL,gst_inclusive_price REAL,gst_rate TEXT DEFAULT '',price_status TEXT DEFAULT 'Needs owner input',notes TEXT);
CREATE TABLE IF NOT EXISTS reviews(id INTEGER PRIMARY KEY AUTOINCREMENT,tender_id INTEGER NOT NULL REFERENCES tenders(id) ON DELETE CASCADE,version INTEGER NOT NULL,package_json TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'Draft',approved_by TEXT,approved_at TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP,UNIQUE(tender_id,version));
CREATE TABLE IF NOT EXISTS audit_log(id INTEGER PRIMARY KEY AUTOINCREMENT,tender_id INTEGER,event TEXT NOT NULL,details_json TEXT DEFAULT '{}',created_at TEXT DEFAULT CURRENT_TIMESTAMP);
"""
def connect():
    con=sqlite3.connect(settings.database_path); con.row_factory=sqlite3.Row; con.execute("PRAGMA foreign_keys=ON"); return con
def init_db():
    with connect() as con:
        con.executescript(SCHEMA)
        # Backward-compatible migrations for existing local databases.
        for table, column in [("products","gst_inclusive_price"),("tender_items","gst_inclusive_price")]:
            existing={row["name"] for row in con.execute(f"PRAGMA table_info({table})")}
            if column not in existing:
                con.execute(f"ALTER TABLE {table} ADD COLUMN {column} REAL")
def log_event(event,tender_id=None,details=None):
    with connect() as con: con.execute("INSERT INTO audit_log(tender_id,event,details_json) VALUES(?,?,?)",(tender_id,event,json.dumps(details or {},ensure_ascii=False)))
def save_company(data):
    with connect() as con: con.execute("INSERT INTO company_profile(id,data_json) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET data_json=excluded.data_json,updated_at=CURRENT_TIMESTAMP",(json.dumps(data,ensure_ascii=False),))
def get_company():
    with connect() as con:
        row=con.execute("SELECT data_json FROM company_profile WHERE id=1").fetchone()
        return json.loads(row["data_json"]) if row else {}
def add_document(name,doc_type,path,status,issue_date="",expiry_date="",notes="",sha256=""):
    with connect() as con:
        cur=con.execute("INSERT INTO company_documents(name,doc_type,path,status,issue_date,expiry_date,notes,sha256) VALUES(?,?,?,?,?,?,?,?)",(name,doc_type,path,status,issue_date,expiry_date,notes,sha256))
        return cur.lastrowid
def list_documents():
    with connect() as con: return con.execute("SELECT * FROM company_documents ORDER BY created_at DESC").fetchall()
def list_products():
    with connect() as con: return con.execute("SELECT * FROM products ORDER BY name").fetchall()
def upsert_product(d):
    with connect() as con:
        con.execute("""INSERT INTO products(name,brand,specification,unit,hsn,gst_rate,unit_price,gst_inclusive_price,currency,price_valid_until,confirmed,notes)
        VALUES(:name,:brand,:specification,:unit,:hsn,:gst_rate,:unit_price,:gst_inclusive_price,:currency,:price_valid_until,:confirmed,:notes)
        ON CONFLICT(name,brand,specification,unit) DO UPDATE SET hsn=excluded.hsn,gst_rate=excluded.gst_rate,unit_price=excluded.unit_price,gst_inclusive_price=excluded.gst_inclusive_price,currency=excluded.currency,price_valid_until=excluded.price_valid_until,confirmed=excluded.confirmed,notes=excluded.notes,updated_at=CURRENT_TIMESTAMP""",d)
def create_tender(d):
    with connect() as con:
        cur=con.execute("INSERT INTO tenders(reference,title,buyer,deadline,source_url,folder,extracted_text) VALUES(:reference,:title,:buyer,:deadline,:source_url,:folder,:extracted_text)",d); tid=cur.lastrowid
    log_event("Tender imported",tid,{"title":d["title"]}); return tid
def list_tenders():
    with connect() as con: return con.execute("SELECT * FROM tenders ORDER BY created_at DESC").fetchall()
def get_tender(tid):
    with connect() as con: return con.execute("SELECT * FROM tenders WHERE id=?",(tid,)).fetchone()
def update_analysis(tid,analysis,status):
    with connect() as con: con.execute("UPDATE tenders SET analysis_json=?,status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?",(json.dumps(analysis,ensure_ascii=False),status,tid))
def replace_requirements(tid,reqs):
    with connect() as con:
        con.execute("DELETE FROM tender_requirements WHERE tender_id=?",(tid,))
        con.executemany("INSERT INTO tender_requirements(tender_id,requirement,category,mandatory,status,notes) VALUES(?,?,?,?,?,?)",[(tid,r.get("requirement",""),r.get("category","Other"),int(r.get("mandatory",True)),r.get("status","Missing"),r.get("notes","")) for r in reqs if r.get("requirement")])
def list_requirements(tid):
    with connect() as con: return con.execute("SELECT * FROM tender_requirements WHERE tender_id=? ORDER BY mandatory DESC,id",(tid,)).fetchall()
def match_documents(tid):
    with connect() as con:
        reqs=con.execute("SELECT * FROM tender_requirements WHERE tender_id=?",(tid,)).fetchall()
        docs=con.execute("SELECT * FROM company_documents WHERE lower(status) IN ('verified/current','verified','current')").fetchall()
        for req in reqs:
            target=req["requirement"].lower()
            matches=[d for d in docs if target in d["doc_type"].lower() or d["doc_type"].lower() in target]
            if matches: con.execute("UPDATE tender_requirements SET matched_document_id=?,status='Matched' WHERE id=?",(matches[0]["id"],req["id"]))
def add_tender_item(tid,item):
    with connect() as con:
        con.execute("INSERT INTO tender_items(tender_id,item_name,specification,quantity,unit,unit_price,gst_inclusive_price,gst_rate,price_status,notes) VALUES(?,?,?,?,?,?,?,?,?,?)",(tid,item["item_name"],item.get("specification",""),item.get("quantity"),item.get("unit","Nos"),item.get("unit_price"),item.get("gst_inclusive_price"),item.get("gst_rate",""),item.get("price_status","Needs owner input"),item.get("notes","")))
def list_tender_items(tid):
    with connect() as con: return con.execute("SELECT * FROM tender_items WHERE tender_id=?",(tid,)).fetchall()
def save_review(tid,package):
    with connect() as con:
        version=con.execute("SELECT COALESCE(MAX(version),0)+1 AS v FROM reviews WHERE tender_id=?",(tid,)).fetchone()["v"]
        con.execute("INSERT INTO reviews(tender_id,version,package_json,status) VALUES(?,?,?,'Pending review')",(tid,version,json.dumps(package,ensure_ascii=False)))
        con.execute("UPDATE tenders SET status='Pending review',updated_at=CURRENT_TIMESTAMP WHERE id=?",(tid,))
    return version
def get_latest_review(tid):
    with connect() as con: return con.execute("SELECT * FROM reviews WHERE tender_id=? ORDER BY version DESC LIMIT 1",(tid,)).fetchone()
def approve_review(tid,version,approved_by):
    with connect() as con:
        cur=con.execute("UPDATE reviews SET status='Approved',approved_by=?,approved_at=CURRENT_TIMESTAMP WHERE tender_id=? AND version=? AND status='Pending review'",(approved_by,tid,version))
        if cur.rowcount!=1: raise ValueError("Only the current pending review can be approved.")
        con.execute("UPDATE tenders SET status='Approved package — manual portal action required' WHERE id=?",(tid,))
    log_event("Package approved; no portal submission performed",tid,{"version":version,"approved_by":approved_by})
def mark_changes(tid,version,note):
    with connect() as con:
        con.execute("UPDATE reviews SET status='Changes requested' WHERE tender_id=? AND version=? AND status='Pending review'",(tid,version))
        con.execute("UPDATE tenders SET status='Changes requested' WHERE id=?",(tid,))
    log_event("Changes requested",tid,{"version":version,"note":note})
