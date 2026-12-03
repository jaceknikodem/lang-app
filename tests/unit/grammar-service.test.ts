import { GrammarService, NEW_PATTERNS_PER_DAY } from '../../src/main/grammar/grammar-service';
import type {
  GrammarExample,
  GrammarPattern,
  GrammarScheduleUpdate,
  GrammarStore,
} from '../../src/shared/types/grammar';

const fakeAudio = jest.fn(async (text: string) => `audio/${text}.mp3`);

const japanese = async () => 'japanese';

beforeEach(() => {
  fakeAudio.mockClear();
});

const now = new Date('2026-03-10T12:00:00Z');
const day = 24 * 60 * 60 * 1000;

function pattern(id: number, overrides: Partial<GrammarPattern> = {}): GrammarPattern {
  return {
    id,
    pattern: `pattern-${id}`,
    explanation: `explanation-${id}`,
    strength: 20,
    intervalDays: 1,
    easeFactor: 2.5,
    nextDue: new Date(0),
    ...overrides,
  };
}

/** In-memory store: just enough behaviour for the service's decisions. */
function makeStore(patterns: GrammarPattern[], introducedToday = 0) {
  const examples: GrammarExample[] = patterns.map((p) => ({
    id: p.id * 10,
    patternId: p.id,
    ja: `ja-${p.id}`,
    en: `en-${p.id}`,
  }));
  const schedules = new Map<number, GrammarScheduleUpdate>();
  const reviews: Array<{ patternId: number; exampleId: number; recall: number }> = [];
  const shown: number[] = [];
  const audioPaths = new Map<number, string>();

  const store: GrammarStore = {
    upsertPatterns: jest.fn(),
    insertExamples: jest.fn(),
    getPatternExampleCounts: jest.fn(),
    setPatternSkipped: jest.fn(),
    getSkippedPatterns: jest.fn(),
    getExamplesMissingPronunciation: jest.fn(),
    setExamplePronunciation: jest.fn(),
    getPattern: async (id) => patterns.find((p) => p.id === id) ?? null,
    getDuePatterns: async (_language, at, limit) =>
      patterns.filter((p) => p.lastReview && p.nextDue <= at).slice(0, limit),
    getNewPatterns: async (_language, limit) =>
      patterns.filter((p) => !p.lastReview).slice(0, limit),
    countPatternsIntroducedSince: async () => introducedToday,
    pickExample: async (id) => examples.find((e) => e.patternId === id) ?? null,
    setExampleAudioPath: async (id, path) => {
      audioPaths.set(id, path);
      const example = examples.find((e) => e.id === id);
      if (example) example.audioPath = path;
    },
    markExampleShown: async (id) => {
      shown.push(id);
    },
    updatePatternSchedule: async (id, update) => {
      schedules.set(id, update);
    },
    recordReview: async (patternId, exampleId, recall) => {
      reviews.push({ patternId, exampleId, recall });
    },
    getStats: jest.fn(),
  };
  return { store, schedules, reviews, shown, audioPaths, examples };
}

describe('GrammarService.getNextCard', () => {
  it('prefers a due pattern over a new one', async () => {
    const due = pattern(1, {
      lastReview: new Date(now.getTime() - 5 * day),
      nextDue: new Date(now.getTime() - day),
    });
    const fresh = pattern(2);
    const { store, shown } = makeStore([fresh, due]);

    const result = await new GrammarService(store, fakeAudio, japanese).getNextCard(now);

    expect(result.status).toBe('card');
    if (result.status === 'card') {
      expect(result.card.patternId).toBe(1);
      expect(result.card.isNew).toBe(false);
      expect(result.card.example.ja).toBe('ja-1');
    }
    expect(shown).toEqual([10]);
  });

  it('introduces a new pattern when nothing is due', async () => {
    const { store } = makeStore([pattern(1), pattern(2)]);

    const result = await new GrammarService(store, fakeAudio, japanese).getNextCard(now);

    expect(result.status).toBe('card');
    if (result.status === 'card') {
      expect(result.card.patternId).toBe(1);
      expect(result.card.isNew).toBe(true);
    }
  });

  it('stops introducing new patterns after the daily cap', async () => {
    const { store } = makeStore([pattern(1)], NEW_PATTERNS_PER_DAY);

    const result = await new GrammarService(store, fakeAudio, japanese).getNextCard(now);

    expect(result).toEqual({ status: 'done' });
  });

  it('reports done when nothing is due and nothing is new', async () => {
    const later = pattern(1, { lastReview: now, nextDue: new Date(now.getTime() + 3 * day) });
    const { store } = makeStore([later]);

    expect(await new GrammarService(store, fakeAudio, japanese).getNextCard(now)).toEqual({
      status: 'done',
    });
  });

  it('picks the most overdue/hardest due pattern first', async () => {
    const mild = pattern(1, {
      lastReview: new Date(now.getTime() - 2 * day),
      nextDue: new Date(now.getTime() - day),
    });
    const overdue = pattern(2, {
      lastReview: new Date(now.getTime() - 20 * day),
      nextDue: new Date(now.getTime() - 10 * day),
    });
    const { store } = makeStore([mild, overdue]);

    const result = await new GrammarService(store, fakeAudio, japanese).getNextCard(now);

    expect(result.status === 'card' && result.card.patternId).toBe(2);
  });
});

describe('GrammarService.getNextCard audio', () => {
  it('generates Japanese audio for an example without it, stores the path and returns it', async () => {
    const { store, audioPaths } = makeStore([pattern(1)]);

    const result = await new GrammarService(store, fakeAudio, japanese).getNextCard(now);

    expect(fakeAudio).toHaveBeenCalledWith('ja-1', 'japanese');
    expect(audioPaths.get(10)).toBe('audio/ja-1.mp3');
    expect(result.status === 'card' && result.card.example.audioPath).toBe('audio/ja-1.mp3');
  });

  it('reuses stored audio instead of generating again', async () => {
    const { store, examples } = makeStore([pattern(1)]);
    examples[0].audioPath = 'audio/existing.mp3';

    const result = await new GrammarService(store, fakeAudio, japanese).getNextCard(now);

    expect(fakeAudio).not.toHaveBeenCalled();
    expect(result.status === 'card' && result.card.example.audioPath).toBe('audio/existing.mp3');
  });

  it('still returns the card (without audio) when synthesis fails', async () => {
    const { store, audioPaths } = makeStore([pattern(1)]);
    const failing = jest.fn(async () => {
      throw new Error('tts down');
    });

    const result = await new GrammarService(store, failing, japanese).getNextCard(now);

    expect(result.status).toBe('card');
    expect(result.status === 'card' && result.card.example.audioPath).toBeUndefined();
    expect(audioPaths.size).toBe(0);
  });
});

describe('GrammarService language filtering', () => {
  it('asks the store only for the current language', async () => {
    const { store } = makeStore([]);
    const due = jest.spyOn(store, 'getDuePatterns');
    const introduced = jest.spyOn(store, 'countPatternsIntroducedSince');
    const fresh = jest.spyOn(store, 'getNewPatterns');
    const service = new GrammarService(store, fakeAudio, async () => 'polish');

    await service.getNextCard(now);
    await service.getStats(now);
    await service.getSkippedPatterns();
    await service.seedPatterns([], 'italian');

    expect(due).toHaveBeenCalledWith('polish', now, expect.any(Number));
    expect(introduced).toHaveBeenCalledWith('polish', expect.any(Date));
    expect(fresh).toHaveBeenCalledWith('polish', 1);
    expect(store.getStats).toHaveBeenCalledWith('polish', now, expect.any(Date));
    expect(store.getSkippedPatterns).toHaveBeenCalledWith('polish');
    expect(store.upsertPatterns).toHaveBeenCalledWith([], 'italian');
  });
});

describe('GrammarService skipping', () => {
  it('hides a pattern permanently and can restore it', async () => {
    const { store } = makeStore([pattern(1)]);
    const service = new GrammarService(store, fakeAudio, japanese);

    await service.skipPattern(1);
    expect(store.setPatternSkipped).toHaveBeenCalledWith(1, true);

    await service.unskipPattern(1);
    expect(store.setPatternSkipped).toHaveBeenLastCalledWith(1, false);
  });

  it('lists skipped patterns from the store', async () => {
    const { store } = makeStore([]);
    (store.getSkippedPatterns as jest.Mock).mockResolvedValue([{ id: 4, pattern: '〜ば' }]);

    expect(await new GrammarService(store, fakeAudio, japanese).getSkippedPatterns()).toEqual([
      { id: 4, pattern: '〜ば' },
    ]);
  });
});

describe('GrammarService.submitReview', () => {
  it('schedules a first review in the future and logs it', async () => {
    const { store, schedules, reviews } = makeStore([pattern(1)]);

    await new GrammarService(store, fakeAudio, japanese).submitReview(1, 10, 3, now);

    const update = schedules.get(1);
    expect(update).toBeDefined();
    expect(update!.nextDue.getTime()).toBeGreaterThan(now.getTime());
    expect(update!.lastReview).toEqual(now);
    expect(reviews).toEqual([{ patternId: 1, exampleId: 10, recall: 3 }]);
  });

  it('a failed review comes back sooner than an easy one', async () => {
    const reviewed = pattern(1, {
      lastReview: new Date(now.getTime() - 4 * day),
      nextDue: now,
      fsrsStability: 4,
      fsrsDifficulty: 5,
      fsrsLapses: 0,
    });
    const a = makeStore([reviewed]);
    const b = makeStore([reviewed]);

    await new GrammarService(a.store, fakeAudio, japanese).submitReview(1, 10, 0, now);
    await new GrammarService(b.store, fakeAudio, japanese).submitReview(1, 10, 3, now);

    expect(a.schedules.get(1)!.nextDue.getTime()).toBeLessThan(
      b.schedules.get(1)!.nextDue.getTime()
    );
  });

  it('rejects an unknown pattern', async () => {
    const { store } = makeStore([]);
    await expect(
      new GrammarService(store, fakeAudio, japanese).submitReview(99, 1, 2, now)
    ).rejects.toThrow(/99/);
  });
});
