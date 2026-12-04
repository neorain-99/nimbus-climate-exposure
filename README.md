# Nimbus climate exposure v1

A prototype that answers one board question for Nimbus Cement's Head of Sustainability: *what is our business exposure to climate events today and by 2040?* v1 prices **physical risk** at the 9 plants as rupees of revenue at risk a year, with every number traced to a source or a stated assumption.

- **Live prototype:** https://nimbus-climate-exposure.vercel.app
- **Code:** https://github.com/neorain-99/nimbus-climate-exposure
- **Build ticket:** https://nimbus-climate-exposure.vercel.app/ticket (source: `deliverables/ticket.md`)
- **Process note:** https://nimbus-climate-exposure.vercel.app/note (source: `deliverables/process-note.md`)

Nimbus Cement and its plant file are fictional (from the assessment). The climate and hazard data are real.

## What is where

| Path | What it is |
|---|---|
| `data/nimbus_cement_plants.csv` | The plant file: 9 plants, coordinates, output, revenue, gross block, water source, clinker flows |
| `scripts/` | Python data pipeline that writes `site/data/hazards.json`, plus `build_docs.py` for the two documents |
| `data/raw/` | Cached API responses, so the pipeline can be re-run offline |
| `site/` | The static site (no build step), deployed to Vercel |
| `site/model.js` | Every rupee formula, the editable `ASSUMPTIONS` with the reason for each default, and the hazard level rules |
| `site/dashboard/` | Page logic (`app.js`) and styles |
| `deliverables/` | Markdown sources of the ticket and the process note |

## Run it

The site is plain HTML, CSS and JavaScript. Serve the `site/` folder with any static server:

```bash
python3 -m http.server 4331 --directory site
```

Then open http://localhost:4331.

## Rebuild the hazard data

```bash
python3 scripts/fetch_aqueduct.py .   # WRI Aqueduct water stress, via Resource Watch Carto
python3 scripts/cyclones.py .         # needs data/raw/ibtracs/ibtracs.NI.csv from NOAA IBTrACS v04r01
python3 scripts/fetch_climate.py .    # NASA POWER and Open-Meteo Climate API (slow: rate-limited)
python3 scripts/build_hazards.py .    # writes site/data/hazards.json
```

The IBTrACS file (27 MB) is not committed. Download `ibtracs.NI.list.v04r01.csv` from NOAA and save it as `data/raw/ibtracs/ibtracs.NI.csv`.

## Rebuild the documents

```bash
python3 scripts/build_docs.py .
```

This renders `deliverables/*.md` into `site/ticket.html` and `site/note.html`, each sized to one A4 page.
