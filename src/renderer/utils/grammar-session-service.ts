/**
 * Thin wrappers over `window.electronAPI.grammar` that turn thrown IPC errors
 * into status unions, so components don't need their own try/catch.
 */

import type {
  GrammarCard,
  GrammarRecall,
  GrammarSkippedPattern,
  GrammarStats,
} from '../../shared/types/grammar.js';
import { logger } from './logger.js';

export type NextGrammarCardResult =
  | { status: 'card'; card: GrammarCard }
  | { status: 'done' }
  | { status: 'error'; message: string };

export type GrammarReviewResult = { status: 'saved' } | { status: 'error'; message: string };

export type GrammarStatsResult =
  | { status: 'loaded'; stats: GrammarStats }
  | { status: 'error'; message: string };

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function fetchNextGrammarCard(): Promise<NextGrammarCardResult> {
  try {
    return await window.electronAPI.grammar.getNextCard();
  } catch (error) {
    logger.error({ error }, 'Failed to load next grammar card');
    return { status: 'error', message: messageOf(error) };
  }
}

export async function submitGrammarReview(
  patternId: number,
  exampleId: number,
  recall: GrammarRecall
): Promise<GrammarReviewResult> {
  try {
    await window.electronAPI.grammar.submitReview(patternId, exampleId, recall);
    return { status: 'saved' };
  } catch (error) {
    logger.error({ error, patternId, recall }, 'Failed to save grammar review');
    return { status: 'error', message: messageOf(error) };
  }
}

export async function fetchGrammarStats(): Promise<GrammarStatsResult> {
  try {
    return { status: 'loaded', stats: await window.electronAPI.grammar.getStats() };
  } catch (error) {
    logger.error({ error }, 'Failed to load grammar stats');
    return { status: 'error', message: messageOf(error) };
  }
}

export type SkipPatternResult = { status: 'done' } | { status: 'error'; message: string };

export type SkippedPatternsResult =
  | { status: 'loaded'; patterns: GrammarSkippedPattern[] }
  | { status: 'error'; message: string };

export async function skipGrammarPattern(patternId: number): Promise<SkipPatternResult> {
  try {
    await window.electronAPI.grammar.skipPattern(patternId);
    return { status: 'done' };
  } catch (error) {
    logger.error({ error, patternId }, 'Failed to skip grammar pattern');
    return { status: 'error', message: messageOf(error) };
  }
}

export async function unskipGrammarPattern(patternId: number): Promise<SkipPatternResult> {
  try {
    await window.electronAPI.grammar.unskipPattern(patternId);
    return { status: 'done' };
  } catch (error) {
    logger.error({ error, patternId }, 'Failed to restore grammar pattern');
    return { status: 'error', message: messageOf(error) };
  }
}

export async function fetchSkippedGrammarPatterns(): Promise<SkippedPatternsResult> {
  try {
    return { status: 'loaded', patterns: await window.electronAPI.grammar.getSkippedPatterns() };
  } catch (error) {
    logger.error({ error }, 'Failed to load skipped grammar patterns');
    return { status: 'error', message: messageOf(error) };
  }
}
