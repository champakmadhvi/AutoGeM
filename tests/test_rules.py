from autogem.rules import tender_screen, required_checks

def test_emd_required_is_excluded():
    result=tender_screen({"emd_required":True,"epbg_required":False})
    assert result["eligible_for_preparation"] is False
    assert any("EMD" in x for x in result["exclusion_reasons"])

def test_unknown_emd_not_misclassified():
    result=tender_screen({"emd_required":False,"epbg_required":False,"ome_mentioned":False})
    assert result["eligible_for_preparation"] is True

def test_required_document_and_price_checks():
    checks=required_checks({"tender_reference":"BID-1","submission_deadline":"2026-12-31"},[{"requirement":"GST certificate","mandatory":1,"status":"Missing"}],[{"item_name":"Pen","unit_price":None,"price_status":"Needs owner input"}])
    assert any("GST certificate" in x for x in checks)
    assert any("Pen" in x for x in checks)
