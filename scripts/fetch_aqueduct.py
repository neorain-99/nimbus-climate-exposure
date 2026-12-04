"""Fetch WRI Aqueduct indicators for each plant via WRI's public Carto SQL API.
Baseline: Aqueduct 3.0 (water_risk_indicators_annual). Projections: Aqueduct 2.1 (aqueduct_projections_20150309)."""
import csv, json, sys, urllib.parse, urllib.request
root = sys.argv[1]
def q(sql):
    url = "https://wri-rw.carto.com/api/v2/sql?" + urllib.parse.urlencode({"q": sql})
    return json.load(urllib.request.urlopen(url, timeout=90))["rows"]
out = {}
for p in csv.DictReader(open(f"{root}/data/nimbus_cement_plants.csv")):
    lon, lat = p["longitude"], p["latitude"]
    pt = f"ST_SetSRID(ST_Point({lon},{lat}),4326)"
    base = q(f"""SELECT w.name_1, w.bws_raw, w.bws_cat, w.bws_label, w.gtd_raw, w.gtd_label, w.drr_raw, w.drr_label,
                 w.rfr_raw, w.rfr_label, w.cfr_raw, w.cfr_label, w.sev_label, w.iav_label
                 FROM y2018m12d06_rh_master_shape_v01 s JOIN water_risk_indicators_annual w ON s.string_id=w.string_id
                 WHERE ST_Intersects(s.the_geom,{pt}) LIMIT 1""")
    proj = q(f"""SELECT basinid, wsbs00tr, ws2028tr, ws3028tr, ws4028tr, ws4038tr, ws4024tr, ws4028tl, ws4038tl
                 FROM aqueduct_projections_20150309 WHERE ST_Intersects(the_geom,{pt}) LIMIT 1""")
    out[p["plant_id"]] = {"baseline_aq30": base[0] if base else None, "projection_aq21": proj[0] if proj else None}
    print(p["plant_id"], json.dumps(out[p["plant_id"]])[:600])
json.dump(out, open(f"{root}/data/raw/aqueduct.json", "w"), indent=1)
