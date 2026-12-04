/* Nimbus physical climate exposure: shared data model used by both page designs.
   Hazard metrics come from site/data/hazards.json (built from real data by scripts/build_hazards.py).
   Rupee figures are computed here from those metrics and the ASSUMPTIONS below, so the user can change them. */

const ASSUMPTIONS = [
  { group: "Operations" },
  { key: "opDays", label: "Operating days per year", unit: "days", def: 330, step: 5,
    why: "Typical for an Indian cement plant once planned kiln shutdowns are taken out. Daily revenue is FY26 revenue divided by this number." },
  { group: "Extreme heat" },
  { key: "heat40", label: "Output lost on a day at or above 40°C", unit: "% of a day", def: 1.5, step: 0.5,
    why: "Afternoon breaks for mining, packing and loading crews, plus derated fans and motors. ILO estimated India lost 4.3% of working hours to heat in 1995 and projects 5.8% by 2030, mostly in outdoor work. A plant is less exposed than that." },
  { key: "heat45", label: "Extra output lost on a day at or above 45°C", unit: "% of a day", def: 3, step: 0.5,
    why: "In heatwaves near 45°C, authorities have ordered midday breaks for outdoor work (for example, Gurugram in May 2024)." },
  { group: "Heavy rain (64.5 mm or more in a day)" },
  { key: "rainKiln", label: "Output lost per heavy-rain day, integrated plant", unit: "% of a day", def: 50, step: 5,
    why: "Flooded limestone pit, wet raw materials and coal, and blocked dispatch roads. Usually recovered within a day." },
  { key: "rainGU", label: "Output lost per heavy-rain day, grinding unit", unit: "% of a day", def: 25, step: 5,
    why: "No mine. The loss comes from dispatch and inbound clinker logistics." },
  { group: "Water stress" },
  { key: "wLow", label: "Curtailment days at Low or Low to medium stress", unit: "days / yr", def: 0, step: 1, why: "No shortage expected." },
  { key: "wMed", label: "Curtailment days at Medium to high stress", unit: "days / yr", def: 1, step: 1, why: "Occasional pre-monsoon restrictions." },
  { key: "wHigh", label: "Curtailment days at High stress", unit: "days / yr", def: 4, step: 1, why: "Dry-year cuts to industrial abstraction." },
  { key: "wExt", label: "Curtailment days at Extremely high stress", unit: "days / yr", def: 8, step: 1,
    why: "In 2016, 18 Indian thermal power plants shut for lack of water, and one, Parli, shut for 89 days (WRI). Cement needs far less water than a power plant, so this is set well below that." },
  { key: "wDesal", label: "Desalinated supply: share of normal curtailment", unit: "%", def: 25, step: 5, why: "Desalinated seawater is not drawn from the stressed basin. What remains is mostly the risk of a power cut." },
  { key: "wReservoir", label: "Reservoir supply: share of normal curtailment", unit: "%", def: 80, step: 5, why: "A reservoir carries some water over from one season to the next." },
  { key: "wGU", label: "Grinding unit water dependence", unit: "%", def: 30, step: 5, why: "Grinding units use much less water than a kiln line, for cooling and dust suppression only." },
  { group: "Cyclones (storm passing within 100 km)" },
  { key: "csDays", label: "Downtime from a cyclonic storm (34 knots or more)", unit: "days", def: 3, step: 1,
    why: "Cyclone Dana (2024) closed Paradip port for about 2 days." },
  { key: "sevDays", label: "Downtime from a very severe storm (64 knots or more)", unit: "days", def: 7, step: 1,
    why: "Mundra port had about 6 days of downtime from Biparjoy (2023). Paradip was shut about 5 days for Fani (2019)." },
  { key: "sevDamage", label: "Asset damage from a very severe storm", unit: "% of gross block", def: 2, step: 0.5,
    why: "Roofs, conveyors, sheds and stockpiles. Placeholder until insurance claim history is available." },
  { key: "sev2040", label: "Change in very-severe-storm odds by 2040", unit: "×", def: 1.15, step: 0.05,
    why: "IPCC AR6 projects a larger share of intense cyclones (category 4 to 5) with warming. Total cyclone numbers are projected to fall or stay the same." },
  { group: "Clinker chain" },
  { key: "pass", label: "Share of a kiln outage passed to dependent grinding units", unit: "%", def: 50, step: 5,
    why: "Clinker stock and rail stock in transit absorb short outages. Long outages pass through in full." },
];

const HAZARDS = [
  { key: "heat", label: "Extreme heat", color: "var(--hz-heat)" },
  { key: "rain", label: "Heavy rain", color: "var(--hz-rain)" },
  { key: "water", label: "Water stress", color: "var(--hz-water)" },
  { key: "cyclone", label: "Cyclone", color: "var(--hz-cyc)" },
  { key: "chain", label: "Clinker chain", color: "var(--hz-chain)" },
];

const DEPENDS = { P07: "P01", P08: "P06", P09: "P06" };   // grinding unit -> kiln supplying all its clinker
const SHORT = { P01: "Chittorgarh", P02: "Satna", P03: "Chandrapur", P04: "Nalgonda", P05: "Ariyalur", P06: "Baloda Bazar", P07: "Mundra", P08: "Paradip", P09: "Durgapur" };

let A = {};
let PLANTS = [], HZ = {}, period = "y2040", selected = null, map = null, markers = {};

const fmt = (n, d = 0) => n.toLocaleString("en-IN", { maximumFractionDigits: d, minimumFractionDigits: d });
const cr = (n) => "₹" + fmt(n, n < 10 ? 1 : 0) + " Cr";
const pct = (n) => fmt(n, 1) + "%";

function loadAssumptions() {
  ASSUMPTIONS.forEach(a => { if (a.key) A[a.key] = a.def; });
  try {
    const saved = JSON.parse(localStorage.getItem("nimbus-assumptions") || "{}");
    Object.keys(saved).forEach(k => { if (k in A && Number.isFinite(saved[k])) A[k] = saved[k]; });
  } catch (e) { /* storage unavailable: use defaults */ }
}
function saveAssumptions() {
  try { localStorage.setItem("nimbus-assumptions", JSON.stringify(A)); } catch (e) { /* ignore */ }
}

/* ---------- hazard levels (for the table chips) ---------- */
function level(h, kind, per) {
  if (kind === "heat") {
    const d = per === "today" ? h.heat.days_ge_40.today : h.heat.days_ge_40.y2040.median;
    return d >= 60 ? 3 : d >= 30 ? 2 : d >= 10 ? 1 : 0;
  }
  if (kind === "rain") {
    const d = per === "today" ? h.rain.heavy_days.today : h.rain.heavy_days.y2040.median;
    return d >= 3 ? 3 : d >= 1.5 ? 2 : d >= 0.5 ? 1 : 0;
  }
  if (kind === "water") {
    const c = per === "today" ? h.water.cat_today : h.water.cat_2040;
    return c >= 4 ? 3 : c === 3 ? 2 : c === 2 ? 1 : 0;
  }
  if (kind === "cyclone") {
    const p = h.cyclone.annual_prob_cs, s = h.cyclone.annual_prob_severe;
    return s >= 0.05 || p >= 0.25 ? 3 : s > 0 || p >= 0.1 ? 2 : p > 0 ? 1 : 0;
  }
}
const LEVEL_TXT = ["Low", "Medium", "High", "Very high"];

function levelValue(h, kind, per) {
  if (kind === "heat") return fmt(per === "today" ? h.heat.days_ge_40.today : h.heat.days_ge_40.y2040.median, 0) + " d ≥40°C";
  if (kind === "rain") return fmt(per === "today" ? h.rain.heavy_days.today : h.rain.heavy_days.y2040.median, 1) + " d/yr";
  if (kind === "water") return per === "today" ? h.water.label_today : h.water.label_2040;
  if (kind === "cyclone") return h.cyclone.cyclonic_storms_within_100km + " storms since 1981";
}

/* ---------- the rupee model ---------- */
function waterSourceFactor(src) {
  const s = src.toLowerCase();
  if (s.includes("desal")) return A.wDesal / 100;
  if (s.includes("reservoir")) return A.wReservoir / 100;
  return 1; // groundwater, river, canal, municipal
}
function waterDaysFor(cat) { return [A.wLow, A.wLow, A.wMed, A.wHigh, A.wExt][cat]; }

/* per = "today" | "y2040"; band = "median" | "low" | "high" (climate model spread) */
function computePlant(p, per, band = "median") {
  const h = HZ[p.plant_id];
  const isGU = p.plant_type !== "Integrated";
  const daily = p.revenue_fy2025_26_inr_cr / A.opDays;
  const pick = (o) => per === "today" ? o.today : o.y2040[band];

  const d40 = pick(h.heat.days_ge_40), d45 = pick(h.heat.days_ge_45);
  const heat = daily * (d40 * A.heat40 + d45 * A.heat45) / 100;

  const heavy = pick(h.rain.heavy_days);
  const rainDays = heavy * (isGU ? A.rainGU : A.rainKiln) / 100;

  const cat = per === "today" ? h.water.cat_today : h.water.cat_2040;
  const waterDays = waterDaysFor(cat) * waterSourceFactor(p.water_source) * (isGU ? A.wGU / 100 : 1);

  const sevMult = per === "today" ? 1 : A.sev2040;
  const cycDays = h.cyclone.annual_prob_cs * A.csDays + h.cyclone.annual_prob_severe * sevMult * (A.sevDays - A.csDays);
  const damage = h.cyclone.annual_prob_severe * sevMult * A.sevDamage / 100 * p.asset_value_inr_cr;

  const downtime = rainDays + waterDays + cycDays;
  return {
    daily, d40, d45, heavy, rainDays, waterDays, cycDays, downtime, damage, cat,
    rs: { heat, rain: rainDays * daily, water: waterDays * daily, cyclone: cycDays * daily, chain: 0 },
  };
}

function computeAll(per, band = "median") {
  const res = {};
  PLANTS.forEach(p => res[p.plant_id] = computePlant(p, per, band));
  // clinker chain: kiln downtime (not heat slowdowns) reaches the grinding unit it supplies
  Object.entries(DEPENDS).forEach(([gu, kiln]) => {
    res[gu].rs.chain = res[kiln].downtime * res[gu].daily * A.pass / 100;
  });
  Object.values(res).forEach(r => r.total = Object.values(r.rs).reduce((a, b) => a + b, 0));
  const totals = { total: 0, damage: 0 };
  HAZARDS.forEach(hz => totals[hz.key] = 0);
  Object.values(res).forEach(r => {
    HAZARDS.forEach(hz => totals[hz.key] += r.rs[hz.key]);
    totals.total += r.total; totals.damage += r.damage;
  });
  return { plants: res, totals };
}


const REVENUE = () => PLANTS.reduce((a, p) => a + p.revenue_fy2025_26_inr_cr, 0);
const ASSETS = () => PLANTS.reduce((a, p) => a + p.asset_value_inr_cr, 0);
async function loadData(base = "") {
  loadAssumptions();
  const [plants, hz] = await Promise.all([
    fetch(base + "data/plants.json").then(r => r.json()),
    fetch(base + "data/hazards.json").then(r => r.json()),
  ]);
  PLANTS = plants;
  hz.plants.forEach(h => HZ[h.plant_id] = h);
}
