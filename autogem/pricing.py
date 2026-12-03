def gst_percentage(value):
    text=str(value or "").strip().replace("%","")
    try: return float(text)
    except (TypeError,ValueError): return None

def inclusive_price(base_price,gst_rate):
    rate=gst_percentage(gst_rate)
    if base_price is None or rate is None: return None
    return round(float(base_price)*(1+rate/100),2)

def base_from_inclusive(inclusive,gst_rate):
    rate=gst_percentage(gst_rate)
    if inclusive is None or rate is None: return None
    return round(float(inclusive)/(1+rate/100),2)
