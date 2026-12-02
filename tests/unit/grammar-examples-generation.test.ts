import { BaseLLMClient } from '../../src/main/llm/base-llm-client';
import { GrammarExamplesResponseSchema } from '../../src/main/llm/schemas';

class StubClient extends BaseLLMClient {
  public prompts: string[] = [];
  constructor(private readonly reply: string) {
    super({ model: 'test-model' });
  }
  protected async fetchText(prompt: string): Promise<string> {
    this.prompts.push(prompt);
    return this.reply;
  }
  protected async generateResponse(prompt: string): Promise<string> {
    return this.fetchText(prompt);
  }
  // Remaining abstract members are not exercised here.
  async isAvailable(): Promise<boolean> {
    return true;
  }
  async getAvailableModels(): Promise<string[]> {
    return [];
  }
}

describe('GrammarExamplesResponseSchema', () => {
  it('accepts an array of ja/en pairs and trims special tokens', () => {
    const parsed = GrammarExamplesResponseSchema.parse([
      { ja: ' 日本に行ったことがある。<eos>', en: 'I have been to Japan.' },
    ]);
    expect(parsed).toEqual([{ ja: '日本に行ったことがある。', en: 'I have been to Japan.' }]);
  });

  it('accepts an object wrapping the array under "examples"', () => {
    const parsed = GrammarExamplesResponseSchema.parse({
      examples: [{ ja: 'a', en: 'b' }],
    });
    expect(parsed).toHaveLength(1);
  });

  it('keeps the hiragana pronunciation when present and tolerates its absence', () => {
    const parsed = GrammarExamplesResponseSchema.parse([
      { ja: '日本に行った。', en: 'I went to Japan.', pronunciation: 'にほん に いった。' },
      { ja: 'a', en: 'b' },
    ]);
    expect(parsed[0].pronunciation).toBe('にほん に いった。');
    expect(parsed[1].pronunciation).toBeUndefined();
  });

  it('rejects entries without translations', () => {
    expect(() => GrammarExamplesResponseSchema.parse([{ ja: 'a' }])).toThrow();
  });
});

describe('BaseLLMClient.generateGrammarExamples', () => {
  it('puts the pattern and explanation in the prompt and returns validated examples', async () => {
    const client = new StubClient(
      JSON.stringify([
        { ja: '京都に行ったことがあります。', en: 'I have been to Kyoto.' },
        { ja: '納豆を食べたことがありません。', en: 'I have never eaten natto.' },
      ])
    );

    const result = await client.generateGrammarExamples('〜たことがある', 'Have done X', 2);

    expect(result).toHaveLength(2);
    expect(client.prompts[0]).toContain('〜たことがある');
    expect(client.prompts[0]).toContain('Have done X');
    expect(client.prompts[0]).toContain('2');
    expect(client.prompts[0]).toContain('"pronunciation"');
    expect(client.prompts[0]).toContain('hiragana reading');
  });

  it('fails clearly when the model returns too few examples', async () => {
    const client = new StubClient(JSON.stringify([{ ja: 'a', en: 'b' }]));
    await expect(client.generateGrammarExamples('p', 'e', 10)).rejects.toThrow(
      /Failed to generate grammar examples/
    );
  });
});
