/**
 * Grammar pattern practice: decides which pattern/example to show next and
 * schedules patterns after self-scored reviews.
 *
 * Scheduling is per pattern (not per sentence) so a well-known pattern is shown
 * less often no matter how many examples it has.
 */

import { startOfDay } from 'date-fns';
import { FsrsEngine } from '../srs/fsrs-engine.js';
import { SchedulerEngine } from '../srs/engine.js';
import {
  GrammarExample,
  GrammarNextCardResult,
  GrammarPattern,
  GrammarPatternSeed,
  GrammarRecall,
  GrammarSkippedPattern,
  GrammarStats,
  GrammarStore,
} from '../../shared/types/grammar.js';
import { ensureError } from '../../shared/utils/error.js';
import { getLogger } from '../utils/logger.js';
import { Logger } from '../../shared/utils/logger.js';

/** Brand-new patterns introduced per day, so a fresh install doesn't dump the whole list. */
export const NEW_PATTERNS_PER_DAY = 5;
const DUE_CANDIDATE_LIMIT = 20;

/** Synthesises speech for a sentence and returns the stored (relative) audio path. */
export type GrammarAudioGenerator = (text: string, language: string) => Promise<string>;

export class GrammarService {
  private readonly logger: Logger;

  constructor(
    private readonly store: GrammarStore,
    private readonly generateAudio: GrammarAudioGenerator,
    private readonly getLanguage: () => Promise<string>,
    private readonly engine: SchedulerEngine = new FsrsEngine()
  ) {
    this.logger = getLogger();
  }

  /** Idempotent: keeps learner schedules, refreshes explanations from the JSON. */
  async seedPatterns(seeds: GrammarPatternSeed[], language: string): Promise<void> {
    await this.store.upsertPatterns(seeds, language);
    this.logger.info('Grammar patterns seeded', { count: seeds.length, language });
  }

  async getNextCard(now: Date = new Date()): Promise<GrammarNextCardResult> {
    const language = await this.getLanguage();
    const next = await this.chooseNextPattern(language, now);
    if (!next) {
      return { status: 'done' };
    }

    const example = await this.store.pickExample(next.pattern.id);
    if (!example) {
      throw new Error(`Grammar pattern ${next.pattern.id} has no examples`);
    }
    await this.store.markExampleShown(example.id, now);
    const audioPath = await this.ensureAudio(example, language);

    return {
      status: 'card',
      card: {
        patternId: next.pattern.id,
        pattern: next.pattern.pattern,
        explanation: next.pattern.explanation,
        example: { ...example, audioPath },
        isNew: next.isNew,
      },
    };
  }

  async submitReview(
    patternId: number,
    exampleId: number,
    recall: GrammarRecall,
    now: Date = new Date()
  ): Promise<void> {
    const pattern = await this.store.getPattern(patternId);
    if (!pattern) {
      throw new Error(`Grammar pattern ${patternId} not found`);
    }

    const update = this.engine.update(pattern, { recall }, now);
    await this.store.updatePatternSchedule(patternId, { ...update, lastReview: now });
    await this.store.recordReview(patternId, exampleId, recall, now);

    this.logger.debug('Grammar review recorded', {
      patternId,
      recall,
      intervalDays: update.intervalDays,
    });
  }

  async skipPattern(patternId: number): Promise<void> {
    await this.store.setPatternSkipped(patternId, true);
    this.logger.info('Grammar pattern skipped', { patternId });
  }

  async unskipPattern(patternId: number): Promise<void> {
    await this.store.setPatternSkipped(patternId, false);
    this.logger.info('Grammar pattern restored', { patternId });
  }

  async getSkippedPatterns(): Promise<GrammarSkippedPattern[]> {
    return this.store.getSkippedPatterns(await this.getLanguage());
  }

  async getStats(now: Date = new Date()): Promise<GrammarStats> {
    return this.store.getStats(await this.getLanguage(), now, startOfDay(now));
  }

  /**
   * Audio is generated on first use rather than at seed time (hundreds of sentences
   * would make seeding slow). A synthesis failure must not block practice, so the
   * card is shown without sound and generation is retried the next time it appears.
   */
  private async ensureAudio(
    { id: exampleId, ja, audioPath: existing }: GrammarExample,
    language: string
  ): Promise<string | undefined> {
    if (existing) {
      return existing;
    }
    try {
      const audioPath = await this.generateAudio(ja, language);
      await this.store.setExampleAudioPath(exampleId, audioPath);
      return audioPath;
    } catch (error) {
      this.logger.warn('Grammar example audio generation failed', {
        exampleId,
        error: ensureError(error).message,
      });
      return undefined;
    }
  }

  private async chooseNextPattern(
    language: string,
    now: Date
  ): Promise<{ pattern: GrammarPattern; isNew: boolean } | null> {
    const due = await this.store.getDuePatterns(language, now, DUE_CANDIDATE_LIMIT);
    if (due.length > 0) {
      return { pattern: this.engine.sortByPriority(due, now)[0], isNew: false };
    }

    const introducedToday = await this.store.countPatternsIntroducedSince(
      language,
      startOfDay(now)
    );
    if (introducedToday >= NEW_PATTERNS_PER_DAY) {
      return null;
    }
    const [fresh] = await this.store.getNewPatterns(language, 1);
    return fresh ? { pattern: fresh, isNew: true } : null;
  }
}
