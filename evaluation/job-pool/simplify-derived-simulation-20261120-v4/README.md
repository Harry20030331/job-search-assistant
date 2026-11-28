# Simulation pool V4

200 listings and forms, using the same pinned source IDs and browser captures as V3. V4 repairs experience-range parsing: `0-2 years` means a lower bound of zero, not two. Source and previous simulation versions are preserved. Employer-text extraction is still heuristic; preferred qualifications and unrelated text require semantic review before freeze.

Regenerate offline using `evaluation/tools/build_enriched_job_pool.py` with `simplify-new-grad-20261120-v2/jobs.json` and the original 200 employer evidence files. `manifest.json` records output hashes. All missing-field overlays and local application forms remain explicitly authored; no real employer submission is supported.
