from autogem.rules import tender_screen, required_checks
from autogem.pricing import inclusive_price, base_from_inclusive

def test_emd_required_is_excluded():
    result=tender_screen({"emd_required":True,"epbg_required":False})
    assert result["eligible_for_preparation"] is False
    assert any("EMD" in x for x in result["exclusion_reasons"])

def test_oem_authorization_required_is_excluded():
    result=tender_screen({"emd_required":False,"epbg_required":False,"oem_mentioned":True,"oem_authorization_required":True})
    assert result["eligible_for_preparation"] is False
    assert any("OEM authorization" in x for x in result["exclusion_reasons"])

def test_oem_mention_without_mandatory_authorization_is_review_flag_only():
    result=tender_screen({"emd_required":False,"epbg_required":False,"oem_mentioned":True,"oem_authorization_required":False})
    assert result["eligible_for_preparation"] is True
    assert result["review_flags"]

def test_unknown_emd_not_misclassified():
    result=tender_screen({"emd_required":False,"epbg_required":False,"oem_authorization_required":False})
    assert result["eligible_for_preparation"] is True

def test_required_document_and_price_checks():
    checks=required_checks({"tender_reference":"BID-1","submission_deadline":"2026-12-31"},[{"requirement":"GST certificate","mandatory":1,"status":"Missing"}],[{"item_name":"Pen","unit_price":None,"price_status":"Needs owner input"}])
    assert any("GST certificate" in x for x in checks)
    assert any("Pen" in x for x in checks)

def test_dual_price_calculation():
    assert inclusive_price(100,18)==118
    assert base_from_inclusive(118,18)==100
