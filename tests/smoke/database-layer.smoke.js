/**
 * Runtime smoke test for the SQLite database layer.
 *
 * Exercises every repository behind SQLiteDatabaseLayer against an in-memory
 * database, including the two cross-repository seams (sentence -> word and
 * word -> srs) that a plain typecheck cannot prove are wired up.
 *
 * This lives outside the jest suite on purpose: better-sqlite3 is a native
 * module built against Electron's ABI, so it cannot be loaded by jest running
 * on system Node. Run it with:
 *
 *   npm run build:main && npm run test:db-smoke
 */

const { SQLiteDatabaseLayer } = require('../../dist/main/main/database/database-layer.js');

(async () => {
  const db = new SQLiteDatabaseLayer({ databasePath: ':memory:', enableWAL: false, timeout: 1000 });
  let pass = 0,
    fail = 0;
  // Evaluate eagerly: later steps (notably resetLanguageProgress) mutate the
  // very rows these assertions look at.
  const ok = async (name, fn) => {
    try {
      const r = await fn();
      if (r === false) {
        console.log('  FAIL', name);
        fail++;
      } else {
        pass++;
      }
    } catch (e) {
      console.log('  ERROR', name, '->', e.message);
      fail++;
    }
  };

  await db.initialize();

  // --- words
  const wordId = await db.insertWord({
    word: 'ねこ',
    language: 'ja',
    translation: 'cat',
    strength: 10,
  });
  await ok('insertWord returns id', () => wordId > 0);
  await ok('getWordById round-trips', async () => (await db.getWordById(wordId)).word === 'ねこ');
  await ok('getAllWords', async () => (await db.getAllWords('ja')).length === 1);
  await ok('checkWordsExist', async () => (await db.checkWordsExist('ja', ['ねこ'])).has('ねこ'));

  // --- sentences (crosses sentence -> word repository seam)
  const sId = await db.insertSentence(
    wordId,
    'ねこがいる',
    'There is a cat',
    'ja/word_1/sentence_1.mp3'
  );
  await ok('insertSentence returns id', () => sId > 0);
  await ok(
    'getSentenceById',
    async () => (await db.getSentenceById(sId)).sentence === 'ねこがいる'
  );
  await ok('getSentencesByWord', async () => (await db.getSentencesByWord(wordId)).length === 1);

  // --- audio repository
  await db.updateSentenceAudioPath(sId, 'ja/word_1/sentence_1.mp3', 'voice-x');
  await db.updateBeforeSentenceAudioPath(sId, 'ja/word_1/before_1.mp3');
  await ok('audio path written', async () =>
    (await db.getSentenceById(sId)).audioPath.endsWith('sentence_1.mp3')
  );

  // --- dialogue repository + the de-N+1'd flow query
  const v1 = await db.insertDialogueVariant(sId, 'ねこだ', "It's a cat");
  await db.updateDialogueVariantContinuation(v1, 'そうだね', 'Right', 'ja/word_1/cont_1.mp3');
  await db.insertDialogueVariant(sId, 'ねこかな', 'A cat?');
  await ok('variant count', async () => (await db.getDialogueVariantCount(sId)) === 2);
  const flow = await db.getFlowSentences('ja');
  await ok('getFlowSentences returns the sentence', () => flow.length === 1);
  await ok('getFlowSentences groups variant audio', () => flow[0].continuationAudios.length === 1);
  await ok(
    'getFlowSentences english path derived',
    () => flow[0].englishAudioPath === 'ja/word_1/english_sentence_1.mp3'
  );

  // --- settings repository
  await db.setCurrentLanguage('ja');
  await ok('settings round-trip', async () => (await db.getCurrentLanguage()) === 'ja');

  // --- srs repository (crosses word -> srs seam via getWordsToStudy)
  await db.updateWordSRS(wordId, 50, 3, 2.5, new Date(Date.now() - 86400000));
  await ok('words due', async () => (await db.getWordsDueCount('ja')) === 1);
  await ok(
    'getWordsToStudy crosses word->srs',
    async () => (await db.getWordsToStudy(5, 'ja')).length >= 1
  );

  // --- generation queue
  await db.enqueueWordGeneration(wordId, 'ja');
  await ok(
    'queued job visible',
    async () => (await db.getNextWordGenerationJob()).wordId === wordId
  );
  await ok(
    'processing status set',
    async () => (await db.getWordProcessingInfo(wordId)).processingStatus === 'queued'
  );

  // --- dictionary lookups must use the LOWER(word) index, not scan the table
  {
    const Database = require('better-sqlite3');
    const { initializeSchema } = require('../../dist/main/main/database/schema.js');
    const raw = new Database(':memory:');
    initializeSchema(raw);
    raw
      .prepare('INSERT INTO dict (word, pos, glosses, lang) VALUES (?, ?, ?, ?)')
      .run('Comer', 'verb', '["to eat"]', 'spanish');
    const plan = raw
      .prepare('EXPLAIN QUERY PLAN SELECT word FROM dict WHERE LOWER(word) = LOWER(?) AND lang = ?')
      .all('comer', 'spanish')
      .map((r) => r.detail)
      .join(' ');
    await ok('dict lookup uses idx_dict_lang_lower_word', () =>
      plan.includes('idx_dict_lang_lower_word')
    );
    raw.close();
  }

  // --- stats / tracking / dictionary
  await ok(
    'getStudyStats',
    async () => typeof (await db.getStudyStats('ja')).totalWords === 'number'
  );
  await ok('getLanguageStats', async () => Array.isArray(await db.getLanguageStats()));
  await ok(
    'getStartupStats',
    async () => typeof (await db.getStartupStats('ja')).timesPlayed === 'number'
  );
  const sess = await db.createLearningSession({ mode: 'flow', language: 'ja' });
  await ok('learning session', async () => (await db.getLearningSession(sess)).mode === 'flow');
  await db.recordPronunciationAttempt(sId, 0.9, 'ねこがいる', 'ねこがいる');
  await ok(
    'pronunciation history',
    async () => (await db.getPronunciationHistory(sId)).length === 1
  );
  await ok(
    'zipf frequencies',
    async () => typeof (await db.getZipfFrequencies(['ねこ'], 'ja')) === 'object'
  );
  await ok('read-aloud cache', async () => {
    await db.insertReadAloudCache('hello', 'ja', 'p.mp3');
    return (await db.getReadAloudCache('hello', 'ja')).audioPath === 'p.mp3';
  });

  // --- grammar patterns
  const g = db.grammar;
  const gNow = new Date('2026-03-10T12:00:00Z');
  await g.upsertPatterns(
    [
      { pattern: 'たことがある', explanation: 'have done X' },
      { pattern: 'ないといけない', explanation: 'must do X' },
    ],
    'japanese'
  );
  await ok('grammar: patterns are labelled japanese', () =>
    g.query('read grammar language', (raw) =>
      raw
        .prepare('SELECT language FROM grammar_patterns')
        .all()
        .every((row) => row.language === 'japanese')
    )
  );
  await ok('grammar: patterns without examples are not practisable', async () => {
    return (await g.getNewPatterns('japanese', 10)).length === 0;
  });
  const [gp1, gp2] = await (async () => {
    // Patterns have no examples yet, so look them up through getPattern.
    return [await g.getPattern(1), await g.getPattern(2)];
  })();
  await g.insertExamples(gp1.id, [
    { ja: '日本に行ったことがある。', en: 'I have been to Japan.' },
    { ja: '寿司を食べたことがある。', en: 'I have eaten sushi.' },
  ]);
  await g.insertExamples(gp1.id, [{ ja: '日本に行ったことがある。', en: 'dup' }]);
  await g.insertExamples(gp2.id, [{ ja: '行かないといけない。', en: 'I must go.' }]);
  await ok('grammar: pronunciation stored on insert and backfillable', async () => {
    await g.insertExamples(gp2.id, [
      {
        ja: '宿題をしないといけない。',
        en: 'I must do homework.',
        pronunciation: 'しゅくだい を しない と いけない。',
      },
    ]);
    const missing = await g.getExamplesMissingPronunciation('japanese');
    const stored = (await g.pickExample(gp2.id)).pronunciation;
    const target = missing.find((m) => m.ja.startsWith('行かない'));
    await g.setExamplePronunciation(target.id, 'いかない と いけない。');
    const after = await g.getExamplesMissingPronunciation('japanese');
    return (
      missing.every((m) => !m.ja.startsWith('宿題')) &&
      (stored === undefined || typeof stored === 'string') &&
      after.every((m) => m.id !== target.id)
    );
  });
  await ok('grammar: new patterns listed in seed order', async () => {
    const fresh = await g.getNewPatterns('japanese', 10);
    return fresh.length === 2 && fresh[0].id === gp1.id;
  });
  await ok('grammar: upsert keeps schedule and updates explanation', async () => {
    await g.upsertPatterns([{ pattern: 'たことがある', explanation: 'edited' }], 'japanese');
    return (await g.getPattern(gp1.id)).explanation === 'edited';
  });
  await ok('grammar: example rotation prefers never-shown', async () => {
    const first = await g.pickExample(gp1.id);
    await g.markExampleShown(first.id, gNow);
    const second = await g.pickExample(gp1.id);
    return second.id !== first.id;
  });
  await ok('grammar: review schedules and removes from new/due', async () => {
    const ex = await g.pickExample(gp1.id);
    await g.recordReview(gp1.id, ex.id, 3, gNow);
    await g.updatePatternSchedule(gp1.id, {
      strength: 45,
      intervalDays: 5,
      easeFactor: 2.6,
      nextDue: new Date(gNow.getTime() + 5 * 86400000),
      lastReview: gNow,
      fsrsDifficulty: 4.7,
      fsrsStability: 4,
      fsrsLapses: 0,
      fsrsLastRating: 3,
    });
    const fresh = await g.getNewPatterns('japanese', 10);
    const dueNow = await g.getDuePatterns('japanese', gNow, 10);
    const dueLater = await g.getDuePatterns(
      'japanese',
      new Date(gNow.getTime() + 6 * 86400000),
      10
    );
    return fresh.length === 1 && dueNow.length === 0 && dueLater.length === 1;
  });
  await ok('grammar: skipped patterns leave new/due queues and can be restored', async () => {
    await g.setPatternSkipped(gp2.id, true); // never reviewed, so it was a "new" pattern
    const freshWhileSkipped = await g.getNewPatterns('japanese', 10);
    const skipped = await g.getSkippedPatterns('japanese');
    const stats = await g.getStats('japanese', gNow, new Date('2026-03-10T00:00:00Z'));
    await g.setPatternSkipped(gp1.id, true); // reviewed, due later
    const dueWhileSkipped = await g.getDuePatterns(
      'japanese',
      new Date(gNow.getTime() + 6 * 86400000),
      10
    );
    await g.setPatternSkipped(gp1.id, false);
    await g.setPatternSkipped(gp2.id, false);
    const restoredNew = await g.getNewPatterns('japanese', 10);
    return (
      freshWhileSkipped.length === 0 &&
      skipped.length === 1 &&
      skipped[0].id === gp2.id &&
      stats.skippedCount === 1 &&
      stats.newCount === 0 &&
      dueWhileSkipped.length === 0 &&
      restoredNew.length === 1
    );
  });
  await ok('grammar: stats and introduced-today count', async () => {
    const stats = await g.getStats('japanese', gNow, new Date('2026-03-10T00:00:00Z'));
    return (
      stats.totalPatterns === 2 &&
      stats.practisablePatterns === 2 &&
      stats.newCount === 1 &&
      stats.newIntroducedToday === 1 &&
      stats.dueCount === 0
    );
  });

  await ok('grammar: queries ignore other languages', async () => {
    const later = new Date('2027-01-01T00:00:00Z');
    const since = new Date('2026-03-10T00:00:00Z');
    const stats = await g.getStats('polish', later, since);
    await g.setPatternSkipped(gp2.id, true);
    const skipped = await g.getSkippedPatterns('polish');
    await g.setPatternSkipped(gp2.id, false);
    return (
      stats.totalPatterns === 0 &&
      stats.newIntroducedToday === 0 &&
      skipped.length === 0 &&
      (await g.getNewPatterns('polish', 10)).length === 0 &&
      (await g.getDuePatterns('polish', later, 10)).length === 0 &&
      (await g.getPatternExampleCounts('polish')).length === 0 &&
      (await g.getExamplesMissingPronunciation('polish')).length === 0
    );
  });

  // --- maintenance
  await db.resetLanguageProgress('ja');
  await ok('reset clears due count', async () => (await db.getWordsDueCount('ja')) === 0);

  await db.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => {
  console.error('FATAL', e);
  process.exit(1);
});
