/**
 * Grammar tab/view visibility: only languages that have grammar patterns get it.
 */

import { GrammarAvailabilityController } from '../../src/renderer/components/grammar-availability-controller';
import { router } from '../../src/renderer/utils/router';

const getStats = jest.fn();
const host = { addController: jest.fn(), requestUpdate: jest.fn() };
const flush = () => new Promise((resolve) => setImmediate(resolve));

function setup(initial: string) {
  const state = { language: initial };
  const controller = new GrammarAvailabilityController(host as any, () => state.language);
  const update = async () => {
    controller.hostUpdate();
    await flush();
  };
  return { state, controller, update };
}

describe('GrammarAvailabilityController', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (global as any).window = { electronAPI: { grammar: { getStats } } };
    getStats.mockResolvedValue({ totalPatterns: 3, skippedCount: 0 });
    router.goToGrammar();
  });

  afterAll(() => {
    delete (global as any).window;
  });

  it('is available for a language with patterns', async () => {
    const { controller, update } = setup('japanese');
    await update();
    expect(controller.available).toBe(true);
    expect(router.isCurrentMode('grammar')).toBe(true);
  });

  it('leaves the grammar view after switching to a language without patterns', async () => {
    const { state, controller, update } = setup('japanese');
    await update();
    getStats.mockResolvedValue({ totalPatterns: 0, skippedCount: 0 });
    state.language = 'spanish';
    await update();
    expect(controller.available).toBe(false);
    expect(router.isCurrentMode('learning')).toBe(true);
  });

  it('is unavailable when there are no patterns at all', async () => {
    getStats.mockResolvedValue({ totalPatterns: 0, skippedCount: 0 });
    const { controller, update } = setup('japanese');
    await update();
    expect(controller.available).toBe(false);
    expect(router.isCurrentMode('learning')).toBe(true);
  });

  it('stays available when every pattern is skipped, so they can be restored', async () => {
    getStats.mockResolvedValue({ totalPatterns: 0, skippedCount: 3 });
    const { controller, update } = setup('japanese');
    await update();
    expect(controller.available).toBe(true);
  });

  it('ignores a reply for a language that is no longer selected', async () => {
    const { state, controller } = setup('japanese');
    getStats
      .mockResolvedValueOnce({ totalPatterns: 3, skippedCount: 0 })
      .mockResolvedValueOnce({ totalPatterns: 0, skippedCount: 0 });
    controller.hostUpdate();
    state.language = 'spanish';
    controller.hostUpdate();
    await flush();
    expect(controller.available).toBe(false);
  });

  it('does not redirect before the language is known', async () => {
    const { update } = setup('');
    await update();
    expect(router.isCurrentMode('grammar')).toBe(true);
  });
});
