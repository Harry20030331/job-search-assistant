import { readFile } from "node:fs/promises";
import { createMatchingWorkspace } from "../matching/intake.js";
import { upsertJob } from "../jobs/jobLibrary.js";
import { saveWebsiteResume } from "./profileStore.js";
import type { ReviewItem } from "../review/reviewStore.js";

// The fictional resume and five selected postings from the product video.
export const walkthroughPdf = new URL("./assets/Alex-Liu-Resume.pdf", import.meta.url);
export const walkthroughPdfHash = "74f64561efd2eacf88ef1fd8df7a3cd79f6be1fc26547d259a9a608f305c9426";
const candidate = {
  schemaVersion: 2, fictional: true, identity: { fullName: "Alex Liu" },
  contact: { email: "alex@alexliu.test", phone: "+1 202 555 0142", currentLocation: "Seattle, WA" },
  summary: "Early-career software engineer completing an MS in Computer Science. My work focuses on information retrieval, applied language models and reliable agent workflows.",
  skills: ["Python", "TypeScript", "SQL", "Git", "pytest", "FastAPI", "information retrieval and retrieval evaluation"],
  skillNotes: "Working knowledge of PyTorch and Docker fundamentals.",
  education: [
    { institution: "Cascadia Institute of Technology", degree: "Master of Science", field: "Computer Science", dates: "Sep 2025 - Jun 2027 (expected)", description: "Coursework: Information Retrieval, Machine Learning, Distributed Systems, AI Agents" },
    { institution: "Pacific Coast University", degree: "Bachelor of Science", field: "Computer Science", dates: "Sep 2021 - Jun 2025", description: "" }
  ],
  experiences: [
    { employer: "Alderpoint Search", title: "Software Engineering Intern", dates: "Jun - Aug 2026", description: "Built a Python search prototype with hybrid retrieval and citation checks. Curated 180 synthetic evaluation questions and improved Recall@5 from 0.64 to 0.79 on a 60-question development set." },
    { employer: "Cascadia Institute of Technology", title: "Graduate Research Assistant", dates: "Jan - May 2026", description: "Compared sparse and dense retrieval, maintained reproducible experiment configurations and analyzed citation failures for an internal lab report." }
  ],
  projects: [
    { name: "Study Search", dates: "Sep 2026 - Present", description: "Built ingestion, evaluation and a local review interface for a retrieval assistant. Added source citations and deterministic regression checks for synthetic course notes." },
    { name: "Agent Task Bench", dates: "Feb - May 2026", description: "Built a tool-using assistant with a three-person team. Owned tool validation and failure analysis for tasks with explicit approval gates and replayable interactions." }
  ]
};

const jobs = [
  ["A1", "Cedar Search", "Software Engineer, Retrieval — New Grad", "Seattle, WA", "Build document ingestion and hybrid retrieval with citation evaluation. The team works in Seattle three days a week."],
  ["A2", "Raincloud Systems", "Software Engineer, Agent Infrastructure — New Grad", "US Remote — Washington eligible", "Build Python tools for reliable agent execution, tool validation and replay."],
  ["A3", "Hudson AI", "Applied LLM Engineer — New Grad", "New York, NY", "Evaluate retrieval and source-grounded assistants. The team works in the New York office four days a week."],
  ["B13", "Lattice Bay", "Applied ML Engineer", "Remote · US", "Develop realistic evaluation tasks for language models and measure how a release affects user tasks."],
  ["B07", "Signal Row", "ML Infrastructure Engineer", "New York, NY", "Build reliable data services and investigate pipeline failures and recovery."]
] as const;

export async function createWalkthroughWorkspace(root: string) {
  const { paths, context } = await createMatchingWorkspace(root, {
    candidate, confirmed: true, reference: "CareerOS product walkthrough",
    preferences: "Machine learning engineering roles. Confirm location and office schedules with the candidate.",
    rules: { categories: ["Machine Learning Engineer"], locations: [], workModes: ["remote", "hybrid", "onsite"], excludedCompanies: [], excludedJobIds: [], limit: 10, perCompany: 2 }
  }, null);
  await saveWebsiteResume(root, { token: context.token, category: "llm", approved: true, filename: "Alex-Liu-Resume.pdf", base64: (await readFile(walkthroughPdf)).toString("base64") });
  for (const [jobId, company, title, location, note] of jobs) {
    const date = jobId.startsWith("A") ? "2026-11-04" : "2026-12-07";
    await upsertJob(paths.opportunities, { jobId, company, title, location, note, category: "llm", sources: ["user-provided"], firstSeen: date, lastVerified: date, officialUrl: "https://example.invalid/jobs/" + jobId });
  }
}

export function walkthroughQuestions(jobId: string, relocation: string): ReviewItem["questions"] {
  const office = jobId === "A1" ? "Seattle office three days" : jobId === "A3" ? "New York office four days" : undefined;
  if (office) {
    const schedule = office.replace("office", "").replace(/ +/g, " ").toLowerCase() + " a week";
    const answer = relocation.toLowerCase().trim().replace(/on[- ]site/g, "onsite").replace(/[.!]$/, "");
    const selectedOptionId = answer === "i can work onsite in " + schedule ? "yes"
      : answer === "i cannot work onsite in " + schedule ? "no" : undefined;
    return [{ id: "office-schedule", prompt: "Can you work in the " + office + " a week?", required: true, selectedOptionId, options: [{ id: "yes", label: "Yes" }, { id: "no", label: "No" }] }];
  }
  return jobId === "B07" ? [{ id: "role-interest", prompt: "Why does this role interest you?", required: true }] : [];
}
