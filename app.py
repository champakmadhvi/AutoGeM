import json
from pathlib import Path
import streamlit as st
from autogem.config import settings, DEFAULT_CATEGORIES
from autogem.pricing import inclusive_price
from autogem import db
from autogem.documents import store_upload,extract_text,supported_file,COMPANY_DIR,TENDER_DIR
from autogem.ai import analyze_tender,second_pass_review
from autogem.rules import tender_screen,required_checks
from autogem.generation import generate_package

st.set_page_config(page_title="AutoGeM | Tender Desk",page_icon="📑",layout="wide")
db.init_db()
st.markdown("<style>.block-container{padding-top:1.5rem;max-width:1440px}div[data-testid='stMetric']{background:#fff;border:1px solid #e6ecea;padding:12px;border-radius:12px}</style>",unsafe_allow_html=True)
st.title("📑 AutoGeM")
st.caption("AI-assisted GeM tender desk · Prepare carefully · Approve every package")
with st.sidebar:
    st.header("Workspace")
    page=st.radio("Go to",["Dashboard","Company profile","Company documents","Product price book","Tender desk","Review & approval","Settings"])
    st.divider()
    st.caption("Company data stays on this computer. No automatic final submission or auction bidding.")

if page=="Dashboard":
    ts=db.list_tenders(); ds=db.list_documents(); ps=db.list_products()
    a,b,c=st.columns(3); a.metric("Tenders imported",len(ts)); b.metric("Company documents",len(ds)); c.metric("Saved products",len(ps))
    st.subheader("Recent tenders")
    if ts: st.dataframe([{"ID":r["id"],"Tender":r["title"],"Buyer":r["buyer"],"Deadline":r["deadline"],"Status":r["status"]} for r in ts],use_container_width=True,hide_index=True)
    else: st.info("Add your profile and company documents, then import a tender PDF.")
    st.warning("AI summaries are advisory. Verify GeM notice, corrigenda, deadlines, eligibility, prices and declarations.")

elif page=="Company profile":
    st.subheader("Company profile")
    old=db.get_company()
    fields={"legal_name":"Registered legal name","trade_name":"Trade name","address":"Registered address","city":"City","state":"State","pincode":"PIN code","gstin":"GSTIN","pan":"PAN","udyam_number":"Udyam / MSME registration number","msme_category":"MSME category","gem_seller_id":"GeM seller ID","contact_person":"Contact person","phone":"Business phone","email":"Business email"}
    with st.form("company"):
        vals={k:st.text_input(label,value=old.get(k,"")) for k,label in fields.items()}
        vals["msme"]=st.checkbox("We are a registered MSME",value=old.get("msme",True))
        vals["business_categories"]=st.multiselect("Supply categories",DEFAULT_CATEGORIES,default=old.get("business_categories",DEFAULT_CATEGORIES))
        vals["additional_capabilities"]=st.text_area("Other verified capabilities, brands and service areas",value=old.get("additional_capabilities","Corrugated boxes, Thermosheets EPS, Packaging materials"))
        if st.form_submit_button("Save company profile",type="primary"):
            db.save_company(vals); st.success("Company profile saved locally.")

elif page=="Company documents":
    st.subheader("Company document library")
    st.write("Upload certificates and evidence once. Mark a file Verified/current only after checking validity and contents.")
    with st.form("doc_upload",clear_on_submit=True):
        f=st.file_uploader("Choose a company document",type=["pdf","docx","xlsx","xlsm","txt","md","csv"])
        name=st.text_input("Document name")
        dtype=st.selectbox("Document type",["Udyam / MSME certificate","GST registration certificate","PAN","ITR / financial statements","CA turnover certificate","Past performance / work orders","OEM authorization letter / certificate","OEM undertaking","ISO / quality certificate","Non-blacklisting declaration","Bank details / cancelled cheque","Experience certificate","Other"])
        status=st.selectbox("Verification status",["Needs review","Verified/current","Expired","Do not use"])
        issue=st.text_input("Issue date (YYYY-MM-DD, optional)"); expiry=st.text_input("Expiry date (YYYY-MM-DD, optional)")
        notes=st.text_area("Notes")
        if st.form_submit_button("Save document"):
            if not f: st.error("Choose a file first.")
            else:
                path,digest=store_upload(f,COMPANY_DIR)
                db.add_document(name or f.name,dtype,path,status,issue,expiry,notes,digest)
                st.success("Document saved.")
    docs=db.list_documents()
    if docs:
        st.dataframe([{"ID":d["id"],"Name":d["name"],"Type":d["doc_type"],"Status":d["status"],"Expiry":d["expiry_date"]} for d in docs],use_container_width=True,hide_index=True)
        for d in docs:
            with st.expander(d["name"]):
                st.write("File:",d["path"]); st.write("Notes:",d["notes"])
                st.caption("This release records verification status at upload. To change a file's status, use the database/admin tooling or add a revised document entry.")

elif page=="Product price book":
    st.subheader("Your approved product prices")
    st.info("AutoGeM never guesses your selling prices. Confirm prices yourself; saved prices can be recalled in later tenders.")
    with st.form("product",clear_on_submit=True):
        name=st.text_input("Product name"); brand=st.text_input("Brand"); spec=st.text_input("Specification / model")
        unit=st.text_input("Unit",value="Nos"); hsn=st.text_input("HSN (if known)"); gst=st.text_input("GST rate (verify)")
        price=st.number_input("Base unit price before GST (₹)",min_value=0.0,step=1.0)
        validity=st.text_input("Price valid until (YYYY-MM-DD)"); inclusive=st.number_input("GST-inclusive unit price (₹)",min_value=0.0,step=1.0); notes=st.text_area("Supplier quote / notes")
        expected_inclusive=inclusive_price(price,gst)
        if expected_inclusive is not None: st.caption(f"Base + GST calculation: ₹{expected_inclusive:,.2f}. Compare with the actual quoted inclusive price before saving.")
        confirmed=st.checkbox("I confirm this price for future draft calculations.")
        if st.form_submit_button("Save approved price"):
            if not name.strip() or price<=0 or inclusive<=0 or not gst.strip() or not confirmed: st.error("Enter name, base price, GST rate, inclusive price and confirm them.")
            else:
                db.upsert_product({"name":name.strip(),"brand":brand,"specification":spec,"unit":unit,"hsn":hsn,"gst_rate":gst,"unit_price":price,"gst_inclusive_price":inclusive,"currency":"INR","price_valid_until":validity,"confirmed":1,"notes":notes})
                st.success("Saved in your local price book.")
    products=db.list_products()
    if products: st.dataframe([dict(p) for p in products],use_container_width=True,hide_index=True)

elif page=="Tender desk":
    st.subheader("Import a GeM tender")
    st.write("Search GeM in your browser and download the bid notice, ATC, technical specification, BOQ and corrigenda. Upload all relevant files here.")
    with st.form("tender_import",clear_on_submit=True):
        uploads=st.file_uploader("Tender documents",type=["pdf","docx","xlsx","xlsm","txt","md","csv"],accept_multiple_files=True)
        title=st.text_input("Tender title"); ref=st.text_input("Bid / tender reference")
        buyer=st.text_input("Buyer / department"); deadline=st.text_input("Submission deadline as shown on GeM")
        url=st.text_input("Official tender URL")
        if st.form_submit_button("Import tender"):
            if not uploads or not title.strip(): st.error("Upload one or more files and enter the tender title.")
            else:
                TENDER_DIR.mkdir(parents=True,exist_ok=True); texts=[]
                for f in uploads:
                    if supported_file(f.name):
                        path,_=store_upload(f,TENDER_DIR)
                        try: texts.append(f"\n--- FILE: {f.name} ---\n"+extract_text(path))
                        except Exception as e: texts.append(f"\n--- EXTRACTION ERROR {f.name}: {e} ---")
                tid=db.create_tender({"reference":ref,"title":title,"buyer":buyer,"deadline":deadline,"source_url":url,"folder":str(TENDER_DIR),"extracted_text":"\n".join(texts)})
                st.success(f"Imported tender ID {tid}.")
    tenders=db.list_tenders()
    if tenders:
        tid=st.selectbox("Select imported tender",options=[r["id"] for r in tenders],format_func=lambda i:next(f"#{r['id']} — {r['title']} [{r['status']}]" for r in tenders if r["id"]==i))
        tender=db.get_tender(tid)
        with st.expander("Extracted text preview"): st.text(tender["extracted_text"][:15000])
        if st.button("Analyse tender with Gemini",type="primary"):
            try:
                analysis=analyze_tender(tender["extracted_text"],db.get_company(),settings.exclude_terms)
                screen=tender_screen(analysis); analysis["screening"]=screen
                db.update_analysis(tid,analysis,"Analysed" if screen["eligible_for_preparation"] else "Excluded — owner policy")
                db.replace_requirements(tid,analysis.get("mandatory_documents",[])); db.match_documents(tid)
                st.session_state["analysis_"+str(tid)]=analysis
                st.success("Analysis complete. Check every clause against original files.")
            except Exception as e: st.error(str(e))
        stored=db.get_tender(tid); analysis=st.session_state.get("analysis_"+str(tid),json.loads(stored["analysis_json"] or "{}"))
        if analysis:
            st.subheader("AI analysis"); screening=analysis.get("screening",{})
            if screening.get("eligible_for_preparation",True): st.success("No configured exclusion detected; not a legal eligibility certification.")
            else: st.error("Excluded by your preference: "+" ".join(screening.get("exclusion_reasons",[])))
            st.write(analysis.get("summary","")); st.write("Fit score:",analysis.get("fit_score"),"—",analysis.get("fit_reason",""))
            for flag in screening.get("review_flags",[]): st.warning(flag)
            if analysis.get("oem_requirement_details"): st.info("OEM clause extracted by AI: "+str(analysis.get("oem_requirement_details")))
            with st.expander("Risks and clarifications",expanded=True):
                st.write("Risks",analysis.get("risks",[])); st.write("Clarifications",analysis.get("clarifications",[]))
            st.subheader("Product quantities and prices")
            if not db.list_tender_items(tid):
                for it in analysis.get("items",[]): db.add_tender_item(tid,it)
            for item in db.list_tender_items(tid):
                catalog=db.list_products()
                match=next((p for p in catalog if p["name"].strip().lower()==item["item_name"].strip().lower() and p["confirmed"]),None)
                st.markdown(f"**{item['item_name']}** · {item['specification']} · Qty {item['quantity']} {item['unit']}")
                price=st.number_input(f"Base unit price before GST (₹) — {item['item_name']}",min_value=0.0,value=float(match["unit_price"]) if match else 0.0,step=1.0,key=f"price_{item['id']}")
                gst=st.text_input(f"GST rate — {item['item_name']}",value=(match["gst_rate"] if match else item["gst_rate"]),key=f"gst_{item['id']}")
                inclusive_default=float(match["gst_inclusive_price"] or 0) if match and match["gst_inclusive_price"] is not None else 0.0
                inclusive=st.number_input(f"GST-inclusive unit price (₹) — {item['item_name']}",min_value=0.0,value=inclusive_default,step=1.0,key=f"inclusive_{item['id']}")
                calculated=inclusive_price(price,gst)
                if calculated is not None: st.caption(f"Calculated base + GST: ₹{calculated:,.2f}. Confirm the actual commercial price.")
                remember=st.checkbox("Remember both prices in my price book",value=False,key=f"remember_{item['id']}")
                if st.button(f"Confirm owner price — {item['item_name']}",key=f"confirm_{item['id']}"):
                    if price<=0 or inclusive<=0 or not gst.strip(): st.error("Enter and confirm both prices and a GST rate.")
                    else:
                        with db.connect() as con:
                            con.execute("UPDATE tender_items SET unit_price=?,gst_inclusive_price=?,gst_rate=?,price_status='Confirmed by owner' WHERE id=?",(price,inclusive,gst,item["id"]))
                        if remember:
                            db.upsert_product({"name":item["item_name"],"brand":"","specification":item["specification"],"unit":item["unit"],"hsn":"","gst_rate":gst,"unit_price":price,"gst_inclusive_price":inclusive,"currency":"INR","price_valid_until":"","confirmed":1,"notes":"Owner-confirmed from tender pricing."})
                        st.success("Price recorded.")
            st.subheader("Mandatory documents")
            requirements=db.list_requirements(tid)
            if requirements: st.dataframe([{"Requirement":r["requirement"],"Type":r["category"],"Mandatory":bool(r["mandatory"]),"Status":r["status"]} for r in requirements],use_container_width=True,hide_index=True)
            else: st.info("AI extracted no document list. Inspect tender files manually.")
            if screening.get("eligible_for_preparation",True) and st.button("Prepare draft package",type="primary"):
                items=[dict(x) for x in db.list_tender_items(tid)]; reqs=[dict(x) for x in db.list_requirements(tid)]
                checks=required_checks(analysis,reqs,items); payload={"analysis":analysis,"requirements":reqs,"items":items,"checks":checks}
                try: ai_review=second_pass_review(payload,tender["extracted_text"])
                except Exception as e: ai_review={"issues":[str(e)],"missing_checks":[],"unsupported_claims":[],"arithmetic_or_consistency_flags":[],"recommendation":"HUMAN REVIEW"}
                version=db.save_review(tid,{"analysis":analysis,"requirements":reqs,"items":items,"checks":checks,"ai_review":ai_review})
                generated=generate_package(dict(tender),analysis,reqs,items,ai_review,version)
                st.success(f"Draft version {version} created. Review it in Review & approval.")
                st.json({"checks":checks,"second_pass":ai_review,"files":generated})

elif page=="Review & approval":
    st.subheader("Human review and approval")
    tenders=db.list_tenders()
    if not tenders: st.info("Import a tender first.")
    else:
        tid=st.selectbox("Tender",options=[r["id"] for r in tenders],format_func=lambda i:next(f"#{r['id']} — {r['title']}" for r in tenders if r["id"]==i))
        review=db.get_latest_review(tid)
        if not review: st.info("Analyse a tender and prepare a draft package first.")
        else:
            package=json.loads(review["package_json"])
            st.write(f"Package version **{review['version']}** · **{review['status']}**")
            st.json(package)
            folder=Path("generated")/f"tender_{tid}_v{review['version']}"
            for fname,label in [("draft_response.docx","Draft response DOCX"),("tender_review.pdf","Tender review PDF"),("commercial_schedule.xlsx","Commercial schedule XLSX")]:
                p=folder/fname
                if p.exists(): st.download_button("Download "+label,p.read_bytes(),file_name=fname)
            st.warning("Approval is for this exact package version only. It does not submit anything to GeM or place an auction bid.")
            if review["status"]=="Pending review":
                with st.form("decision"):
                    who=st.text_input("Approved by")
                    ack=st.checkbox("I checked the original tender, all documents, all prices and every generated file. I approve this exact version.")
                    decision=st.radio("Decision",["Request changes","Approve package"])
                    note=st.text_area("Changes required / notes")
                    if st.form_submit_button("Record decision",type="primary"):
                        if decision=="Approve package":
                            if not who.strip() or not ack: st.error("Name and explicit approval acknowledgement are required.")
                            else:
                                db.approve_review(tid,int(review["version"]),who.strip())
                                st.success("Approved and audit logged. Complete portal actions manually.")
                        else:
                            db.mark_changes(tid,int(review["version"]),note or "Changes requested.")
                            st.success("Changes saved. Revise, regenerate and review a new package version.")
            else: st.info("This version is no longer pending. A revised package must have a new version.")

elif page=="Settings":
    st.subheader("Settings and policy")
    st.write("Gemini API key:", "Configured" if settings.gemini_api_key else "Not configured")
    st.write("Model:",settings.gemini_model)
    st.write("Exclude EMD:",settings.exclude_emd,"· Exclude EPBG:",settings.exclude_epbg,"· Exclude OEM-required:",settings.exclude_oem)
    st.write("Extra exclusion terms:",", ".join(settings.exclude_terms))
    st.warning("OEM authorization/certificate requirements trigger exclusion when explicitly mandatory. Mere OEM/brand mentions are flagged for manual review.")
    st.caption("Data is stored locally under data/ and generated/. Keep backups secure.")
