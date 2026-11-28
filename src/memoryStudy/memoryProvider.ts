import { SourceLinkedSessionMemory } from '../memory/sessionMemory.js';
import type { Documents } from '../memory/memoryDocuments.js';

/** Evaluator bridge to the existing memory lifecycle; baseline implementations stay external. */
export type PilotMemory = Pick<SourceLinkedSessionMemory, 'open' | 'append' | 'close' | 'source' | 'search'> & {
  inspect(): Promise<{revision: number; sessions: {id: string; closed: boolean; review?: unknown; turns: unknown}[]}>;
};
export interface StudyMemoryProvider {
  strategy: string;
  initialize(root: string, documents: Documents): Promise<unknown>;
  connect(root: string): PilotMemory;
}
export const referenceMemoryProvider: StudyMemoryProvider = {
  strategy: 'source-linked-preferences',
  initialize: (root, documents) => SourceLinkedSessionMemory.initialize(root, documents),
  connect: root => new SourceLinkedSessionMemory(root)
};
