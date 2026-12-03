from .config import settings

def tender_screen(analysis: dict) -> dict:
    reasons=[]
    review_flags=[]
    if settings.exclude_emd and analysis.get("emd_required") is True:
        reasons.append("EMD is required; excluded by your preference.")
    if settings.exclude_epbg and analysis.get("epbg_required") is True:
        reasons.append("EPBG is required; excluded by your preference.")
    if settings.exclude_oem and analysis.get("oem_authorization_required") is True:
        reasons.append("OEM authorization/certificate is explicitly required; excluded by your preference.")
    if analysis.get("oem_mentioned") and analysis.get("oem_authorization_required") is not True:
        review_flags.append("OEM is mentioned, but a mandatory OEM authorization requirement is not confirmed. Inspect the exact clause manually.")
    haystack=" ".join([str(analysis.get("summary","")),str(analysis.get("fit_reason","")),
        " ".join(map(str,analysis.get("eligibility",[])))," ".join(map(str,analysis.get("risks",[]))),
        " ".join(map(str,analysis.get("commercial_terms",[])))]).lower()
    found=[term for term in settings.exclude_terms if term in haystack]
    if found: reasons.append("Configured exclusion term(s) detected: "+", ".join(found))
    return {"eligible_for_preparation":not reasons,"exclusion_reasons":reasons,"review_flags":review_flags,"manual_review_required":True}

def required_checks(analysis: dict, requirements: list, items: list) -> list[str]:
    checks=[]
    if not analysis.get("tender_reference") or analysis.get("tender_reference")=="Not stated": checks.append("Tender reference is missing or unverified.")
    if not analysis.get("submission_deadline") or analysis.get("submission_deadline")=="Not stated": checks.append("Submission deadline is missing or unverified.")
    missing=[r["requirement"] for r in requirements if r["mandatory"] and r["status"]!="Matched"]
    if missing: checks.append("Mandatory company documents missing: "+", ".join(missing))
    needs=[i["item_name"] for i in items if i["unit_price"] is None or i["price_status"]!="Confirmed by owner"]
    if needs: checks.append("Product prices need owner confirmation: "+", ".join(needs))
    checks += ["Verify every requirement against the original GeM tender and corrigenda.",
        "Verify OEM authorization applicability, issuer, product/brand coverage and validity if the tender mentions OEM.",
        "Verify base price, GST rate, GST-inclusive price and line totals against the applicable tax treatment.",
        "Final portal submission/auction action must be performed manually by the supplier."]
    return checks
