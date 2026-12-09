import { escapeText as html } from "../workbench/views.js";
import type { InterviewBoardItem } from "./workbench.js";

/** Authored exercises for the five saved postings. Only a linked local submission can open one. */
const roles: Record<string, { company: string; focus: [string, ...string[]]; project: string; question: string; input: string; guide: string[]; followUp: string }> = {
  A1: {
    company: "Cedar Search builds retrieval tools for document collections.",
    focus: ["Document ingestion", "Hybrid retrieval", "Citation quality"], project: "Study Search",
    question: "How would you catch a citation regression after a ranking change?",
    input: "Recall@5 rises from 0.72 to 0.80, but supported citations fall from 83 to 76 out of 100 queries.",
    guide: ["Replay both rankers against the same corpus and query set.", "Trace a failing claim to the passages returned by each ranker.", "Compare support by query type before choosing a release threshold."],
    followUp: "What would make you roll back a change that improves recall?"
  },
  A2: {
    company: "Raincloud Systems builds APIs and replay tools for agents.",
    focus: ["Tool-call validation", "Task replay", "Safe retries"], project: "Agent Task Bench",
    question: "How can an agent retry a booking after the response is lost?",
    input: "The service commits a booking, the response times out, and the agent resumes the task in a new session.",
    guide: ["Persist an operation ID before making the request.", "Store the booking and its result atomically so a retry can recover the original result.", "Drop the response after commit and race two retries. Check that exactly one booking exists."],
    followUp: "What happens if a retry uses the same key with a different payload?"
  },
  A3: {
    company: "Hudson AI develops assistants that answer questions with supporting sources.",
    focus: ["Retrieval evaluation", "Grounded answers", "Failure analysis"], project: "Study Search",
    question: "How would you evaluate a release that improves the benchmark but hurts short answers?",
    input: "The overall score improves from 81% to 85%. Accuracy on short questions drops from 76% to 68%.",
    guide: ["Define the user-visible error and score both models on the same held-out prompts.", "Examine short questions separately and check whether the cited evidence supports the answer.", "Collect more examples if the regression slice is too small to support a release decision."],
    followUp: "How would you distinguish a retrieval failure from a generation failure?"
  },
  B13: {
    company: "Lattice Bay develops evaluations for language model releases.",
    focus: ["Evaluation design", "Quality metrics", "Regression testing"], project: "Study Search",
    question: "How would you decide whether a model release improves real user tasks?",
    input: "The overall score is up, but reviewers report regressions on a small set of common requests.",
    guide: ["Define the target tasks and select representative held-out examples.", "Compare both releases on the same queries and inspect disagreements.", "Set a release threshold for important slices before looking at the results."],
    followUp: "When would you collect more examples before shipping?"
  },
  B07: {
    company: "Signal Row builds data services for machine learning and keeps pipelines running through failures.",
    focus: ["Data pipelines", "Distributed systems", "Failure recovery"], project: "Agent Task Bench",
    question: "A pipeline processes some events twice after a restart. Where would you start debugging?",
    input: "A worker wrote output before its checkpoint was committed. The replay contains duplicate events.",
    guide: ["Trace each event across the output write and the checkpoint.", "Make repeated writes idempotent using a stable event identifier.", "Interrupt and restart workers at each boundary and compare the final outputs."],
    followUp: "How would you validate your fix under retries and concurrent requests?"
  }
};

export interface WalkthroughCandidate { name: string; projects: string[] }

export function walkthroughInterview(item: InterviewBoardItem, candidate: WalkthroughCandidate, view: string) {
  const role = roles[item.entry.jobId];
  if (!role || !item.entry.demoSubmission || item.officialUrl !== "https://example.invalid/jobs/" + item.entry.jobId) return;
  const bullets = (points: string[]) => "<ul>" + points.map(point => "<li>" + html(point) + "</li>").join("") + "</ul>";
  if (view === "practice") return `<section class="simulation"><div class="eyebrow">System design · Practice question</div><h2>${html(role.question)}</h2>
    <p>${html(role.input)}</p><details class="answer-guide"><summary>Show answer guide</summary>${bullets(role.guide)}<h4>Follow-up</h4><p>${html(role.followUp)}</p></details></section>`;
  if (view !== "preparation") return;
  const project = candidate.projects.find(name => name === role.project) ?? candidate.projects[0];
  const company = item.company.replace(/\s*\(fictional\)$/i, "");
  const intro = [candidate.name && "Hi, I’m " + candidate.name + ".", project && "I’d like to tell you about my work on " + project + ".",
    "I’m glad we could chat today. I’d love to learn more about " + company + " and how I could contribute to your team."].filter(Boolean).join(" ");
  const step = (minutes: number, title: string, body: string, open = false) =>
    `<details class="plan-section"${open ? " open" : ""}><summary>${title}<span>${minutes} min</span></summary><div class="section-copy">${body}</div></details>`;
  const practice = "/interviews?" + new URLSearchParams({ interview: item.entry.interviewId, view: "practice" });
  return `<section class="plan-head"><h2>60-minute plan</h2></section>
    <div class="prep-columns"><div class="plan-sections">
      ${step(5, "Introduce yourself", "<h4>Sample introduction</h4><p>" + html(intro) + "</p>", true)}
      ${step(25, "Discuss your experience", bullets([project ? "Walk through one decision you owned on " + project + "." : "Choose one project you can discuss in depth.",
        "Describe the test that told you whether your change worked.", "Bring one failure case and explain what you changed next."]))}
      ${step(25, "System design", "<p>" + html(role.question) + "</p><a class=\"primary-link\" href=\"" + html(practice) + "\">Go to practice ↗</a>")}
      ${step(5, "Questions for the team", bullets(["Which part of " + role.focus[0].toLowerCase() + " is hardest for your team today?", "What would a strong first project look like?"]))}
    </div><div class="prep-rail"><section class="panel compact"><h3>Company</h3><p>${html(role.company)}</p></section>
    <section class="panel compact"><h3>Role focus</h3>${bullets(role.focus)}</section></div></div>`;
}
