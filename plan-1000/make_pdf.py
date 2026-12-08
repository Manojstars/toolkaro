#!/usr/bin/env python3
"""Build the ToolKaro Road-to-1000 plan PDF (+ Markdown source) from plan_data.py."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plan_data import BATCHES
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.platypus import (BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer,
                                Table, TableStyle, KeepTogether, PageBreak)

OUT_DIR = os.path.expanduser("~/workspace/your_files/toolkaro")
os.makedirs(OUT_DIR, exist_ok=True)
PDF = os.path.join(OUT_DIR, "ToolKaro-Road-to-1000-Tools-Plan.pdf")
MD = os.path.join(OUT_DIR, "ToolKaro-Road-to-1000-Tools-Plan.md")

TEAL = colors.HexColor("#0F766E"); DARK = colors.HexColor("#134E4A")
LIGHT = colors.HexColor("#CCFBF1"); GREY = colors.HexColor("#475569")
ACCENT = colors.HexColor("#F59E0B")

S = {
 "title": ParagraphStyle("title", fontName="Helvetica-Bold", fontSize=30, leading=36, textColor=DARK, alignment=TA_CENTER),
 "subtitle": ParagraphStyle("subtitle", fontName="Helvetica", fontSize=14, leading=19, textColor=GREY, alignment=TA_CENTER),
 "h1": ParagraphStyle("h1", fontName="Helvetica-Bold", fontSize=17, leading=22, textColor=DARK, spaceBefore=14, spaceAfter=6),
 "h2": ParagraphStyle("h2", fontName="Helvetica-Bold", fontSize=13, leading=17, textColor=TEAL, spaceBefore=10, spaceAfter=4),
 "body": ParagraphStyle("body", fontName="Helvetica", fontSize=10.5, leading=15, textColor=colors.HexColor("#1E293B"), spaceAfter=6),
 "bullet": ParagraphStyle("bullet", parent=ParagraphStyle("b", fontName="Helvetica", fontSize=10.5, leading=15), leftIndent=12, bulletIndent=2, spaceAfter=3),
 "cell": ParagraphStyle("cell", fontName="Helvetica", fontSize=9.5, leading=13),
 "cellb": ParagraphStyle("cellb", fontName="Helvetica-Bold", fontSize=9.5, leading=13),
 "cellw": ParagraphStyle("cellw", fontName="Helvetica-Bold", fontSize=9.5, leading=13, textColor=colors.white),
 "small": ParagraphStyle("small", fontName="Helvetica", fontSize=9, leading=12.5, textColor=GREY),
}

def header_footer(canvas, doc):
    canvas.saveState()
    if doc.page > 1:
        canvas.setFont("Helvetica", 8); canvas.setFillColor(GREY)
        canvas.drawString(15*mm, 287*mm, "ToolKaro — Road to 1,000 Tools")
        canvas.drawRightString(195*mm, 287*mm, "Free for everyone, forever")
        canvas.setStrokeColor(LIGHT); canvas.line(15*mm, 285*mm, 195*mm, 285*mm)
    canvas.setFont("Helvetica", 8); canvas.setFillColor(GREY)
    canvas.drawCentredString(105*mm, 10*mm, f"ToolKaro · manojstars.github.io/toolkaro · Page {doc.page}")
    canvas.restoreState()

def tbl(data, widths, header=True):
    t = Table(data, colWidths=widths, repeatRows=1 if header else 0, hAlign="LEFT")
    style = [("VALIGN",(0,0),(-1,-1),"TOP"),("LEFTPADDING",(0,0),(-1,-1),6),("RIGHTPADDING",(0,0),(-1,-1),6),
             ("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4),
             ("GRID",(0,0),(-1,-1),0.4, colors.HexColor("#CBD5E1")),
             ("ROWBACKGROUNDS",(0,1),(-1,-1),[colors.white, colors.HexColor("#F0FDF9")])]
    if header: style.append(("BACKGROUND",(0,0),(-1,0), TEAL))
    t.setStyle(TableStyle(style)); return t

story = []
# ---------- COVER ----------
story += [Spacer(1, 38*mm), Paragraph("ToolKaro", S["title"]),
          Paragraph("The Road to 1,000 Tools", ParagraphStyle("t2", parent=S["title"], fontSize=24, textColor=TEAL)),
          Spacer(1, 6*mm),
          Paragraph("A detailed build plan to grow ToolKaro from <b>549 tools to 1,000 tools</b> —<br/>built first for students, now aimed at <b>everyone</b> — and free for everyone, forever.", S["subtitle"]),
          Spacer(1, 10*mm)]
cover_rows = [[Paragraph("Live today", S["cellb"]), Paragraph("549 working tools · 1,512 of 1,512 tests passed · manojstars.github.io/toolkaro", S["cell"])],
              [Paragraph("This plan adds", S["cellb"]), Paragraph("451 new tools in 9 batches (Batches 6–14), every one named in this document", S["cell"])],
              [Paragraph("New total", S["cellb"]), Paragraph("1,000 tools across 18 categories (13 today + 5 new student categories)", S["cell"])],
              [Paragraph("Audience", S["cellb"]), Paragraph("Everyone: students, parents, homemakers, shop owners, freelancers, office workers, creators, travellers, job-seekers and seniors — students remain the launch audience, the general public is the destination", S["cell"])],
              [Paragraph("Price — for everyone", S["cellb"]), Paragraph("₹0 — no signup, no uploads, no watermarks, no daily limits, works offline", S["cell"])],
              [Paragraph("Cost to run", S["cellb"]), Paragraph("₹0 — every tool runs in the student's own browser; hosting is a free static site", S["cell"])]]
story.append(tbl([[Paragraph("Fact", S["cellw"]), Paragraph("Detail", S["cellw"])]] + cover_rows, [32*mm, 138*mm]))
story += [Spacer(1, 8*mm),
          Paragraph("Version 2 — revised 8 December 2026 at Manu's direction: same 451 verified tools, now with a general-public audience plan and a formal quality charter (§5–§6). First prepared 8 December 2026. Every tool named in this plan was checked against the live catalogue: none of the 451 duplicates an existing tool, and every one is buildable with the browser engines ToolKaro already ships (Canvas, PDF-lib, PDF.js, JSZip, Web Audio, Web Crypto). Tools that cannot honestly run in a browser are not in this plan.", S["small"]),
          PageBreak()]

# ---------- 1. WHY ----------
story.append(Paragraph("1 · Why 1,000 tools — for students first, and for everyone", S["h1"]))
story.append(Paragraph("ToolKaro already proves the model: a toolbox that runs entirely inside the browser tab, so a student's files, notes and photos never leave their device. That architecture is exactly why ToolKaro can be free in a way upload-based sites cannot — there is no server bill per user, so there is nothing to recover through paywalls, watermarks or daily caps.", S["body"]))
story.append(Paragraph("Students are the audience that feels those caps most. The typical student workflow — compress this PDF before the portal deadline, convert these marks, solve and <i>understand</i> this equation, make a chart for a project, cite this source correctly — is scattered across a dozen ad-heavy sites today. A single, free, offline-capable home for all of it is the product. Going from 549 to 1,000 tools is not about the round number: the 451 additions in this plan are chosen to close the gaps a student actually hits in a school or college week — maths and science problem-solving, study planning, citations, language work, aptitude practice and placement preparation.", S["body"]))
story.append(Paragraph("And students were only ever the beachhead. The same week a student compresses a PDF for a college portal, her father splits a shop bill, her mother scales a recipe, and a neighbour converts a land measurement and checks a loan EMI. None of them will ever search for a 'student tool' — they search for the task. Version 2 of this plan therefore aims ToolKaro squarely at the <b>general public</b>: students bring the first wave of users and the word of mouth; the catalogue, the quality bar and the distribution in §6 and §10 are built for everybody. The 451 tools do not change — most of them (money, travel, food, documents, aptitude, everyday maths) serve the public as directly as they serve students — what changes is who we design, test and write for.", S["body"]))
story.append(Paragraph("Three commitments govern every batch in this plan:", S["body"]))
for b in ["<b>Genuinely working, always.</b> No placeholder pages, no 'coming soon' tiles. A tool ships only when it performs its named function and passes a known-answer test.",
          "<b>Learning, not just answers.</b> Solvers show their working (formula, substitution, steps). Worksheet and practice makers generate fresh questions. Where a tool is a reference or a worksheet rather than a solver, its page says so plainly.",
          "<b>Built for real student devices.</b> Low-end Android phones, shared computers, patchy hostel Wi-Fi. Everything must work offline after first load, with no account and no upload."]:
    story.append(Paragraph(b, S["bullet"], bulletText="•"))
story.append(Paragraph("2 · Where ToolKaro stands today (verified 7 December 2026)", S["h1"]))
today = [["Category","Tools"],["Developer",100],["Image",87],["Utilities & Calculators",77],["Text",59],["PDF",54],["Media",42],["Design",31],["Data",25],["Business",25],["Privacy & Security",17],["Social Media",17],["File",12],["Career",3]]
rows = [[Paragraph("Category", S["cellw"]), Paragraph("Tools live", S["cellw"])]] + [[Paragraph(a, S["cell"]), Paragraph(str(n), S["cell"])] for a, n in today[1:]]
rows.append([Paragraph("<b>Total</b>", S["cellb"]), Paragraph("<b>549</b>", S["cellb"])])
story.append(tbl(rows, [120*mm, 50*mm]))
story.append(Paragraph("Quality evidence: the automated suite checks every page over HTTP, renders every tool page, and runs known-answer logic assertions — <b>1,512 passed, 0 failed</b> at 549 tools. Coverage against the reference catalogue that inspired ToolKaro: 560 of 566 entries, with 6 documented skips (PDF password/permissions and Office-to-PDF) that no browser engine can honestly perform; those 6 stay skipped in this plan too.", S["body"]))

# ---------- 3. SHAPE ----------
story.append(Paragraph("3 · The shape of 1,000", S["h1"]))
story.append(Paragraph("The 451 additions split two ways. <b>275 tools form five brand-new student categories</b> — Study &amp; Learning (60), Maths Lab (70), Science Lab (55), Language &amp; Writing (50) and Exam &amp; Career Prep (40). <b>176 tools deepen the existing categories</b> — Developer +55, Image/Media/Design +45, PDF/Data/File +36 and Utilities +40 — taking the existing thirteen from 549 to 725. 725 + 275 = 1,000.", S["body"]))
rows = [[Paragraph("Batch", S["cellw"]), Paragraph("Theme", S["cellw"]), Paragraph("New tools", S["cellw"]), Paragraph("Running total", S["cellw"])]]
run = 549
for b in BATCHES:
    n = sum(len(c[1]) for c in b["clusters"]); run += n
    rows.append([Paragraph(f"Batch {b['no']}", S["cell"]), Paragraph(b["name"] + (f" — new category: {b['new_category']}" if b["new_category"] else " — expands existing categories"), S["cell"]), Paragraph(str(n), S["cell"]), Paragraph(str(run), S["cell"])])
story.append(tbl(rows, [22*mm, 98*mm, 24*mm, 26*mm]))
story.append(PageBreak())

# ---------- 4. BATCHES ----------
story.append(Paragraph("4 · The 451 new tools, batch by batch", S["h1"]))
story.append(Paragraph("Every tool in the plan is named below, grouped in the clusters it will be built in. Cluster sizes are deliberate: tools in a cluster share one engine (see §5), so a cluster of ten tools costs little more than a cluster of two — that is how 451 honest tools are feasible at all.", S["body"]))
for b in BATCHES:
    n = sum(len(c[1]) for c in b["clusters"])
    story.append(Paragraph(f"Batch {b['no']} · {b['name']} — {n} tools" + (f" · new category: {b['new_category']}" if b["new_category"] else ""), S["h2"]))
    story.append(Paragraph(b["why"], S["body"]))
    rows = [[Paragraph("Cluster", S["cellw"]), Paragraph("Tools", S["cellw"]), Paragraph("Tools in this batch", S["cellw"])]]
    for cname, names in b["clusters"]:
        rows.append([Paragraph(cname, S["cellb"]), Paragraph(", ".join(names), S["cell"]), Paragraph(str(len(names)), S["cell"])])
    story.append(tbl(rows, [42*mm, 104*mm, 24*mm]))
    if b["no"] in (8, 11):
        story.append(PageBreak())

# ---------- 5/6. QUALITY CHARTER + GENERAL PUBLIC ----------
story.append(Paragraph("5 · The Quality Charter — what 'more quality' concretely means", S["h1"]))
story.append(Paragraph("A 1,000-tool site the public trusts must feel like one careful product, not 1,000 small ones. These standards apply to every existing and new tool, and each batch is audited against them before it ships:", S["body"]))
quality = [
 ("Accuracy, proven", "Every calculator and solver carries known-answer tests with hand-worked values; converters state their constants and rounding; financial tools name the formula and the assumptions (e.g. reducing-balance EMI) on the page itself."),
 ("A worked example on every page", "Each tool opens with one pre-filled, real example — a real invoice, a real equation, a real photo task — so a first-time visitor sees what to do in five seconds, without reading instructions."),
 ("Plain language, two languages deep", "Interface copy at a reading level a 12-year-old can follow, no jargon without a one-line explanation, and the top 100 public tools get a full Hindi interface — with Indian number formatting (lakh/crore), ₹, and Indian units where the public expects them."),
 ("Speed on cheap phones", "Hard budgets: a tool page must be usable within 3 seconds on a ₹8,000 Android phone over 4G, and instant when cached offline. Libraries stay vendored and shared; no tool ships a framework to do what a scaffold already does."),
 ("Accessible to everyone", "Full keyboard operation, visible focus, labels read by screen readers, colour contrast at WCAG AA, tap targets at least 44px, and text that survives 200% zoom — quality includes grandparents and low-vision users, not just students in a hurry."),
 ("Forgiving by design", "Wrong file type, empty input, a 200 MB video — every failure gets a plain-language message that says what happened and what to try, never a silent dead page. Inputs are never lost when a tool errors."),
 ("Consistency", "One design system across all 1,000 tools: same dropzone, same buttons, same result-and-download pattern, same privacy note. Learn one tool, know them all."),
 ("Privacy as a feature, stated plainly", "Every page repeats the verifiable promise — files never leave the device, checkable in the browser's Network tab — because for the general public, trust is the product."),
]
rows = [[Paragraph("Standard", S["cellw"]), Paragraph("What it means in practice", S["cellw"])]] + [[Paragraph(a, S["cellb"]), Paragraph(d, S["cell"])] for a, d in quality]
story.append(tbl(rows, [42*mm, 128*mm]))
story.append(Paragraph("Quality is also a process: alongside the automated suite (§8), each batch gets a <b>fresh-eyes panel review</b> — the batch's pages scored on accuracy, clarity, speed and look by reviewers who did not build them, with anything below the bar sent back before push. A public launch at 1,000 tools also gets a <b>public quality pass over the original 549</b>: worked examples added, copy plain-languaged, and the top 100 tools localised — the new standard applies backwards, not just forwards.", S["body"]))

story.append(Paragraph("6 · Built for the general public", S["h1"]))
story.append(Paragraph("Designing for 'everyone' changes concrete decisions, and this plan makes them explicitly:", S["body"]))
for b in ["<b>Audiences, named:</b> students and teachers; parents helping with homework and school paperwork; homemakers (recipes, budgets, festival cards); small business owners and shop staff (invoices, GST, quotations — already a strength); freelancers and office workers (PDF, data, documents); creators (image, audio, video, social sizes); travellers (converters, planners); job-seekers of every age; and seniors, for whom large text, plain words and zero signup matter most.",
          "<b>Task-first, not category-first:</b> the homepage leads with 'What do you want to do?' — drop a file, type a task — and audience entry points (For Students, For Business, For Home, For Creators) that re-slice the same 1,000 tools by life, not by technology.",
          "<b>Search is the front door:</b> the public arrives from Google with a task ('merge pdf', 'cgpa to percentage'), so every tool page is written to be the best answer to its own search — clear title, the worked example, the answer above the fold, no clutter.",
          "<b>No-account dignity:</b> no audience segment is asked to register, install, or pay — the offer that wins the public is the offer that respects them: free, instant, private, offline.",
          "<b>India-first, world-readable:</b> ₹ and lakh/crore formatting, Hindi for the top tools, Indian exams, taxes and sizes — while every tool remains fully usable by anyone, anywhere, in English."]:
    story.append(Paragraph(b, S["bullet"], bulletText="•"))
story.append(PageBreak())

# ---------- 5. HOW BUILT ----------
story.append(PageBreak())
story.append(Paragraph("7 · How each kind of tool is built (no new infrastructure)", S["h1"]))
engines = [
 ("Solvers & calculators (Maths/Science/Money)", "The existing calculator scaffold: typed inputs with units, the formula printed on the page, substitution shown, then the answer. Step-by-step working is a display requirement, not an extra feature."),
 ("Worksheets & practice makers", "Question generators with seeded randomness: pick a type, a difficulty and a count; the page generates fresh questions plus a separate answer key, printable via the browser's print-to-PDF. No two visits need give the same paper."),
 ("Flashcards, planners & trackers", "Form + local-storage-free design: everything is generated in-page and exported (CSV, print sheet, Anki-compatible deck file) so a student keeps their data as a file, not in our database — there is no database."),
 ("Citations & referencing", "Structured forms (author, year, title, source) feeding five style templates (APA, MLA, Chicago, Harvard, Vancouver, IEEE). Pure string templating against published style rules."),
 ("Charts & diagrams", "The Canvas engine already used by the image suite: data in, PNG/SVG out. Venn, timeline, flowchart and mind-map makers use the same drawing primitives as the existing chart tools."),
 ("PDF tools", "PDF-lib and PDF.js, already vendored. New PDF work is arrangement and presentation (booklets, margins, per-sheet layouts, print-cost maths), not new PDF science."),
 ("Language & reference tools", "Curated data shipped as JavaScript data files — periodic table, codon table, verb tables, word lists, SI prefixes. Lookups are instant and offline because the data travels with the page."),
 ("Transliteration & scripts", "Deterministic character-mapping tables (Latin ↔ Devanagari) applied live. This is transliteration, and the pages label it as such — it is not machine translation, and nothing in this plan pretends otherwise."),
]
rows = [[Paragraph("Tool kind", S["cellw"]), Paragraph("Build approach", S["cellw"])]] + [[Paragraph(a, S["cellb"]), Paragraph(d, S["cell"])] for a, d in engines]
story.append(tbl(rows, [52*mm, 118*mm]))
story.append(Paragraph("What is deliberately NOT in this plan: anything needing a server or an AI model (essay grading, machine translation, handwriting recognition, plagiarism checking against the web), and the 6 previously skipped PDF/Office items. If a future batch adds such tools, it will be under a separate, honestly labelled plan — the 1,000 in this document need nothing but the student's browser.", S["body"]))

# ---------- 6. QUALITY ----------
story.append(Paragraph("8 · Quality gates for every batch", S["h1"]))
for b in ["<b>Catalogue check before building:</b> each batch's names are slug-checked against the live catalogue and against each other — the same check this plan passed (451 names, zero collisions with the existing 549).",
          "<b>Known-answer tests:</b> every solver ships with fixed test values (a quadratic with known roots, a balanced equation, a CGPA worked by hand). The suite grows from 1,512 checks toward roughly 2,700 at 1,000 tools.",
          "<b>Render checks:</b> every new page must mount with zero script errors in the automated render pass — 100% in all categories, as today.",
          "<b>Push discipline:</b> batches ship in pushes of at most ~2.8 MB (the limit learned during Batch 3), each push read back and the live site verified page-by-page before the batch is called done.",
          "<b>The tap test:</b> each batch ends with a real phone check on a low-end Android device — first load, offline reload, and one full task per new category."]:
    story.append(Paragraph(b, S["bullet"], bulletText="•"))

# ---------- 7. SEQUENCE ----------
story.append(Paragraph("9 · Sequence and effort", S["h1"]))
story.append(Paragraph("Batches run in the order printed — student value first. Batch 6 (Student Essentials) and Batch 14's exam tools answer the most daily needs; the Maths and Science labs are the largest build effort because every solver needs worked steps and known-answer tests. Indicative effort per batch, in focused build sessions of the kind that produced Batches 2–5 (one session built and verified 76–226 tools):", S["body"]))
effort = [(6,"Student Essentials",60,"1 session"),(7,"Maths Lab",70,"1–2 sessions — step-by-step solvers"),(8,"Science Lab",55,"1 session"),(9,"Developer & Coding Expansion",55,"1 session"),(10,"Language, Text & Writing",50,"1 session"),(11,"Image, Media & Design Expansion",45,"1 session"),(12,"PDF, Data & File Expansion",36,"1 session"),(13,"Everyday Utilities & Money",40,"1 session"),(14,"Exam, Career & Placement",40,"1 session")]
rows = [[Paragraph("Batch", S["cellw"]), Paragraph("Theme", S["cellw"]), Paragraph("Tools", S["cellw"]), Paragraph("Indicative effort", S["cellw"])]]
for no, name, n, e in effort:
    rows.append([Paragraph(str(no), S["cell"]), Paragraph(name, S["cell"]), Paragraph(str(n), S["cell"]), Paragraph(e, S["cell"])])
story.append(tbl(rows, [18*mm, 62*mm, 18*mm, 72*mm]))
story.append(Paragraph("These are planning estimates from the measured pace of Batches 1–5, not date promises: each batch is only announced once it is built, tested, pushed and verified live — the same discipline used for the first 549.", S["body"]))

# ---------- 8. DISTRIBUTION ----------
story.append(Paragraph("10 · Giving it to everyone — distribution plan", S["h1"]))
for b in ["<b>The offer, in one line:</b> '1,000 free tools for everyone — no signup, no uploads, works offline.' Every share message, poster and page carries that line and the live link.",
          "<b>WhatsApp-first sharing:</b> students share links in class groups. Each category page gets a short, forward-friendly description so a forwarded link explains itself.",
          "<b>QR posters for campuses — and beyond:</b> a printable poster (made with ToolKaro's own QR generator) for college notice boards, libraries, cyber cafés, stationery and print shops, and coaching centres: one QR code, the one-line offer, nothing else. Print shops are a natural channel — their customers arrive with exactly the PDF and photo tasks ToolKaro does free.",
          "<b>Google is the main street:</b> the public finds tools by searching tasks, so the 1,000 pages are built and titled as 1,000 answers — this, more than any campaign, is the general-public distribution engine, and it compounds with every batch.",
          "<b>Teacher champions:</b> the Study, Maths and Science batches ship with a one-page teacher note (what the tools do, that solvers show working, that nothing is uploaded) — teachers recommend tools they trust, and the privacy story is the trust.",
          "<b>Offline honesty:</b> marketing never claims more than the product does — 'works offline after the first visit' is the exact claim, because it is the true one.",
          "<b>Feedback loop:</b> a simple 'request a tool' page collects what students ask for; requests feed the post-1,000 roadmap instead of guessing."]:
    story.append(Paragraph(b, S["bullet"], bulletText="•"))
story.append(Paragraph("11 · Success measures", S["h1"]))
for b in ["1,000 tools live, 18 categories, every page passing the full automated suite with 0 failures.",
          "Every solver shows its working; every worksheet generates a fresh set with an answer key.",
          "First load and offline reload verified on a low-end Android phone for every new category.",
          "The six honest skips still skipped — and still documented on the plan page, so the count is never inflated.",
          "Students sharing category links organically in class groups — the channel this plan is designed for.",
          "Every tool page carries a worked example and passes the Quality Charter audit (§5); the top 100 public tools available in Hindi with Indian formatting.",
          "Non-student audiences visibly using ToolKaro: business, home and creator entry points among the most-visited pages, and task searches (not brand searches) as the top entry route."]:
    story.append(Paragraph(b, S["bullet"], bulletText="•"))
story.append(Spacer(1, 6*mm))
story.append(Paragraph("ToolKaro is free for students because it costs nothing to run: the student's own device does the work. This plan keeps it that way — 451 more tools, zero servers, zero paywalls.", S["body"]))

doc = BaseDocTemplate(PDF, pagesize=A4, leftMargin=15*mm, rightMargin=15*mm, topMargin=18*mm, bottomMargin=14*mm,
                      title="ToolKaro — Road to 1,000 Tools", author="ToolKaro")
frame = Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="main")
doc.addPageTemplates([PageTemplate(id="page", frames=[frame], onPage=header_footer)])
doc.build(story)

# ---------- Markdown source ----------
lines = ["# ToolKaro — The Road to 1,000 Tools (Version 2)", "",
         "A detailed build plan to grow ToolKaro from 549 tools to 1,000 tools — built first for students, now aimed at the general public, and free for everyone, forever.", "",
         "Version 2 adds: a Quality Charter (accuracy proven by known-answer tests, a worked example on every page, plain language + Hindi for the top 100 tools, 3-second budget on cheap phones, WCAG AA accessibility, forgiving error design, one design system, privacy stated plainly, fresh-eyes panel review per batch, and a quality pass over the original 549) and a general-public layer (named audiences from parents and homemakers to shop owners, creators and seniors; task-first homepage with For Students / For Business / For Home / For Creators entry points; Google task-search as the front door; India-first formatting). The 451 tools below are unchanged from Version 1.", "",
         f"Live today: 549 tools · This plan adds: 451 tools (Batches 6–14) · New total: 1,000 tools across 18 categories.", ""]
for b in BATCHES:
    n = sum(len(c[1]) for c in b["clusters"])
    lines += [f"## Batch {b['no']} · {b['name']} — {n} tools" + (f" (new category: {b['new_category']})" if b["new_category"] else ""), "", b["why"], ""]
    for cname, names in b["clusters"]:
        lines += [f"### {cname} ({len(names)})", ", ".join(names), ""]
open(MD, "w").write("\n".join(lines))
print("PDF:", PDF)
print("MD:", MD)
