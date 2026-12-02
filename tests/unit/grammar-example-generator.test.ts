import { GrammarExampleGenerator } from '../../src/main/grammar/grammar-example-generator';
import type { GrammarExampleDraft, GrammarStore } from '../../src/shared/types/grammar';

function setup(counts: Array<{ id: number; name: string; exampleCount: number }>) {
  const inserted: Array<{ patternId: number; examples: GrammarExampleDraft[] }> = [];
  const store = {
    getPatternExampleCounts: async () =>
      counts.map((c) => ({
        patternId: c.id,
        pattern: c.name,
        explanation: `exp-${c.id}`,
        exampleCount: c.exampleCount,
      })),
    insertExamples: async (patternId: number, examples: GrammarExampleDraft[]) => {
      inserted.push({ patternId, examples });
    },
  } as unknown as GrammarStore;
  const llm = {
    convertToPronunciation: jest.fn(async (sentences: string[]) => sentences.map(() => '')),
    generateGrammarExamples: jest.fn(async (pattern: string, _e: string, count: number) =>
      Array.from({ length: count }, (_, i) => ({ ja: `${pattern}-${i}`, en: 'x' }))
    ),
  };
  return { store, llm, inserted };
}

describe('GrammarExampleGenerator.fillMissingExamples', () => {
  it('only tops up patterns below the target, asking for the shortfall', async () => {
    const { store, llm, inserted } = setup([
      { id: 1, name: 'full', exampleCount: 10 },
      { id: 2, name: 'empty', exampleCount: 0 },
      { id: 3, name: 'partial', exampleCount: 7 },
    ]);

    const report = await new GrammarExampleGenerator(store, llm).fillMissingExamples(10, 20);

    expect(llm.generateGrammarExamples).toHaveBeenCalledTimes(2);
    expect(llm.generateGrammarExamples).toHaveBeenCalledWith('empty', 'exp-2', 10);
    expect(llm.generateGrammarExamples).toHaveBeenCalledWith('partial', 'exp-3', 3);
    expect(inserted.map((i) => i.patternId)).toEqual([2, 3]);
    expect(report).toEqual({ generated: 13, failed: [] });
  });

  it('splits the shortfall into requests of at most the batch size', async () => {
    const { store, llm, inserted } = setup([{ id: 1, name: 'p', exampleCount: 0 }]);

    const report = await new GrammarExampleGenerator(store, llm).fillMissingExamples(20, 8);

    expect(llm.generateGrammarExamples.mock.calls.map((c) => c[2])).toEqual([8, 8, 4]);
    expect(inserted).toHaveLength(3);
    expect(report).toEqual({ generated: 20, failed: [] });
  });

  it('keeps earlier batches, reports the failure, and moves on to the next pattern', async () => {
    const { store, llm, inserted } = setup([
      { id: 1, name: 'flaky', exampleCount: 0 },
      { id: 2, name: 'good', exampleCount: 0 },
    ]);
    llm.generateGrammarExamples
      .mockResolvedValueOnce([{ ja: 'a', en: 'b' }])
      .mockRejectedValueOnce(new Error('boom'));

    const report = await new GrammarExampleGenerator(store, llm).fillMissingExamples(10, 5);

    expect(inserted.map((i) => i.patternId)).toEqual([1, 2, 2]);
    expect(report.generated).toBe(11);
    expect(report.failed).toEqual([{ pattern: 'flaky', error: 'boom' }]);
  });
});

describe('GrammarExampleGenerator.fillMissingPronunciations', () => {
  function setupPronunciation(missing: Array<{ id: number; ja: string }>) {
    const saved = new Map<number, string>();
    const store = {
      getExamplesMissingPronunciation: async () => missing,
      setExamplePronunciation: async (id: number, pronunciation: string) => {
        saved.set(id, pronunciation);
      },
    } as unknown as GrammarStore;
    const converter = {
      convertToPronunciation: jest.fn(async (sentences: string[]) =>
        sentences.map((s) => `yomi-${s}`)
      ),
    };
    return { store, converter, saved };
  }

  it('converts missing examples in batches and stores the results', async () => {
    const { store, converter, saved } = setupPronunciation([
      { id: 1, ja: 'a' },
      { id: 2, ja: 'b' },
      { id: 3, ja: 'c' },
    ]);

    const generator = new GrammarExampleGenerator(store, {
      generateGrammarExamples: jest.fn(),
      ...converter,
    });
    const report = await generator.fillMissingPronunciations(2);

    expect(converter.convertToPronunciation.mock.calls.map((c) => c[0])).toEqual([
      ['a', 'b'],
      ['c'],
    ]);
    expect(converter.convertToPronunciation).toHaveBeenCalledWith(expect.anything(), 'japanese');
    expect(saved.get(3)).toBe('yomi-c');
    expect(report).toEqual({ generated: 3, failed: [] });
  });

  it('skips blank results (the LLM client returns "" on failure) and reports them', async () => {
    const { store, converter, saved } = setupPronunciation([{ id: 1, ja: 'a' }]);
    converter.convertToPronunciation.mockResolvedValueOnce(['']);

    const generator = new GrammarExampleGenerator(store, {
      generateGrammarExamples: jest.fn(),
      ...converter,
    });
    const report = await generator.fillMissingPronunciations(5);

    expect(saved.size).toBe(0);
    expect(report.generated).toBe(0);
    expect(report.failed).toEqual([{ pattern: 'a', error: 'No pronunciation returned' }]);
  });
});
