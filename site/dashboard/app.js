/* Nimbus climate exposure, dashboard layout (Kivo-inspired styling in styles.css). Data model and assumptions live in model.js. */

/* Colours come from the stylesheet's tokens so each page theme can restyle the charts and map. */
const CV = (name, fb) => (getComputedStyle(document.documentElement).getPropertyValue(name) || "").trim() || fb;
const HZ_COL = {}, C = {};
function readTheme() {
  Object.assign(HZ_COL, { heat: CV("--hz-heat-hex", "#e0574a"), rain: CV("--hz-rain-hex", "#c9a23a"), water: CV("--hz-water-hex", "#45b3a3"), cyclone: CV("--hz-cyclone-hex", "#8d6bb5"), chain: CV("--hz-chain-hex", "#a5a9ad") });
  Object.assign(C, {
    trend: CV("--trend", HZ_COL.heat), trendSoft: CV("--trend-soft", "#fde8e5"), trendBar: CV("--trend-bar", "#f2b3ab"), obs: CV("--obs-bar", "#c9ccd0"),
    grid: CV("--grid", "#eeeeea"), line: CV("--line", "#e7e7e3"), ink: CV("--ink", "#141517"), ink2: CV("--ink-2", "#55595e"), ink3: CV("--ink-3", "#8d9196"),
    kiln: CV("--kiln", "#151617"), kilnSub: CV("--kiln-sub", "#c9ccd0"), nodeLine: CV("--node-line", "#d9dad6"), font: CV("--f-ui", "Inter, sans-serif").replace(/"/g, "'"),
    lv: [CV("--lv-low", "#6d9b48"), CV("--lv-mod", "#e8853a"), CV("--lv-high", "#e0574a"), CV("--lv-high", "#e0574a")],
  });
}
const HZ_ICON = { heat: "i-heat", rain: "i-rain", water: "i-water", cyclone: "i-cyclone", chain: "i-chain" };
const HZ_KEYS = ["heat", "rain", "water", "cyclone"];
const HZ_NAME = { heat: "Extreme heat", rain: "Heavy rain", water: "Water stress", cyclone: "Cyclone", chain: "Clinker chain" };
const PILL = [["low", "Low"], ["mod", "Moderate"], ["high", "High"], ["vhigh", "Very high"]];

let per = "y2040", fType = "all", fHz = "all", sel = null, lmap = null, halos = [], pins = {};
const $ = (id) => document.getElementById(id);
const plantById = (id) => PLANTS.find(p => p.plant_id === id);
const typeOk = (p) => fType === "all" || p.plant_type === fType;
const shown = () => PLANTS.filter(typeOk);
const valueOf = (r) => fHz === "all" ? r.total : r.rs[fHz];
const dominant = (r) => HZ_KEYS.slice().sort((a, b) => r.rs[b] - r.rs[a])[0];
const riskPill = (share) => share >= 0.05 ? 2 : share >= 0.025 ? 1 : 0;   // revenue at risk as share of plant revenue
const pill = (lv) => `<span class="pill ${PILL[lv][0]}">${PILL[lv][1]}</span>`;
const perLabel = () => per === "today" ? "today" : "2040";

/* ---------- header + headline ---------- */
function renderSub() {
  const t = computeAll("today").totals, f = computeAll("y2040").totals, rev = REVENUE();
  $("sub").innerHTML = `About <b>${cr(t.total)}</b> of revenue a year is exposed to climate events today (${pct(t.total / rev * 100)} of FY26 revenue), rising to about <b>${cr(f.total)}</b> by 2040 on a high-emissions pathway.`;
}


/* ---------- plain-language help: small (i) popovers ---------- */
const INFO = {
  risk: { t: "Revenue lost in a typical year to heat, heavy rain, water shortages, cyclones and clinker-chain knock-ons: days of lost output times FY26 revenue per operating day.", src: "rupees" },
  share: { t: "Revenue at risk divided by the FY26 revenue of the plants shown.", src: "rupees" },
  largest: { t: "The plant with the most revenue at risk a year, and the hazard behind most of it.", src: "rupees" },
  chain: { t: "Mundra, Paradip and Durgapur have no kiln and get all their clinker from Chittorgarh or Baloda Bazar. When one of those kilns stops, they lose output too. This is that knock-on loss.", src: "chain" },
  heat: { t: "Average number of days a year at or above 40°C, per plant.", src: "heat" },
  levels: { t: "Level is revenue at risk as a share of the plant's revenue: Low below 2.5%, Moderate from 2.5%, High from 5%. 5% is a common rule of thumb for what an auditor treats as material; 2.5% flags plants to watch. Hazard columns: heat steps up at 10, 30 and 60 days a year at or above 40°C (about a week and a half, a month, two months). Heavy rain at 0.5, 1.5 and 3 days a year (once in two years, every eight months, three times a year). Water stress uses WRI Aqueduct's own categories. Cyclone is Very high if a very severe storm is expected once in 20 years or any storm once in 4.", src: null },
  card: { t: "Level is revenue at risk as a share of plant revenue: Low below 2.5%, Moderate from 2.5%, High from 5%, the common rule of thumb for what an auditor treats as material. Primary risk is the hazard with the largest rupee loss. Stable means 2040 is within 2% of today.", src: "rupees" },
};
let infoN = 0;
function info(key) {
  const it = INFO[key], id = "tip-" + (++infoN);
  return `<span class="info"><button type="button" class="info-btn" aria-expanded="false" aria-controls="${id}" aria-label="What does this mean?">i</button><span class="info-pop" id="${id}" role="dialog" hidden>${it.t}${it.src ? ` <a href="#sources" data-src="${it.src}">See how it is calculated</a>` : ""}</span></span>`;
}
function fillInfo(root = document) { root.querySelectorAll("[data-info]:empty").forEach(el => { el.outerHTML = info(el.dataset.info); }); }
function closeInfo(except) {
  document.querySelectorAll(".info-btn[aria-expanded=true]").forEach(b => { if (b !== except) { b.setAttribute("aria-expanded", "false"); $(b.getAttribute("aria-controls")).hidden = true; } });
}
// Open Sources at the row a figure comes from, and flash it so the eye lands there.
function goSource(key) {
  location.hash = "sources";
  setTimeout(() => {
    const srcRow = { rupees: 6, heat: 2 }[key];
    const el = srcRow ? document.querySelector(`#sources .src:nth-child(${srcRow})`) : key === "chain" ? $("a-pass")?.closest("tr") : null;
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
  }, 80);
}

/* ---------- notices: filters and changed assumptions are never invisible ---------- */
function changedCount() { return ASSUMPTIONS.filter(a => a.key && A[a.key] !== a.def).length; }
function renderNotices() {
  const el = $("notices"), items = [];
  if (view === "overview" && (fType !== "all" || fHz !== "all")) {
    const parts = [fType === "Grinding unit" ? "grinding units" : fType === "Integrated" ? "kiln plants" : "", fHz !== "all" ? HZ_NAME[fHz].toLowerCase() : ""].filter(Boolean);
    items.push(`<div class="notice"><span>Showing ${parts.join(" and ")} only, from the filters on Physical risk. Totals here cover those plants or that hazard.</span><button type="button" class="notice-btn" data-act="clear-filters">Show everything</button></div>`);
  }
  const n = changedCount();
  if (n && view !== "sources") {
    items.push(`<div class="notice warn"><span>${n} assumption${n > 1 ? "s" : ""} changed from the defaults, so rupee figures differ from the standard view.</span><a class="notice-btn" href="#assumptions">Review</a><button type="button" class="notice-btn" data-act="reset-assumptions">Reset all</button></div>`);
  }
  el.innerHTML = items.join(""); el.hidden = !items.length;
}

/* ---------- copy a plain-text summary for an email or board note ---------- */
function summaryText() {
  const t = computeAll("today"), f = computeAll("y2040"), rev = REVENUE();
  const top = PLANTS.slice().sort((a, b) => f.plants[b.plant_id].total - f.plants[a.plant_id].total).slice(0, 5);
  const chain = PLANTS.reduce((a, p) => a + f.plants[p.plant_id].rs.chain, 0), n = changedCount();
  return [
    "Nimbus Cement: physical climate exposure, 9 plants",
    `About ${cr(t.totals.total)} of revenue a year is exposed to climate events today (${pct(t.totals.total / rev * 100)} of FY26 revenue), rising to about ${cr(f.totals.total)} by 2040 on a high-emissions pathway (SSP5-8.5).`,
    `Largest exposures in 2040: ${top.map(p => `${SHORT[p.plant_id]} ${cr(f.plants[p.plant_id].total)}`).join(", ")}.`,
    `Of the 2040 total, ${cr(chain)} a year comes through the clinker chain: grinding units losing output when a supplying kiln stops.`,
    n ? `Rupee figures are estimates using ${n} changed assumption${n > 1 ? "s" : ""}.` : "Rupee figures are estimates using the default assumptions; hazard data is from named public sources.",
    `Details and sources: ${location.origin}${location.pathname}`,
  ].join("\n");
}
async function copySummary() {
  const txt = summaryText(), st = $("copy-status"), ta = $("copy-fallback");
  try { await navigator.clipboard.writeText(txt); ta.hidden = true; st.textContent = "Copied. Paste it into an email or note."; }
  catch (e) { ta.value = txt; ta.hidden = false; ta.focus(); ta.select(); st.textContent = "Select all and copy the text below."; }
  clearTimeout(copySummary.t); copySummary.t = setTimeout(() => { st.textContent = ""; }, 4000);
}

/* ---------- map ---------- */
function renderMap(res) {
  if (typeof L === "undefined") { $("map").innerHTML = '<p class="muted" style="padding:20px">The map could not load. The plant table below has the same information.</p>'; return; }
  if (!lmap) {
    lmap = L.map("map", { scrollWheelZoom: false, zoomSnap: 1, attributionControl: true, zoomControl: false });
    L.control.zoom({ position: "bottomright" }).addTo(lmap);
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}", {
      attribution: "Tiles &copy; Esri", maxZoom: 10,
    }).addTo(lmap);
    fitMap();
    window.addEventListener("resize", () => { clearTimeout(fitMap.t); fitMap.t = setTimeout(fitMap, 200); });
  }
  halos.forEach(h => h.remove()); halos = [];
  Object.values(pins).forEach(m => m.remove()); pins = {};
  const vals = shown().map(p => valueOf(res.plants[p.plant_id]));
  const max = Math.max(...vals, 0.001);
  PLANTS.forEach(p => {
    const r = res.plants[p.plant_id], v = valueOf(r), ok = typeOk(p);
    if (ok && v > 0) {
      const key = fHz === "all" ? dominant(r) : fHz;
      const c = L.circle([p.latitude, p.longitude], {
        radius: 30000 + 120000 * Math.sqrt(v / max), color: HZ_COL[key], weight: 1.5, opacity: 0.9,
        fillColor: HZ_COL[key], fillOpacity: sel === p.plant_id ? 0.4 : 0.22, interactive: false,
      }).addTo(lmap);
      halos.push(c);
    }
    const icon = L.divIcon({
      className: "", iconSize: [18, 18], iconAnchor: [9, 9],
      html: `<div class="pin ${sel === p.plant_id ? "sel" : ""} ${ok ? "" : "dim"}"><i></i></div>`,
    });
    const m = L.marker([p.latitude, p.longitude], { icon, keyboard: true, title: SHORT[p.plant_id] }).addTo(lmap);
    m.bindTooltip(`<b>${SHORT[p.plant_id]}</b> · ${cr(r.total)} a year`, { direction: "right", offset: [10, 0], className: "pin-label", permanent: false });
    m.on("click", () => { $("map-hint").hidden = true; select(p.plant_id, false); });
    pins[p.plant_id] = m;
  });
}
function fitMap() {
  if (!lmap) return;
  lmap.invalidateSize();
  lmap.fitBounds(PLANTS.map(p => [p.latitude, p.longitude]), { paddingTopLeft: [40, 60], paddingBottomRight: [40, 30] });
}
function renderLegend() {
  $("map-legend").innerHTML = HZ_KEYS.map(k => `<span><i style="background:${HZ_COL[k]}"></i>${HZ_NAME[k]}</span>`).join("") +
    `<span class="muted">Circle size = revenue at risk</span>`;
}

/* ---------- floating plant card ---------- */
let cardKey = null, cardVal = 0;
function animateCard(el, total) {
  // Re-run the entrance animation only when the plant or period changes, not on every assumption tweak.
  const key = `${sel}|${per}`, changed = key !== cardKey, from = cardVal;
  cardKey = key; cardVal = total;
  if (!changed || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  el.classList.remove("pc-anim"); void el.offsetWidth; el.classList.add("pc-anim");
  const b = el.querySelector(".pc-score b"), small = b && b.querySelector("small");
  if (!b || !small) return;
  const dec = total < 10 ? 1 : 0, t0 = performance.now(), dur = 600;
  const step = now => {
    const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
    b.firstChild.nodeValue = fmt(from + (total - from) * e, dec);
    if (k < 1 && cardKey === key) requestAnimationFrame(step);
  };
  b.firstChild.nodeValue = fmt(from, dec); requestAnimationFrame(step);
}
function renderPlantCard(res, resT) {
  const el = $("plant-card");
  if (!sel) {
    const tot = shown().reduce((a, p) => a + res.plants[p.plant_id].total, 0);
    const totT = shown().reduce((a, p) => a + resT.plants[p.plant_id].total, 0);
    const rev = shown().reduce((a, p) => a + p.revenue_fy2025_26_inr_cr, 0);
    const byHz = Object.fromEntries([...HZ_KEYS, "chain"].map(k => [k, shown().reduce((a, p) => a + res.plants[p.plant_id].rs[k], 0)]));
    const top = HZ_KEYS.slice().sort((a, b) => byHz[b] - byHz[a])[0];
    el.innerHTML = cardBody("All plants", `${shown().length} sites · FY26 revenue ₹${fmt(rev)} Cr`, tot, rev, top, tot, totT, byHz, null);
    animateCard(el, tot);
    return;
  }
  const p = plantById(sel), r = res.plants[sel], rt = resT.plants[sel];
  el.innerHTML = `<button type="button" class="pc-close" id="pc-close" title="Clear the selection and show totals for all plants"><svg><use href="#i-arrow"/></svg>All plants</button>` +
    cardBody(SHORT[sel] + (p.plant_type === "Integrated" ? " Works" : " Grinding Unit"),
      `${p.state} · ${p.plant_type === "Integrated" ? "kiln" : "grinding unit"} · ${p.cement_capacity_mtpa} Mt a year capacity`,
      r.total, p.revenue_fy2025_26_inr_cr, dominant(r), r.total, rt.total, r.rs, sel);
  $("pc-close").addEventListener("click", () => { sel = null; refreshAll(); });
  animateCard(el, r.total);
}
function cardBody(name, meta, total, rev, topKey, now, before, rs, id) {
  const share = total / rev, lv = riskPill(share);
  const ch = before > 0 ? (now - before) / before * 100 : 0;
  const trendTxt = per === "today" ? "Today's climate" : Math.abs(ch) < 2 ? "Stable to 2040" : ch > 0 ? `Up ${fmt(ch, 0)}% by 2040` : `Down ${fmt(-ch, 0)}% by 2040`;
  const max = Math.max(...Object.values(rs), 0.001);
  return `
    <div class="pc-head">
      <div><div class="pc-name">${name}</div><div class="pc-meta">${meta}</div></div>
      <div class="pc-score"><div class="muted">Revenue at risk, ${perLabel()}</div><b>${fmt(total, total < 10 ? 1 : 0)}<small> Cr/yr</small></b></div>
    </div>
    <div class="pc-facts">
      <div><b><i style="background:${C.lv[lv]}"></i>${PILL[lv][1]}${info("card")}</b><span>${pct(share * 100)} of revenue</span></div>
      <div><b><i style="background:${HZ_COL[topKey]}"></i>${HZ_NAME[topKey]}</b><span>Primary risk</span></div>
      <div><b>${per === "today" ? "" : ch > 2 ? "↗ " : ch < -2 ? "↘ " : "→ "}${per === "today" ? "Baseline" : ch > 2 ? "Increasing" : ch < -2 ? "Easing" : "Stable"}</b><span>${trendTxt}</span></div>
    </div>
    <div class="pc-bars">${[...HZ_KEYS, "chain"].filter(k => k !== "chain" || rs.chain > 0).sort((a, b) => rs[b] - rs[a]).map(k => `
      <div class="pc-bar"><span>${HZ_NAME[k]}</span><div class="track"><span style="width:${rs[k] / max * 100}%;background:${HZ_COL[k]}"></span></div><em>₹${fmt(rs[k], 1)} Cr</em></div>`).join("")}
    </div>
    <div class="pc-foot"><span class="tag est">Estimate</span>${id ? `<a href="#plants" data-open="${id}">Full breakdown <svg><use href="#i-arrow"/></svg></a>` : `<a href="#plants">Compare plants <svg><use href="#i-arrow"/></svg></a>`}</div>`;
}

/* ---------- KPI row ---------- */
function renderKpis(res, resT) {
  const list = shown(), sum = (r, k) => list.reduce((a, p) => a + (k ? r.plants[p.plant_id].rs[k] : r.plants[p.plant_id].total), 0);
  const tot = sum(res), totT = sum(resT), rev = list.reduce((a, p) => a + p.revenue_fy2025_26_inr_cr, 0);
  const ch = totT > 0 ? (tot - totT) / totT * 100 : 0;
  const topP = list.slice().sort((x, y) => res.plants[y.plant_id].total - res.plants[x.plant_id].total)[0];
  const topR = res.plants[topP.plant_id];
  const chain = sum(res, "chain");
  const heat = list.reduce((a, p) => a + (per === "today" ? HZ[p.plant_id].heat.days_ge_40.today : HZ[p.plant_id].heat.days_ge_40.y2040.median), 0) / list.length;
  const k = (label, val, unit, sub, ik, kind = "est") => `<article class="card kpi"><div class="k-label">${label}${ik ? info(ik) : ""}</div><div class="k-val">${val}${unit ? `<small> ${unit}</small>` : ""}</div><div class="k-sub"><span>${sub}</span><span class="tag ${kind} sm">${kind === "est" ? "Estimate" : "Data"}</span></div></article>`;
  $("kpis").innerHTML =
    k(`Revenue at risk, ${perLabel()}`, cr(tot), "/ yr", per === "today" ? "Expected loss in a typical year" : `<b>${ch >= 0 ? "+" : ""}${fmt(ch, 0)}%</b> on today`, "risk") +
    k("Share of FY26 revenue", pct(tot / rev * 100), "", `Across ${list.length} plants, ₹${fmt(rev)} Cr revenue`, "share") +
    k("Largest exposure", SHORT[topP.plant_id], "", `${cr(topR.total)} a year, mostly ${HZ_NAME[dominant(topR)].toLowerCase()}`, "largest") +
    (fType === "Grinding unit" || fType === "all"
      ? k("Via the clinker chain", cr(chain), "/ yr", "Lost when a supplying kiln stops", "chain")
      : k("Hot days ≥40°C", fmt(heat, 0), "a year", "Average per plant", "heat", "data"));
}

/* ---------- risk type distribution ---------- */
function renderDist(res) {
  const list = shown();
  const tot = list.reduce((a, p) => a + res.plants[p.plant_id].total, 0);
  const rev = list.reduce((a, p) => a + p.revenue_fy2025_26_inr_cr, 0);
  $("dist-label").textContent = `Revenue at risk per year, ${perLabel()}`;
  $("dist-total").textContent = cr(tot);
  const fl = computeAll("y2040", "low").totals.total, fh = computeAll("y2040", "high").totals.total;
  $("dist-sub").textContent = `${pct(tot / rev * 100)} of FY26 revenue` + (per === "y2040" && fType === "all" ? ` · model range ${cr(Math.min(fl, fh))} to ${cr(Math.max(fl, fh))}` : "");
  const byHz = Object.fromEntries([...HZ_KEYS, "chain"].map(k => [k, list.reduce((a, p) => a + res.plants[p.plant_id].rs[k], 0)]));
  $("hz-stats").innerHTML = HZ_KEYS.map(k => `
    <div class="hz-stat" style="color:${HZ_COL[k]}"><svg><use href="#${HZ_ICON[k]}"/></svg>
      <b style="color:var(--ink)">${fmt(byHz[k], 0)} Cr (${fmt(tot > 0 ? byHz[k] / tot * 100 : 0, 0)}%)</b><span>${HZ_NAME[k]}</span></div>`).join("");
  const maxBar = Math.max(...list.flatMap(p => HZ_KEYS.map(k => res.plants[p.plant_id].rs[k])), 0.001);
  $("hist").innerHTML = HZ_KEYS.map(k => {
    const rows = list.map(p => ({ p, v: res.plants[p.plant_id].rs[k] })).sort((a, b) => b.v - a.v);
    return `<div class="hist-group" title="${HZ_NAME[k]}">${rows.map((x, i) =>
      `<span class="bar ${i === 0 && x.v > 0 ? "peak" : ""} ${fHz !== "all" && fHz !== k ? "dim" : ""}" style="height:${Math.max(1.5, x.v / maxBar * 100)}%;background:${HZ_COL[k]}" title="${SHORT[x.p.plant_id]}: ${cr(x.v)}"></span>`).join("")}</div>`;
  }).join("");
  $("hist").setAttribute("aria-label", "Revenue at risk by hazard, one bar per plant: " + HZ_KEYS.map(k => `${HZ_NAME[k]} ${cr(byHz[k])}`).join(", "));
  if (!$("hist-axis")) $("hist").insertAdjacentHTML("afterend", `<div class="hist-axis" id="hist-axis">${HZ_KEYS.map(k => `<span>${HZ_NAME[k]}</span>`).join("")}</div>`);
}

/* ---------- overview entrance ---------- */
// Count a figure up from zero, keeping its prefix, suffix and decimals ("₹170 Cr", "1.8%", "48.7").
function countUp(node, dur = 700) {
  // Remember the real figure, so a restart mid-count still counts to it rather than to the 0 on screen.
  if (!node.__run) node.__final = node.nodeValue;
  const txt = node.__final, m = txt.match(/\d[\d,]*(\.\d+)?/);
  if (!m) return;
  const run = (node.__run || 0) + 1; node.__run = run;
  const target = parseFloat(m[0].replace(/,/g, "")), dec = m[1] ? m[1].length - 1 : 0;
  const pre = txt.slice(0, m.index), post = txt.slice(m.index + m[0].length), t0 = performance.now();
  const step = now => {
    if (node.__run !== run) return;
    const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
    node.nodeValue = k < 1 ? pre + fmt(target * e, dec) + post : txt;
    if (k < 1) requestAnimationFrame(step); else node.__run = 0;
  };
  node.nodeValue = pre + fmt(0, dec) + post; requestAnimationFrame(step);
}
function animateTransition() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const sec = $("view-transition");
  sec.classList.remove("tr-anim"); void sec.offsetWidth; sec.classList.add("tr-anim");
  [...sec.querySelectorAll(".tr-stats b, .ib-row b")].map(el => el.firstChild).filter(n => n && n.nodeType === 3 && /\d/.test(n.nodeValue)).forEach(n => countUp(n, 800));
}
let ovKey = null;
function animateOverview(force) {
  // Plays when the Overview opens and when the period or filters change; not on assumption edits.
  const key = `${per}|${fType}|${fHz}`;
  if (!force && key === ovKey) return;
  ovKey = key;
  if (view !== "overview" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const sec = $("view-overview");
  sec.classList.remove("ov-anim"); void sec.offsetWidth; sec.classList.add("ov-anim");
  const nodes = [...sec.querySelectorAll(".kpi .k-val, #dist-total, .toptable td.r b")].map(el => el.firstChild).filter(n => n && n.nodeType === 3 && /\d/.test(n.nodeValue));
  nodes.forEach(n => countUp(n));
}

/* ---------- top plants ---------- */
function renderTop(res) {
  const rows = shown().map(p => ({ p, v: valueOf(res.plants[p.plant_id]) })).sort((a, b) => b.v - a.v).slice(0, 5);
  $("toptable").querySelector("tbody").innerHTML = rows.map(({ p, v }) => {
    const lv = riskPill(res.plants[p.plant_id].total / p.revenue_fy2025_26_inr_cr);
    return `<tr data-id="${p.plant_id}" tabindex="0"><td>${SHORT[p.plant_id]}</td><td>${pill(lv)}</td><td class="r"><b>${fmt(v, 1)}</b><small> /yr</small></td></tr>`;
  }).join("");
  $("toptable").querySelectorAll("tbody tr").forEach(tr => {
    const go = () => { $("back-ov").hidden = false; select(tr.dataset.id, false); location.hash = "physical"; requestAnimationFrame(() => scrollTo({ top: 0, behavior: "auto" })); };
    tr.addEventListener("click", go);
    tr.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
  });
}

/* ---------- views: four toggles, routed on the URL hash ---------- */
const VIEWS = ["overview", "physical", "transition", "sources"];
const SECTION_VIEW = { plants: "physical", chain: "physical", detail: "physical", assumptions: "sources", method: "sources" };
let view = "overview";
function show(v, target) {
  view = v;
  VIEWS.forEach(x => { $("view-" + x).hidden = x !== v; });
  document.querySelectorAll(".seg [data-view]").forEach(b => { const on = b.dataset.view === v; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; });
  if (v !== "physical") $("back-ov").hidden = true;
  closeInfo(); renderNotices();
  $("period").hidden = v === "transition" || v === "sources";
  if (v === "physical") { renderTrend(); if (lmap) { lmap.invalidateSize(); fitMap(); } }
  if (v === "overview") animateOverview(true);
  if (v === "transition") animateTransition();
  if (target && $(target)) $(target).scrollIntoView({ block: "start" });
  else { const bar = document.querySelector(".viewbar"); if (scrollY > bar.offsetTop) bar.scrollIntoView({ block: "start" }); }
}
function route() {
  const h = location.hash.slice(1);
  if (VIEWS.includes(h)) show(h);
  else if (SECTION_VIEW[h]) show(SECTION_VIEW[h], h);
  else show("overview");
}

/* ---------- hot-day trend ---------- */
function renderTrend() {
  const ids = sel ? [sel] : shown().map(p => p.plant_id);
  $("trend-plant").textContent = sel ? SHORT[sel] : (fType === "all" ? "Average of all plants" : "Average of shown plants");
  $("trend-title").textContent = "Hot days ≥40°C";
  const years = []; for (let y = 2010; y <= 2047; y++) years.push(y);
  const avg = (src, y) => { const v = ids.map(id => HZ[id].heat_trend?.[src]?.[y]).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const obs = years.map(y => avg("observed", y)), mod = years.map(y => avg("model_median", y));
  const roll = (arr, i) => { const w = arr.slice(Math.max(0, i - 2), i + 3).filter(x => x != null); return w.length >= 3 ? w.reduce((a, b) => a + b, 0) / w.length : null; };
  const sm = mod.map((_, i) => mod[i] == null ? null : roll(mod, i));
  const cw = $("trend").clientWidth || 680, W = Math.max(340, Math.min(680, cw)), H = W < 500 ? 220 : 230, L0 = 34, R0 = 10, T0 = 34, B0 = 26;
  const ymax = Math.max(10, ...obs.filter(x => x != null), ...mod.filter(x => x != null));
  const yTop = Math.ceil(ymax / 20) * 20;
  const x = i => L0 + i * (W - L0 - R0) / (years.length - 1);
  const y = v => T0 + (1 - v / yTop) * (H - T0 - B0);
  const bw = (W - L0 - R0) / years.length * 0.55;
  const grid = [0, yTop / 2, yTop].map(v => `<line x1="${L0}" x2="${W - R0}" y1="${y(v)}" y2="${y(v)}" stroke="${C.grid}"/><text x="${L0 - 5}" y="${y(v) + 3}" text-anchor="end" font-size="11" fill="${C.ink3}">${v}</text>`).join("");
  const band = `<rect x="${x(years.indexOf(2033)) - 4}" y="${T0}" width="${x(years.indexOf(2047)) - x(years.indexOf(2033)) + 8}" height="${H - T0 - B0}" fill="${C.trendSoft}" rx="3"/>`;
  const bars = obs.map((v, i) => v == null ? "" : `<rect x="${x(i) - bw / 2}" y="${y(v)}" width="${bw}" height="${y(0) - y(v)}" fill="${C.obs}" rx="1"><title>${years[i]}: ${fmt(v, 0)} days observed</title></rect>`).join("");
  const mbars = mod.map((v, i) => v == null || years[i] < 2033 ? "" : `<rect x="${x(i) - bw / 2}" y="${y(v)}" width="${bw}" height="${y(0) - y(v)}" fill="${C.trendBar}" rx="1"><title>${years[i]}: ${fmt(v, 0)} days (model median)</title></rect>`).join("");
  const seg = (a, b) => { const pts = []; for (let i = 0; i < years.length; i++) if (years[i] >= a && years[i] <= b && sm[i] != null) pts.push(`${x(i)},${y(sm[i])}`); return pts.join(" "); };
  const i40 = years.indexOf(2040);
  const v40 = sm[i40];
  const f40m = ids.map(id => HZ[id].heat.days_ge_40.y2040.median).reduce((a, b) => a + b, 0) / ids.length;
  const lbl = `2040: ${fmt(f40m, 0)} days`, lw = lbl.length * 6.4 + 20, lx = Math.min(W - R0 - lw, Math.max(L0, x(i40) - lw / 2));
  const ticks = (W < 500 ? [2010, 2020, 2030, 2040] : [2010, 2015, 2020, 2025, 2030, 2035, 2040, 2045]).map(t => `<text x="${x(years.indexOf(t))}" y="${H - 6}" text-anchor="middle" font-size="11" fill="${C.ink3}">${t}</text>`).join("");
  $("trend").innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Hot days per year at or above 40°C. Grey bars are observed 2010 to 2024; red line is the median of four climate models, smoothed.">
    ${band}${grid}${bars}${mbars}
    <polyline points="${seg(2010, 2024)}" fill="none" stroke="${C.trend}" stroke-width="1.6" stroke-dasharray="3 3"/>
    <polyline points="${seg(2033, 2047)}" fill="none" stroke="${C.trend}" stroke-width="2"/>
    ${v40 != null ? `<line x1="${x(i40)}" x2="${x(i40)}" y1="${T0 - 4}" y2="${y(v40)}" stroke="${C.trend}" stroke-width="1" stroke-dasharray="2 3"/>
      <circle cx="${x(i40)}" cy="${y(v40)}" r="5" fill="${C.trend}" stroke="#fff" stroke-width="2"/>
      <g transform="translate(${lx},4)"><rect width="${lw}" height="24" rx="12" fill="${C.ink}"/><text x="${lw / 2}" y="16" text-anchor="middle" font-size="12" font-weight="600" fill="#fff">${lbl}</text></g>` : ""}
    ${ticks}
  </svg>`;
  const meanOf = (arr, a, b) => { const v = years.map((yy, i) => yy >= a && yy <= b ? arr[i] : null).filter(z => z != null); return v.length ? v.reduce((s, z) => s + z, 0) / v.length : null; };
  const today = meanOf(obs, 2010, 2024);
  const ids2040 = ids.map(id => HZ[id].heat.days_ge_40.y2040.median);
  const f40 = ids2040.reduce((a, b) => a + b, 0) / ids2040.length;
  const chg = today ? (f40 - today) / today * 100 : 0;
  $("trend-foot").innerHTML = `<span><i style="background:${C.obs}"></i>Observed (NASA POWER)</span><span><i style="background:${C.trend}"></i>Climate models, median</span><span>Today ${fmt(today, 0)} → 2040 ${fmt(f40, 0)} days <b>${chg >= 0 ? "+" : ""}${fmt(chg, 0)}%</b></span>`;
}

/* ---------- plant table + detail ---------- */
function renderTable(res, resT) {
  const tb = $("ptable").querySelector("tbody");
  const rows = PLANTS.slice().filter(typeOk).sort((a, b) => valueOf(res.plants[b.plant_id]) - valueOf(res.plants[a.plant_id]));
  tb.innerHTML = rows.map(p => {
    const h = HZ[p.plant_id], r = res.plants[p.plant_id];
    const c = k => `<td>${pill(level(h, k, per))}<span class="cell-val">${levelValue(h, k, per)}</span></td>`;
    return `<tr data-id="${p.plant_id}" tabindex="0" class="${sel === p.plant_id ? "sel" : ""}">
      <td><div class="pname">${SHORT[p.plant_id]}</div><div class="pmeta">${p.plant_id} · ${p.state} · ${p.plant_type === "Integrated" ? "Kiln" : "Grinding unit"}</div></td>
      ${c("heat")}${c("rain")}${c("water")}${c("cyclone")}
      <td>${r.rs.chain > 0 ? `${cr(r.rs.chain)}<span class="cell-val">via ${SHORT[DEPENDS[p.plant_id]]}</span>` : `<span class="muted">Own kiln</span>`}</td>
      <td class="r"><span class="money">${cr(r.total)}</span><span class="cell-val">${per === "y2040" ? `today ${cr(resT.plants[p.plant_id].total)}` : "per year"}</span></td></tr>`;
  }).join("");
  tb.querySelectorAll("tr").forEach(tr => {
    tr.addEventListener("click", () => select(tr.dataset.id, true));
    tr.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(tr.dataset.id, true); } });
  });
}
function renderDetail() {
  const el = $("detail");
  if (!sel) { el.innerHTML = ""; return; }
  const p = plantById(sel), h = HZ[sel];
  const t = computeAll("today").plants[sel], f = computeAll("y2040").plants[sel];
  const rng = (o, d = 0) => `${fmt(o.median, d)} <small>(${fmt(o.low, d)}–${fmt(o.high, d)})</small>`;
  const nm = n => n.name === "UNNAMED" ? "Unnamed" : n.name[0] + n.name.slice(1).toLowerCase();
  const notable = h.cyclone.notable.filter(n => n.max_wind_kt_within_100km >= 34).slice(0, 3).map(n => `${nm(n)} ${n.year} (${n.max_wind_kt_within_100km} kt)`).join(", ");
  const soft = k => ({ heat: "var(--coral-soft)", rain: "var(--mustard-soft)", water: "var(--teal-soft)", cyclone: "var(--plum-soft)" })[k];
  el.innerHTML = `<div class="card detail-card">
    <button type="button" class="link back-map" data-act="back-map"><svg><use href="#i-arrow"/></svg>Back to map</button>
    <div class="detail-head"><div><h3>${p.plant_name}</h3><p class="muted">${p.town}, ${p.state} · ${p.plant_type} · ${p.cement_capacity_mtpa} Mt a year capacity · water from ${p.water_source}${p.coastal === "Y" ? " · coastal" : ""}</p></div>
      <p class="muted small">FY26 revenue ₹${fmt(p.revenue_fy2025_26_inr_cr)} Cr · gross block ₹${fmt(p.asset_value_inr_cr)} Cr${DEPENDS[sel] ? ` · all clinker from ${SHORT[DEPENDS[sel]]}` : ""}</p></div>
    <div class="hz-grid">
      <div class="hz" style="background:${soft("heat")}"><h4 style="color:${HZ_COL.heat}"><svg><use href="#i-heat"/></svg><span style="color:var(--ink)">Extreme heat</span> <span class="tag data">Data</span></h4>
        <dl><dt>Days ≥40°C today</dt><dd>${fmt(h.heat.days_ge_40.today)}</dd><dt>Days ≥40°C 2040</dt><dd>${rng(h.heat.days_ge_40.y2040)}</dd>
        <dt>Days ≥45°C</dt><dd>${fmt(h.heat.days_ge_45.today, 1)} → ${fmt(h.heat.days_ge_45.y2040.median, 1)}</dd><dt>Daily high change</dt><dd>+${fmt(h.heat.mean_tmax_change_c.median, 1)}°C</dd></dl>
        <span class="src">NASA POWER 2010–24 · 4 CMIP6 models (range)</span></div>
      <div class="hz" style="background:${soft("rain")}"><h4 style="color:${HZ_COL.rain}"><svg><use href="#i-rain"/></svg><span style="color:var(--ink)">Heavy rain</span> <span class="tag data">Data</span></h4>
        <dl><dt>Days ≥64.5 mm today</dt><dd>${fmt(h.rain.heavy_days.today, 1)}</dd><dt>Days ≥64.5 mm 2040</dt><dd>${rng(h.rain.heavy_days.y2040, 1)}</dd>
        <dt>Wettest day, mm</dt><dd>${fmt(h.rain.wettest_day_mm.today)} → ${fmt(h.rain.wettest_day_mm.y2040.median)}</dd><dt>River flood risk</dt><dd>${h.water.riverine_flood.split(" (")[0]}</dd></dl>
        <span class="src">IMD heavy-rain threshold · WRI Aqueduct 3.0</span></div>
      <div class="hz" style="background:${soft("water")}"><h4 style="color:${HZ_COL.water}"><svg><use href="#i-water"/></svg><span style="color:var(--ink)">Water stress</span> <span class="tag data">Data</span></h4>
        <dl><dt>Today</dt><dd>${h.water.label_today} <small>${fmt(h.water.ratio_today * 100)}%</small></dd><dt>2040</dt><dd>${h.water.label_2040} <small>${fmt(h.water.ratio_2040 * 100)}%</small></dd>
        <dt>Drought risk</dt><dd>${h.water.drought_risk === "-9999" ? "No data" : h.water.drought_risk.split(" (")[0]}</dd><dt>Groundwater trend</dt><dd>${h.water.groundwater_decline.split(" (")[0]}</dd></dl>
        <span class="src">% = withdrawals ÷ renewable supply · WRI Aqueduct</span></div>
      <div class="hz" style="background:${soft("cyclone")}"><h4 style="color:${HZ_COL.cyclone}"><svg><use href="#i-cyclone"/></svg><span style="color:var(--ink)">Cyclone</span> <span class="tag data">Data</span></h4>
        <dl><dt>Storms within 100 km</dt><dd>${h.cyclone.cyclonic_storms_within_100km}</dd><dt>Very severe (≥64 kt)</dt><dd>${h.cyclone.severe_within_100km}</dd><dt>Chance in a year</dt><dd>${pct(h.cyclone.annual_prob_cs * 100)}</dd></dl>
        <span class="src">${notable ? notable + " · " : ""}NOAA IBTrACS 1981–2024</span></div>
    </div>
    <div class="scroll-x"><table class="breakdown">
      <thead><tr><th>Revenue at risk per year <span class="tag est">Estimate</span></th><th class="r">Today, ₹ Cr</th><th class="r">2040, ₹ Cr</th><th>How it is worked out</th></tr></thead>
      <tbody>
        <tr><td><span class="swatch" style="background:${HZ_COL.heat}"></span>Extreme heat</td><td class="r">${fmt(t.rs.heat, 1)}</td><td class="r">${fmt(f.rs.heat, 1)}</td><td class="how">${fmt(f.d40)} days ≥40°C × ${A.heat40}% + ${fmt(f.d45, 1)} days ≥45°C × ${A.heat45}% of a day's revenue (₹${fmt(f.daily, 1)} Cr)</td></tr>
        <tr><td><span class="swatch" style="background:${HZ_COL.rain}"></span>Heavy rain</td><td class="r">${fmt(t.rs.rain, 1)}</td><td class="r">${fmt(f.rs.rain, 1)}</td><td class="how">${fmt(f.heavy, 1)} heavy-rain days × ${p.plant_type === "Integrated" ? A.rainKiln : A.rainGU}% of a day</td></tr>
        <tr><td><span class="swatch" style="background:${HZ_COL.water}"></span>Water stress</td><td class="r">${fmt(t.rs.water, 1)}</td><td class="r">${fmt(f.rs.water, 1)}</td><td class="how">${fmt(f.waterDays, 1)} curtailment days a year in 2040</td></tr>
        <tr><td><span class="swatch" style="background:${HZ_COL.cyclone}"></span>Cyclone</td><td class="r">${fmt(t.rs.cyclone, 1)}</td><td class="r">${fmt(f.rs.cyclone, 1)}</td><td class="how">${fmt(f.cycDays, 2)} expected downtime days a year</td></tr>
        <tr><td><span class="swatch" style="background:${HZ_COL.chain}"></span>Clinker chain</td><td class="r">${fmt(t.rs.chain, 1)}</td><td class="r">${fmt(f.rs.chain, 1)}</td><td class="how">${DEPENDS[sel] ? `${A.pass}% of ${SHORT[DEPENDS[sel]]}'s downtime days` : "Has its own kiln"}</td></tr>
      </tbody>
      <tfoot><tr><td>Total</td><td class="r">${fmt(t.total, 1)}</td><td class="r">${fmt(f.total, 1)}</td><td class="how">Expected cyclone damage to assets in 2040: ${cr(f.damage)} a year</td></tr></tfoot>
    </table></div></div>`;
}

/* ---------- chain ---------- */
function renderChain() {
  const node = (x, y, id, kiln) => {
    const p = plantById(id);
    return `<g><rect x="${x}" y="${y}" width="176" height="60" rx="12" fill="${kiln ? C.kiln : "#fff"}" stroke="${kiln ? C.kiln : C.nodeLine}"/>
      <text x="${x + 14}" y="${y + 25}" fill="${kiln ? "#fff" : C.ink}" font-family="${C.font}" font-weight="600" font-size="13">${SHORT[id]} · ${id}</text>
      <text x="${x + 14}" y="${y + 44}" fill="${kiln ? C.kilnSub : C.ink3}" font-family="${C.font}" font-size="11.5">${kiln ? `Kiln · ${fmt(p.clinker_produced_fy2025_26_mt, 2)} Mt clinker` : `Grinding · ₹${fmt(p.revenue_fy2025_26_inr_cr)} Cr revenue`}</text></g>`;
  };
  const edge = (x1, y1, x2, y2, label) => `<path d="M${x1} ${y1} C ${x1 + 80} ${y1}, ${x2 - 80} ${y2}, ${x2} ${y2}" fill="none" stroke="${C.trend}" stroke-width="1.6" stroke-dasharray="4 4"/>
    <text x="${x2 - 10}" y="${y2 > y1 ? y2 + 18 : y2 - 10}" text-anchor="end" fill="${C.ink2}" font-family="${C.font}" font-size="11" stroke="#fff" stroke-width="4" paint-order="stroke">${label}</text>`;
  $("chain-diagram").innerHTML = `<div class="card-head"><h2>Who supplies whom</h2><span class="tag data">Data</span></div>
  <svg viewBox="0 0 600 290" role="img" aria-label="Chittorgarh ships 1.12 Mt of clinker a year to Mundra by rail. Baloda Bazar ships 0.68 Mt to Paradip and 0.60 Mt to Durgapur.">
    <text x="20" y="18" fill="${C.ink3}" font-family="${C.font}" font-size="10.5" letter-spacing="1">KILN PLANTS</text>
    <text x="404" y="18" fill="${C.ink3}" font-family="${C.font}" font-size="10.5" letter-spacing="1">GRINDING UNITS</text>
    ${edge(196, 66, 404, 66, "1.12 Mt/yr by rail")}${edge(196, 206, 404, 166, "0.68 Mt/yr")}${edge(196, 206, 404, 256, "0.60 Mt/yr")}
    ${node(20, 36, "P01", true)}${node(20, 176, "P06", true)}${node(404, 36, "P07")}${node(404, 136, "P08")}${node(404, 226, "P09")}
  </svg>`;
}
/* ---------- transition risk ---------- */
const KILN_COL = { P01: "#e8845a", P06: "#1e2b56", P02: "#3a9fd0", P03: "#0f766e", P04: "#3aa57a", P05: "#d9a62e", GU: "#c7d0e0" };
function kilnIntensity(p) {
  // all cement made from this kiln's clinker: its own output plus its share of each grinding unit it supplies
  // each grinding unit gets all its clinker from one kiln, so all its cement counts
  const shipped = Object.entries(DEPENDS).filter(([, k]) => k === p.plant_id)
    .reduce((a, [g]) => a + plantById(g).cement_output_fy2025_26_mt, 0);
  return p.scope1_co2_fy2025_26_kt / 1000 / (p.cement_output_fy2025_26_mt + shipped);
}
function renderTransition() {
  const kilns = PLANTS.filter(p => p.plant_type === "Integrated").map(p => ({ p, v: kilnIntensity(p), kt: p.scope1_co2_fy2025_26_kt })).sort((a, b) => b.v - a.v);
  const gus = PLANTS.filter(p => p.plant_type !== "Integrated");
  const totKt = PLANTS.reduce((a, p) => a + p.scope1_co2_fy2025_26_kt, 0);
  const totCement = PLANTS.reduce((a, p) => a + p.cement_output_fy2025_26_mt, 0);
  const groupI = totKt / 1000 / totCement;
  const top = kilns[0], low = kilns[kilns.length - 1];
  $("tr-stats").innerHTML = [
    [`${fmt(totKt / 1000, 1)} Mt`, "Scope 1 CO₂, FY26"],
    [`${fmt(groupI, 2)} t`, "CO₂ per tonne of cement, group"],
    [`${fmt(top.v, 2)} t`, `Highest kiln: ${SHORT[top.p.plant_id]}`],
    [`${fmt((top.v - low.v) / low.v * 100, 0)}%`, `Gap to the cleanest kiln, ${SHORT[low.p.plant_id]}`],
  ].map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join("");

  // horizontal bars: intensity by kiln, with the group line (HTML, so text stays readable on phones)
  const lo = 0.5, hi = Math.ceil(top.v * 20) / 20 + 0.02, P = v => (v - lo) / (hi - lo) * 100;
  $("tr-bars").innerHTML = `<div class="ib" role="img" aria-label="Emission intensity by kiln, tonnes of CO2 per tonne of cement: ${kilns.map(k => `${SHORT[k.p.plant_id]} ${fmt(k.v, 2)}`).join(", ")}. Group ${fmt(groupI, 2)}.">
    ${kilns.map(k => `<div class="ib-row"><span>${SHORT[k.p.plant_id]}</span><div class="ib-track"><i style="width:${P(k.v)}%;background:${k.v > groupI ? "#0f766e" : "#9fd2c8"}"></i><em style="left:${P(groupI)}%"></em></div><b>${fmt(k.v, 3)}</b></div>`).join("")}
    <div class="ib-row ib-axis"><span></span><div class="ib-track bare"><small style="left:0">${lo.toFixed(2)}</small><small class="grp" style="left:${P(groupI)}%">Group ${fmt(groupI, 2)}</small></div><b></b></div></div>`;

}
/* ---------- assumptions + static ---------- */
function renderAssumptions(focusKey) {
  const tb = $("atable").querySelector("tbody");
  const dec = st => (String(st).split(".")[1] || "").length;
  tb.innerHTML = ASSUMPTIONS.map(a => a.group ? `<tr class="group-row"><td colspan="3">${a.group}</td></tr>`
    : `<tr><td><label for="a-${a.key}">${a.label}</label></td>
        <td><div class="num-field">
            <div class="num ${A[a.key] !== a.def ? "changed" : ""}">
              <button type="button" class="num-btn" data-key="${a.key}" data-d="-1" aria-label="Decrease ${a.label}">−</button>
              <input id="a-${a.key}" type="number" inputmode="decimal" step="${a.step}" min="0" value="${A[a.key]}">
              <button type="button" class="num-btn" data-key="${a.key}" data-d="1" aria-label="Increase ${a.label}">+</button>
            </div>
            <span class="unit">${a.unit}</span>
          </div>
          ${A[a.key] !== a.def ? `<button type="button" class="def" data-key="${a.key}">Default ${a.def} · reset</button>` : ""}</td>
        <td class="why">${a.why}</td></tr>`).join("");
  const commit = (key, v) => {
    const a = ASSUMPTIONS.find(x => x.key === key);
    if (!Number.isFinite(v) || v < 0 || (key === "opDays" && (v < 1 || v > 366))) { $("a-" + key).value = A[key]; $("assume-status").textContent = key === "opDays" ? "Enter a number of days from 1 to 366." : "Enter a number of 0 or more."; return; }
    if (a.unit.startsWith("%") && a.unit !== "% of gross block" && v > 100) { $("a-" + key).value = A[key]; $("assume-status").textContent = "Enter a percentage from 0 to 100."; return; }
    A[key] = +v.toFixed(dec(a.step)); saveAssumptions(); refreshAll(); renderAssumptions(key);
    $("assume-status").textContent = `Updated. All figures now use ${A[key]} for “${a.label[0].toLowerCase() + a.label.slice(1)}”.`;
  };
  tb.querySelectorAll("input").forEach(inp => inp.addEventListener("change", () => commit(inp.id.slice(2), parseFloat(inp.value))));
  tb.querySelectorAll(".num-btn").forEach(btn => btn.addEventListener("click", () => {
    const a = ASSUMPTIONS.find(x => x.key === btn.dataset.key);
    commit(a.key, Math.max(0, A[a.key] + a.step * +btn.dataset.d));
  }));
  tb.querySelectorAll(".def").forEach(btn => btn.addEventListener("click", () => {
    const a = ASSUMPTIONS.find(x => x.key === btn.dataset.key); commit(a.key, a.def);
  }));
  if (focusKey && document.activeElement === document.body) { const el = tb.querySelector(`.num-btn[data-key="${focusKey}"]`); if (el) el.focus({ preventScroll: true }); }
}
function renderStatic() {
  const src = [
    ["Plant data", "Nimbus plant file: location, capacity, FY26 output, clinker flows, revenue and gross block for 9 plants."],
    ["Heat and rain today", "NASA POWER daily point data, 2010–2024, at each plant's coordinates."],
    ["Heat and rain in 2040", "Open-Meteo Climate API, 4 CMIP6 HighResMIP models (EC-Earth3P-HR, MPI-ESM1-2-XR, MRI-AGCM3-2-S, CMCC-CM2-VHR4). Each model's change from 2010–24 to 2033–47 is applied to the observed days, which removes the model's own bias. The headline uses the median model; ranges show the lowest and highest. These are high-emissions (SSP5-8.5) runs, a prudent upper case."],
    ["Water stress", "WRI Aqueduct 3.0 baseline water stress for each plant's river basin. The 2040 value applies the basin's Aqueduct 2.1 change (business-as-usual: SSP2 with RCP8.5, the closest Aqueduct case to the high-emissions runs used for heat and rain)."],
    ["Cyclones", "NOAA IBTrACS v04r01, North Indian basin: every storm whose track came within 100 km of a plant, 1981–2024."],
    ["Rupees", "Revenue at risk = days of lost output × FY26 revenue per operating day, using the assumptions below. Revenue is held at FY26 levels so today and 2040 compare directly."],
  ];
  $("sources").innerHTML = src.map(([k, v], i) => `<div class="src"><dt><span class="src-n">${String(i + 1).padStart(2, "0")}</span>${k}</dt><dd>${v}</dd></div>`).join("");
  $("cut-list").innerHTML = ["Market-wide effects: demand, coal and power prices, insurance premiums.", "Engineering detail on each asset, which needs site surveys.", "Several emissions pathways side by side.", "Year-by-year rupee paths and tail-risk distributions."].map(t => `<li>${t}</li>`).join("");
}

/* ---------- selection + refresh ---------- */
function select(id, scrollToDetail) {
  sel = id; refreshAll();
  if (scrollToDetail && view !== "physical") show("physical");
  if (scrollToDetail) $("detail").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" });
}
function refreshAll() {
  const res = computeAll(per), resT = computeAll("today");
  renderSub(); renderKpis(res, resT); renderMap(res); renderPlantCard(res, resT); renderDist(res); renderTop(res); renderTrend();
  renderTable(res, resT); renderDetail(); renderNotices(); animateOverview(false);
}

async function init() {
  readTheme();
  await loadData();
  const res = computeAll(per);
  sel = PLANTS.slice().sort((a, b) => res.plants[b.plant_id].total - res.plants[a.plant_id].total)[0].plant_id;
  renderStatic(); renderLegend(); renderChain(); renderTransition(); renderAssumptions(); refreshAll();
  $("f-period").addEventListener("change", e => { per = e.target.value; refreshAll(); });
  document.querySelectorAll("#period [data-per]").forEach(t => t.addEventListener("click", () => {
    document.querySelectorAll("#period [data-per]").forEach(o => { o.classList.toggle("on", o === t); o.setAttribute("aria-pressed", o === t); });
    per = t.dataset.per; $("f-period").value = per; refreshAll();
  }));
  $("f-hz").addEventListener("change", e => { fHz = e.target.value; refreshAll(); });
  $("f-type").addEventListener("change", e => { fType = e.target.value; if (sel && !typeOk(plantById(sel))) sel = null; refreshAll(); });
  $("plant-card").addEventListener("click", e => { const a = e.target.closest("[data-open]"); if (a) { e.preventDefault(); select(a.dataset.open, true); } });
  $("reset").addEventListener("click", () => { ASSUMPTIONS.forEach(a => { if (a.key) A[a.key] = a.def; }); saveAssumptions(); renderAssumptions(); refreshAll(); $("assume-status").textContent = "All assumptions are back to their defaults."; });
  document.querySelectorAll(".seg [data-view]").forEach(b => b.addEventListener("click", () => {
    if (location.hash.slice(1) === b.dataset.view) show(b.dataset.view); else location.hash = b.dataset.view;
  }));
  window.addEventListener("hashchange", route);
  fillInfo();
  $("copy-sum").addEventListener("click", copySummary);
  // arrow keys move between the view tabs (WAI-ARIA tabs pattern)
  document.querySelector(".seg[role=tablist]").addEventListener("keydown", e => {
    const tabs = [...document.querySelectorAll(".seg [data-view]")], i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    const j = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i - 1 + tabs.length) % tabs.length, Home: 0, End: tabs.length - 1 }[e.key];
    if (j === undefined) return;
    e.preventDefault(); tabs[j].focus(); location.hash = tabs[j].dataset.view;
  });
  // one delegated handler for help popovers, source links, notices and back links
  document.addEventListener("click", e => {
    const ib = e.target.closest(".info-btn");
    if (ib) { const open = ib.getAttribute("aria-expanded") !== "true"; closeInfo(ib); ib.setAttribute("aria-expanded", open); $(ib.getAttribute("aria-controls")).hidden = !open; e.stopPropagation(); return; }
    const sl = e.target.closest("[data-src]");
    if (sl) { e.preventDefault(); closeInfo(); goSource(sl.dataset.src); return; }
    if (!e.target.closest(".info-pop")) closeInfo();
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (act === "clear-filters") { fType = "all"; fHz = "all"; $("f-type").value = "all"; $("f-hz").value = "all"; refreshAll(); }
    if (act === "reset-assumptions") $("reset").click();
    if (act === "back-map") document.querySelector(".row-map").scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    if (e.target.closest('#view-overview a[href="#physical"]')) $("back-ov").hidden = false;
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeInfo(); });
  window.addEventListener("resize", () => { clearTimeout(renderTrend.t); renderTrend.t = setTimeout(() => { if (view === "physical") renderTrend(); }, 200); });
  route();
}
init().catch(err => { $("sub").textContent = "The data could not load. Refresh the page to try again."; console.error(err); });
