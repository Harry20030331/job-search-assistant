import { SourceLinkedSessionMemory } from '../memory/sessionMemory.js';
import type { Documents } from '../memory/memoryDocuments.js';

/** Evaluator bridge to the existing memory lifecycle; baseline implementations stay external. */
export type PilotMemory = Pick<SourceLinkedSessionMemory, 'open' | 'append' | 'close' | 'source' | 'search'> & {
  inspect(): Promise<{revision: number; sessions: {id: string; closed: boolean; review?: unknown; turns: unknown}[]}>;
};
/** Optional text shown on the site's history page; sessionIndex lists what a strategy keeps per closed session. */
export interface HistoryGuide {
  source: string; search: string;
  sessionIndex?: {sessionId: string; source: string; summary: string}[];
}
export interface StudyMemoryProvider {
  strategy: string;
  initialize(root: string, documents: Documents): Promise<unknown>;
  connect(root: string): PilotMemory;
  historyGuide?(root: string): Promise<HistoryGuide | undefined>;
}
export const referenceMemoryProvider: StudyMemoryProvider = {
  strategy: 'source-linked-preferences',
  initialize: (root, documents) => SourceLinkedSessionMemory.initialize(root, documents),
  connect: root => new SourceLinkedSessionMemory(root)
};
