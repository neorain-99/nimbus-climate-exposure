# Process note · Nimbus climate exposure v1

## The call I made

Meera's question is about *exposure*, and three audiences ask it: the board, the auditor and investors. They need one defensible number, the plants behind it, and the trail to its sources. I built v1 as a **physical-risk exposure statement in rupees**, for 9 plants, today and 2040. Transition risk is the next release, not v1. Physical risk is where the plant file (coordinates, water sources, coastal flags, clinker flows) and open data give real, plant-specific answers. Rupees are what none of Nimbus's listed peers disclose today. The prototype splits into four views (Overview, Physical risk, Transition risk, Sources).

## What I researched

- **Peer disclosures.** Shree Cement's climate-risk report rates heat, water stress and urban flooding from Very Low to Very High under three SSPs. UltraTech's TCFD report calls the financial impact of extreme weather so far "negligible". ACC says no site faces physical risk now. **None put a ₹ figure on it.** That gap is v1's reason to exist.
- **Commercial tools.** XDI and Jupiter (public pages only) score assets for portfolios of thousands, not one Head of Sustainability with nine plants and a board pack.
- **Plant file.** The finding that shaped the product: **Mundra, Paradip and Durgapur have no kiln.** All their clinker comes from Chittorgarh or Baloda Bazar, so {{DEP_PCT}} of revenue depends on two kilns. A per-plant view hides this, so v1 traces the clinker chain and counts the knock-on loss at each grinding unit.
- **Calibration.** Real events set the defaults: Mundra port lost about 6 days to Cyclone Biparjoy (2023); Paradip was shut about 5 days for Fani (2019) and 2 for Dana (2024); ILO put India's 1995 heat loss at 4.3% of working hours (5.8% by 2030); in 2016, 18 Indian thermal power plants shut for water shortage.

## Assumptions (all editable on the Sources view)

- "Today" is observed climate for 2010–24, and "2040" is 2033–47.
- 2040 uses high-emissions (SSP5-8.5) model runs as a prudent upper case, with the model range shown. Water stress uses Aqueduct's nearest case, business-as-usual (SSP2, RCP8.5).
- Revenue is held at FY26 levels, over 330 operating days a year.
- Loss rates per hot day, heavy-rain day, curtailment day and storm are placeholders, set from public precedent, until Nimbus's own downtime and claims logs replace them.
- The plant file is accurate. Each grinding unit draws 100% of its clinker from one kiln.

## What I cut, and why

- **Transition risk.** India's Carbon Credit Trading Scheme (CCTS) cement targets were notified in Oct 2025 against an FY24 baseline, but no credit price is settled yet. Pricing that gap honestly needs plant baselines Nimbus has not given us. The Transition risk view shows each kiln's FY26 intensity and the next release, with no carbon cost from an invented price.
- **Kiln outage what-if.** Beyond the board's question; the chain diagram makes the point.
- **Several scenarios.** One prudent pathway with a model range is easier for a board to absorb.
- **Riverine flood as a separate ₹ line.** Free flood maps are too coarse at plant scale; heavy-rain days stand in.
- **Year-by-year curves, tail distributions, logins and uploads.** None of these answer the board's question better in v1.

## Results (default assumptions)

About **₹158 Cr a year** of revenue is exposed today (1.6% of FY26 revenue), rising to about **₹170 Cr by 2040** (model range ₹157 to ₹200 Cr). Water stress is 58% of the 2040 figure and is also the least certain line. Chittorgarh (₹49 Cr) and Satna (₹38 Cr) carry half of it. The clinker chain adds ₹19 Cr a year at the three grinding units. The biggest mover is Chandrapur, which roughly doubles (₹8 Cr to ₹16 Cr) as heavy-rain days more than double and its basin moves to medium-to-high water stress.

## How I used AI

- **Research:** Claude Code (Claude Opus) ran a sub-agent over peer reports, cyclone shutdowns, heat advisories and CCTS. I asked it to flag anything it could not open, and it flagged four items.
- **Build and writing:** it wrote the Python data scripts and the site's HTML, CSS and JS, and drafted both docs, which I edited.

The judgment calls were mine: which half of climate risk, the clinker chain as the key insight, rupees over ratings, which defaults to trust.

## Where the AI was wrong

- **Raw model output.** The first plan read daily temperatures straight from the climate models and counted days above 40°C. A test call for Chittorgarh on 1 Jan 1995 gave 25.3°C from EC-Earth and 18.9°C from MRI: two models, the same day, 6°C apart. Counting threshold days from raw model output would have made the 2040 heat numbers depend on which model we chose. We switched to the delta method: observed days, shifted by each model's own change. That rule is now in the ticket.
- **API budget.** The AI assumed a 20-year, 7-model pull would fit Open-Meteo's free tier. It returned HTTP 429 on the first request. I cut to 4 models over 15-year windows and logged the trade-off in the ticket as an open question.
