import { SchedulerEngine, SchedulerEngineUpdate, SrsState } from './engine.js';
import { SRSReviewResult } from './srs-algorithm.js';
import { differenceInDays, addDays } from 'date-fns';
const DEFAULT_DIFFICULTY = 5;
const DEFAULT_STABILITY = 1;
const MAX_DIFFICULTY = 10;
const MIN_DIFFICULTY = 1;
// Caps growth so dates stay valid and long-neglected items still resurface within a year.
const MAX_STABILITY_DAYS = 365;
// Higher difficulty = harder item, so failing raises it and answering easily lowers it.
const DIFFICULTY_ADJUSTMENTS: Record<0 | 1 | 2 | 3, number> = {
  0: 1.0,
  1: 0.4,
  2: 0,
  3: -0.3,
};
// Stability is the number of days until the next review at a "good" rating; the rating
// scales it. (Deriving the interval from -stability * ln(retention) gave ~0.05 * stability
// for easy answers, so intervals never grew past one day.)
const INTERVAL_MULTIPLIER: Record<0 | 1 | 2 | 3, number> = {
  0: 1,
  1: 0.8,
  2: 1,
  3: 1.3,
};
const STRENGTH_DELTA: Record<0 | 1 | 2 | 3, number> = {
  0: -30,
  1: 5,
  2: 15,
  3: 25,
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function diffInDays(start: Date | undefined, end: Date): number {
  if (!start) {
    return 0;
  }
  return Math.max(0, differenceInDays(end, start));
}

export class FsrsEngine implements SchedulerEngine {
  readonly name = 'fsrs' as const;

  initialize(now: Date): SchedulerEngineUpdate {
    const nextDue = addDays(now, 1);

    return {
      nextDue,
      strength: 20,
      intervalDays: 1,
      easeFactor: 2.5,
      fsrsDifficulty: DEFAULT_DIFFICULTY,
      fsrsStability: DEFAULT_STABILITY,
      fsrsLapses: 0,
      fsrsLastRating: null,
    };
  }

  update(word: SrsState, review: SRSReviewResult, now: Date): SchedulerEngineUpdate {
    const recall = review.recall;
    const previousDifficulty = word.fsrsDifficulty ?? DEFAULT_DIFFICULTY;
    const previousStability = Math.max(word.fsrsStability ?? DEFAULT_STABILITY, 0.1);
    const elapsedDays = diffInDays(word.lastReview ?? word.lastStudied, now);
    const retrievability = Math.exp(-elapsedDays / previousStability);

    const difficultyAdjustment = DIFFICULTY_ADJUSTMENTS[recall];
    const newDifficulty = clamp(
      previousDifficulty + difficultyAdjustment,
      MIN_DIFFICULTY,
      MAX_DIFFICULTY
    );

    let lapses = word.fsrsLapses ?? 0;
    let newStability: number;

    if (!word.lastReview) {
      // Treat as learning phase
      const base = recall === 0 ? 0.8 : recall === 1 ? 1.2 : recall === 2 ? 2.5 : 4.0;
      newStability = base;
      if (recall === 0) {
        lapses += 1;
      }
    } else if (recall === 0) {
      lapses += 1;
      const rawStability = previousStability * 0.35;
      newStability = Math.max(0.4, rawStability);
    } else {
      const growthFactor = recall === 1 ? 0.6 : recall === 2 ? 1.0 : 1.4;
      const difficultyFactor = Math.exp(-(newDifficulty - 5) / 6);
      const stabilityGain =
        previousStability * growthFactor * difficultyFactor * (1 - retrievability);
      const maxStability = previousStability * (1 + growthFactor * 1.2);
      const rawStability = previousStability + stabilityGain;
      newStability = clamp(rawStability, 0.4, maxStability);
    }

    newStability = Math.min(newStability, MAX_STABILITY_DAYS);
    const rawIntervalDays = newStability * INTERVAL_MULTIPLIER[recall];
    const scheduledIntervalDays = recall === 0 ? 1 : Math.max(1, Math.round(rawIntervalDays));

    const intervalWithFuzz = this.applyIntervalFuzz(scheduledIntervalDays, recall);

    const nextDue = addDays(now, intervalWithFuzz);

    const previousStrength = word.strength ?? 20;
    const strengthDelta = STRENGTH_DELTA[recall];
    const rawStrength = previousStrength + strengthDelta;
    const newStrength = Math.max(0, rawStrength);

    const rawEaseFactor = 1.3 + (10 - newDifficulty) * 0.12;
    const easeFactor = clamp(rawEaseFactor, 1.3, 3.0);

    const result = {
      nextDue,
      strength: newStrength,
      intervalDays: intervalWithFuzz,
      easeFactor,
      fsrsDifficulty: newDifficulty,
      fsrsStability: newStability,
      fsrsLapses: lapses,
      fsrsLastRating: recall,
    };

    return result;
  }

  isDue(word: SrsState, now: Date): boolean {
    return word.nextDue <= now;
  }

  sortByPriority<T extends SrsState>(words: T[], now: Date): T[] {
    return [...words].sort((a, b) => {
      const priorityA = this.computePriorityScore(a, now);
      const priorityB = this.computePriorityScore(b, now);
      return priorityB - priorityA;
    });
  }

  private computePriorityScore(word: SrsState, now: Date): number {
    const stability = Math.max(word.fsrsStability ?? DEFAULT_STABILITY, 0.1);
    const difficulty = word.fsrsDifficulty ?? DEFAULT_DIFFICULTY;
    const overdueDays = differenceInDays(now, word.nextDue);
    const elapsedSinceReview = diffInDays(word.lastReview ?? word.lastStudied, now);
    const retrievability = Math.exp(-elapsedSinceReview / stability);
    const dueBonus = overdueDays > 0 ? overdueDays + 1 : 0;
    const futurePenalty = overdueDays <= 0 ? -retrievability : 0;
    const stabilityPenalty = stability / 10;
    const difficultyBonus = difficulty / 10;
    const lapsePenalty = (word.fsrsLapses ?? 0) * 0.2;

    return dueBonus + futurePenalty + difficultyBonus - stabilityPenalty - lapsePenalty;
  }

  private applyIntervalFuzz(intervalDays: number, recall: 0 | 1 | 2 | 3): number {
    if (intervalDays <= 1) {
      return intervalDays;
    }

    const fuzzRange = recall === 3 ? 0.15 : recall === 2 ? 0.1 : 0.05;
    const min = intervalDays * (1 - fuzzRange);
    const max = intervalDays * (1 + fuzzRange);
    const fuzzed = Math.round(this.randomInRange(min, max));

    return Math.max(1, fuzzed);
  }

  private randomInRange(min: number, max: number): number {
    return min + Math.random() * (max - min);
  }
}
