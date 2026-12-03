/**
 * Decides whether grammar practice is offered for the current language, and moves
 * the learner off the grammar view when it is not.
 */

import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { fetchGrammarStats } from '../utils/grammar-session-service.js';
import { router } from '../utils/router.js';

export class GrammarAvailabilityController implements ReactiveController {
  available = false;
  private checkedLanguage = '';

  constructor(
    private readonly host: ReactiveControllerHost,
    private readonly getLanguage: () => string
  ) {
    host.addController(this);
  }

  /** Runs before each host render, so every way of changing language is covered. */
  hostUpdate(): void {
    const language = this.getLanguage().toLowerCase();
    if (!language || language === this.checkedLanguage) {
      return;
    }
    this.checkedLanguage = language;
    this.available = false;
    void this.check(language);
  }

  private async check(language: string): Promise<void> {
    const available = await this.hasPatterns();
    // The language may have changed while the stats were loading.
    if (language !== this.checkedLanguage) {
      return;
    }
    this.available = available;
    if (!available && router.isCurrentMode('grammar')) {
      router.goToLearning();
    }
    this.host.requestUpdate();
  }

  /** Stats are scoped by the main process to the saved current language. */
  private async hasPatterns(): Promise<boolean> {
    const result = await fetchGrammarStats();
    // totalPatterns excludes skipped ones, which must stay reachable to be restored.
    return result.status === 'loaded' && result.stats.totalPatterns + result.stats.skippedCount > 0;
  }
}
