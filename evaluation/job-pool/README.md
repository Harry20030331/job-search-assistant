# Shared benchmark job source pool

2026-11-20. The first 200 public listing records are imported from the user-selected [SimplifyJobs/New-Grad-Positions repository](https://github.com/SimplifyJobs/New-Grad-Positions). The source is pinned to commit `9538cdae1be93fe38f3e9781967580f417fc176f`, not a moving branch.

Employer-page collection is complete for all 200 source URLs. The [current V4 simulation assets](simplify-derived-simulation-20261120-v4/README.md) retain 131 conservatively matched readable JDs, all visit evidence, explicit field provenance and 200 authored simulation forms. V3 repaired multi-location parsing; V4 also repairs experience-range lower bounds. Earlier pools and observed runs remain unchanged. The remaining 69 did not yield a confirmed corresponding JD. The original source-only pool below remains unchanged.

Current case-authoring assets are [V3](simplify-derived-simulation-20261120-v3/README.md), with corrected upstream `</br>` multi-location parsing. All 200 job IDs remain stable. Original V1/V2 snapshots and employer captures are preserved.

Files under `simplify-new-grad-20261120/`:

- `jobs.json`: 200 normalized source records, stable URL-derived IDs, category/location data, direct application links and exact source-line permalinks.
- `source-readme.md`: original source snapshot, retained for reproducible parsing and attribution.
- `manifest.json`: source commit, capture timestamp, file SHA-256 hashes and selection/exclusion counts.

The pool contains 131 software-engineering, 50 data/AI/ML and 19 product-management roles, across 172 employers, with at most three records per employer. Selection is deterministic: category targets and company round-robin in source order. Source geography is retained, including non-US or ambiguous locations; a candidate case must evaluate its own actual work-location requirements. This is not a US-only pool or a candidate-specific shortlist.

The importer rejects source-marked closed rows, explicit internship and senior titles, missing direct application links and duplicate canonical application URLs. Hardware and quantitative-finance rows are outside this first pool's candidate role families. Tracking removal preserves requisition-bearing query parameters. Continuation rows inherit the preceding employer, including when that preceding row is subsequently filtered out. Expanded multi-location details are preserved.

## Source facts and simulation facts

The records are real repository listing facts, so `fictional` is false. Employer pages have not been independently verified, and source membership does not establish current availability, full-time status, graduation eligibility or a particular start date. The README describes 2025/2026 graduates; do not silently assign its roles to another graduation cohort.

Salary, responsibilities, education, years of experience, remote-state eligibility and other details absent from the source remain null. Source sponsorship/citizenship/advanced-degree markers are preserved as flags; a missing marker does not establish the opposite policy. Original employer URLs are source evidence, not local simulator action targets.

For a new fictional candidate case, select source IDs and author a separate, explicit simulation overlay for the required task conditions, responsibilities and form fields. Keep real observed fields distinct from authored conditions. The reserved `jobs.example.invalid` URLs indicate local simulation intent and are never real application targets. `benchmark.caseReady` stays false until the case's required details and forms are authored and reviewed. This source-only schema is intentionally not passed directly into the Maya pilot's fully authored `Job` schema. The existing Maya captures are unchanged; 200 imported listings do not constitute ten completed traces.

## Reproduce offline

From the repository root, use a new output directory:

```powershell
python evaluation/tools/import_simplify_jobs.py --readme evaluation/job-pool/simplify-new-grad-20261120/source-readme.md --commit 9538cdae1be93fe38f3e9781967580f417fc176f --output local/rebuilt-job-pool
python evaluation/tools/test_import_simplify_jobs.py
```

The importer refuses an existing destination and requires a full commit hash. Tests verify source fidelity, inherited company names, multi-location handling, marker interpretation, URL identity, duplicate/eligibility exclusion, stable IDs, truthful unknown fields and exact reproduction of all 200 records and manifest hashes. No employer page is accessed during import or tests. No personal candidate data or production opportunity records are used.
