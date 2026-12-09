import { notify, post } from "./walkthrough-common.js";

const {drafts, preparing} = JSON.parse(document.getElementById("walkthrough-data").textContent);
const questions = document.getElementById("questions");
const ready = document.getElementById("ready");
const action = document.getElementById("review-action");
const guidance = document.getElementById("guidance");
const editing = new Set();
const typed = new Map();
let busy = false;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}
const complete = draft => draft.questions.every(q => q.value);
// HTTP on a private LAN still supports getRandomValues.
function newRequestId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, n=>n.toString(16).padStart(2,"0")).join("");
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join("-");
}
const identity = draft => ({applicationId:draft.applicationId,snapshotId:draft.snapshotId});

async function change(fn) {
  if (busy) return;
  busy = true;
  document.querySelector(".review-page").inert = true;
  try { await fn(); }
  catch (error) { notify(error.message); }
  finally { busy = false; document.querySelector(".review-page").inert = false; render(); }
}

function questionCard(draft,q) {
  const card = element("article",undefined,"review-question");
  const header = element("div",undefined,"draft-company");
  const initials = draft.company.split(/\s+/).slice(0,2).map(word=>word[0]).join("");
  header.append(element("span",initials,"company-mark"),element("strong",draft.company),element("span",draft.title,"role-caption"));
  const prompt = element("h2",q.prompt);
  const id = draft.applicationId + "-" + q.id;
  prompt.id = id;
  card.append(header,prompt);
  async function save(value) {
    const payload = {...identity(draft),questionId:q.id,expectedRevision:draft.revision};
    const result = q.options ? await post("/api/review/answer",{...payload,optionId:value}) : await post("/api/review/text",{...payload,value});
    q.value = value;
    draft.revision = result.desiredState?.revision ?? draft.revision;
    typed.delete(id);
    editing.delete(draft.applicationId);
  }
  if (q.options) {
    const options = element("div",undefined,"answer-options");
    options.setAttribute("role","radiogroup");
    options.setAttribute("aria-labelledby",id);
    for(const option of q.options) {
      const label = element("label");
      const radio = document.createElement("input");
      radio.type = "radio"; radio.name = id; radio.value = option.id; radio.checked = option.id === q.value;
      radio.onchange = ()=>change(()=>save(option.id));
      label.append(radio," " + option.label); options.append(label);
    }
    card.append(options);
  } else {
    const input = document.createElement("textarea");
    const label = element("label","Suggested answer","review-draft-label");
    label.htmlFor = input.id = id + "-text";
    input.setAttribute("aria-labelledby",id + " " + (label.id = id + "-label"));
    input.rows = 3; input.maxLength = 16000;
    input.value = typed.get(id) ?? (q.value || q.suggestion);
    const button = element("button","Save answer","btn secondary review-save-answer");
    button.disabled = !input.value.trim();
    input.oninput = ()=>{typed.set(id,input.value);button.disabled = !input.value.trim();};
    button.onclick = ()=>change(()=>save(input.value.trim()));
    card.append(label,input,button);
  }
  if (editing.has(draft.applicationId)) {
    const cancel = element("button","Cancel edit","btn secondary review-save-answer");
    cancel.onclick = ()=>{typed.delete(id);editing.delete(draft.applicationId);render();};
    card.append(cancel);
  }
  return card;
}

function render() {
  const cards = drafts.flatMap(draft=>draft.questions.filter(q=>!q.value || editing.has(draft.applicationId)).map(q=>questionCard(draft,q)));
  questions.replaceChildren(...cards);
  const done = drafts.filter(complete);
  ready.hidden = !done.length;
  ready.querySelector("summary").textContent = "Ready to submit (" + done.length + ")";
  const list = ready.querySelector("ul");
  list.replaceChildren();
  for (const draft of done) {
    const row = element("li");
    const answers = draft.questions.map(q=>q.options?.find(o=>o.id===q.value)?.label ?? q.value);
    row.append(element("strong",draft.company),element("span",answers.join(" · ") || draft.title));
    if (draft.questions.length) {
      const edit = element("button","Edit","review-edit");
      edit.setAttribute("aria-label","Edit answers for " + draft.company);
      edit.onclick = ()=>change(async()=>{
        if(draft.approved) { await post("/api/review/reopen",identity(draft)); draft.approved = false; }
        editing.add(draft.applicationId);
      });
      row.append(edit);
    }
    list.append(row);
  }
  const remaining = drafts.flatMap(d=>d.questions).filter(q=>!q.value).length;
  guidance.textContent = remaining ? remaining + (remaining === 1 ? " question needs" : " questions need") + " your answer" : done.length ? "All answers reviewed" : "";
  const pending = done.filter(d=>!d.approved);
  action.hidden = !done.length;
  action.disabled = editing.size > 0;
  action.textContent = pending.length ? "Approve content (" + pending.length + ") →" : "Submit " + done.length + (done.length === 1 ? " application →" : " applications →");
  action.onclick = ()=>change(async()=>{
    if (pending.length) {
      for (const draft of pending) {
        await post("/api/review/content-approval",{...identity(draft),...(draft.revision ? {expectedDesiredRevision:draft.revision} : {})});
        draft.approved = true;
      }
      return;
    }
    const selections = done.map(d=>({...identity(d),revision:d.revision}));
    const saved = JSON.parse(sessionStorage.getItem("walkthrough-submit") || "null");
    const requestId = saved && JSON.stringify(saved.selections) === JSON.stringify(selections) ? saved.requestId : newRequestId();
    sessionStorage.setItem("walkthrough-submit", JSON.stringify({requestId,selections}));
    await post("/api/tasks",{mode:"demo",action:"submit",requestId,selections});
    await followSubmission(requestId);
  });
}

async function followSubmission(requestId) {
  for (let i=0;i<60;i++) {
    const response = await fetch("/api/tasks");
    if (!response.ok) throw Error("Could not check submission status.");
    const {tasks} = await response.json();
    const batch = tasks.filter(t=>t.requestId===requestId);
    if (!batch.length) return;
    if (batch.every(t=>t.state === "demo_complete")) {
      sessionStorage.removeItem("walkthrough-submit");
      location.replace("/status/us?stage=submitted");
      return;
    }
    if (batch.some(t=>["blocked","interrupted"].includes(t.state))) {
      sessionStorage.removeItem("walkthrough-submit");
      throw Error("The local submission stopped. Check Applications before retrying.");
    }
    await new Promise(resolve=>setTimeout(resolve,250));
  }
  throw Error("Still processing. Open Applications to check progress.");
}

render();
const saved = JSON.parse(sessionStorage.getItem("walkthrough-submit") || "null");
if (saved) void change(()=>followSubmission(saved.requestId));
if (preparing) {
  const refresh = setInterval(async()=>{
    if (busy || typed.size || editing.size) return;
    try {
      const response = await fetch("/api/tasks");
      if (!response.ok) return;
      const {tasks} = await response.json();
      if (!tasks.some(t=>t.action==="prepare" && ["queued","running"].includes(t.state))) {
        clearInterval(refresh); location.reload();
      }
    } catch { /* Retry when the local connection returns. */ }
  },600);
}
