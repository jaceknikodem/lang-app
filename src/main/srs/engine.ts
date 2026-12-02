import { SRSReviewResult } from './srs-algorithm.js';

export type SchedulerEngineName = 'fsrs';

/**
 * Minimal scheduling state the engine needs. Words and grammar patterns both
 * satisfy it, so the same engine schedules either without mapping.
 */
export interface SrsState {
  strength: number;
  nextDue: Date;
  lastReview?: Date;
  lastStudied?: Date;
  fsrsDifficulty?: number;
  fsrsStability?: number;
  fsrsLapses?: number;
}

export interface SchedulerEngineUpdate {
  nextDue: Date;
  strength: number;
  intervalDays: number;
  easeFactor: number;
  fsrsDifficulty?: number;
  fsrsStability?: number;
  fsrsLapses?: number;
  fsrsLastRating?: number | null;
}

export interface SchedulerEngine {
  readonly name: SchedulerEngineName;
  initialize(now: Date): SchedulerEngineUpdate;
  update(state: SrsState, review: SRSReviewResult, now: Date): SchedulerEngineUpdate;
  isDue(state: SrsState, now: Date): boolean;
  sortByPriority<T extends SrsState>(items: T[], now: Date): T[];
}
