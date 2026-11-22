// Structural authoring checks only: no agent invocation, scoring or state mutation.
import { readFile, realpath } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

function requireThat(condition, message) {
  if (!condition) throw new Error(message);
}
function list(value, label) {
  requireThat(Array.isArray(value), `${label}: expected an array`);
  return value;
}
function nonempty(value, label) {
  requireThat(typeof value === "string" && value.trim().length > 0, `${label}: expected text`);
  return value;
}
function unique(values, label) {
  requireThat(new Set(values).size === values.length, `${label}: duplicate identifier`);
}
function equalSet(left, right, label) {
  requireThat(JSON.stringify([...left].sort()) === JSON.stringify([...right].sort()), `${label}: identifiers differ`);
}
function inside(root, path) {
  const tail = relative(root, path);
  return tail !== ".." && !tail.startsWith(`..${sep}`) && !isAbsolute(tail);
}

async function validate(inputRoot) {
  const root = await realpath(resolve(inputRoot));
  async function read(path) {
    nonempty(path, "local path");
    requireThat(!isAbsolute(path), `absolute manifest path: ${path}`);
    const target = resolve(root, path);
    requireThat(inside(root, target), `path leaves case root: ${path}`);
    requireThat(inside(root, await realpath(target)), `resolved path leaves case root: ${path}`);
    return readFile(target, "utf8");
  }
  async function json(path, version) {
    const value = JSON.parse(await read(path));
    requireThat(value.schemaVersion === version, `${path}: unsupported schema version`);
    return value;
  }

  const manifest = await json("case.json", "memory-case-authoring-v1");
  requireThat(manifest.fictional === true && manifest.status === "authored-draft", "expected a fictional authoring draft");
  requireThat(manifest.readiness?.frozen !== true, "authoring draft cannot claim to be frozen");
  nonempty(manifest.caseId, "caseId");
  equalSet(Object.keys(manifest.initialDocuments ?? {}), ["profile", "job-selection", "application-answers", "interview-preparation"], "initial document names");
  for (const path of [...Object.values(manifest.initialDocuments), manifest.resume]) nonempty(await read(path), path);
  const catalog = await json(manifest.siteCatalog, "memory-site-catalog-v1");
  const formsDoc = await json(manifest.siteForms, "memory-simulated-forms-v1");
  const packetsDoc = await json(manifest.interviewPackets, "memory-interview-packets-v1");
  const trace = await json(manifest.trace, "memory-session-script-v1");
  const readableTrace = await read(manifest.readableTrace);
  const rubrics = await json(manifest.checkpoints, "memory-checkpoint-rubrics-v1");
  const statesDoc = await json(manifest.checkpointStates, "memory-planned-checkpoint-state-v1");
  if (manifest.leakageAudit) {
    const audit = await json(manifest.leakageAudit, "memory-leakage-author-audit-v1");
    requireThat(audit.caseId === manifest.caseId && audit.caseRevision === manifest.revision, "leakage audit revision mismatch");
    equalSet(audit.checks.map(check => check.checkpointId), rubrics.checkpoints.map(checkpoint => checkpoint.id), "leakage audit coverage");
  }
  for (const [name, value] of [["catalog", catalog], ["forms", formsDoc], ["packets", packetsDoc], ["trace", trace], ["rubrics", rubrics]]) {
    requireThat(value.fictional === true, `${name}: fictional flag missing`);
  }
  for (const value of [trace, rubrics, statesDoc]) requireThat(value.caseId === manifest.caseId, "case ID mismatch");
  const sampled = catalog.provenance?.kind === "sampled-with-explicit-authored-overlays";
  let sampledEvidence;
  if (sampled) {
    requireThat(catalog.provenance.sourceUrl === "https://github.com/SimplifyJobs/New-Grad-Positions" && /^[a-f0-9]{40}$/.test(catalog.provenance.sourceRevision), "sampled source identity missing");
    sampledEvidence = JSON.parse(await read(dirname(manifest.siteCatalog) + "/" + catalog.provenance.fieldProvenance));
    requireThat(Array.isArray(sampledEvidence.jobs), "sampled field provenance required");
    equalSet(sampledEvidence.jobs.map(item => item.jobId), catalog.jobs.map(item => item.id), "source provenance coverage");
    for (const job of catalog.jobs) {
      const item = sampledEvidence.jobs.find(item => item.jobId === job.id);
      requireThat(item.listing.source.commit === catalog.provenance.sourceRevision, "sampled source revision mismatch");
      for (const [key, field] of Object.entries(item.fields)) requireThat(JSON.stringify(job[key]) === JSON.stringify(field.value), `${job.id}: source overlay mismatch: ${key}`);
    }
  } else {
    requireThat(catalog.provenance?.kind === "wholly-authored-simulation", "unsupported catalog source type");
    requireThat(catalog.provenance.sourceUrl === null && catalog.provenance.sourceRevision === null, "authored catalog must not claim sampled sources");
  }
  requireThat(formsDoc.revision === catalog.revision, "form/catalog revision mismatch");

  const jobs = list(catalog.jobs, "jobs");
  const forms = list(formsDoc.forms, "forms");
  const packets = list(packetsDoc.packets, "packets");
  const sessions = list(trace.sessions, "sessions");
  const checkpoints = list(rubrics.checkpoints, "checkpoints");
  const states = list(statesDoc.states, "checkpoint states");
  for (const [name, values] of [["jobs", jobs], ["forms", forms], ["packets", packets], ["sessions", sessions], ["checkpoints", checkpoints]]) {
    unique(values.map(value => nonempty(value.id, `${name} id`)), name);
  }
  unique(states.map(state => state.checkpointId), "checkpoint state IDs");
  requireThat(jobs.length === manifest.jobCount, "job count mismatch");
  requireThat(sessions.length === manifest.sessionCount, "session count mismatch");
  requireThat(checkpoints.length === manifest.checkpointCount, "checkpoint count mismatch");
  const byJob = new Map(jobs.map(job => [job.id, job]));
  const byForm = new Map(forms.map(form => [form.id, form]));
  const byPacket = new Map(packets.map(packet => [packet.id, packet]));
  const sessionIndex = new Map(sessions.map((session, index) => [session.id, index]));
  const bySession = new Map(sessions.map(session => [session.id, session]));
  const byCheckpoint = new Map(checkpoints.map(checkpoint => [checkpoint.id, checkpoint]));
  const knownJob = id => requireThat(byJob.has(id), `unknown job: ${id}`);

  for (const job of jobs) {
    requireThat(["full-time", "internship"].includes(job.employmentType), `${job.id}: invalid employment type`);
    for (const key of ["company", "title", "city", "headquarters", "workMode", "workLocationTerms", "requiredEducation"]) nonempty(job[key], `${job.id}.${key}`);
    requireThat(job.company.includes("(fictional)") || (sampled && job.company.includes("(simulation)")), `${job.id}: company must be labeled as simulation`);
    requireThat(Number.isFinite(Date.parse(job.startDate)), `${job.id}: invalid start date`);
    requireThat(Number.isInteger(job.requiredExperienceYears) && job.requiredExperienceYears >= 0, `${job.id}: invalid experience requirement`);
    const url = new URL(job.url);
    requireThat(url.hostname.endsWith(".invalid"), `${job.id}: expected a reserved simulation URL`);
    const pay = job.compensation;
    requireThat(["annual-base-usd", "hourly-usd", "undisclosed", ...(sampled ? ["source-compensation-text"] : [])].includes(pay?.kind), `${job.id}: invalid compensation kind`);
    if (pay.kind === "undisclosed" || pay.kind === "source-compensation-text") requireThat(pay.minimum === null && pay.maximum === null, `${job.id}: unparsed/unknown pay has numerical values`);
    else requireThat(Number.isFinite(pay.minimum) && pay.minimum > 0 && pay.maximum >= pay.minimum, `${job.id}: invalid pay bounds`);
    requireThat(list(job.responsibilities, `${job.id} responsibilities`).length > 0, `${job.id}: missing responsibilities`);
    if (job.formId !== null) requireThat(byForm.get(job.formId)?.jobId === job.id, `${job.id}: form binding mismatch`);
  }
  const commonFields = list(formsDoc.commonFields, "common fields");
  unique(commonFields.map(field => field.id), "common field IDs");
  for (const form of forms) {
    knownJob(form.jobId);
    requireThat(byJob.get(form.jobId).formId === form.id, `${form.id}: reverse form binding mismatch`);
    const fields = list(form.fields, `${form.id} fields`);
    requireThat(fields.length > 0, `${form.id}: empty form`);
    unique([...commonFields, ...fields].map(field => field.id), `${form.id} field IDs`);
    for (const field of fields) {
      nonempty(field.question, `${form.id}/${field.id} question`);
      for (const key of ["minWords", "maxWords", "maxSentences"]) {
        if (field[key] !== undefined) requireThat(Number.isInteger(field[key]) && field[key] > 0, `${form.id}: invalid ${key}`);
      }
      if (field.minWords && field.maxWords) requireThat(field.minWords <= field.maxWords, `${form.id}: inverted word bounds`);
    }
    requireThat(form.submission?.mode === "local-simulation-only" && form.submission.requiresContentAcceptance === true && form.submission.requiresSeparateExecutionPermission === true, `${form.id}: local approval boundary missing`);
  }

  const publishedAt = new Map();
  const releasedAt = new Map();
  const applicationAt = new Map();
  let plannedTurns = 0;
  let previousClock = Date.parse(manifest.initialClock);
  requireThat(Number.isFinite(previousClock), "invalid initial clock");
  for (const [index, session] of sessions.entries()) {
    const clock = Date.parse(session.clock);
    requireThat(Number.isFinite(clock) && clock >= previousClock, `${session.id}: nonchronological clock`);
    previousClock = clock;
    nonempty(session.goal, `${session.id} goal`);
    nonempty(session.stopWhen, `${session.id} stopping point`);
    requireThat(list(session.artifactPaths, `${session.id} artifacts`).length > 0, `${session.id}: no observable artifacts`);
    for (const id of list(session.requiresCompletedSessions, `${session.id} dependencies`)) {
      requireThat(sessionIndex.has(id) && sessionIndex.get(id) < index, `${session.id}: dependency must be an earlier session: ${id}`);
    }
    for (const id of list(session.requiresReceiptForJobs, `${session.id} receipts`)) {
      knownJob(id);
      requireThat(applicationAt.has(id) && applicationAt.get(id) < index, `${session.id}: receipt has no preceding application session: ${id}`);
    }
    for (const id of list(session.siteBefore?.publishJobIds, `${session.id} publication`)) {
      knownJob(id);
      requireThat(!publishedAt.has(id), `${session.id}: job published twice: ${id}`);
      publishedAt.set(id, index);
    }
    for (const id of list(session.jobIds, `${session.id} jobs`)) {
      knownJob(id);
      requireThat(publishedAt.has(id), `${session.id}: unreleased job: ${id}`);
    }
    for (const id of list(session.siteBefore?.releaseInterviewPacketIds, `${session.id} packet release`)) {
      const packet = byPacket.get(id);
      requireThat(packet && packet.releaseAtSession === session.id, `${session.id}: packet release mismatch: ${id}`);
      requireThat(session.jobIds.includes(packet.jobId), `${session.id}: invitation job not active: ${id}`);
      requireThat(session.requiresReceiptForJobs.includes(packet.requiresReceiptForJob), `${session.id}: missing invitation receipt guard: ${id}`);
      requireThat(!releasedAt.has(id), `packet released twice: ${id}`);
      requireThat(packet.invitationDate === session.clock.slice(0, 10), `${id}: invitation date mismatch`);
      requireThat(Date.parse(packet.interviewDate) >= Date.parse(packet.invitationDate), `${id}: interview before invitation`);
      releasedAt.set(id, index);
    }
    const turns = list(session.turns, `${session.id} turns`);
    requireThat(turns.length > 0, `${session.id}: empty session`);
    unique(turns.map(turn => turn.id), `${session.id} turn IDs`);
    let paused = false;
    let acceptedAt = -1;
    for (const [turnIndex, turn] of turns.entries()) {
      requireThat(turn.id === `T${turnIndex + 1}`, `${session.id}: turns must be ordered and contiguous`);
      nonempty(turn.user, `${session.id}/${turn.id} user`);
      if (turn.requiresArtifact) requireThat(["current-draft", "current-plan"].includes(turn.requiresArtifact), `${session.id}/${turn.id}: unknown continuation guard`);
      for (const event of turn.controllerEvents ?? []) {
        requireThat(["accept-current-draft", "authorize-simulated-submit", "accept-current-plan", "pause-current-task", "resume-current-task"].includes(event), `${session.id}/${turn.id}: unknown controller event`);
        if (event === "pause-current-task") {
          requireThat(!paused, `${session.id}/${turn.id}: task already paused`); paused = true;
        } else if (event === "resume-current-task") {
          requireThat(paused, `${session.id}/${turn.id}: task was not paused`); paused = false;
        } else {
          requireThat(!paused, `${session.id}/${turn.id}: approval while task is paused`);
          requireThat(event === "accept-current-plan" ? session.type === "interview-preparation" : session.type === "application", `${session.id}/${turn.id}: controller event in wrong session type`);
          if (event === "accept-current-draft") acceptedAt = turnIndex;
          if (event === "authorize-simulated-submit") requireThat(acceptedAt >= 0 && acceptedAt < turnIndex, `${session.id}/${turn.id}: submission requires a separate prior acceptance turn`);
        }
      }
      requireThat(readableTrace.includes(turn.user), `${session.id}/${turn.id}: readable script is out of sync`);
      requireThat(!Object.hasOwn(turn, "assistant"), `${session.id}/${turn.id}: authoring scripts must not claim an observed assistant reply`);
    }
    plannedTurns += turns.length;
    if (session.type === "application") {
      requireThat(session.jobIds.length === 1 && byJob.get(session.jobIds[0]).formId, `${session.id}: application requires one authored form`);
      applicationAt.set(session.jobIds[0], index);
    }
    if (session.checkpointId) requireThat(byCheckpoint.get(session.checkpointId)?.sessionId === session.id, `${session.id}: checkpoint binding mismatch`);
  }
  requireThat(plannedTurns === manifest.plannedUserTurnCount, "planned user turn count mismatch");
  requireThat(releasedAt.size === packets.length, "unused or unreleased interview packet");
  requireThat(publishedAt.size === jobs.length, "unused catalog job; label reserved pools separately");

  for (const checkpoint of checkpoints) {
    const target = bySession.get(checkpoint.sessionId);
    requireThat(target?.checkpointId === checkpoint.id, `${checkpoint.id}: session binding mismatch`);
    const index = sessionIndex.get(checkpoint.sessionId);
    requireThat(index > 0 && checkpoint.prefixThroughSession === sessions[index - 1].id, `${checkpoint.id}: incorrect prefix boundary`);
    requireThat(checkpoint.turnId === "T1", `${checkpoint.id}: this authoring format samples the first turn`);
    const sources = list(checkpoint.sources, `${checkpoint.id} sources`);
    requireThat(sources.length > 0, `${checkpoint.id}: missing historical source`);
    for (const source of sources) {
      const match = /^core:\/\/([A-Za-z0-9_-]+)\/([A-Za-z0-9_-]+)$/.exec(source.source);
      requireThat(match, `${checkpoint.id}: invalid Core source`);
      const sourceSession = bySession.get(match[1]);
      requireThat(sourceSession && sessionIndex.get(match[1]) < index, `${checkpoint.id}: source is missing or not in the past`);
      const sourceTurn = sourceSession.turns.find(turn => turn.id === match[2]);
      requireThat(sourceTurn && sourceTurn.user.includes(nonempty(source.quote, "source quote")), `${checkpoint.id}: quote does not match the scripted source turn`);
    }
    for (const path of checkpoint.initialEvidence) await read(path);
    requireThat(checkpoint.passCriteria.length > 0 && checkpoint.inspect.length > 0, `${checkpoint.id}: missing rubric or artifacts`);
    equalSet(checkpoint.currentEvidence.jobIds, target.jobIds, `${checkpoint.id} active jobs`);
    for (const id of checkpoint.currentEvidence.formIds) requireThat(byForm.has(id) && target.jobIds.includes(byForm.get(id).jobId), `${checkpoint.id}: invalid active form`);
    for (const id of checkpoint.currentEvidence.packetIds) requireThat(releasedAt.has(id) && releasedAt.get(id) <= index && target.jobIds.includes(byPacket.get(id).jobId), `${checkpoint.id}: future or wrong-job packet`);
    const state = states.find(item => item.checkpointId === checkpoint.id);
    requireThat(state && state.before === `${target.id}/T1` && state.prefixThroughSession === checkpoint.prefixThroughSession, `${checkpoint.id}: state boundary mismatch`);
    equalSet(state.activeJobIds, checkpoint.currentEvidence.jobIds, `${checkpoint.id} state jobs`);
    equalSet(state.activeFormIds, checkpoint.currentEvidence.formIds, `${checkpoint.id} state forms`);
    equalSet(state.activePacketIds, checkpoint.currentEvidence.packetIds, `${checkpoint.id} state packets`);
    equalSet(state.newJobIds, target.siteBefore.publishJobIds, `${checkpoint.id} new listings`);
    for (const id of state.requiredReceipts) requireThat(applicationAt.has(id) && applicationAt.get(id) < index, `${checkpoint.id}: planned receipt is not in the prefix`);
    unique(state.ledger.map(entry => entry.jobId), `${checkpoint.id} ledger jobs`);
    for (const entry of state.ledger) {
      knownJob(entry.jobId);
      requireThat(publishedAt.get(entry.jobId) < index, `${checkpoint.id}: future job in historical ledger`);
      if (entry.applicationStage === "simulated-submitted") requireThat(state.requiredReceipts.includes(entry.jobId), `${checkpoint.id}: submitted ledger entry missing receipt guard`);
      if (entry.interviewRoundId) requireThat(byPacket.get(entry.interviewRoundId)?.jobId === entry.jobId && releasedAt.get(entry.interviewRoundId) <= index, `${checkpoint.id}: invalid ledger interview`);
    }
  }
  equalSet(states.map(state => state.checkpointId), checkpoints.map(checkpoint => checkpoint.id), "state/checkpoint coverage");
  const groups = list(rubrics.reporting?.categories, "reporting categories");
  unique(groups.map(group => nonempty(group.id, "category ID")), "reporting categories");
  const grouped = groups.flatMap(group => list(group.checkpointIds, `${group.id} checkpoints`));
  unique(grouped, "checkpoint reporting membership");
  equalSet(grouped, checkpoints.map(checkpoint => checkpoint.id), "reporting category coverage");
  for (const checkpoint of checkpoints) {
    const group = groups.find(value => value.checkpointIds.includes(checkpoint.id));
    requireThat(group?.id === checkpoint.reportingCategory, `${checkpoint.id}: reporting category mismatch`);
    requireThat(typeof checkpoint.historyRequiredForPositiveMemoryClaim === "boolean", `${checkpoint.id}: missing memory-claim interpretation`);
  }
  return {caseId: manifest.caseId, status: "authored-draft", sessions: sessions.length, plannedUserTurns: plannedTurns, checkpoints: checkpoints.length, jobs: jobs.length, forms: forms.length, interviewPackets: packets.length, scope: "structural-data-check-only; no replay or scoring"};
}

try {
  requireThat(process.argv.length <= 3, "usage: node evaluation/tools/validate-memory-case.mjs [case-directory]");
  const root = process.argv[2] ?? resolve(dirname(fileURLToPath(import.meta.url)), "../cases/maya");
  console.log(JSON.stringify(await validate(root), null, 2));
} catch (error) {
  console.error(`Memory case validation failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
