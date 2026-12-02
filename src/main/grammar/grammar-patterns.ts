/**
 * Bundled grammar pattern list. `patterns.json` is the single source of truth for
 * pattern names and explanations; the database copy is refreshed from it on startup.
 */

import { GrammarPatternSeed, GrammarPatternSeedListSchema } from '../../shared/types/grammar.js';
import patternsJson from './patterns.json';

export function loadBundledGrammarPatterns(): GrammarPatternSeed[] {
  return GrammarPatternSeedListSchema.parse(patternsJson);
}
