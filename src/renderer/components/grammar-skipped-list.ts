/**
 * Lists patterns the learner has skipped and lets them restore any of them.
 * Emits `pattern-restored` so the parent can refresh if it had run out of cards.
 */

import { LitElement, html, css } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import type { GrammarSkippedPattern } from '../../shared/types/grammar.js';
import {
  fetchSkippedGrammarPatterns,
  unskipGrammarPattern,
} from '../utils/grammar-session-service.js';

@customElement('grammar-skipped-list')
export class GrammarSkippedList extends LitElement {
  @state() private patterns: GrammarSkippedPattern[] = [];
  @state() private loaded = false;
  @state() private errorMessage: string | null = null;

  static styles = css`
    :host {
      display: block;
      text-align: left;
      margin-top: var(--spacing-md);
      padding: var(--spacing-md);
      border: 1px solid var(--border-color);
      border-radius: var(--border-radius);
      background: var(--background-primary);
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    li {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: var(--spacing-xs) 0;
    }
    button {
      border: 1px solid var(--border-color);
      background: var(--background-primary);
      color: var(--text-primary);
      border-radius: var(--border-radius);
      padding: 2px var(--spacing-sm);
      cursor: pointer;
    }
    .empty,
    .error {
      color: var(--text-secondary);
    }
  `;

  connectedCallback(): void {
    super.connectedCallback();
    void this.load();
  }

  private async load(): Promise<void> {
    const result = await fetchSkippedGrammarPatterns();
    if (result.status === 'loaded') {
      this.patterns = result.patterns;
      this.errorMessage = null;
    } else {
      this.errorMessage = result.message;
    }
    this.loaded = true;
  }

  private async restore(pattern: GrammarSkippedPattern): Promise<void> {
    const result = await unskipGrammarPattern(pattern.id);
    if (result.status === 'error') {
      this.errorMessage = result.message;
      return;
    }
    this.patterns = this.patterns.filter((p) => p.id !== pattern.id);
    this.dispatchEvent(new CustomEvent('pattern-restored', { bubbles: true, composed: true }));
  }

  render() {
    if (!this.loaded) {
      return html`<span class="empty">Loading…</span>`;
    }
    if (this.errorMessage) {
      return html`<span class="error">Couldn't load skipped patterns: ${this.errorMessage}</span>`;
    }
    if (this.patterns.length === 0) {
      return html`<span class="empty">No skipped patterns.</span>`;
    }
    return html`
      <ul>
        ${this.patterns.map(
          (pattern) => html`
            <li>
              <span>${pattern.pattern}</span>
              <button @click=${() => this.restore(pattern)}>Restore</button>
            </li>
          `
        )}
      </ul>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'grammar-skipped-list': GrammarSkippedList;
  }
}
