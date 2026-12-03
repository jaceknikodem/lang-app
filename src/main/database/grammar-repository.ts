/**
 * Grammar pattern practice: patterns, their example sentences and review history.
 *
 * Dates are written as ISO strings from JS (never CURRENT_TIMESTAMP) so that
 * string comparison in SQL stays consistent with how `words.next_due` is stored.
 */

import {
  GrammarExample,
  GrammarExampleDraft,
  GrammarPattern,
  GrammarPatternSeed,
  GrammarRecall,
  GrammarScheduleUpdate,
  GrammarSkippedPattern,
  GrammarStats,
  GrammarStore,
} from '../../shared/types/grammar.js';
import { BaseRepository } from './base-repository.js';

const EPOCH = new Date(0);
const HAS_EXAMPLES = 'EXISTS (SELECT 1 FROM grammar_examples e WHERE e.pattern_id = p.id)';

function mapRowToPattern(row: Record<string, unknown>): GrammarPattern {
  return {
    id: row.id as number,
    pattern: row.pattern as string,
    explanation: row.explanation as string,
    strength: row.strength as number,
    intervalDays: row.interval_days as number,
    easeFactor: row.ease_factor as number,
    lastReview: row.last_review ? new Date(row.last_review as string) : undefined,
    nextDue: row.next_due ? new Date(row.next_due as string) : EPOCH,
    fsrsDifficulty: row.fsrs_difficulty as number,
    fsrsStability: row.fsrs_stability as number,
    fsrsLapses: row.fsrs_lapses as number,
    fsrsLastRating: (row.fsrs_last_rating as number | null) ?? undefined,
  };
}

function mapRowToExample(row: Record<string, unknown>): GrammarExample {
  return {
    id: row.id as number,
    patternId: row.pattern_id as number,
    ja: row.ja as string,
    en: row.en as string,
    pronunciation: (row.pronunciation as string | null) ?? undefined,
    audioPath: (row.audio_path as string | null) ?? undefined,
    lastShown: row.last_shown ? new Date(row.last_shown as string) : undefined,
  };
}

export class GrammarRepository extends BaseRepository implements GrammarStore {
  async upsertPatterns(patterns: GrammarPatternSeed[], language: string): Promise<void> {
    this.query('Failed to upsert grammar patterns', (db) => {
      // Update only the explanation on conflict so JSON edits propagate without
      // resetting a learner's schedule.
      const stmt = db.prepare(`
        INSERT INTO grammar_patterns (pattern, explanation, language) VALUES (?, ?, ?)
        ON CONFLICT(pattern) DO UPDATE SET explanation = excluded.explanation
      `);
      db.transaction(() => {
        for (const { pattern, explanation } of patterns) {
          stmt.run(pattern, explanation, language);
        }
      })();
    });
  }

  async insertExamples(patternId: number, examples: GrammarExampleDraft[]): Promise<void> {
    this.query('Failed to insert grammar examples', (db) => {
      const stmt = db.prepare(
        'INSERT OR IGNORE INTO grammar_examples (pattern_id, ja, en, pronunciation) VALUES (?, ?, ?, ?)'
      );
      db.transaction(() => {
        for (const { ja, en, pronunciation } of examples) {
          stmt.run(patternId, ja, en, pronunciation ?? null);
        }
      })();
    });
  }

  async getPattern(patternId: number): Promise<GrammarPattern | null> {
    return this.query('Failed to get grammar pattern', (db) => {
      const row = db.prepare('SELECT * FROM grammar_patterns WHERE id = ?').get(patternId) as
        | Record<string, unknown>
        | undefined;
      return row ? mapRowToPattern(row) : null;
    });
  }

  async getPatternExampleCounts(
    language: string
  ): Promise<
    Array<{ patternId: number; pattern: string; explanation: string; exampleCount: number }>
  > {
    return this.query('Failed to count grammar examples', (db) => {
      const rows = db
        .prepare(
          `SELECT p.id, p.pattern, p.explanation, COUNT(e.id) AS n
           FROM grammar_patterns p LEFT JOIN grammar_examples e ON e.pattern_id = p.id
           WHERE p.language = ?
           GROUP BY p.id ORDER BY p.id`
        )
        .all(language) as Array<{ id: number; pattern: string; explanation: string; n: number }>;
      return rows.map((r) => ({
        patternId: r.id,
        pattern: r.pattern,
        explanation: r.explanation,
        exampleCount: r.n,
      }));
    });
  }

  async getDuePatterns(language: string, now: Date, limit: number): Promise<GrammarPattern[]> {
    return this.query('Failed to get due grammar patterns', (db) => {
      const rows = db
        .prepare(
          `SELECT p.* FROM grammar_patterns p
           WHERE p.language = ? AND p.skipped = 0 AND p.last_review IS NOT NULL
             AND p.next_due <= ? AND ${HAS_EXAMPLES}
           ORDER BY p.next_due ASC
           LIMIT ?`
        )
        .all(language, now.toISOString(), limit) as Record<string, unknown>[];
      return rows.map(mapRowToPattern);
    });
  }

  async getNewPatterns(language: string, limit: number): Promise<GrammarPattern[]> {
    return this.query('Failed to get new grammar patterns', (db) => {
      const rows = db
        .prepare(
          `SELECT p.* FROM grammar_patterns p
           WHERE p.language = ? AND p.skipped = 0 AND p.last_review IS NULL AND ${HAS_EXAMPLES}
           ORDER BY p.id ASC
           LIMIT ?`
        )
        .all(language, limit) as Record<string, unknown>[];
      return rows.map(mapRowToPattern);
    });
  }

  async countPatternsIntroducedSince(language: string, since: Date): Promise<number> {
    return this.query('Failed to count newly introduced grammar patterns', (db) => {
      const row = db
        .prepare(
          `SELECT COUNT(*) AS n FROM (
             SELECT r.pattern_id FROM grammar_reviews r
             JOIN grammar_patterns p ON p.id = r.pattern_id
             WHERE p.language = ?
             GROUP BY r.pattern_id HAVING MIN(r.created_at) >= ?
           )`
        )
        .get(language, since.toISOString()) as { n: number };
      return row.n;
    });
  }

  async pickExample(patternId: number): Promise<GrammarExample | null> {
    return this.query('Failed to pick grammar example', (db) => {
      const row = db
        .prepare(
          `SELECT * FROM grammar_examples WHERE pattern_id = ?
           ORDER BY last_shown IS NOT NULL, last_shown ASC, RANDOM()
           LIMIT 1`
        )
        .get(patternId) as Record<string, unknown> | undefined;
      return row ? mapRowToExample(row) : null;
    });
  }

  async markExampleShown(exampleId: number, at: Date): Promise<void> {
    this.query('Failed to mark grammar example shown', (db) => {
      const result = db
        .prepare('UPDATE grammar_examples SET last_shown = ? WHERE id = ?')
        .run(at.toISOString(), exampleId);
      this.requireChange(result, 'Grammar example', exampleId);
    });
  }

  async getExamplesMissingPronunciation(
    language: string
  ): Promise<Array<{ id: number; ja: string }>> {
    return this.query('Failed to get grammar examples missing pronunciation', (db) => {
      return db
        .prepare(
          `SELECT e.id, e.ja FROM grammar_examples e
           JOIN grammar_patterns p ON p.id = e.pattern_id
           WHERE p.language = ? AND (e.pronunciation IS NULL OR TRIM(e.pronunciation) = '')
           ORDER BY e.id`
        )
        .all(language) as Array<{ id: number; ja: string }>;
    });
  }

  async setExamplePronunciation(exampleId: number, pronunciation: string): Promise<void> {
    this.query('Failed to set grammar example pronunciation', (db) => {
      const result = db
        .prepare('UPDATE grammar_examples SET pronunciation = ? WHERE id = ?')
        .run(pronunciation, exampleId);
      this.requireChange(result, 'Grammar example', exampleId);
    });
  }

  async setPatternSkipped(patternId: number, skipped: boolean): Promise<void> {
    this.query('Failed to set grammar pattern skipped', (db) => {
      const result = db
        .prepare('UPDATE grammar_patterns SET skipped = ? WHERE id = ?')
        .run(skipped ? 1 : 0, patternId);
      this.requireChange(result, 'Grammar pattern', patternId);
    });
  }

  async getSkippedPatterns(language: string): Promise<GrammarSkippedPattern[]> {
    return this.query('Failed to get skipped grammar patterns', (db) => {
      return db
        .prepare(
          'SELECT id, pattern FROM grammar_patterns WHERE language = ? AND skipped = 1 ORDER BY id'
        )
        .all(language) as GrammarSkippedPattern[];
    });
  }

  async setExampleAudioPath(exampleId: number, audioPath: string): Promise<void> {
    this.query('Failed to set grammar example audio path', (db) => {
      const result = db
        .prepare('UPDATE grammar_examples SET audio_path = ? WHERE id = ?')
        .run(audioPath, exampleId);
      this.requireChange(result, 'Grammar example', exampleId);
    });
  }

  async updatePatternSchedule(patternId: number, update: GrammarScheduleUpdate): Promise<void> {
    this.query('Failed to update grammar pattern schedule', (db) => {
      const result = db
        .prepare(
          `UPDATE grammar_patterns SET
             strength = ?, interval_days = ?, ease_factor = ?, next_due = ?, last_review = ?,
             fsrs_difficulty = COALESCE(?, fsrs_difficulty),
             fsrs_stability = COALESCE(?, fsrs_stability),
             fsrs_lapses = COALESCE(?, fsrs_lapses),
             fsrs_last_rating = ?
           WHERE id = ?`
        )
        .run(
          update.strength,
          update.intervalDays,
          update.easeFactor,
          update.nextDue.toISOString(),
          update.lastReview.toISOString(),
          update.fsrsDifficulty ?? null,
          update.fsrsStability ?? null,
          update.fsrsLapses ?? null,
          update.fsrsLastRating ?? null,
          patternId
        );
      this.requireChange(result, 'Grammar pattern', patternId);
    });
  }

  async recordReview(
    patternId: number,
    exampleId: number,
    recall: GrammarRecall,
    at: Date
  ): Promise<void> {
    this.query('Failed to record grammar review', (db) => {
      db.prepare(
        'INSERT INTO grammar_reviews (pattern_id, example_id, recall_rating, created_at) VALUES (?, ?, ?, ?)'
      ).run(patternId, exampleId, recall, at.toISOString());
    });
  }

  async getStats(language: string, now: Date, introducedSince: Date): Promise<GrammarStats> {
    const newIntroducedToday = await this.countPatternsIntroducedSince(language, introducedSince);
    return this.query('Failed to get grammar stats', (db) => {
      // Skipped patterns are excluded from every count except their own.
      const row = db
        .prepare(
          `SELECT
             COALESCE(SUM(CASE WHEN p.skipped = 0 THEN 1 ELSE 0 END), 0) AS total,
             COALESCE(SUM(CASE WHEN p.skipped = 0 AND ${HAS_EXAMPLES} THEN 1 ELSE 0 END), 0) AS practisable,
             COALESCE(SUM(CASE WHEN p.skipped = 0 AND p.last_review IS NOT NULL AND p.next_due <= ?
                               AND ${HAS_EXAMPLES} THEN 1 ELSE 0 END), 0) AS due,
             COALESCE(SUM(CASE WHEN p.skipped = 0 AND p.last_review IS NULL AND ${HAS_EXAMPLES}
                               THEN 1 ELSE 0 END), 0) AS fresh,
             COALESCE(SUM(CASE WHEN p.skipped = 1 THEN 1 ELSE 0 END), 0) AS skipped
           FROM grammar_patterns p
           WHERE p.language = ?`
        )
        .get(now.toISOString(), language) as {
        total: number;
        practisable: number;
        due: number;
        fresh: number;
        skipped: number;
      };
      return {
        totalPatterns: row.total,
        practisablePatterns: row.practisable,
        dueCount: row.due,
        skippedCount: row.skipped,
        newCount: row.fresh,
        newIntroducedToday,
      };
    });
  }
}
