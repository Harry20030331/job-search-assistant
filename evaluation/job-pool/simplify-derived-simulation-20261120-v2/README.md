# Enriched shared simulation job assets

Active revision: `simplify-derived-simulation-20261120-v2`. All 200 source listings received a browser visit. The evidence is retained in `../simplify-new-grad-20261120/employer-evidence-20261120-01/`.

- `jobs.json`: 200 local simulation job records in the pilot's job-field structure.
- `forms.json`: 200 explicitly authored simulation forms with separate content acceptance and execution authorization.
- `provenance.json`: original listing, selected employer text, observed sections, every visit and field-level observed/authored origins.
- `manifest.json`: counts and file hashes.

131 listings passed conservative URL-route correspondence and substantial-description checks. For the other 69, a corresponding readable JD was not confirmed: cases include unavailable pages, client-rendering failures, redirects and mismatched identity. Readable redirects can be conservatively excluded. These checks are extraction heuristics, not human verification of every qualification.

For matched pages, the original rendered text and selected responsibilities/qualification/compensation/eligibility excerpts are retained. Structured extraction is deliberately limited; full source text remains authoritative. Published compensation text that is not safely normalized stays unparsed with null numeric bounds. Remote-state permission is not inferred from a remote label. Missing structured values have explicit authored-simulation provenance, including dates, experience defaults, location arrangements and pay where absent from extracted compensation evidence. Review the original JD before using a particular field as a checkpoint's factual premise.

All simulation links use reserved `.invalid` addresses, and company labels explicitly identify simulation. Authored fields and forms are not claims about the real employer. The source pool and observed evidence remain separate. The sibling V1 output is an intermediate generation; use V2 for subsequent case construction. These are job assets, not completed candidate traces or a frozen benchmark, and the existing wholly authored case validator requires an explicit sampled-provenance integration before adopting this catalog.

Validation commands from the repository root:

```powershell
python evaluation/tools/test_build_enriched_job_pool.py
python evaluation/tools/test_import_simplify_jobs.py
```

Rebuild into a new directory with `evaluation/tools/build_enriched_job_pool.py --source evaluation/job-pool/simplify-new-grad-20261120/jobs.json --evidence evaluation/job-pool/simplify-new-grad-20261120/employer-evidence-20261120-01 --output <new-directory>`. The output directory name becomes the catalog revision. Source Unicode is losslessly JSON-escaped for repository distribution checks.
