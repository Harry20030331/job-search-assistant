import { notify, post } from "./walkthrough-common.js";
let state = JSON.parse(document.getElementById("walkthrough-data").textContent);
const { personal, editable } = state;
const modesToKeys = {Remote:"remote",Hybrid:"hybrid","On-site":"onsite"};

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[ch]);
}

async function persist(form, path, body) {
  if (form.inert) return false;
  form.inert = true;
  try {
    const result = await post(path,body);
    // A concurrent preference edit must be reloaded before this form can replace it.
    if (path !== "/api/profile" || JSON.stringify(state.policy) === JSON.stringify(result.policy)) state.token = result.token;
    if (path === "/api/preferences") state.policy = result.policy;
    if (path === "/api/profile") state.profileRevision = result.profileRevision;
    return true;
  } catch (error) {
    notify(error.message);
    return false;
  } finally { form.inert = false; }
}

const recordGroups = {
  education: {
    heading:"Education", add:"Add education", store:"education",
    fields:{institution:"School or university", degree:"Degree", field:"Field of study"}
  },
  experiences: {
    heading:"Experience", add:"Add experience", store:"experiences",
    fields:{employer:"Employer", title:"Job title"}
  },
  projects: {
    heading:"Projects", add:"Add project", store:"projects",
    fields:{name:"Project name"}
  }
};

function profileRecord(group, entry) {
  const fields = Object.entries(group.fields).map(([key,label]) =>
    `<label class="pr-field">${label}<input data-key="${key}" value="${escapeHTML(entry[key] ?? (key === "employer" ? entry.company : ""))}"></label>`
  ).join("");
  const detailLabel = group === recordGroups.education ? "Additional details" : "Description";
  return `<div class="pr-record">
    <div class="pr-record-fields">${fields}</div>
    <div class="pr-record-detail">
      <label class="pr-field">Dates<input data-key="dates" value="${escapeHTML(entry.dates)}"></label>
      <label class="pr-field">${detailLabel}<textarea data-key="description" rows="2">${escapeHTML(entry.description)}</textarea></label>
    </div>
  </div>`;
}

function sourceLabel() {
  if (personal) return '<a class="pr-source" href="/profile?settings=1">Manage resumes &amp; notes</a>';
  return '<a class="pr-source" href="/assets/Alex-Liu-Resume.pdf" download="Alex-Liu-Resume.pdf"><svg class="pr-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6"/></svg>Alex-Liu-Resume.pdf</a>';
}

function renderProfile(container, ctx) {
  const profile = ctx.state.profile;
  const entries = profile;
  function recordSection(kind) {
    const group = recordGroups[kind];
    const rows = entries[kind].map(entry => profileRecord(group,entry)).join("");
    return `<section class="pr-section" aria-labelledby="pr-${kind}">
      <div class="pr-section-head"><h2 id="pr-${kind}">${group.heading}</h2>
        <button type="button" class="pr-add" data-add="${kind}">+ ${group.add}</button></div>
      <div data-records="${kind}">${rows}</div>
    </section>`;
  }
  container.innerHTML = `<section class="page pr-profile" aria-labelledby="profile-heading">
    <header class="pr-profile-top"><h1 id="profile-heading">Profile &amp; Preferences</h1>
      <a class="pr-preferences-jump" href="#pr-direction">Search preferences ↓</a>${personal ? '<a class="pr-source" href="/settings/accounts">Settings</a>' : ""}</header>
    <form id="profile-editor" class="pr-form pr-card">
      <section class="pr-section" aria-labelledby="pr-personal">
        <header class="pr-section-head"><h2 id="pr-personal">Personal information</h2>${sourceLabel(profile)}</header>
        <div class="pr-contact-fields">
          <label class="pr-field">Full name<input name="name" required autocomplete="name" value="${escapeHTML(entries.name)}"></label>
          <label class="pr-field">Email<input type="email" name="email" autocomplete="email" value="${escapeHTML(entries.email)}"></label>
          <label class="pr-field">Phone<input type="tel" name="phone" autocomplete="tel" value="${escapeHTML(entries.phone)}"></label>
        </div>
      </section>
      ${recordSection("education")}
      <section class="pr-section" aria-labelledby="pr-background">
        <div class="pr-section-head"><h2 id="pr-background">Background &amp; skills</h2></div>
        <label class="pr-field">Background summary<textarea name="summary" rows="2">${escapeHTML(entries.summary)}</textarea></label>
        <label class="pr-field pr-skills-field">Skills (one per line)<textarea name="skills" rows="3">${escapeHTML(entries.skills.join("\n"))}</textarea></label>
        ${entries.skillNotes ? `<label class="pr-field pr-skills-field">Additional skills<textarea name="skillNotes" rows="1">${escapeHTML(entries.skillNotes)}</textarea></label>` : ""}
      </section>
      ${recordSection("experiences")}
      ${(personal || entries.projects.length) ? recordSection("projects") : ""}
      <div class="pr-form-actions">
        <button class="btn secondary" type="button" data-cancel-profile hidden>Discard changes</button>
        <button class="btn primary" type="submit" disabled>Save profile</button>
      </div>
    </form>
    <div class="pr-preferences"></div>
  </section>`;
  const form = container.querySelector("#profile-editor");
  const save = form.querySelector('[type="submit"]');
  const cancel = form.querySelector("[data-cancel-profile]");
  const controls = () => Array.from(form.querySelectorAll("input,textarea"));
  function checkChanges() {
    const dirty = controls().some(field => field.value !== field.defaultValue) || !!form.querySelector("[data-new]");
    form.dataset.dirty = String(dirty);
    save.disabled = !dirty;
    cancel.hidden = !dirty;
  }
  if (personal && !editable) {
    for (const control of form.elements) control.disabled = true;
    form.querySelector(".pr-form-actions").textContent = "This profile uses linked shared sources. Edit the owning sources in Codex.";
  }
  form.addEventListener("input",checkChanges);
  form.addEventListener("click",event => {
    const kind = event.target.closest("[data-add]")?.dataset.add;
    if (!kind) return;
    const list = form.querySelector(`[data-records="${kind}"]`);
    list.insertAdjacentHTML("beforeend",profileRecord(recordGroups[kind],{}));
    list.lastElementChild.dataset.new = "true";
    list.lastElementChild.querySelector("input").focus();
    checkChanges();
  });
  cancel.onclick = () => {
    form.reset();
    form.querySelectorAll("[data-new]").forEach(row => row.remove());
    checkChanges();
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const next = {...ctx.state.profile};
    for (const [key, value] of new FormData(form)) next[key] = value.trim();
    if (!next.name) {form.elements.name.focus(); return;}
    for (const list of form.querySelectorAll("[data-records]")) {
      const kind = list.dataset.records;
      const rows = [];
      for (const row of list.children) {
        const entry = Object.fromEntries(Array.from(row.querySelectorAll("[data-key]"), el => [el.dataset.key,el.value.trim()]));
        if (Object.values(entry).some(Boolean)) rows.push(entry);
      }
      next[recordGroups[kind].store] = rows;
    }
    const fields = {fullName:next.name,email:next.email,phone:next.phone,summary:next.summary,skills:form.elements.skills.value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean),
      skillNotes:next.skillNotes,education:next.education,experiences:next.experiences,projects:next.projects};
    if (!await persist(form, "/api/profile", {revision:state.profileRevision,confirmed:true,fields})) return;
    Object.assign(ctx.state.profile, fields, {name:fields.fullName});
    for (const field of controls()) field.defaultValue = field.value = field.value.trim();
    form.querySelectorAll(".pr-record").forEach(row => {
      if (Array.from(row.querySelectorAll("[data-key]")).every(field => !field.value)) row.remove();
      else delete row.dataset.new;
    });
    checkChanges();
    notify("Profile saved");
  };
  renderPreferences(container.querySelector(".pr-preferences"),ctx);
  container.querySelector(".pr-preferences-jump").onclick = event => {
    event.preventDefault();
    const field = container.querySelector("#pr-direction");
    (field.disabled ? container.querySelector("[name=flexibleDirection]") : field).focus();
  };
}

const locationOptions = ["Any location", "Seattle", "New York", "Remote · US"];
const workModes = ["Remote", "Hybrid", "On-site"];

function renderPreferences(container, ctx) {
  container.innerHTML = `<section class="sp-card" aria-labelledby="pr-preferences-heading">
    <h2 id="pr-preferences-heading">Search preferences</h2>
    <form id="search-preferences">
      <div class="sp-fields">
        <label class="sp-field" for="pr-direction"><span>What role are you looking for? <span class="sp-required" aria-hidden="true">*</span></span>
          ${personal ? '<textarea id="pr-direction" name="direction" rows="2" placeholder="One role per line"></textarea>' : '<input id="pr-direction" name="direction" required maxlength="160" placeholder="e.g. Machine Learning Engineer" autocomplete="off">'}</label>
        <label class="sp-field" for="pr-location"><span>Preferred location <span class="sp-required" aria-hidden="true">*</span></span>
          ${personal ? '<textarea id="pr-location" name="location" rows="2" placeholder="One location per line"></textarea>' : `<select id="pr-location" name="location" required><option value="" disabled>Choose a location</option>${locationOptions.map(city => `<option>${city}</option>`).join("")}</select>`}</label>
      </div>
      ${personal ? '<fieldset class="sp-arrangement"><legend>Flexibility</legend><div><label><input type="checkbox" name="flexibleDirection"> Flexible about roles</label><label><input type="checkbox" name="flexibleLocation"> Flexible about location</label></div></fieldset>' : ""}
      <fieldset class="sp-arrangement"><legend>Work arrangement</legend>
        <div>${workModes.map(mode => `<label><input type="checkbox" name="workMode" value="${mode}"> ${mode}</label>`).join("")}</div>
      </fieldset>
      <label class="sp-field" for="pr-answer"><span>Would you relocate for a full-time role? <small>Optional</small></span>
        <textarea id="pr-answer" name="answer" rows="2" maxlength="800" placeholder="Add your answer…"></textarea></label>
      <div class="sp-actions">
        <button type="button" class="btn secondary" id="cancel-preferences" hidden>Cancel</button>
        <button type="submit" class="btn primary" id="save-preferences" disabled>Save preferences</button>
      </div>
    </form>
  </section>`;
  const form = container.querySelector("form");
  const direction = form.elements.direction;
  const answer = form.elements.answer;
  const location = form.elements.location;
  const modes = Array.from(form.querySelectorAll('[name="workMode"]'));
  const save = form.querySelector("#save-preferences");
  const cancel = form.querySelector("#cancel-preferences");

  function syncFilters() {
    if (!personal) return;
    direction.disabled = form.elements.flexibleDirection.checked;
    location.disabled = form.elements.flexibleLocation.checked;
    direction.required = !direction.disabled;
    location.required = !location.disabled;
    for (const field of [direction, location]) field.labels[0].querySelector(".sp-required").hidden = field.disabled;
  }
  function restore() {
    const settings = ctx.state.profile.searchPreferences || {};
    if (personal) {
      form.elements.flexibleDirection.checked = settings.flexibleDirection;
      form.elements.flexibleLocation.checked = settings.flexibleLocation;
      syncFilters();
    }
    direction.value = settings.direction || "";
    location.value = settings.location || "";
    for (const field of modes) field.checked = (settings.workModes || workModes).includes(field.value);
    answer.value = ctx.state.profile.answer || "";
    direction.setCustomValidity("");
    modes[0].setCustomValidity("");
    form.dataset.dirty = "false";
    save.disabled = true;
    cancel.hidden = true;
  }
  function settings() {
    return {flexibleDirection:personal && form.elements.flexibleDirection.checked, flexibleLocation:personal && form.elements.flexibleLocation.checked, direction:direction.value.trim(), location:location.value.trim(), workModes:modes.filter(field => field.checked).map(field => field.value)};
  }
  function changed() {
    syncFilters();
    const next = settings();
    const stored = ctx.state.profile.searchPreferences || {};
    const dirty = next.flexibleDirection !== stored.flexibleDirection || next.flexibleLocation !== stored.flexibleLocation || next.direction !== (stored.direction || "") || next.location !== (stored.location || "") ||
      String(next.workModes) !== String(stored.workModes || workModes) || answer.value.trim() !== (ctx.state.profile.answer || "");
    direction.setCustomValidity(next.flexibleDirection || next.direction ? "" : "Enter the role you are looking for.");
    modes[0].setCustomValidity(next.workModes.length ? "" : "Choose a work arrangement.");
    form.dataset.dirty = String(dirty);
    save.disabled = !dirty;
    cancel.hidden = !dirty;
  }
  restore();
  form.oninput = changed;
  cancel.onclick = restore;
  form.onsubmit = async event => {
    event.preventDefault();
    changed();
    if (save.disabled || !form.reportValidity()) return;
    const next = {...ctx.state.profile, searchPreferences:settings(), answer:answer.value.trim()};
    const {direction,location,workModes} = next.searchPreferences;
    const splitLines = value => value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const flexibleLocation = personal ? next.searchPreferences.flexibleLocation : location === "Any location";
    const flexibleDirection = next.searchPreferences.flexibleDirection;
    const saved = await persist(form,"/api/preferences", {token:state.token,directions:flexibleDirection ? [] : splitLines(direction),locations:flexibleLocation ? [] : splitLines(location),
      flexibleDirection,flexibleLocation,workModes:workModes.map(mode=>modesToKeys[mode]),relocationAnswer:next.answer});
    if (!saved) return;
    Object.assign(ctx.state.profile,{searchPreferences:next.searchPreferences,answer:next.answer});
    restore();
    notify("Preferences saved");
  };
}

const candidate = state.candidate;
const rules = state.policy?.rules ?? {categories:[],locations:[],workModes:Object.values(modesToKeys)};
renderProfile(document.getElementById("profile-content"), {state:{profile:{
  ...candidate,name:candidate.identity?.fullName || "",email:candidate.contact?.email || "",phone:candidate.contact?.phone || "",
  education:candidate.education || [],experiences:candidate.experiences || [],projects:candidate.projects || [],skills:candidate.skills || [],
  answer:state.policy?.relocationAnswer || "",
  searchPreferences:{direction:rules.categories.join(personal ? "\n" : ", "),location:personal ? rules.locations.join("\n") : rules.locations[0] || "Any location",
    flexibleDirection:personal && !rules.categories.length, flexibleLocation:personal && !rules.locations.length,
    workModes:Object.entries(modesToKeys).filter(([,key])=>rules.workModes.includes(key)).map(([label])=>label)}
}}});

if (personal) window.addEventListener("beforeunload", event => {
  if (document.querySelector('form[data-dirty="true"]')) { event.preventDefault(); event.returnValue = ""; }
});
