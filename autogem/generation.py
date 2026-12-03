from pathlib import Path
from docx import Document
from openpyxl import Workbook
from reportlab.lib.pagesizes import A4
from reportlab.platypus import SimpleDocTemplate,Paragraph,Spacer,Table,TableStyle
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import mm

def generate_package(tender,analysis,requirements,items,review,version):
    folder=Path("generated")/f"tender_{tender['id']}_v{version}"; folder.mkdir(parents=True,exist_ok=True)
    doc=Document(); doc.add_heading("GeM Tender Response — DRAFT FOR REVIEW",0)
    doc.add_paragraph("Not a submitted bid. Verify every fact, declaration and attachment.")
    doc.add_heading("Tender details",1)
    for label,val in [("Reference",analysis.get("tender_reference")),("Title",tender["title"]),("Buyer",analysis.get("buyer")),("Deadline",analysis.get("submission_deadline"))]:
        doc.add_paragraph(f"{label}: {val or 'Not stated'}")
    doc.add_heading("Scope — draft",1)
    for x in analysis.get("scope",[]): doc.add_paragraph(str(x),style="List Bullet")
    doc.add_paragraph("Supplier capability declarations must be added and verified by the supplier. No unsubstantiated claims have been inserted.")
    doc.add_heading("Mandatory document checklist",1)
    for r in requirements: doc.add_paragraph(f"{r['requirement']} — {r['status']}",style="List Bullet")
    doc.add_heading("Commercial schedule",1)
    for x in items: doc.add_paragraph(f"{x['item_name']} | Qty {x['quantity']} {x['unit']} | Base price {x['unit_price']} | GST {x['gst_rate']} | GST-inclusive price {x.get('gst_inclusive_price')} | {x['price_status']}")
    doc.add_heading("Independent AI review",1)
    for group in ("issues","missing_checks","unsupported_claims","arithmetic_or_consistency_flags"):
        doc.add_heading(group.replace("_"," ").title(),2)
        for x in review.get(group,[]): doc.add_paragraph(str(x),style="List Bullet")
    doc.add_paragraph("Human verification and manual portal action required.")
    docx=folder/"draft_response.docx"; doc.save(docx)
    wb=Workbook(); ws=wb.active; ws.title="Commercial Schedule"
    ws.append(["Item","Specification","Quantity","Unit","Base Unit Price (INR)","GST Rate","GST-inclusive Unit Price (INR)","Base Line Total","GST-inclusive Line Total","Price status"])
    for x in items:
        q=x.get("quantity") or 0; p=x.get("unit_price")
        ws.append([x["item_name"],x.get("specification",""),q,x.get("unit","Nos"),p,x.get("gst_rate",""),x.get("gst_inclusive_price"),q*p if p is not None else None,q*x.get("gst_inclusive_price") if x.get("gst_inclusive_price") is not None else None,x.get("price_status","")])
    ws.freeze_panes="A2"; ws.auto_filter.ref=ws.dimensions
    xlsx=folder/"commercial_schedule.xlsx"; wb.save(xlsx)
    styles=getSampleStyleSheet(); story=[Paragraph("GeM Tender Preparation — DRAFT",styles["Title"]),Paragraph("Not submitted. Human verification required.",styles["Heading2"]),Spacer(1,5*mm)]
    for label,val in [("Tender",tender["title"]),("Reference",analysis.get("tender_reference","Not stated")),("Buyer",analysis.get("buyer","Not stated")),("Deadline",analysis.get("submission_deadline","Not stated")),("Summary",analysis.get("summary",""))]:
        safe=str(val or "Not stated").replace("&","&amp;").replace("<","&lt;")
        story += [Paragraph(f"<b>{label}:</b> {safe}",styles["BodyText"]),Spacer(1,2*mm)]
    data=[["Mandatory document","Status"]]+[[r["requirement"],r["status"]] for r in requirements]
    table=Table(data,repeatRows=1,colWidths=[115*mm,45*mm]); table.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),colors.HexColor("#176B5B")),("TEXTCOLOR",(0,0),(-1,0),colors.white),("GRID",(0,0),(-1,-1),.4,colors.grey),("VALIGN",(0,0),(-1,-1),"TOP")]))
    story += [Paragraph("Document checklist",styles["Heading2"]),table]
    pdf=folder/"tender_review.pdf"; SimpleDocTemplate(str(pdf),pagesize=A4,rightMargin=18*mm,leftMargin=18*mm).build(story)
    return {"docx":str(docx),"xlsx":str(xlsx),"pdf":str(pdf)}
