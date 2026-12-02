/**
 * Owns the state of a grammar practice session (current card, reveal flag, counts)
 * and requests a host re-render whenever it changes.
 */

import type { ReactiveController, ReactiveControllerHost } from 'lit';
import type { GrammarCard, GrammarRecall, GrammarStats } from '../../shared/types/grammar.js';
import { audioPlayer } from '../utils/audio-player-service.js';
import { logger } from '../utils/logger.js';
import {
  fetchGrammarStats,
  fetchNextGrammarCard,
  skipGrammarPattern,
  submitGrammarReview,
} from '../utils/grammar-session-service.js';

export type GrammarSessionStatus = 'loading' | 'card' | 'done' | 'error';

export class GrammarSessionController implements ReactiveController {
  status: GrammarSessionStatus = 'loading';
  card: GrammarCard | null = null;
  revealed = false;
  reviewedCount = 0;
  stats: GrammarStats | null = null;
  errorMessage: string | null = null;
  isPlaying = false;
  private saving = false;

  constructor(private readonly host: ReactiveControllerHost) {
    host.addController(this);
  }

  hostConnected(): void {
    void this.loadNext();
  }

  hostDisconnected(): void {
    this.stopAudio();
  }

  /** Plays the current sentence, or stops it if already playing. */
  async toggleAudio(): Promise<void> {
    if (this.isPlaying) {
      this.stopAudio();
      return;
    }
    // Playing before the reveal would give away the Japanese answer.
    const audioPath = this.card?.example.audioPath;
    if (!audioPath || !this.revealed) {
      return;
    }
    this.isPlaying = true;
    this.host.requestUpdate();
    await audioPlayer.play(audioPath, {
      onEnded: () => this.setPlaying(false),
      onError: (error) => {
        logger.warn({ error, audioPath }, 'Grammar audio playback failed');
        this.setPlaying(false);
      },
    });
  }

  stopAudio(): void {
    audioPlayer.stop();
    this.setPlaying(false);
  }

  private setPlaying(playing: boolean): void {
    if (this.isPlaying !== playing) {
      this.isPlaying = playing;
      this.host.requestUpdate();
    }
  }

  reveal(): void {
    if (this.status === 'card' && !this.revealed) {
      this.revealed = true;
      this.host.requestUpdate();
      void this.toggleAudio();
    }
  }

  /** Records the self-score and moves to the next card. Ignored until the answer is revealed. */
  async rate(recall: GrammarRecall): Promise<void> {
    if (this.status !== 'card' || !this.card || !this.revealed || this.saving) {
      return;
    }
    this.saving = true;
    const saved = await submitGrammarReview(this.card.patternId, this.card.example.id, recall);
    this.saving = false;

    if (saved.status === 'error') {
      this.fail(saved.message);
      return;
    }
    this.reviewedCount += 1;
    await this.loadNext();
  }

  /** Hides the current pattern for good (restorable from the skipped list) and moves on. */
  async skip(): Promise<void> {
    if (this.status !== 'card' || !this.card || this.saving) {
      return;
    }
    this.saving = true;
    const result = await skipGrammarPattern(this.card.patternId);
    this.saving = false;

    if (result.status === 'error') {
      this.fail(result.message);
      return;
    }
    await this.loadNext();
  }

  async loadNext(): Promise<void> {
    this.stopAudio();
    this.status = 'loading';
    this.revealed = false;
    this.host.requestUpdate();

    const next = await fetchNextGrammarCard();
    if (next.status === 'card') {
      this.card = next.card;
      this.status = 'card';
    } else if (next.status === 'done') {
      this.card = null;
      this.status = 'done';
      const stats = await fetchGrammarStats();
      this.stats = stats.status === 'loaded' ? stats.stats : null;
    } else {
      this.fail(next.message);
      return;
    }
    this.host.requestUpdate();
  }

  private fail(message: string): void {
    this.status = 'error';
    this.errorMessage = message;
    this.host.requestUpdate();
  }
}
