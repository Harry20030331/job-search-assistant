import { createHash } from "node:crypto";
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const forbidden = [ /\/Users\/[^/\s]+\//, /[A-Z0-9._%+-]+@(?:gmail|stanford|outlook)\.(?:com|edu)/i, /10\.30\.\d+\.\d+/, /BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY/, /(?:sk-proj-|ghp_)[A-Za-z0-9_-]{20,}/ ];
const reviewedImages = new Map([
  ['docs/careeros-cover.png', 'bccd94f75733bae67594574cc08bf350c250d2ea4daeb662e620bb94fc634d6a'],
  ['docs/eval-workflow-v2.png', '32ac7361a8196e884c3ff8f162059ef12c92593b392012f41d8271d44c452f4b'],
  ['docs/benchmark-results.png', 'd05348850dfc280fc6e2a2c96ec3133fa8119a9398e06316746fcd9d93c583b7'],
  ['docs/dreaming-review.png', '9be87ebc60ec40d6ed06a871ed7a39959017f28ccc149379b3905d3efe9dd0b5'],
  ['docs/job-search-workflow.png', '8fc6730c716bb75504775e85c1dbb23705ece1f6bd5560c616bc4bb879eec23e'],
  ['docs/memory-architecture.png', 'ed655e06ed7c077af2b51c594e5976d587c12fbf82255fc4af4329bd6c86bd4d'],
  ['evaluation/case-analysis/figures/eli-p2.png', 'dd369a6aaaa5dfc71ac1c4c82bdb1137ca7ac82634ccbf2f3fcd4a31394b0f49'],
  ['evaluation/case-analysis/figures/maya-p4.png', '2592e8fcc659b753b6245491c466ee98d18f953499f3a0c87c664c8f1049b427'],
  ['evaluation/case-analysis/figures/noah-p3.png', '643ddd6655c9b5d934625b1e4396bd565649976e2ffd0c117fd0aa2f451e1c28'],
  ['evaluation/case-analysis/figures/owen-p5.png', '603c0540fe078c0d7e69ce0642d3e1127fb71ae8d8ca11a4248c6c5577608efe'],
]);
let count=0;
// Explicit user-requested Chinese planning documents; privacy checks still apply.
const chinesePlanningDocs = new Set(['docs/evaluation.md', 'docs/hannah-handoff.md', 'docs/erica-evaluation-handoff.md']);
async function walk(dir){for(const entry of await readdir(dir,{withFileTypes:true})){
 const relativeEntry=relative(root,join(dir,entry.name)).split('\\').join('/');
 const publicCaseData=entry.name==='data' && /^evaluation\/cases\/[a-z]+\/data$/.test(relativeEntry);
 if(['node_modules','.git','local','private','runs','.venv','.google-local','__pycache__'].includes(entry.name) || (entry.name==='data' && !publicCaseData))continue;
 const file=join(dir,entry.name), path=relative(root,file).split('\\').join('/');
 if(entry.isSymbolicLink())throw new Error(`symlink_in_distribution:${path}`);
 if(entry.isDirectory()){if(entry.name==='archive')throw new Error('archive_in_distribution');await walk(file);continue;}
 if(path===relative(root,fileURLToPath(import.meta.url)))continue;
 // Reviewed synthetic product screenshot and published research figures.
 if(reviewedImages.has(path)){
   if(createHash('sha256').update(await readFile(file)).digest('hex')!==reviewedImages.get(path))throw new Error(`unreviewed_image:${path}`);
   continue;
 }
 if(/\.(png|jpg|jpeg|docx)$/.test(path)||/\.local\.json$/.test(path))throw new Error(`private_artifact_type:${path}`);
 const bytes=await readFile(file);if(path.endsWith('.pdf')){
   if(path==='src/workbench/assets/Alex-Liu-Resume.pdf'){
     if(createHash('sha256').update(bytes).digest('hex')!=='74f64561efd2eacf88ef1fd8df7a3cd79f6be1fc26547d259a9a608f305c9426')throw new Error('unexpected_walkthrough_resume');
   } else if(path==='evaluation/cases/alex/data/profile/resumes/alex-liu-resume.pdf'){
     if(createHash('sha256').update(bytes).digest('hex')!==createHash('sha256').update(await readFile(join(root,'examples/alex-liu-resume.pdf'))).digest('hex'))throw new Error('case_resume_not_approved_example');
   } else if(path!=='examples/alex-liu-resume.pdf')throw new Error(`unexpected_pdf:${path}`);
   continue;
 }
 // Bundled official Inter font is binary; verify the reviewed asset rather than decoding it as authored text.
 if(path==='src/workbench/assets/InterVariable.woff2'){if(createHash('sha256').update(bytes).digest('hex')!=="693b77d4f32ee9b8bfc995589b5fad5e99adf2832738661f5402f9978429a8e3")throw new Error('unexpected_font_asset');continue;}
 const text=bytes.toString('utf8');
 if(forbidden.some(pattern=>pattern.test(text)))throw new Error(`private_content_pattern:${path}`);
 // The recorded assistant sometimes replied bilingually. Keep the graded responses verbatim.
 let authoredText=text;
 if(path==='evaluation/evidence/maya-dreaming/study-run.json'){
   const trace=JSON.parse(text);
   for(const session of Object.values(trace.sessions))for(const turn of session.turns)delete turn.assistant;
   authoredText=JSON.stringify(trace);
 } else if(/^evaluation\/evidence\/maya-dreaming\/results\/MAYA-P[1-5]\.json$/.test(path)){
   const capture=JSON.parse(text);
   delete capture.turn.assistant;
   authoredText=JSON.stringify(capture);
 }
 if(!chinesePlanningDocs.has(path)&&/[\u3400-\u9fff]/u.test(authoredText))throw new Error(`non_english_authored_content:${path}`);
 count++;
}}
await walk(root);console.log(`PASS distribution scan: ${count} text files. PDF requires separate content review.`);
