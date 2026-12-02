/**
 * The four self-rating buttons (Failed / Hard / Good / Easy) shared by every
 * spaced-repetition review screen. Emits `srs-answer` with `{ recall: 0 | 1 | 2 | 3 }`.
 */

import { LitElement, html, css } from 'lit';
import { customElement } from 'lit/decorators.js';

@customElement('srs-rating-buttons')
export class SrsRatingButtons extends LitElement {
  static styles = css`
    :host {
      display: block;
    }

    .difficulty-buttons {
      display: flex;
      gap: var(--spacing-xs);
      justify-content: center;
      flex-wrap: wrap;
      margin-bottom: var(--spacing-sm);
    }

    button {
      padding: var(--spacing-sm) var(--spacing-md);
      border: 2px solid var(--border-color);
      border-radius: var(--border-radius);
      font-size: 14px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.2s ease;
      min-width: 120px;
    }

    .difficulty-fail {
      background: #fee2e2;
      border-color: #fca5a5;
      color: #dc2626;
    }
    .difficulty-fail:hover {
      background: #fecaca;
      border-color: #f87171;
    }
    .difficulty-hard {
      background: #fef3c7;
      border-color: #fcd34d;
      color: #d97706;
    }
    .difficulty-hard:hover {
      background: #fde68a;
      border-color: #f59e0b;
    }
    .difficulty-good {
      background: #dcfce7;
      border-color: #86efac;
      color: #16a34a;
    }
    .difficulty-good:hover {
      background: #bbf7d0;
      border-color: #4ade80;
    }
    .difficulty-easy {
      background: #dbeafe;
      border-color: #93c5fd;
      color: #2563eb;
    }
    .difficulty-easy:hover {
      background: #bfdbfe;
      border-color: #60a5fa;
    }

    .keyboard-hint {
      font-size: 0.8em;
      opacity: 0.7;
      font-weight: normal;
    }

    @media (max-width: 768px) {
      button {
        width: 100%;
        max-width: 250px;
      }
    }
  `;

  private emitAnswer(recall: 0 | 1 | 2 | 3) {
    this.dispatchEvent(
      new CustomEvent('srs-answer', { bubbles: true, composed: true, detail: { recall } })
    );
  }

  render() {
    return html`
      <div class="difficulty-buttons">
        <button class="difficulty-fail" @click=${() => this.emitAnswer(0)}>
          Failed ✗ <span class="keyboard-hint">(1)</span>
        </button>
        <button class="difficulty-hard" @click=${() => this.emitAnswer(1)}>
          Hard 😓 <span class="keyboard-hint">(2)</span>
        </button>
        <button class="difficulty-good" @click=${() => this.emitAnswer(2)}>
          Good ✓ <span class="keyboard-hint">(3)</span>
        </button>
        <button class="difficulty-easy" @click=${() => this.emitAnswer(3)}>
          Easy 😊 <span class="keyboard-hint">(4)</span>
        </button>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'srs-rating-buttons': SrsRatingButtons;
  }
}
