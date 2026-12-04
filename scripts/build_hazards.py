"""Turn raw downloads into site/data/hazards.json (hazard metrics only, no rupee assumptions).

Method
- Today  = NASA POWER observed daily data (MERRA-2 based), 2010-2024.
- 2040   = the same observed days, shifted by each climate model's change between 2010-2024 and 2033-2047
           ("delta change"). Reported as the median of 4 CMIP6 HighResMIP models, with min-max range.
           HighResMIP future runs use high-emissions (SSP5-8.5) forcing.
  Heat:  per calendar month, add the model's mean Tmax change to each observed day.
  Rain:  per model, scale observed daily rain by the ratio of mean annual wettest-day rainfall (2040 / today).
- Water stress: WRI Aqueduct 3.0 baseline category; 2040 = baseline ratio x Aqueduct 2.1 change factor
  (2040 business-as-usual SSP2/RCP4.5 vs its own baseline), re-binned to Aqueduct categories.
- Cyclones: NOAA IBTrACS v04r01, storms passing within 100 km, 1981-2024.
"""
import csv, json, statistics as st, sys
from collections import defaultdict

root = sys.argv[1]
MODELS = ["EC_Earth3P_HR", "MPI_ESM1_2_XR", "MRI_AGCM3_2_S", "CMCC_CM2_VHR4"]
HEAT_T = (40.0, 45.0)
HEAVY_RAIN_MM = 64.5  # IMD "heavy rainfall" threshold for a day

plants = list(csv.DictReader(open(f"{root}/data/nimbus_cement_plants.csv")))
aq = json.load(open(f"{root}/data/raw/aqueduct.json"))
cy = json.load(open(f"{root}/data/raw/cyclones.json"))


def per_year_count(times, vals, pred):
    years = defaultdict(int)
    ys = set()
    for t, v in zip(times, vals):
        y = t[:4]; ys.add(y)
        if v is not None and pred(v):
            years[y] += 1
    return sum(years[y] for y in ys) / len(ys)


def annual_max_mean(times, vals):
    m = defaultdict(float)
    for t, v in zip(times, vals):
        if v is not None:
            m[t[:4]] = max(m[t[:4]], v)
    return st.mean(m.values())


def monthly_mean(times, vals):
    acc = defaultdict(list)
    for t, v in zip(times, vals):
        if v is not None:
            acc[t[5:7]].append(v)
    return {k: st.mean(v) for k, v in acc.items()}


def bws_cat(r):
    # Aqueduct 3.0 baseline water stress bins
    if r < 0.1: return 0, "Low"
    if r < 0.2: return 1, "Low to medium"
    if r < 0.4: return 2, "Medium to high"
    if r < 0.8: return 3, "High"
    return 4, "Extremely high"


def rng(xs):
    return {"median": round(st.median(xs), 1), "low": round(min(xs), 1), "high": round(max(xs), 1)}


out = []
for p in plants:
    pid = p["plant_id"]
    import os
    if not os.path.exists(f"{root}/data/raw/climate/{pid}.json"):
        print("missing climate data for", pid); continue
    raw = json.load(open(f"{root}/data/raw/climate/{pid}.json"))
    e = raw["obs"]["daily"]; et = e["time"]; etx = e["temperature_2m_max"]; epr = e["precipitation_sum"]
    base, fut = raw["2010"]["daily"], raw["2033"]["daily"]

    heat = {}
    for T in HEAT_T:
        today = per_year_count(et, etx, lambda v: v >= T)
        f = []
        for m in MODELS:
            mb = monthly_mean(base["time"], base[f"temperature_2m_max_{m}"])
            mf = monthly_mean(fut["time"], fut[f"temperature_2m_max_{m}"])
            shifted = [None if v is None else v + (mf[t[5:7]] - mb[t[5:7]]) for t, v in zip(et, etx)]
            f.append(per_year_count(et, shifted, lambda v: v >= T))
        heat[f"days_ge_{int(T)}"] = {"today": round(today, 1), "y2040": rng(f)}
    warm = []
    for m in MODELS:
        warm.append(st.mean(x for x in fut[f"temperature_2m_max_{m}"] if x is not None) -
                    st.mean(x for x in base[f"temperature_2m_max_{m}"] if x is not None))
    heat["mean_tmax_change_c"] = rng(warm)
    heat["hottest_day_today_c"] = round(max(v for v in etx if v is not None), 1)

    rx_today = annual_max_mean(et, epr)
    ratios, heavy_f, rx_f = [], [], []
    for m in MODELS:
        r = annual_max_mean(fut["time"], fut[f"precipitation_sum_{m}"]) / annual_max_mean(base["time"], base[f"precipitation_sum_{m}"])
        ratios.append(r)
        heavy_f.append(per_year_count(et, [None if v is None else v * r for v in epr], lambda v: v >= HEAVY_RAIN_MM))
        rx_f.append(rx_today * r)
    rain = {
        "heavy_days": {"today": round(per_year_count(et, epr, lambda v: v >= HEAVY_RAIN_MM), 2), "y2040": rng(heavy_f)},
        "wettest_day_mm": {"today": round(rx_today), "y2040": rng(rx_f)},
        "annual_mm_today": round(sum(v for v in epr if v is not None) / 15),
        "intensity_change_pct": rng([(r - 1) * 100 for r in ratios]),
    }

    b, pr = aq[pid]["baseline_aq30"], aq[pid]["projection_aq21"]
    factor = pr["ws4028tr"] / pr["wsbs00tr"]
    factor_pess = pr["ws4038tr"] / pr["wsbs00tr"]
    r40 = b["bws_raw"] * factor
    water = {
        "ratio_today": round(b["bws_raw"], 2), "cat_today": bws_cat(b["bws_raw"])[0], "label_today": bws_cat(b["bws_raw"])[1],
        "ratio_2040": round(r40, 2), "cat_2040": bws_cat(r40)[0], "label_2040": bws_cat(r40)[1],
        "change_factor_bau": round(factor, 2), "change_factor_pessimistic": round(factor_pess, 2),
        "drought_risk": b["drr_label"], "groundwater_decline": b["gtd_label"],
        "riverine_flood": b["rfr_label"], "coastal_flood": b["cfr_label"],
        "seasonal_variability": b["sev_label"],
    }
    # Year-by-year hot days (>=40C): observed 2010-24, plus each model bias-adjusted by its monthly
    # mean offset from observations in 2010-24, for 2010-24 and 2033-47. Median across models.
    obs_m = monthly_mean(et, etx)
    def yearly(times, vals):
        ys = defaultdict(int); seen = set()
        for t, v in zip(times, vals):
            seen.add(t[:4])
            if v is not None and v >= 40: ys[t[:4]] += 1
        return {y: ys[y] for y in sorted(seen)}
    model_years = defaultdict(list)
    for m in MODELS:
        off = {k: obs_m[k] - v for k, v in monthly_mean(base["time"], base[f"temperature_2m_max_{m}"]).items()}
        for src in (base, fut):
            adj = [None if v is None else v + off[t[5:7]] for t, v in zip(src["time"], src[f"temperature_2m_max_{m}"])]
            for y, n in yearly(src["time"], adj).items():
                model_years[y].append(n)
    trend = {"observed": yearly(et, etx), "model_median": {y: st.median(v) for y, v in sorted(model_years.items())}}

    c = cy[pid]
    out.append({"plant_id": pid, "heat": heat, "rain": rain, "water": water, "cyclone": c, "heat_trend": trend})
    print(pid, heat["days_ge_40"], heat["days_ge_45"], rain["heavy_days"], rain["wettest_day_mm"], water["label_today"], "->", water["label_2040"], factor)

json.dump({"generated_from": "scripts/build_hazards.py", "plants": out}, open(f"{root}/site/data/hazards.json", "w"), indent=1)
