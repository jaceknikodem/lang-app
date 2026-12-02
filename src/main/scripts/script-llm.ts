/**
 * Shared LLM bootstrap for CLI scripts: builds the client the app itself would use,
 * based on the provider saved in the settings table.
 */

import type { SQLiteDatabaseLayer } from '../database/database-layer.js';
import { LLMFactory } from '../llm/llm-factory.js';
import type { LLMProvider } from '../llm/llm-factory.js';

export async function createLlmClientFromSettings(db: SQLiteDatabaseLayer) {
  const storedProvider = await db.getSetting('llm_provider');
  const provider: LLMProvider =
    storedProvider === 'gemini' || storedProvider === 'ollama' || storedProvider === 'mlx-lm'
      ? (storedProvider as LLMProvider)
      : 'ollama';

  let geminiApiKey = '';
  let mlxLmBaseUrl: string | undefined;
  if (provider === 'gemini') {
    geminiApiKey = (await db.getSetting('gemini_api_key')) || '';
  } else if (provider === 'mlx-lm') {
    mlxLmBaseUrl = (await db.getSetting('mlx_lm_base_url')) || undefined;
  }

  const llmClient =
    provider === 'gemini'
      ? LLMFactory.createGeminiClient(geminiApiKey)
      : provider === 'mlx-lm'
        ? LLMFactory.createMlxLmClient(mlxLmBaseUrl ? { baseUrl: mlxLmBaseUrl } : undefined)
        : LLMFactory.createOllamaClient();
  llmClient.setDatabaseLayer(db);

  return { llmClient, provider, geminiApiKey, mlxLmBaseUrl };
}
