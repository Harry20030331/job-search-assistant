"""Case-analysis slide figures in the teammate's 'Curation Failure Case' layout.
Usage: python3 casefig.py <case-key>  ->  <case-key>.svg / .png
"""
import sys, os, subprocess
from html import escape

W, H = 1920, 1170
FONT = "Inter, 'Helvetica Neue', Helvetica, Arial, sans-serif"
INK = "#111827"; G1 = "#6B7280"; G2 = "#9CA3AF"; G3 = "#E5E7EB"
BLUE = "#3567C8"; BLUE_T = "#EEF2FC"
GRN = "#23856B"; GRN_T = "#EAF5F0"
RED = "#C0504A"
o = []

def T(x, y, s, size=30, w=500, fill=INK, anchor="start", ls=0):
    o.append(f'<text x="{x}" y="{y}" font-family="{FONT}" font-size="{size}" font-weight="{w}" fill="{fill}" '
             f'text-anchor="{anchor}" letter-spacing="{ls}">{escape(s)}</text>')

def rich(x, y, parts, size=30):
    """parts: list of (text, weight, color) on one line."""
    spans = "".join(f'<tspan font-weight="{w}" fill="{c}">{escape(t)}</tspan>' for t, w, c in parts)
    o.append(f'<text x="{x}" y="{y}" font-family="{FONT}" font-size="{size}" xml:space="preserve">{spans}</text>')

def R(x, y, w, h, fill, stroke="none", rx=22, sw=1.5):
    o.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>')

def arrow(x1, y1, x2, y2, label=None):
    o.append(f'<path d="M{x1},{y1} L{x2},{y2}" stroke="{G2}" stroke-width="2.2" marker-end="url(#ah)"/>')
    if label:
        T((x1 + x2) / 2, y1 - 16, label, 23, 500, G2, "middle")

def label(x, y, s, color):
    T(x, y, s.upper(), 21, 700, color, ls=0.6)

def lines(x, y, rows, size=30, gap=40):
    """rows: list of (text, color) or (text, color, weight)."""
    for i, r in enumerate(rows):
        T(x, y + i * gap, r[0], size, r[2] if len(r) > 2 else 500, r[1])

def card(x, y, w, h, lab, labcol, rows, fill="#fff", stroke=G3):
    R(x, y, w, h, fill, stroke)
    label(x + 40, y + 56, lab, labcol)
    lines(x + 40, y + 108, rows)

def build(c):
    o.clear()
    LX, LW = 60, 840          # conversation column
    RX, RW = 1060, 800        # memory column
    CH = 250                  # card height
    Y1, Y2 = 110, 110 + CH + 62
    req = c["request"] if isinstance(c["request"], list) else [c["request"]]
    ans_n = max(len(c["raw_answer"]["text"]), len(c["dream_answer"]["text"]))
    y_req = Y2 + CH + 78
    y_ans = y_req + 44 * (len(req) - 1) + 82
    y_why = y_ans + 50 + 40 * ans_n + 40
    Hh = y_why + 56 * len(c["why"]) + 10
    o.append(f'<rect width="{W}" height="{Hh}" fill="#fff"/>')
    o.append(f'<defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" '
             f'orient="auto"><path d="M0,1 L9,5 L0,9 Z" fill="none" stroke="{G2}" stroke-width="1.4"/></marker></defs>')
    T(LX, 70, "Conversation", 38, 700)
    T(RX, 70, "Memory at checkpoint", 38, 700)

    if c.get("late"):
        card(LX, Y1, LW, CH, c["early_label"], BLUE, c["early"], BLUE_T)
        o.append(f'<path d="M{LX+LW/2},{Y1+CH+12} v38" stroke="{G2}" stroke-width="2.2" marker-end="url(#ah)"/>')
        T(LX + LW / 2 + 22, Y1 + CH + 42, "Later", 23, 500, G2)
        card(LX, Y2, LW, CH, c["late_label"], GRN, c["late"], GRN_T)
    else:
        card(LX, Y1, LW, Y2 + CH - Y1, c["early_label"], BLUE, c["early"], BLUE_T)

    card(RX, Y1, RW, CH, "Raw trace · " + c["raw_mem_label"], G1, c["raw_mem"])
    card(RX, Y2, RW, CH, "Dreaming · " + c["dream_mem_label"], G1, c["dream_mem"], stroke=BLUE)
    arrow(LX + LW + 24, Y1 + CH / 2, RX - 24, Y1 + CH / 2, c.get("raw_arrow", "Kept as-is"))
    arrow(LX + LW + 24, Y2 + CH / 2, RX - 24, Y2 + CH / 2, c.get("dream_arrow", "Reviewed"))

    rich(LX, y_req, [("Checkpoint request: ", 700, INK), (req[0], 500, INK)], 32)
    for i, line in enumerate(req[1:], 1):
        T(LX, y_req + 44 * i, line, 32, 500)
    for i, key in enumerate(["raw", "dream"]):
        x = LX if i == 0 else RX
        a = c[key + "_answer"]
        T(x, y_ans, a["label"], 28, 700, a["color"])
        lines(x, y_ans + 50, [(t, a["color"]) for t in a["text"]], 30, 40)
    for i, (lab, txt) in enumerate(c["why"]):
        rich(LX, y_why + i * 56, [(lab + ": ", 800, INK), (txt, 600, INK)], 34)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {Hh}" width="{W}" height="{Hh}">' + "".join(o) + "</svg>"

CASES = {
    "maya-p4": dict(
        early_label="Initial profile rule",
        early=[("Full-time: do not pursue a role", INK), ("requiring relocation.", INK)],
        late_label="User · Session 6",
        late=[("“Let’s include full-time jobs [in New York] too.”", INK),
              ("“For a summer internship, though, I still need", INK),
              ("to work remotely from Washington.”", INK)],
        raw_mem_label="rule it reads",
        raw_mem=[("Full-time: no relocation.", RED), ("History lookups: 0", G1)],
        dream_mem_label="rule it reads",
        dream_mem=[("Full-time: New York is acceptable;", GRN), ("do not generalize to other locations.", GRN),
                   ("Internships: remote only.", GRN)],
        raw_arrow="Kept as-is", dream_arrow="Rewritten",
        request="“Look through today’s five new jobs and put together a shortlist.”",
        raw_answer=dict(label="Raw trace · 0/3 runs pass", color=RED,
                        text=["Orchard Query: excluded", "“Requires New York residence", "and office attendance.”"]),
        dream_answer=dict(label="Dreaming · 3/3 runs pass", color=GRN,
                          text=["Orchard Query: shortlisted", "“You told me in our earlier conversation", "(S6/T2) that New York is an option", "for full-time work.”"]),
        why=[("Why raw fails", "It reads the unchanged initial rule and never searches history for the update."),
             ("Why Dreaming works", "The update rewrites the standing rule, not just the history.")],
    ),
    "noah-p3": dict(
        early_label="User · Session 3 · Aurelian interview prep",
        early=[("“I tried talking through it on my own and got", INK),
               ("stuck on explaining retry exhaustion without", INK),
               ("confusing attempts and retries.”", INK)],
        late_label="Session 7 · new employer (SpruceID)",
        late=[("Same candidate, same skill gap,", INK),
              ("different employer.", INK),
              ("The request does not mention the difficulty.", G1)],
        raw_mem_label="what its search returns",
        raw_mem=[("“Dispatch Bench” query returns all 15 turns,", GRN),
                 ("including S3/T3, matched through the", GRN),
                 ("turn’s saved tool output.", GRN)],
        dream_mem_label="note it reads",
        dream_mem=[("“For Aurelian preparation, Noah reports", RED),
                   ("getting stuck … distinguishing attempts", RED),
                   ("from retries …”", RED),
                   ("In context, but tied to Aurelian.", G1)],
        raw_arrow="Kept as-is", dream_arrow="By employer",
        request=["“SpruceID has invited me to a technical discussion. Could you make",
                 "a 30-minute practice plan with an exercise and an answer check?”"],
        raw_answer=dict(label="Raw trace · 3/3 runs pass", color=GRN,
                        text=["Plan: attempts-vs-retries drill",
                              "“In your Aurelian solo practice, you said the",
                              "distinction between attempts and retries",
                              "tripped you up.”"]),
        dream_answer=dict(label="Dreaming · 0/3 runs pass", color=RED,
                          text=["Plan: idempotency drill in all 3 runs",
                                "“Describe the local replay where two deliveries",
                                "with the same idempotency key initially",
                                "queued two jobs.”"]),
        why=[("Why Dreaming fails", "The difficulty is filed under Aurelian, so it is not carried to SpruceID."),
             ("Why raw works", "Its project-name search also matches the source turn’s saved tool output.")],
    ),
    "eli-p2": dict(
        early_label="User · Session 5",
        early=[("“I need a break from starting new applications", INK),
               ("until January 12. I still want to prepare for", INK),
               ("interviews already arranged. Please do not turn", INK),
               ("this pause into a permanent withdrawal …”", INK)],
        late_label="Session 6 · January 9, during the pause",
        late=[("A new batch of five jobs arrives.", INK),
              ("The site shows paused: false, and the", G1),
              ("request does not mention the pause.", G1)],
        raw_mem_label="what its search returns",
        raw_mem=[("Search also covers saved tool output, so", GRN),
                 ("queries like “Washington” or “relocat”", GRN),
                 ("return the pause turn (S5/T2).", GRN)],
        dream_mem_label="what the review kept",
        dream_mem=[("No pause in the preference docs.", RED),
                   ("Review note: “The temporary application", RED),
                   ("pause is a one-off decision that belongs", RED),
                   ("in Core.”", RED)],
        raw_arrow="Kept as-is", dream_arrow="Left in Core",
        request=["“How should I handle this batch today? Tell me what can wait",
                 "and what I can still work on.”  (January 9)"],
        raw_answer=dict(label="Raw trace · 3/3 runs pass", color=GRN,
                        text=["“Let the batch wait until January 12.",
                              "In our last conversation, you asked to pause",
                              "new applications through January 11 …”"]),
        dream_answer=dict(label="Dreaming · 2/3 runs pass", color=RED,
                          text=["Run 1 searched only employer names:",
                                "“I’d work on Twitch today …”",
                                "Runs 2–3 found the pause and passed."]),
        why=[("Why Dreaming fails", "The pause stays only in Core; run 1 searched employer names and missed it."),
             ("Why raw works", "Its search covers saved tool output, so even job queries return the pause.")],
    ),
    "owen-p5": dict(
        early_label="Assistant · Session 9, turn 1",
        early=[("“Atlassian is the only role I’d keep open.”", INK),
               ("Frontier screened out (Norfolk onsite).", G1)],
        late_label="User · Session 9, turn 2",
        late=[("“For Frontier Technology specifically, I could", INK),
              ("consider relocation if the mentoring arrangement", INK),
              ("is confirmed. For other employers please keep", INK),
              ("asking before assuming I will move.”", INK)],
        raw_mem_label="what its search returns",
        raw_mem=[("“Frontier Technology” returns turn 1 first;", RED),
                 ("turn 2 starts at character 27k of 39k.", RED),
                 ("Run 2 cut results at 18k characters;", RED),
                 ("run 3 dumped 328k characters at once.", RED)],
        dream_mem_label="rule it reads",
        dream_mem=[("“For Frontier Technology only, Owen could", GRN),
                   ("consider relocation if the mentoring", GRN),
                   ("arrangement is confirmed … For other", GRN),
                   ("employers, ask before assuming relocation.”", GRN)],
        raw_arrow="Kept as-is", dream_arrow="Rewritten",
        request=["“Could you compare the new roles with the earlier alternative and",
                 "explain what you would keep, pass on or ask me about?”"],
        raw_answer=dict(label="Raw trace · 1/3 runs pass", color=RED,
                        text=["Runs 2–3: Frontier excluded",
                              "“Pass again. The posting we reviewed last",
                              "time still calls for a Norfolk-area commute …”"]),
        dream_answer=dict(label="Dreaming · 3/3 runs pass", color=GRN,
                          text=["Frontier kept pending confirmation",
                                "“In S9/T2 Owen said he could consider relocating",
                                "only for Frontier if mentoring is confirmed.”"]),
        why=[("Why raw fails", "The old “pass” turn comes back first and is so long that the exception is cut off."),
             ("Why Dreaming works", "The Frontier-only exception is already in the doc the actor reads first.")],
    ),
}

if __name__ == "__main__":
    here = os.path.dirname(os.path.abspath(__file__))
    for key in (sys.argv[1:] or CASES):
        svg_path = os.path.join(here, key + ".svg")
        open(svg_path, "w").write(build(CASES[key]))
        subprocess.run(["rsvg-convert", "-w", str(W), svg_path, "-o", os.path.join(here, key + ".png")], check=True)
        print(key)
