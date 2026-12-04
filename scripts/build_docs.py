"""Render deliverables/*.md into one-page A4 HTML documents in site/ (ticket.html, note.html).
Supports the small markdown subset the two documents use: headings, paragraphs, bullet and numbered lists,
pipe tables, **bold**, *italic*, `code`, [links](url). Placeholders {{KEY}} are filled from site/data/summary.json."""
import html, json, os, re, sys

root = sys.argv[1]
summary_path = f"{root}/site/data/summary.json"
fills = json.load(open(summary_path)) if os.path.exists(summary_path) else {}


def inline(t):
    t = html.escape(t, quote=False)
    t = re.sub(r"`([^`]+)`", r"<code>\1</code>", t)
    t = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", t)
    t = re.sub(r"(?<![*\w])\*([^*]+)\*(?![*\w])", r"<em>\1</em>", t)
    t = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<a href="\2">\1</a>', t)
    return t


def render(md):
    for k, v in fills.items():
        md = md.replace("{{" + k + "}}", str(v))
    out, lines, i = [], md.split("\n"), 0
    while i < len(lines):
        ln = lines[i]
        if not ln.strip():
            i += 1; continue
        if ln.strip() in ("<div class=\"cols\">", "</div>"):
            out.append(ln.strip()); i += 1; continue
        if ln.startswith("#"):
            lvl = len(ln) - len(ln.lstrip("#"))
            out.append(f"<h{lvl}>{inline(ln[lvl:].strip())}</h{lvl}>"); i += 1; continue
        if ln.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].startswith("|"):
                cells = [c.strip() for c in lines[i].strip().strip("|").split("|")]
                if not all(re.fullmatch(r":?-{3,}:?", c) for c in cells):
                    rows.append(cells)
                i += 1
            head, body = rows[0], rows[1:]
            out.append("<table><thead><tr>" + "".join(f"<th>{inline(c)}</th>" for c in head) + "</tr></thead><tbody>" +
                       "".join("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>" for r in body) + "</tbody></table>")
            continue
        m = re.match(r"^(\s*)([-*]|\d+\.)\s+", ln)
        if m:
            tag = "ol" if m.group(2)[0].isdigit() else "ul"
            items = []
            while i < len(lines) and re.match(r"^\s*([-*]|\d+\.)\s+", lines[i]):
                items.append(re.sub(r"^\s*([-*]|\d+\.)\s+", "", lines[i])); i += 1
            out.append(f"<{tag}>" + "".join(f"<li>{inline(x)}</li>" for x in items) + f"</{tag}>")
            continue
        para = []
        while i < len(lines) and lines[i].strip() and not re.match(r"^(#|\||\s*([-*]|\d+\.)\s)", lines[i]):
            para.append(lines[i].strip()); i += 1
        out.append(f"<p>{inline(' '.join(para))}</p>")
    return "\n".join(out)


CSS = """
:root { --ink:#1e2b56; --ink-2:#3a4660; --rule:#e3e7ed; --accent:#0f766e; --navy:#1e2b56; --bg:#ffffff; --paper:#f4f6f9; }
* { box-sizing: border-box; }
body { margin:0; background: var(--paper); color: var(--ink); font: 8.8pt/1.36 "Albert Sans", "Helvetica Neue", system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
.page { width: 210mm; min-height: 297mm; margin: 16px auto; background: var(--bg); padding: 12mm 13mm; box-shadow: 0 1px 2px rgba(17,24,39,.05), 0 8px 24px rgba(17,24,39,.06); border-radius: 6px; }
@media (max-width: 820px) { .page { width: auto; min-height: 0; margin: 0; padding: 20px max(16px, env(safe-area-inset-left, 0px)); box-shadow: none; border-radius: 0; } body { font-size: 15px; } }
h1 { font: 600 16pt/1.2 "Albert Sans", sans-serif; letter-spacing: -0.02em; margin: 0 0 7px; padding-bottom: 7px; border-bottom: 2px solid var(--accent); }
h2 { font: 600 9.8pt "Albert Sans", sans-serif; letter-spacing: -0.01em; color: var(--navy); margin: 10px 0 3px; }
h1 + h2 { margin-top: 4px; }
.note { line-height: 1.38; } .ticket { font-size: 8.5pt; line-height: 1.3; } .note li { margin-bottom: 3px; } .note h2 { margin-top: 11px; }
p { margin: 0 0 6px; }
strong { font-weight: 600; }
ul, ol { margin: 0 0 6px; padding-left: 16px; }
li { margin: 0 0 2px; }
li::marker { color: var(--accent); }
table { border-collapse: collapse; width: 100%; margin: 4px 0 7px; font-size: 8.4pt; }
th, td { border-bottom: 1px solid var(--rule); padding: 3px 6px; text-align: left; vertical-align: top; }
th { background: var(--paper); font-weight: 600; color: var(--navy); }
code { font: 7.6pt "JetBrains Mono", ui-monospace, monospace; background: var(--paper); padding: 0 2px; border-radius: 3px; overflow-wrap: anywhere; }
a { color: var(--navy); }
.cols { column-count: 2; column-gap: 7mm; }
.cols h2 { break-after: avoid; }
.cols ul, .cols p { break-inside: auto; }
@media (max-width: 820px) { .cols { column-count: 1; } }
.back { font-size: 10pt; margin: 0 auto; width: 210mm; padding-top: 14px; }
.back a { text-decoration: none; color: var(--accent); }
@media (max-width: 820px) { .back { width: auto; padding: 12px 16px 0; } table { display: block; overflow-x: auto; } }
@media print { body { background: #fff; } .page { margin: 0; box-shadow: none; width: auto; min-height: 0; padding: 0; } .back { display: none; } @page { size: A4; margin: 11mm 12mm; } }
"""

for src, dst, title in [("ticket.md", "ticket.html", "Nimbus v1 Build Ticket"), ("process-note.md", "note.html", "Nimbus v1 Process Note")]:
    body = render(open(f"{root}/deliverables/{src}").read())
    page = f"""<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>{title}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Albert+Sans:ital,wght@0,400;0,600;1,400&family=JetBrains+Mono:wght@400&display=swap">
<style>{CSS}</style></head><body><div class="back"><a href="./">← Back to the prototype</a></div><article class="page {dst[:-5]}">{body}</article></body></html>"""
    open(f"{root}/site/{dst}", "w").write(page)
    print("wrote", dst)
