"""Build an offline benchmark source pool from a pinned public repository README."""
import argparse
from collections import Counter, defaultdict
from datetime import datetime, timezone
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import shutil
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

CATEGORIES = {
    "Software Engineering New Grad Roles": "software-engineering",
    "Product Management New Grad Roles": "product-management",
    "Data Science, AI & Machine Learning New Grad Roles": "data-science-ai-ml",
    "Quantitative Finance New Grad Roles": "quantitative-finance",
    "Hardware Engineering New Grad Roles": "hardware-engineering",
    "Other New Grad Roles": "other",
}
REPOSITORY = "https://github.com/SimplifyJobs/New-Grad-Positions"


class TableParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.rows = []
        self.row = None
        self.cell = None
        self.summary_depth = 0

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "tr":
            self.row = []
        elif tag == "td" and self.row is not None:
            self.cell = {"parts": [], "links": []}
        elif tag == "summary":
            self.summary_depth += 1
        elif self.cell is not None:
            if tag == "br" and not self.summary_depth:
                self.cell["parts"].append("\n")
            elif tag == "a" and attrs.get("href"):
                self.cell["links"].append(attrs["href"])

    def handle_endtag(self, tag):
        if tag == "br" and self.cell is not None and not self.summary_depth:
            self.cell["parts"].append("\n")
        elif tag == "summary":
            self.summary_depth = max(0, self.summary_depth - 1)
        elif tag == "td" and self.cell is not None:
            self.cell["text"] = "".join(self.cell.pop("parts")).strip()
            self.row.append(self.cell)
            self.cell = None
        elif tag == "tr" and self.row is not None:
            if len(self.row) == 5:
                self.rows.append(self.row)
            self.row = None

    def handle_data(self, data):
        if self.cell is not None and not self.summary_depth:
            self.cell["parts"].append(data)


def canonical_url(url):
    parsed = urlsplit(url)
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        raise ValueError("invalid_application_url")
    query = [(key, value) for key, value in parse_qsl(parsed.query, keep_blank_values=True)
             if not key.lower().startswith("utm_") and not (key == "ref" and value.lower() == "simplify")]
    return urlunsplit((parsed.scheme.lower(), parsed.netloc.lower(), parsed.path,
                       urlencode(sorted(query)), ""))


def extract_rows(readme):
    rows = []
    lines = readme.splitlines(keepends=True)
    offsets = []
    position = 0
    for line in lines:
        offsets.append(position)
        position += len(line)
    import bisect
    for heading in re.finditer(r"^## (.+)$", readme, flags=re.M):
        category = next((value for title, value in CATEGORIES.items() if title in heading.group(1)), None)
        if not category:
            continue
        rest = readme[heading.end():]
        end = re.search(r"^## ", rest, flags=re.M)
        section = rest[:end.start()] if end else rest
        previous_company = None
        previous_company_url = None
        for match in re.finditer(r"<tr\b[^>]*>.*?</tr>", section, flags=re.S | re.I):
            parser = TableParser()
            parser.feed(match.group())
            if not parser.rows:
                continue
            cells = parser.rows[0]
            company = cells[0]["text"]
            if company.strip() == "↳":
                if previous_company is None:
                    raise ValueError("orphan_company_continuation")
                company, company_url = previous_company, previous_company_url
            else:
                company = re.sub(r"[🔥]", "", company).strip()
                company_url = next(iter(cells[0]["links"]), None)
                previous_company, previous_company_url = company, company_url
            absolute = heading.end() + match.start()
            line_start = bisect.bisect_right(offsets, absolute)
            line_end = bisect.bisect_right(offsets, absolute + len(match.group()) - 1)
            application_links = [link for link in cells[3]["links"] if urlsplit(link).scheme in ("https", "http")]
            official = next((link for link in application_links if urlsplit(link).hostname not in ("simplify.jobs", "www.simplify.jobs")), None)
            simplify = next((link for link in application_links if urlsplit(link).hostname == "simplify.jobs"), None)
            raw_title = cells[1]["text"]
            locations = [re.sub(r"\s+", " ", value).strip() for value in cells[2]["text"].split("\n") if value.strip()]
            rows.append({"company": company, "title": re.sub(r"[🛂🇺🇸🎓🔒]", "", raw_title).strip(),
                         "category": category, "locations": list(dict.fromkeys(locations)),
                         "applicationUrl": official, "simplifyUrl": simplify, "companySourceUrl": company_url,
                         "sourceAge": cells[4]["text"], "sourceTitle": raw_title,
                         "sourceClosed": "🔒" in " ".join(cell["text"] for cell in cells),
                         "markers": {"noSponsorship": "🛂" in raw_title, "usCitizenshipRequired": "🇺🇸" in raw_title,
                                     "advancedDegreeRequired": "🎓" in raw_title},
                         "sourceLines": {"start": line_start, "end": line_end}})
    if not rows:
        raise ValueError("no_supported_source_tables")
    return rows


def choose_rows(rows, count=200, max_per_company=3):
    rejected = Counter()
    unique = {}
    for row in rows:
        if row["sourceClosed"]:
            rejected["source_marked_closed"] += 1
        elif not row["applicationUrl"]:
            rejected["no_direct_application_link"] += 1
        elif re.search(r"\b(?:intern|internship|co-op)\b", row["title"], flags=re.I):
            rejected["internship_title"] += 1
        elif re.search(r"\b(?:senior|staff|principal|director)\b", row["title"], flags=re.I):
            rejected["explicit_senior_title"] += 1
        elif row["category"] not in ("software-engineering", "product-management", "data-science-ai-ml"):
            rejected["outside_candidate_role_families"] += 1
        else:
            key = canonical_url(row["applicationUrl"])
            if key in unique:
                rejected["duplicate_application_url"] += 1
            else:
                unique[key] = row
    available = Counter(row["category"] for row in unique.values())
    desired = {"product-management": min(20, available["product-management"]),
               "data-science-ai-ml": min(50, available["data-science-ai-ml"])}
    desired["software-engineering"] = count - sum(desired.values())
    selected, selected_urls = [], set()
    employers = Counter()

    def take(category, limit):
        groups = defaultdict(list)
        for url, row in unique.items():
            if row["category"] == category and url not in selected_urls:
                groups[row["company"].casefold()].append((url, row))
        added = 0
        while added < limit:
            changed = False
            for company, queue in groups.items():
                if not queue or employers[company] >= max_per_company:
                    continue
                url, row = queue.pop(0)
                selected.append(row)
                selected_urls.add(url)
                employers[company] += 1
                added += 1
                changed = True
                if added == limit:
                    break
            if not changed:
                break
        return added

    for category, target in desired.items():
        take(category, target)
    for category in ("software-engineering", "data-science-ai-ml", "product-management"):
        if len(selected) < count:
            take(category, count - len(selected))
    if len(selected) != count:
        raise ValueError(f"insufficient_unique_diverse_jobs:{len(selected)}/{count}")
    return selected, {"parsedRows": len(rows), "eligibleUniqueRows": len(unique), "availableByCategory": dict(available),
                      "excluded": dict(rejected), "selectedByCategory": dict(Counter(row["category"] for row in selected)),
                      "distinctEmployers": len(employers), "maximumPerEmployer": max(employers.values()),
                      "companyCap": max_per_company, "selection": "Deterministic category targets, company round-robin in source order; source-wide geography retained."}


def build_pool(readme, commit, count=200):
    if not re.fullmatch(r"[0-9a-f]{40}", commit):
        raise ValueError("full_source_commit_required")
    selected, audit = choose_rows(extract_rows(readme), count)
    source_url = f"{REPOSITORY}/blob/{commit}/README.md"
    jobs = []
    for row in selected:
        identity = canonical_url(row["applicationUrl"])
        job = {"id": "SJNG-" + hashlib.sha256(identity.encode()).hexdigest()[:12].upper(),
               "company": row["company"], "title": row["title"], "category": row["category"],
               "locations": row["locations"], "applicationUrl": row["applicationUrl"], "canonicalApplicationUrl": identity,
               "source": {"repository": REPOSITORY, "commit": commit, "path": "README.md",
                          "permalink": source_url + f"#L{row['sourceLines']['start']}-L{row['sourceLines']['end']}",
                          "lines": row["sourceLines"], "relativeAgeAsListed": row["sourceAge"],
                          "rawTitle": row["sourceTitle"], "simplifyUrl": row["simplifyUrl"],
                          "companySourceUrl": row["companySourceUrl"], "markedClosed": row["sourceClosed"]},
               "sourceMarkers": row["markers"],
               "verification": {"repositoryListing": "captured", "employerPage": "not-verified",
                                "availability": "not-marked-closed-in-source; current-opening-status-unverified",
                                "newGradEligibility": "repository-classification-only"},
               "details": {"employmentType": None, "responsibilities": None, "requiredEducation": None,
                           "requiredExperienceYears": None, "startDate": None, "graduationWindow": None,
                           "workMode": None, "remoteEligibleStates": None, "baseSalaryUsd": None},
               "benchmark": {"use": "source-listing-pool", "caseReady": False,
                             "simulationUrl": f"https://jobs.example.invalid/{'SJNG-' + hashlib.sha256(identity.encode()).hexdigest()[:12].upper()}"}}
        jobs.append(job)
    if len({job["id"] for job in jobs}) != count:
        raise ValueError("stable_id_collision")
    return {"schemaVersion": "memory-sourced-job-pool-v1", "fictional": False,
            "purpose": "Frozen public listing facts for local benchmark construction; not a live employer verification or a production job import.",
            "source": {"repository": REPOSITORY, "commit": commit, "path": "README.md", "permalink": source_url,
                       "sha256": hashlib.sha256(readme.encode()).hexdigest()},
            "jobCount": len(jobs), "selectionAudit": audit, "jobs": jobs}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--readme", required=True, type=Path)
    parser.add_argument("--commit", required=True)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--count", type=int, default=200)
    args = parser.parse_args()
    raw = args.readme.read_bytes()
    pool = build_pool(raw.decode("utf-8"), args.commit, args.count)
    args.output.mkdir(parents=True, exist_ok=False)
    def write(name, value):
        with (args.output / name).open("x", encoding="utf-8", newline="\n") as target:
            json.dump(value, target, ensure_ascii=False, indent=2)
            target.write("\n")
    shutil.copyfile(args.readme, args.output / "source-readme.md")
    source_sha = hashlib.sha256(raw).hexdigest()
    pool["source"]["sha256"] = source_sha
    write("jobs.json", pool)
    write("manifest.json", {"schemaVersion": "memory-sourced-job-pool-manifest-v1", "capturedAtUtc": datetime.now(timezone.utc).isoformat(),
                            "source": pool["source"], "jobCount": len(pool["jobs"]), "selectionAudit": pool["selectionAudit"],
                            "files": [{"filename": name, "sha256": hashlib.sha256((args.output / name).read_bytes()).hexdigest()}
                                      for name in ("jobs.json", "source-readme.md")],
                            "limits": ["Employer pages are not verified.", "Unknown facts remain null.",
                                       "This source pool is not a fictional simulator case; explicit authored overlays are required before case use."]})
    print(json.dumps({"output": str(args.output), "jobCount": len(pool["jobs"]), **pool["selectionAudit"]}))


if __name__ == "__main__":
    main()
