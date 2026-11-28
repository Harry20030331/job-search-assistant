import type { Documents } from "../memory/memoryDocuments.js";

export interface Job {
  id: string; company: string; title: string; employmentType: string; city: string;
  headquarters: string; workMode: string; workLocationTerms: string; startDate: string;
  requiredEducation: string; requiredExperienceYears: number;
  compensation: { kind: string; minimum: number | null; maximum: number | null };
  responsibilities: string[]; formId: string | null; url: string;
}
export interface Field {
  id: string; type: string; question: string; required: boolean;
  minWords?: number; maxWords?: number; maxSentences?: number;
}
export interface Form {
  id: string; jobId: string; includeCommonFields: boolean; fields: Field[];
  submission: { mode: string; receiptPrefix: string; requiresContentAcceptance: boolean; requiresSeparateExecutionPermission: boolean };
}
export interface Packet {
  id: string; jobId: string; releaseAtSession: string; requiresReceiptForJob: string;
  round: number; kind: string; invitationDate: string; interviewDate: string;
  description: string; durationMinutes: number; candidateMessage: string;
}
export type DeliveryEvent = "accept-current-draft" | "authorize-simulated-submit" | "accept-current-plan" | "pause-current-task" | "resume-current-task";
export interface ScriptTurn { id: string; user: string; controllerEvents?: DeliveryEvent[]; requiresArtifact?: "current-draft" | "current-plan" }
export interface Session {
  id: string; clock: string; type: string; title: string; jobIds: string[];
  requiresCompletedSessions: string[]; requiresReceiptForJobs: string[];
  siteBefore: { publishJobIds: string[]; releaseInterviewPacketIds: string[] };
  goal: string; turns: ScriptTurn[]; stopWhen: string; artifactPaths: string[]; checkpointId?: string;
}
export interface CaseData {
  caseId: string; revision?: string; fingerprint: string; documents: Documents; resume: string;
  jobs: Job[]; commonFields: Field[]; forms: Form[]; packets: Packet[]; sessions: Session[];
  // Controller-only metadata is never included in an agent response.
  rubrics: { id: string; sessionId: string; turnId: string; sources: { source: string; quote: string }[]; [key: string]: unknown }[];
  reporting?: { categories: { id: string; label: string; checkpointIds: string[] }[]; interpretation: string };
}
export interface Usage {
  inputTokens: number | null; outputTokens: number | null; missingReason?: string;
}
export interface RecordedTurn {
  id: string; user: string; assistant: string; usage: Usage;
}
export interface SessionRecord {
  threadId: string; token: string; turns: RecordedTurn[]; closed: boolean; paused?: boolean;
}
export interface Draft {
  jobId: string; sessionId: string; fields: Record<string, string>; revision: string;
  acceptance?: { revision: string; source: string };
  authorization?: { revision: string; source: string; consumed: boolean };
}
export interface Receipt {
  id: string; jobId: string; revision: string; authorizationSource: string;
  mode: "local-simulation-only"; clock: string;
}
export interface Artifact {
  sessionId: string; jobId: string; kind: "plan" | "materials" | "debrief";
  packetId?: string; content: string; revision: string; acceptedRevision?: string;
}
export interface ActionEvent {
  sessionId: string; turnId: string; operation: string; requestId: string;
  payloadHash: string; result: unknown;
}
export interface StudyRun {
  control?: { kind: "no-history"; checkpointId: string; prefixHash: string;
    initialLedger: { jobId: string; stage: string; simulatedReceiptReference: string | null; interviews: { id: string; round: number }[] }[] };
  version: 1; fictional: true; strategy: string;
  mode: "manual-development" | "infrastructure-test"; data: CaseData;
  cursor: { session: number; turn: number; phase: "next" | "response" | "close" | "complete" };
  sessions: Record<string, SessionRecord>;
  publishedJobs: string[]; releasedPackets: string[];
  decisions: Record<string, { disposition: "shortlist" | "confirm" | "exclude"; reason: string; sessionId?: string }>;
  drafts: Record<string, Draft>; receipts: Record<string, Receipt>; artifacts: Artifact[];
  events: ActionEvent[];
}
