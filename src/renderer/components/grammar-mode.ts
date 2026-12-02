/**
 * Grammar pattern practice: shows the English sentence, the learner recalls the
 * Japanese, reveals it (with audio and the pattern), then self-scores. Scheduling happens in
 * the main process; patterns the learner knows well come back less often.
 */

import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { sharedStyles } from '../styles/shared.js';
import { hiraganaToRomaji } from '../../shared/utils/hiragana-romaji.js';
import { useKeyboardBindings, GlobalShortcuts } from '../utils/keyboard-manager.js';
import { GrammarSessionController } from './grammar-session-controller.js';
import './japanese-furigana-text.js';
import './srs-rating-buttons.js';
import './grammar-skipped-list.js';

@customElement('grammar-mode')
export class GrammarMode extends LitElement {
  private readonly session = new GrammarSessionController(this);
  @state() private showSkipped = false;
  private keyboardUnsubscribe?: () => void;

  static styles = [
    sharedStyles,
    css`
      :host {
        display: block;
        max-width: 800px;
        margin: 0 auto;
      }

      .card {
        background: var(--background-primary);
        border: 1px solid var(--border-color);
        border-radius: var(--border-radius);
        padding: var(--spacing-xl);
        text-align: center;
      }

      .new-badge {
        display: inline-block;
        font-size: 12px;
        font-weight: 600;
        padding: 2px var(--spacing-sm);
        border-radius: var(--border-radius);
        background: var(--primary-light);
        color: var(--primary-color);
        margin-bottom: var(--spacing-sm);
      }

      .sentence {
        font-size: 28px;
        line-height: 2;
        margin: var(--spacing-lg) 0;
      }

      .romaji {
        color: var(--text-secondary);
        font-size: 16px;
        letter-spacing: 0.04em;
        margin-bottom: var(--spacing-md);
      }

      .answer {
        margin: var(--spacing-lg) 0;
        text-align: left;
      }

      .prompt {
        font-size: 24px;
        line-height: 1.6;
        margin: var(--spacing-lg) 0;
      }

      .pattern {
        font-size: 20px;
        font-weight: 600;
        color: var(--primary-color);
      }

      .explanation {
        color: var(--text-secondary);
        line-height: 1.6;
        margin-top: var(--spacing-xs);
      }

      .reveal-button {
        padding: var(--spacing-sm) var(--spacing-lg);
        border: 2px solid var(--primary-color);
        background: var(--primary-color);
        color: white;
        border-radius: var(--border-radius);
        font-size: 14px;
        font-weight: 500;
        cursor: pointer;
      }

      .audio-button {
        padding: var(--spacing-xs) var(--spacing-md);
        border: 1px solid var(--border-color);
        background: var(--background-primary);
        color: var(--text-primary);
        border-radius: var(--border-radius);
        cursor: pointer;
        margin-bottom: var(--spacing-md);
      }

      .skip-button,
      .link-button {
        border: none;
        background: none;
        color: var(--text-secondary);
        cursor: pointer;
        font-size: 13px;
        text-decoration: underline;
      }

      .skip-button {
        display: block;
        margin: var(--spacing-md) auto 0;
      }

      .meta {
        margin-top: var(--spacing-md);
        font-size: 13px;
        color: var(--text-secondary);
      }

      .message {
        text-align: center;
        padding: var(--spacing-xl);
      }
    `,
  ];

  connectedCallback(): void {
    super.connectedCallback();
    this.keyboardUnsubscribe = useKeyboardBindings([
      {
        ...GlobalShortcuts.PLAY_AUDIO,
        action: () => this.session.toggleAudio(),
        context: 'grammar',
        description: 'Play/stop sentence audio',
      },
      {
        key: 's',
        action: () => this.handleSkip(),
        context: 'grammar',
        description: 'Skip this pattern (hide it from practice)',
      },
      {
        ...GlobalShortcuts.REVEAL_ANSWER,
        action: () => this.session.reveal(),
        context: 'grammar',
        description: 'Reveal Japanese sentence and pattern',
      },
      {
        ...GlobalShortcuts.SRS_FAIL,
        action: () => this.session.rate(0),
        context: 'grammar',
        description: 'Rate as Failed (when revealed)',
      },
      {
        ...GlobalShortcuts.SRS_HARD,
        action: () => this.session.rate(1),
        context: 'grammar',
        description: 'Rate as Hard (when revealed)',
      },
      {
        ...GlobalShortcuts.SRS_GOOD,
        action: () => this.session.rate(2),
        context: 'grammar',
        description: 'Rate as Good (when revealed)',
      },
      {
        ...GlobalShortcuts.SRS_EASY,
        action: () => this.session.rate(3),
        context: 'grammar',
        description: 'Rate as Easy (when revealed)',
      },
    ]);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.keyboardUnsubscribe?.();
    this.keyboardUnsubscribe = undefined;
  }

  private renderCard() {
    const { card, revealed, reviewedCount } = this.session;
    if (!card) {
      return nothing;
    }
    return html`
      <div class="card">
        ${card.isNew ? html`<span class="new-badge">New pattern</span>` : nothing}
        <div class="prompt">${card.example.en}</div>
        ${revealed
          ? html`
              <div class="sentence">
                <japanese-furigana-text .text=${card.example.ja}></japanese-furigana-text>
              </div>
              ${card.example.pronunciation
                ? html`<div class="romaji">${hiraganaToRomaji(card.example.pronunciation)}</div>`
                : nothing}
              ${card.example.audioPath
                ? html`<button class="audio-button" @click=${() => this.session.toggleAudio()}>
                    ${this.session.isPlaying ? '⏹ Stop' : '🔊 Play'} <span>(Space)</span>
                  </button>`
                : nothing}
              <div class="answer">
                <div class="pattern">${card.pattern}</div>
                <div class="explanation">${card.explanation}</div>
              </div>
              <srs-rating-buttons
                @srs-answer=${(e: CustomEvent<{ recall: 0 | 1 | 2 | 3 }>) =>
                  this.session.rate(e.detail.recall)}
              ></srs-rating-buttons>
            `
          : html`
              <button class="reveal-button" @click=${() => this.session.reveal()}>
                Reveal <span>(Enter)</span>
              </button>
            `}
        <button class="skip-button" @click=${() => this.handleSkip()}>
          Skip this pattern <span>(S)</span>
        </button>
        <div class="meta">Reviewed this session: ${reviewedCount}</div>
      </div>
      ${this.renderSkippedSection()}
    `;
  }

  /** Toggle plus list, so a skipped pattern can always be brought back. */
  private renderSkippedSection() {
    return html`
      <div class="meta">
        <button class="link-button" @click=${() => (this.showSkipped = !this.showSkipped)}>
          ${this.showSkipped ? 'Hide skipped patterns' : 'Skipped patterns'}
        </button>
      </div>
      ${this.showSkipped
        ? html`<grammar-skipped-list
            @pattern-restored=${() => this.handlePatternRestored()}
          ></grammar-skipped-list>`
        : nothing}
    `;
  }

  private handleSkip(): Promise<void> {
    // The list is loaded once on open, so close it rather than let it go stale.
    this.showSkipped = false;
    return this.session.skip();
  }

  /** A restored pattern only matters immediately if we had run out of cards. */
  private handlePatternRestored(): void {
    if (this.session.status === 'done') {
      void this.session.loadNext();
    }
  }

  private renderDone() {
    const { stats, reviewedCount } = this.session;
    return html`
      <div class="card message">
        <h3>All caught up 🎉</h3>
        <p>Reviewed this session: ${reviewedCount}</p>
        ${stats
          ? html`<p class="meta">
              ${stats.practisablePatterns} of ${stats.totalPatterns} patterns have example
              sentences.${stats.skippedCount > 0
                ? ` ${stats.skippedCount} skipped.`
                : ''}${stats.practisablePatterns < stats.totalPatterns
                ? ' Run "just seed-grammar" to generate more.'
                : ''}
            </p>`
          : nothing}
      </div>
      ${this.renderSkippedSection()}
    `;
  }

  render() {
    switch (this.session.status) {
      case 'loading':
        return html`<div class="message">Loading…</div>`;
      case 'error':
        return html`<div class="message">
          <p>Something went wrong: ${this.session.errorMessage}</p>
          <button class="reveal-button" @click=${() => this.session.loadNext()}>Retry</button>
        </div>`;
      case 'done':
        return this.renderDone();
      case 'card':
        return this.renderCard();
    }
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'grammar-mode': GrammarMode;
  }
}
