"""Count tropical cyclones passing within R km of each plant, 1981-2024, from NOAA IBTrACS v04r01 (North Indian basin).
Wind = WMO_WIND (IMD, 3-min sustained, kt), falling back to USA_WIND (1-min) when IMD is blank."""
import csv, json, math, sys
root = sys.argv[1]
plants = list(csv.DictReader(open(f"{root}/data/nimbus_cement_plants.csv")))
def hav(a,b,c,d):
    a,b,c,d = map(math.radians,(a,b,c,d)); h = math.sin((c-a)/2)**2+math.cos(a)*math.cos(c)*math.sin((d-b)/2)**2
    return 6371*2*math.asin(math.sqrt(h))
rows = csv.reader(open(f"{root}/data/raw/ibtracs/ibtracs.NI.csv")); hdr = next(rows); next(rows); ix = {k:i for i,k in enumerate(hdr)}
storms = {}
for r in rows:
    yr = int(r[ix["SEASON"]])
    if yr < 1981 or yr > 2024: continue
    w = r[ix["WMO_WIND"]].strip() or r[ix["USA_WIND"]].strip()
    w = float(w) if w else 0
    storms.setdefault(r[ix["SID"]], {"name": r[ix["NAME"]], "year": yr, "pts": []})["pts"].append((float(r[ix["LAT"]]), float(r[ix["LON"]]), w))
out = {}
for p in plants:
    la, lo = float(p["latitude"]), float(p["longitude"]); hits = []
    for sid, s in storms.items():
        near = [(hav(la,lo,a,b), w) for a,b,w in s["pts"] if hav(la,lo,a,b) <= 150]
        if not near: continue
        dmin = min(d for d,_ in near); wmax100 = max([w for d,w in near if d <= 100] or [0])
        hits.append({"name": s["name"], "year": s["year"], "min_km": round(dmin), "max_wind_kt_within_100km": wmax100})
    yrs = 2024-1981+1
    cs = [h for h in hits if h["min_km"] <= 100 and h["max_wind_kt_within_100km"] >= 34]
    sev = [h for h in hits if h["min_km"] <= 100 and h["max_wind_kt_within_100km"] >= 64]
    out[p["plant_id"]] = {"years": yrs, "cyclonic_storms_within_100km": len(cs), "severe_within_100km": len(sev),
        "annual_prob_cs": round(len(cs)/yrs,3), "annual_prob_severe": round(len(sev)/yrs,3),
        "notable": sorted(cs, key=lambda h: -h["max_wind_kt_within_100km"])[:4]}
    print(p["plant_id"], p["town"], out[p["plant_id"]]["cyclonic_storms_within_100km"], out[p["plant_id"]]["severe_within_100km"], [(h["name"],h["year"],h["max_wind_kt_within_100km"]) for h in out[p["plant_id"]]["notable"]])
json.dump(out, open(f"{root}/data/raw/cyclones.json","w"), indent=1)
