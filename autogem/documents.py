import hashlib
from pathlib import Path
from pypdf import PdfReader
from docx import Document
from openpyxl import load_workbook

COMPANY_DIR=Path("data/company_documents")
TENDER_DIR=Path("data/tenders")
def store_upload(uploaded_file,destination):
    destination.mkdir(parents=True,exist_ok=True)
    name=Path(uploaded_file.name).name.replace("..","_"); content=uploaded_file.getvalue()
    path=destination/name
    if path.exists(): path=destination/f"{path.stem}_{hashlib.sha256(content).hexdigest()[:8]}{path.suffix}"
    path.write_bytes(content)
    return str(path),hashlib.sha256(content).hexdigest()
def extract_text(path):
    p=Path(path); ext=p.suffix.lower()
    if ext==".pdf":
        return "\n".join(pg.extract_text() or "" for pg in PdfReader(str(p)).pages)
    if ext==".docx":
        doc=Document(str(p)); out=[x.text for x in doc.paragraphs]
        for table in doc.tables:
            out.extend(" | ".join(c.text for c in row.cells) for row in table.rows)
        return "\n".join(out)
    if ext in {".xlsx",".xlsm"}:
        wb=load_workbook(p,data_only=True,read_only=True); out=[]
        for ws in wb.worksheets:
            out.append("Sheet: "+ws.title)
            for row in ws.iter_rows(values_only=True): out.append(" | ".join("" if v is None else str(v) for v in row))
        return "\n".join(out)
    if ext in {".txt",".md",".csv"}: return p.read_text(encoding="utf-8",errors="replace")
    raise ValueError(f"Unsupported file type: {ext}")
def supported_file(name):
    return Path(name).suffix.lower() in {".pdf",".docx",".xlsx",".xlsm",".txt",".md",".csv"}
