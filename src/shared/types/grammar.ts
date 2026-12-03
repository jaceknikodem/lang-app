/**
 * Grammar pattern practice types shared between main, preload and renderer.
 */

import { z } from 'zod';

/** Language of the bundled pattern list and of the example generation prompt. */
export const BUNDLED_GRAMMAR_LANGUAGE = 'japanese';

export type GrammarRecall = 0 | 1 | 2 | 3;

export const GrammarRecallSchema = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(2),
  z.literal(3),
]);

/** Shape of one entry in the bundled `data/grammar/patterns.json`. */
export const GrammarPatternSeedSchema = z.object({
  pattern: z.string().min(1),
  explanation: z.string().min(1),
});
export const GrammarPatternSeedListSchema = z.array(GrammarPatternSeedSchema);
export type GrammarPatternSeed = z.infer<typeof GrammarPatternSeedSchema>;

/** A generated sentence pair before it is stored. */
export interface GrammarExampleDraft {
  ja: string;
  en: string;
  /** Hiragana reading written by the LLM, like `sentences.pronunciation`. */
  pronunciation?: string;
}

export interface GrammarExample {
  id: number;
  patternId: number;
  ja: string;
  en: string;
  pronunciation?: string;
  audioPath?: string;
  lastShown?: Date;
}

/** A pattern with its scheduling state (structurally compatible with `SrsState`). */
export interface GrammarPattern {
  id: number;
  pattern: string;
  explanation: string;
  strength: number;
  intervalDays: number;
  easeFactor: number;
  lastReview?: Date;
  /** Epoch for patterns that have never been reviewed. */
  nextDue: Date;
  fsrsDifficulty?: number;
  fsrsStability?: number;
  fsrsLapses?: number;
  fsrsLastRating?: number;
}

/** What the renderer needs to show one practice card. */
export interface GrammarCard {
  patternId: number;
  pattern: string;
  explanation: string;
  example: GrammarExample;
  isNew: boolean;
}

export interface GrammarSkippedPattern {
  id: number;
  pattern: string;
}

export type GrammarNextCardResult = { status: 'card'; card: GrammarCard } | { status: 'done' };

export interface GrammarStats {
  totalPatterns: number;
  /** Patterns with at least one example, i.e. eligible to be practised. */
  practisablePatterns: number;
  dueCount: number;
  skippedCount: number;
  newCount: number;
  newIntroducedToday: number;
}

export interface GrammarScheduleUpdate {
  strength: number;
  intervalDays: number;
  easeFactor: number;
  nextDue: Date;
  lastReview: Date;
  fsrsDifficulty?: number;
  fsrsStability?: number;
  fsrsLapses?: number;
  fsrsLastRating?: number | null;
}

/** Persistence operations the grammar feature needs. Implemented by `GrammarRepository`. */
export interface GrammarStore {
  upsertPatterns(patterns: GrammarPatternSeed[], language: string): Promise<void>;
  insertExamples(patternId: number, examples: GrammarExampleDraft[]): Promise<void>;
  getPattern(patternId: number): Promise<GrammarPattern | null>;
  getPatternExampleCounts(
    language: string
  ): Promise<
    Array<{ patternId: number; pattern: string; explanation: string; exampleCount: number }>
  >;
  /** Reviewed patterns whose `next_due` has passed and that have examples. */
  getDuePatterns(language: string, now: Date, limit: number): Promise<GrammarPattern[]>;
  /** Never-reviewed patterns that have examples, in seed order. */
  getNewPatterns(language: string, limit: number): Promise<GrammarPattern[]>;
  countPatternsIntroducedSince(language: string, since: Date): Promise<number>;
  /** Random example, preferring never-shown, then least recently shown. */
  pickExample(patternId: number): Promise<GrammarExample | null>;
  getExamplesMissingPronunciation(language: string): Promise<Array<{ id: number; ja: string }>>;
  setExamplePronunciation(exampleId: number, pronunciation: string): Promise<void>;
  setPatternSkipped(patternId: number, skipped: boolean): Promise<void>;
  getSkippedPatterns(language: string): Promise<GrammarSkippedPattern[]>;
  markExampleShown(exampleId: number, at: Date): Promise<void>;
  setExampleAudioPath(exampleId: number, audioPath: string): Promise<void>;
  updatePatternSchedule(patternId: number, update: GrammarScheduleUpdate): Promise<void>;
  recordReview(
    patternId: number,
    exampleId: number,
    recall: GrammarRecall,
    at: Date
  ): Promise<void>;
  getStats(language: string, now: Date, introducedSince: Date): Promise<GrammarStats>;
}

/** Renderer-facing API exposed as `window.electronAPI.grammar`. */
export interface GrammarAPI {
  getNextCard: () => Promise<GrammarNextCardResult>;
  submitReview: (patternId: number, exampleId: number, recall: GrammarRecall) => Promise<void>;
  getStats: () => Promise<GrammarStats>;
  /** Permanently hides a pattern from practice until restored. */
  skipPattern: (patternId: number) => Promise<void>;
  unskipPattern: (patternId: number) => Promise<void>;
  getSkippedPatterns: () => Promise<GrammarSkippedPattern[]>;
}
