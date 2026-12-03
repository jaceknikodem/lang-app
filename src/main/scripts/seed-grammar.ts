/**
 * Seeds grammar patterns from patterns.json and tops up their example sentences
 * with the configured LLM.
 *
 * Usage: just seed-grammar [examplesPerPattern]
 */

import { join } from 'path';
import os from 'os';
import { SQLiteDatabaseLayer } from '../database/database-layer.js';
import { GrammarExampleGenerator } from '../grammar/grammar-example-generator.js';
import { loadBundledGrammarPatterns } from '../grammar/grammar-patterns.js';
import { createLlmClientFromSettings } from './script-llm.js';
import { BUNDLED_GRAMMAR_LANGUAGE } from '../../shared/types/grammar.js';

const DB_PATH = join(
  os.homedir(),
  'Library',
  'Application Support',
  'KotobaAI',
  'language_learning.db'
);
const DEFAULT_EXAMPLES_PER_PATTERN = 12;
const MAX_PER_REQUEST = 8;

async function main() {
  // `electron -r mock script.js 12` puts the -r flag and mock path before the script in
  // argv, so fixed indexes don't work; the count is the only numeric argument.
  const rawCount = process.argv.slice(2).find((arg) => /^\d+$/.test(arg));
  const target = rawCount === undefined ? DEFAULT_EXAMPLES_PER_PATTERN : Number(rawCount);
  if (target < 1) {
    console.error('Usage: just seed-grammar [examplesPerPattern]');
    process.exit(1);
  }

  const db = new SQLiteDatabaseLayer({ databasePath: DB_PATH, enableWAL: true, timeout: 5000 });
  await db.initialize();

  // Audio is generated lazily during practice, never while seeding.
  await db.grammar.upsertPatterns(loadBundledGrammarPatterns(), BUNDLED_GRAMMAR_LANGUAGE);

  const { llmClient, provider } = await createLlmClientFromSettings(db);
  console.log(`Provider: ${provider} | Target: ${target} examples per pattern\n`);

  const generator = new GrammarExampleGenerator(db.grammar, llmClient);
  const examples = await generator.fillMissingExamples(target, MAX_PER_REQUEST);
  const readings = await generator.fillMissingPronunciations(MAX_PER_REQUEST);

  console.log(`Generated ${examples.generated} examples, ${readings.generated} readings.`);
  for (const { pattern, error } of [...examples.failed, ...readings.failed]) {
    console.log(`  FAILED ${pattern}: ${error}`);
  }
  if (examples.failed.length + readings.failed.length > 0) {
    console.log('Re-run to retry the failures.');
  }
  await db.close();
}

main().catch((err) => {
  console.error('Fatal:', err);
  process.exit(1);
});
