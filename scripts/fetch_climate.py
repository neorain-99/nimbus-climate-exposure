"""Fetch daily Tmax + precipitation per plant.
 - Observed baseline: NASA POWER daily point API (MERRA-2 based), 2010-2024  ("today")
 - Climate models: 4 CMIP6 HighResMIP models from the Open-Meteo Climate API,
   2010-2024 (model "today") and 2033-2047 (15 years centred on 2040).
Open-Meteo's free tier weights requests by days x variables, so calls are spaced ~70 s apart."""
import csv, json, sys, time, urllib.parse, urllib.request, os
root = sys.argv[1]
MODELS = ["EC_Earth3P_HR", "MPI_ESM1_2_XR", "MRI_AGCM3_2_S", "CMCC_CM2_VHR4"]
PERIODS = [("2010-01-01", "2024-12-31"), ("2033-01-01", "2047-12-31")]

def get(url, params, wait=75):
    u = url + "?" + urllib.parse.urlencode(params)
    for i in range(8):
        try:
            return json.load(urllib.request.urlopen(u, timeout=180))
        except Exception as e:
            print("retry", i, e, flush=True); time.sleep(wait * (i + 1))
    raise SystemExit("failed " + u)

os.makedirs(f"{root}/data/raw/climate", exist_ok=True)
for p in csv.DictReader(open(f"{root}/data/nimbus_cement_plants.csv")):
    pid = p["plant_id"]; f = f"{root}/data/raw/climate/{pid}.json"
    if os.path.exists(f):
        continue
    res = {}
    for s, e in PERIODS:
        res[s[:4]] = get("https://climate-api.open-meteo.com/v1/climate", {
            "latitude": p["latitude"], "longitude": p["longitude"], "start_date": s, "end_date": e,
            "models": ",".join(MODELS), "daily": "temperature_2m_max,precipitation_sum"})
        time.sleep(70)
    power = get("https://power.larc.nasa.gov/api/temporal/daily/point", {
        "parameters": "T2M_MAX,PRECTOTCORR", "community": "AG", "latitude": p["latitude"],
        "longitude": p["longitude"], "start": "20100101", "end": "20241231", "format": "JSON"}, wait=10)
    pp = power["properties"]["parameter"]
    days = sorted(pp["T2M_MAX"])
    clean = lambda v: None if v == -999 else v
    res["obs"] = {"source": "NASA POWER daily point API", "daily": {
        "time": [f"{d[:4]}-{d[4:6]}-{d[6:]}" for d in days],
        "temperature_2m_max": [clean(pp["T2M_MAX"][d]) for d in days],
        "precipitation_sum": [clean(pp["PRECTOTCORR"][d]) for d in days]}}
    json.dump(res, open(f, "w")); print(pid, "ok", flush=True)
