/**
 * Fills grammar patterns with LLM-written example sentences.
 *
 * Failures are collected per pattern rather than thrown so one bad LLM reply
 * doesn't abandon a long batch run; the report tells the caller what to retry.
 */

import { BUNDLED_GRAMMAR_LANGUAGE } from '../../shared/types/grammar.js';
import type { GrammarExampleDraft, GrammarStore } from '../../shared/types/grammar.js';
import { getLogger } from '../utils/logger.js';
import { Logger } from '../../shared/utils/logger.js';
import { ensureError } from '../../shared/utils/error.js';

export interface GrammarExampleSource {
  generateGrammarExamples(
    pattern: string,
    explanation: string,
    count: number
  ): Promise<GrammarExampleDraft[]>;
  /** Existing vocabulary pipeline for hiragana readings; returns '' for entries it can't convert. */
  convertToPronunciation(sentences: string[], language: string): Promise<string[]>;
}

export interface GrammarExampleFillReport {
  generated: number;
  failed: Array<{ pattern: string; error: string }>;
}

export class GrammarExampleGenerator {
  private readonly logger: Logger;

  constructor(
    private readonly store: GrammarStore,
    private readonly source: GrammarExampleSource
  ) {
    this.logger = getLogger();
  }

  /**
   * @param targetPerPattern examples each pattern should end up with
   * @param maxPerRequest cap per LLM call; models degrade on very long lists
   */
  async fillMissingExamples(
    targetPerPattern: number,
    maxPerRequest: number
  ): Promise<GrammarExampleFillReport> {
    const report: GrammarExampleFillReport = { generated: 0, failed: [] };
    const counts = await this.store.getPatternExampleCounts(BUNDLED_GRAMMAR_LANGUAGE);

    for (const { patternId, pattern, explanation, exampleCount } of counts) {
      const missing = targetPerPattern - exampleCount;
      if (missing <= 0) {
        continue;
      }

      try {
        // Chunked because models degrade on long lists; chunk sizes are fixed up front so
        // duplicates that the store ignores can't turn this into an endless loop.
        for (let remaining = missing; remaining > 0; remaining -= maxPerRequest) {
          const examples = await this.source.generateGrammarExamples(
            pattern,
            explanation,
            Math.min(remaining, maxPerRequest)
          );
          await this.store.insertExamples(patternId, examples);
          report.generated += examples.length;
          this.logger.info('Generated grammar examples', { pattern, count: examples.length });
        }
      } catch (error) {
        const message = ensureError(error).message;
        this.logger.warn('Grammar example generation failed', { pattern, error: message });
        report.failed.push({ pattern, error: message });
      }
    }
    return report;
  }

  /**
   * Backfills readings for examples stored without one (the generation reply omitted it,
   * or the example predates the column). Uses the same converter as vocabulary sentences.
   */
  async fillMissingPronunciations(batchSize: number): Promise<GrammarExampleFillReport> {
    const report: GrammarExampleFillReport = { generated: 0, failed: [] };
    const missing = await this.store.getExamplesMissingPronunciation(BUNDLED_GRAMMAR_LANGUAGE);

    for (let start = 0; start < missing.length; start += batchSize) {
      const batch = missing.slice(start, start + batchSize);
      try {
        const readings = await this.source.convertToPronunciation(
          batch.map((example) => example.ja),
          BUNDLED_GRAMMAR_LANGUAGE
        );
        for (const [i, example] of batch.entries()) {
          const reading = readings[i]?.trim();
          if (!reading) {
            report.failed.push({ pattern: example.ja, error: 'No pronunciation returned' });
            continue;
          }
          await this.store.setExamplePronunciation(example.id, reading);
          report.generated += 1;
        }
      } catch (error) {
        const message = ensureError(error).message;
        this.logger.warn('Grammar pronunciation backfill failed', { error: message });
        for (const example of batch) {
          report.failed.push({ pattern: example.ja, error: message });
        }
      }
    }
    return report;
  }
}
