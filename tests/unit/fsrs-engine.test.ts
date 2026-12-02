import { FsrsEngine } from '../../src/main/srs/fsrs-engine';
import type { SrsState } from '../../src/main/srs/engine';

const now = new Date('2026-01-01T00:00:00Z');

function makeState(overrides: Partial<SrsState> = {}): SrsState {
  return {
    strength: 20,
    nextDue: now,
    ...overrides,
  };
}

describe('FsrsEngine (generic SrsState)', () => {
  const engine = new FsrsEngine();

  it('initialize schedules the first review a day out', () => {
    const init = engine.initialize(now);
    expect(init.intervalDays).toBe(1);
    expect(init.nextDue.getTime()).toBeGreaterThan(now.getTime());
  });

  it('first review with easy gives a longer interval than first review with hard', () => {
    const easy = engine.update(makeState(), { recall: 3 }, now);
    const hard = engine.update(makeState(), { recall: 1 }, now);
    expect(easy.intervalDays).toBeGreaterThanOrEqual(hard.intervalDays);
    expect(easy.strength).toBeGreaterThan(hard.strength);
  });

  it('failing counts a lapse and reschedules in one day', () => {
    const state = makeState({
      lastReview: new Date('2025-12-20T00:00:00Z'),
      fsrsStability: 10,
      fsrsLapses: 1,
    });
    const result = engine.update(state, { recall: 0 }, now);
    expect(result.fsrsLapses).toBe(2);
    expect(result.intervalDays).toBe(1);
    expect(result.fsrsStability).toBeLessThan(10);
  });

  it('repeated easy ratings grow the interval so the item is shown less often', () => {
    let state = makeState();
    let current = new Date(now);
    const intervals: number[] = [];
    for (let i = 0; i < 20; i++) {
      const update = engine.update(state, { recall: 3 }, current);
      intervals.push(update.intervalDays);
      state = {
        strength: update.strength,
        nextDue: update.nextDue,
        lastReview: current,
        fsrsDifficulty: update.fsrsDifficulty,
        fsrsStability: update.fsrsStability,
        fsrsLapses: update.fsrsLapses,
      };
      current = update.nextDue;
    }
    expect(intervals[19]).toBeGreaterThan(intervals[0]);
    expect(Math.max(...intervals)).toBeLessThanOrEqual(365 * 1.3 * 1.15);
  });

  it('answering easily lowers difficulty and failing raises it', () => {
    const state = makeState({
      lastReview: new Date('2025-12-30T00:00:00Z'),
      fsrsDifficulty: 5,
      fsrsStability: 3,
    });
    expect(engine.update(state, { recall: 3 }, now).fsrsDifficulty).toBeLessThan(5);
    expect(engine.update(state, { recall: 0 }, now).fsrsDifficulty).toBeGreaterThan(5);
  });

  it('easy intervals grow faster than hard intervals over repeated reviews', () => {
    const run = (recall: 0 | 1 | 2 | 3): number => {
      let state = makeState();
      let current = new Date(now);
      let last = 0;
      for (let i = 0; i < 8; i++) {
        const u = engine.update(state, { recall }, current);
        last = u.intervalDays;
        state = {
          strength: u.strength,
          nextDue: u.nextDue,
          lastReview: current,
          fsrsDifficulty: u.fsrsDifficulty,
          fsrsStability: u.fsrsStability,
          fsrsLapses: u.fsrsLapses,
        };
        current = u.nextDue;
      }
      return last;
    };
    expect(run(3)).toBeGreaterThan(run(1));
    expect(run(3)).toBeGreaterThan(30);
  });

  it('isDue compares nextDue with now', () => {
    expect(engine.isDue(makeState({ nextDue: new Date('2025-12-31T00:00:00Z') }), now)).toBe(true);
    expect(engine.isDue(makeState({ nextDue: new Date('2026-01-05T00:00:00Z') }), now)).toBe(false);
  });

  it('sortByPriority puts overdue items before not-yet-due ones', () => {
    const overdue = makeState({ nextDue: new Date('2025-12-20T00:00:00Z') });
    const future = makeState({ nextDue: new Date('2026-02-01T00:00:00Z') });
    const sorted = engine.sortByPriority([future, overdue], now);
    expect(sorted[0]).toBe(overdue);
  });
});
