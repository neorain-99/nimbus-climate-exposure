# TICKET · Build v1: Physical climate exposure for Nimbus Cement

**Prototype** {{PROTOTYPE_URL}} · **Repo** {{REPO_URL}}. `/model.js` there holds every formula, the hazard level rules and the `ASSUMPTIONS` defaults; `/data/hazards.json` is the expected pipeline output. **Input:** `nimbus_cement_plants.csv`: `plant_type`, `revenue_fy2025_26_inr_cr`, `asset_value_inr_cr` (gross block), `water_source`, coordinates. Clinker supply is only in `notes` (P01 feeds P07; P06 feeds P08, P09): add a `clinker_from` column.

**Goal.** Meera Iyer (Head of Sustainability) must answer the board, auditor and investors: *“What is our business exposure to climate events today and by 2040?”* v1 gives the answer for **physical risk** at the 9 plants as **₹ revenue at risk per year** and **₹ expected asset damage per year**. **Out of scope:** transition risk (the next ticket), several scenarios, year-by-year paths, logins and plant-file uploads.

## 1. Data pipeline (Python batch job writing `hazards.json`; never call these APIs on page load)
| Hazard | Source | Rule |
|---|---|---|
| Heat, rain today | NASA POWER daily point API, `T2M_MAX` and `PRECTOTCORR`, 2010–24 | Days a year with Tmax ≥40°C and ≥45°C, and with ≥64.5 mm of rain (IMD “heavy”). Mean wettest day. |
| Heat, rain 2040 | Open-Meteo Climate API, 2010–24 vs 2033–47, models EC_Earth3P_HR, MPI_ESM1_2_XR, MRI_AGCM3_2_S, CMCC_CM2_VHR4 | **Delta method:** add each model's monthly change in Tmax to the observed days, and scale rain by each model's wettest-day ratio. Keep median, min and max. **Never use raw model values**: models differ by up to 6°C on one day. |
| Water stress | WRI Aqueduct 3.0 `bws_raw`, via Resource Watch Carto SQL point-in-polygon | 2040 = baseline × Aqueduct 2.1 business-as-usual, SSP2 RCP8.5 (`ws4028tr` / `wsbs00tr`), binned at 10/20/40/80%. |
| Cyclone | NOAA IBTrACS v04r01, North Indian basin, 1981–2024 | Tracks within 100 km, peak wind inside it. ≥34 kt cyclonic, ≥64 kt very severe. ÷ 44 years. |

Cache raw responses; store source and retrieval date with every value. Space Open-Meteo calls ~70 s apart (free tier).

## 2. Calculation (client-side, so changed assumptions recalculate live)
Every assumption given in % is divided by 100. `d` = FY26 revenue / `opDays`. Per plant, per year:
- **Heat ₹** = `d × (D40×heat40 + D45×heat45)`; D40, D45 = days ≥40°C, ≥45°C.
- **Rain days** = heavy-rain days × `rainKiln` (`rainGU` for a grinding unit).
- **Water days** = days for the Aqueduct category (`wLow` up to Low to medium, then `wMed`, `wHigh`, `wExt`) × source factor (`wDesal` if desalinated, `wReservoir` if reservoir, else 1) × `wGU` for a grinding unit.
- **Cyclone days** = `Pcs×csDays + Psev×m×(sevDays−csDays)`. Pcs and Psev are the yearly odds of a ≥34 kt and a ≥64 kt storm; `m` = `sev2040` for 2040, 1 for today. **Damage ₹** = `Psev×m×sevDamage×gross block`.
- Rain, water and cyclone ₹ = days × `d`. **Chain ₹** (grinding unit only) = its kiln's rain + water + cyclone days × `d` of the grinding unit × `pass`.
- **Total** = heat + rain + water + cyclone + chain. **2040 range:** run the whole model on the model minimum, median and maximum. **Level:** total ÷ plant revenue: Low under 2.5%, Moderate from 2.5%, High from 5% (a common materiality threshold). **Primary risk** = largest hazard ₹. **Stable** = 2040 within 2% of today.

<div class="cols">

## 3. Screens
The prototype is the layout spec: four views with their own links (`#overview`, `#physical`, `#transition`, `#sources`); a Today/2040 toggle on the first two. **Must have:** a one-sentence answer on Overview; the top 5 plants by total ₹; a drill-down from each plant to its sources; plant-type and hazard filters on Physical risk only; a hot-days chart (days ≥40°C a year, observed and model median); a **Data** or **Estimate** tag on every number; (i) notes linking headline figures to sources; a banner when filters or edits change the figures; assumptions saved per browser, with a reset; **Copy summary** as plain text. Transition risk shows each kiln's FY26 intensity and no ₹.

## Acceptance criteria
The pipeline matches `hazards.json` to within 1% for every plant. With default assumptions the totals match the prototype: ₹158 Cr today and ₹170 Cr in 2040 (range ₹157 to ₹200 Cr). Every ₹ figure updates within 200 ms of an assumption changing. No ₹ figure without an Estimate tag; no hazard value without a source. The 2040 headline shows the model range. Filtered or edited figures always show the banner. Every view opens from its link. Works at 375 px and by keyboard.

## Build order
(1) Pipeline, checked against `hazards.json`. (2) Calculation module, unit-tested against the totals above, chain included. (3) View toggle and Overview. (4) Plant table and drill-down. (5) Sources with assumptions. (6) Transition view. (7) Map last: the table carries the same information.

## Edge cases
- **No data:** Aqueduct `-9999` (Mundra drought) shows “No data”, never a number. NASA POWER `-999`: drop that day.
- **Coastal plants** outside every basin polygon: snap to the nearest within 5 km, else show “No data” and say why in the drill-down.
- **Gridded rain** (0.5°) understates local extremes: label the counts conservative.
- **Mundra's desalinated water** still needs power, so `wDesal` stays above 0.
- **Clinker:** `clinker_from` must allow two kilns per grinding unit.
- **Inputs:** reject operating days outside 1 to 366 and any % above 100.

## Open questions (none blocks v1; each answer only changes a default)
(1) Pay for a commercial feed with 7+ models? (2) Can Nimbus share downtime, water and insurance-claim logs? (3) Does the auditor want SSP2-4.5 too? (4) Hold revenue at FY26 or grow it? (5) Is about 10 days of clinker stock right?

</div>
