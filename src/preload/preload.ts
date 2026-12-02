/**
 * Electron preload script for secure IPC communication
 */

import { contextBridge, ipcRenderer } from 'electron';
import { IPC_CHANNELS } from '../shared/types/ipc.js';
import type { GrammarAPI, GrammarRecall } from '../shared/types/grammar.js';

// Preload script loaded - logger will be initialized in main process

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Database operations
  database: {
    insertWord: (word: any) => ipcRenderer.invoke(IPC_CHANNELS.DATABASE.INSERT_WORD, word),
    updateWordStrength: (wordId: number, strength: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATABASE.UPDATE_WORD_STRENGTH, wordId, strength),
    markWordKnown: (wordId: number, known: boolean) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATABASE.MARK_WORD_KNOWN, wordId, known),
    markWordIgnored: (wordId: number, ignored: boolean) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATABASE.MARK_WORD_IGNORED, wordId, ignored),
    getWordsToStudy: (limit: number, language?: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATABASE.GET_WORDS_TO_STUDY, limit, language),
    getWordById: (wordId: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATABASE.GET_WORD_BY_ID, wordId),
    getWordsByIds: (wordIds: number[]) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATABASE.GET_WORDS_BY_IDS, wordIds),
    getAllWords: (language: string, includeKnown?: boolean, includeIgnored?: boolean) =>
      ipcRenderer.invoke(
        IPC_CHANNELS.DATABASE.GET_ALL_WORDS,
        language,
        includeKnown,
        includeIgnored
      ),
    getAllWordsWithSentences: (language: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATABASE.GET_ALL_WORDS_WITH_SENTENCES, language),
    getWordsWithSentences: (language: string, includeKnown?: boolean, includeIgnored?: boolean) =>
      ipcRenderer.invoke(
        IPC_CHANNELS.DATABASE.GET_WORDS_WITH_SENTENCES,
        language,
        includeKnown,
        includeIgnored
      ),
    getWordsWithSentencesOrderedByStrength: (
      language: string,
      includeKnown?: boolean,
      includeIgnored?: boolean
    ) =>
      ipcRenderer.invoke(
        IPC_CHANNELS.DATABASE.GET_WORDS_WITH_SENTENCES_ORDERED_BY_STRENGTH,
        language,
        includeKnown,
        includeIgnored
      ),
    getRecentStudySessions: (limit?: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATABASE.GET_RECENT_STUDY_SESSIONS, limit),
    insertSentence: (
      wordId: number,
      sentence: string,
      translation: string,
      audioPath: string,
      contextBefore?: string,
      contextAfter?: string,
      contextBeforeTranslation?: string,
      contextAfterTranslation?: string,
      sentenceParts?: string[],
      sentenceGenerationModel?: string,
      audioGenerationService?: string,
      audioGenerationModel?: string,
      audioGenerationVoiceId?: string,
      pronunciation?: string,
      contextBeforePronunciation?: string,
      contextAfterPronunciation?: string,
      proficiencyLevel?: string
    ) =>
      ipcRenderer.invoke(
        IPC_CHANNELS.DATABASE.INSERT_SENTENCE,
        wordId,
        sentence,
        translation,
        audioPath,
        contextBefore,
        contextAfter,
        contextBeforeTranslation,
        contextAfterTranslation,
        sentenceParts,
        sentenceGenerationModel,
        audioGenerationService,
        audioGenerationModel,
        audioGenerationVoiceId,
        pronunciation,
        contextBeforePronunciation,
        contextAfterPronunciation,
        proficiencyLevel
      ),
    getSentencesByWord: (wordId: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATABASE.GET_SENTENCES_BY_WORD, wordId),
    getSentencesByIds: (sentenceIds: number[]) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATABASE.GET_SENTENCES_BY_IDS, sentenceIds),
    deleteSentence: (sentenceId: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATABASE.DELETE_SENTENCE, sentenceId),
    updateSentenceLastShown: (sentenceId: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATABASE.UPDATE_SENTENCE_LAST_SHOWN, sentenceId),
    updateSentenceAudioPath: (
      sentenceId: number,
      audioPath: string,
      audioGenerationVoiceId?: string
    ) =>
      ipcRenderer.invoke(
        IPC_CHANNELS.DATABASE.UPDATE_SENTENCE_AUDIO_PATH,
        sentenceId,
        audioPath,
        audioGenerationVoiceId
      ),
    incrementSentencePlayCount: (sentenceId: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATABASE.INCREMENT_SENTENCE_PLAY_COUNT, sentenceId),
    incrementGrammarExplanationCount: (wordId: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATABASE.INCREMENT_GRAMMAR_EXPLANATION_COUNT, wordId),
    recordPronunciationAttempt: (
      sentenceId: number,
      similarityScore: number,
      expectedText: string,
      transcribedText: string,
      audioPath?: string | null
    ) =>
      ipcRenderer.invoke(
        IPC_CHANNELS.DATABASE.RECORD_PRONUNCIATION_ATTEMPT,
        sentenceId,
        similarityScore,
        expectedText,
        transcribedText,
        audioPath
      ),
    getPronunciationHistory: (sentenceId: number, limit?: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATABASE.GET_PRONUNCIATION_HISTORY, sentenceId, limit),
    insertDialogCorrection: (data: {
      sentenceId: number;
      sessionId?: number;
      correctionText: string;
      language: string;
    }) => ipcRenderer.invoke(IPC_CHANNELS.DATABASE.INSERT_DIALOG_CORRECTION, data),
    getDialogCorrections: (sentenceId: number, language: string, limit?: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATABASE.GET_DIALOG_CORRECTIONS, sentenceId, language, limit),
    updateLastStudied: (wordId: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATABASE.UPDATE_LAST_STUDIED, wordId),
    getStudyStats: (language?: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATABASE.GET_STUDY_STATS, language),
    recordStudySession: (wordsStudied: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATABASE.RECORD_STUDY_SESSION, wordsStudied),
    getSetting: (key: string) => ipcRenderer.invoke(IPC_CHANNELS.DATABASE.GET_SETTING, key),
    setSetting: (key: string, value: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATABASE.SET_SETTING, key, value),
    getCurrentLanguage: () => ipcRenderer.invoke(IPC_CHANNELS.DATABASE.GET_CURRENT_LANGUAGE),
    setCurrentLanguage: (language: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATABASE.SET_CURRENT_LANGUAGE, language),
    getLanguageStats: () => ipcRenderer.invoke(IPC_CHANNELS.DATABASE.GET_LANGUAGE_STATS),
    lookupDictionary: (word: string, language: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATABASE.LOOKUP_DICTIONARY, word, language),
    getNewWordCount: (language: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATABASE.GET_NEW_WORD_COUNT, language),
    getAvailableSentencesCount: (language: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATABASE.GET_AVAILABLE_SENTENCES_COUNT, language),
    resetLanguageProgress: (language: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATABASE.RESET_LANGUAGE_PROGRESS, language),
    getTopicWordCounts: (language: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATABASE.GET_TOPIC_WORD_COUNTS, language),
    getReadAloudCache: (text: string, language: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATABASE.GET_READ_ALOUD_CACHE, text, language),
    insertReadAloudCache: (text: string, language: string, audioPath: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATABASE.INSERT_READ_ALOUD_CACHE, text, language, audioPath),
  },

  // LLM operations
  llm: {
    generateWords: (topic: string | undefined, language: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.LLM.GENERATE_WORDS, topic, language),
    extractArticleWords: (url: string, language: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.LLM.EXTRACT_ARTICLE_WORDS, url, language),
    generateSentences: (word: string, language: string, topic?: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.LLM.GENERATE_SENTENCES, word, language, topic),
    isAvailable: () => ipcRenderer.invoke(IPC_CHANNELS.LLM.IS_AVAILABLE),
    getAvailableModels: () => ipcRenderer.invoke(IPC_CHANNELS.LLM.GET_AVAILABLE_MODELS),
    setModel: (model: string) => ipcRenderer.invoke(IPC_CHANNELS.LLM.SET_MODEL, model),
    getCurrentModel: () => ipcRenderer.invoke(IPC_CHANNELS.LLM.GET_CURRENT_MODEL),
    setWordGenerationModel: (model: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.LLM.SET_WORD_GENERATION_MODEL, model),
    setSentenceGenerationModel: (model: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.LLM.SET_SENTENCE_GENERATION_MODEL, model),
    getWordGenerationModel: () => ipcRenderer.invoke(IPC_CHANNELS.LLM.GET_WORD_GENERATION_MODEL),
    getSentenceGenerationModel: () =>
      ipcRenderer.invoke(IPC_CHANNELS.LLM.GET_SENTENCE_GENERATION_MODEL),
    explainGrammar: (
      word: string,
      sentence: string,
      language: string,
      proficiencyLevel: string | undefined,
      wordId: number,
      sentenceId: number
    ) =>
      ipcRenderer.invoke(
        IPC_CHANNELS.LLM.EXPLAIN_GRAMMAR,
        word,
        sentence,
        language,
        proficiencyLevel,
        wordId,
        sentenceId
      ),
    // Provider management
    getCurrentProvider: () => ipcRenderer.invoke(IPC_CHANNELS.LLM.GET_CURRENT_PROVIDER),
    switchProvider: (provider: 'ollama' | 'gemini', geminiApiKey?: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.LLM.SWITCH_PROVIDER, provider, geminiApiKey),
    setGeminiApiKey: (apiKey: string, switchToGemini?: boolean) =>
      ipcRenderer.invoke(IPC_CHANNELS.LLM.SET_GEMINI_API_KEY, apiKey, switchToGemini),
    getAvailableProviders: () => ipcRenderer.invoke(IPC_CHANNELS.LLM.GET_AVAILABLE_PROVIDERS),
    getModelsForProvider: (provider: 'ollama' | 'gemini') =>
      ipcRenderer.invoke(IPC_CHANNELS.LLM.GET_MODELS_FOR_PROVIDER, provider),
  },

  // Audio operations
  audio: {
    generateAudio: (
      text: string,
      language: string,
      word?: string,
      wordId?: number,
      sentenceId?: number,
      variantId?: number
    ) =>
      ipcRenderer.invoke(
        IPC_CHANNELS.AUDIO.GENERATE_AUDIO,
        text,
        language,
        word,
        wordId,
        sentenceId,
        variantId
      ),
    generateAudioBatch: (
      items: Array<{ word: string; wordId: number; language: string; voiceId?: string }>
    ) => ipcRenderer.invoke(IPC_CHANNELS.AUDIO.GENERATE_AUDIO_BATCH, items),
    generateTextAudioRaw: (items: Array<{ text: string; language: string }>) =>
      ipcRenderer.invoke(IPC_CHANNELS.AUDIO.GENERATE_TEXT_AUDIO_RAW, items),
    playAudio: (audioPath: string) => ipcRenderer.invoke(IPC_CHANNELS.AUDIO.PLAY_AUDIO, audioPath),
    stopAudio: () => ipcRenderer.invoke(IPC_CHANNELS.AUDIO.STOP_AUDIO),
    audioExists: (audioPath: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.AUDIO.AUDIO_EXISTS, audioPath),
    normalizeAudioVolume: (audioPath: string, targetDb?: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.AUDIO.NORMALIZE_AUDIO_VOLUME, audioPath, targetDb),
    loadAudioBase64: (audioPath: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.AUDIO.LOAD_AUDIO_BASE64, audioPath),
    regenerateAudio: (options: {
      text: string;
      language: string;
      word?: string;
      wordId?: number;
      sentenceId?: number;
      variantId?: number;
      existingPath?: string;
    }) => ipcRenderer.invoke(IPC_CHANNELS.AUDIO.REGENERATE_AUDIO, options),
    startRecording: (options?: any) =>
      ipcRenderer.invoke(IPC_CHANNELS.AUDIO.START_RECORDING, options),
    stopRecording: () => ipcRenderer.invoke(IPC_CHANNELS.AUDIO.STOP_RECORDING),
    cancelRecording: () => ipcRenderer.invoke(IPC_CHANNELS.AUDIO.CANCEL_RECORDING),
    getCurrentRecordingSession: () =>
      ipcRenderer.invoke(IPC_CHANNELS.AUDIO.GET_CURRENT_RECORDING_SESSION),
    isRecording: () => ipcRenderer.invoke(IPC_CHANNELS.AUDIO.IS_RECORDING),
    getAvailableRecordingDevices: () =>
      ipcRenderer.invoke(IPC_CHANNELS.AUDIO.GET_AVAILABLE_RECORDING_DEVICES),
    deleteRecording: (filePath: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.AUDIO.DELETE_RECORDING, filePath),
    getRecordingInfo: (filePath: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.AUDIO.GET_RECORDING_INFO, filePath),
    initializeSpeechRecognition: () =>
      ipcRenderer.invoke(IPC_CHANNELS.AUDIO.INITIALIZE_SPEECH_RECOGNITION),
    transcribeAudio: (filePath: string, options?: any) =>
      ipcRenderer.invoke(IPC_CHANNELS.AUDIO.TRANSCRIBE_AUDIO, filePath, options),
    onTranscriptionProgress: (callback: (payload: { text: string; isFinal: boolean }) => void) => {
      const channel = IPC_CHANNELS.AUDIO.TRANSCRIBE_AUDIO_PROGRESS;
      const listener = (
        _event: Electron.IpcRendererEvent,
        payload: { text: string; isFinal: boolean }
      ) => {
        callback(payload);
      };
      ipcRenderer.on(channel, listener);
      return () => {
        ipcRenderer.removeListener(channel, listener);
      };
    },
    compareTranscription: (
      transcribed: string,
      expected: string,
      proficiencyLevel?: string | null
    ) =>
      ipcRenderer.invoke(
        IPC_CHANNELS.AUDIO.COMPARE_TRANSCRIPTION,
        transcribed,
        expected,
        proficiencyLevel
      ),
    isSpeechRecognitionReady: () =>
      ipcRenderer.invoke(IPC_CHANNELS.AUDIO.IS_SPEECH_RECOGNITION_READY),
    switchToElevenLabs: (apiKey: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.AUDIO.SWITCH_TO_ELEVENLABS, apiKey),
    switchToSystemTTS: () => ipcRenderer.invoke(IPC_CHANNELS.AUDIO.SWITCH_TO_SYSTEM_TTS),
    getVoiceMappings: () => ipcRenderer.invoke(IPC_CHANNELS.AUDIO.GET_VOICE_MAPPINGS),
    saveVoiceMappings: (mappings: Record<string, string[]>) =>
      ipcRenderer.invoke(IPC_CHANNELS.AUDIO.SAVE_VOICE_MAPPINGS, mappings),
    resetVoiceMappingsToDefaults: () =>
      ipcRenderer.invoke(IPC_CHANNELS.AUDIO.RESET_VOICE_MAPPINGS_TO_DEFAULTS),
  },

  // Quiz operations
  quiz: {
    getWeakestWords: (limit: number, language: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.QUIZ.GET_WEAKEST_WORDS, limit, language),
    getRandomSentenceForWord: (wordId: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.QUIZ.GET_RANDOM_SENTENCE_FOR_WORD, wordId),
  },

  // Lifecycle operations
  lifecycle: {
    createBackup: () => ipcRenderer.invoke(IPC_CHANNELS.LIFECYCLE.CREATE_BACKUP),
    restoreFromBackup: (backupPath: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.LIFECYCLE.RESTORE_FROM_BACKUP, backupPath),
    checkForUpdates: () => ipcRenderer.invoke(IPC_CHANNELS.LIFECYCLE.CHECK_FOR_UPDATES),
    getAppVersion: () => ipcRenderer.invoke(IPC_CHANNELS.LIFECYCLE.GET_APP_VERSION),
    restartAll: (language: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.LIFECYCLE.RESTART_ALL, language),
    openBackupDialog: () => ipcRenderer.invoke(IPC_CHANNELS.LIFECYCLE.OPEN_BACKUP_DIALOG),
    openBackupDirectory: () => ipcRenderer.invoke(IPC_CHANNELS.LIFECYCLE.OPEN_BACKUP_DIRECTORY),
    closeApp: () => ipcRenderer.invoke(IPC_CHANNELS.LIFECYCLE.CLOSE_APP),
  },

  export: {
    toAnki: (language: string) => ipcRenderer.invoke(IPC_CHANNELS.EXPORT.EXPORT_ANKI, language),
  },

  // Frequency word management
  frequency: {
    getProgress: (language: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.FREQUENCY.GET_PROGRESS, language),
    getAvailableLanguages: () => ipcRenderer.invoke(IPC_CHANNELS.FREQUENCY.GET_AVAILABLE_LANGUAGES),
    getAssessmentWords: (language: string, minPos: number, maxPos: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.FREQUENCY.GET_ASSESSMENT_WORDS, language, minPos, maxPos),
  },

  jobs: {
    enqueueWordGeneration: (
      wordId: number,
      options?: { language?: string; topic?: string; desiredSentenceCount?: number }
    ) => ipcRenderer.invoke(IPC_CHANNELS.JOBS.ENQUEUE_WORD_GENERATION, wordId, options),
    getWordStatus: (wordId: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.JOBS.GET_WORD_STATUS, wordId),
    getQueueSummary: (language?: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.JOBS.GET_QUEUE_SUMMARY, language),
    onWordUpdated: (
      callback: (payload: {
        wordId: number;
        processingStatus: 'queued' | 'processing' | 'ready' | 'failed';
        sentenceCount: number;
      }) => void
    ) => {
      const channel = IPC_CHANNELS.JOBS.WORD_UPDATED;
      const listener = (
        _event: Electron.IpcRendererEvent,
        payload: {
          wordId: number;
          processingStatus: 'queued' | 'processing' | 'ready' | 'failed';
          sentenceCount: number;
        }
      ) => {
        callback(payload);
      };
      ipcRenderer.on(channel, listener);
      return () => {
        ipcRenderer.removeListener(channel, listener);
      };
    },
  },

  // SRS operations
  srs: {
    processReview: (wordId: number, recall: 0 | 1 | 2 | 3) =>
      ipcRenderer.invoke(IPC_CHANNELS.SRS.PROCESS_REVIEW, wordId, recall),
    processQuizResults: (
      results: Array<{
        wordId: number;
        correct: boolean;
        responseTime?: number;
        difficulty?: 'easy' | 'medium' | 'hard';
      }>
    ) => ipcRenderer.invoke(IPC_CHANNELS.SRS.PROCESS_QUIZ_RESULTS, results),
    getTodaysStudyWords: (language: string, maxWords?: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.SRS.GET_TODAYS_STUDY_WORDS, maxWords, language),
    getDashboardStats: (language: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.SRS.GET_DASHBOARD_STATS, language),
    markWordDifficulty: (wordId: number, difficulty: 'easy' | 'hard') =>
      ipcRenderer.invoke(IPC_CHANNELS.SRS.MARK_WORD_DIFFICULTY, wordId, difficulty),
    resetWordProgress: (wordId: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.SRS.RESET_WORD_PROGRESS, wordId),
    getOverdueWords: (language: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.SRS.GET_OVERDUE_WORDS, language),
    initializeExistingWords: (language: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.SRS.INITIALIZE_EXISTING_WORDS, language),
  },

  // Grammar pattern practice
  grammar: {
    getNextCard: () => ipcRenderer.invoke(IPC_CHANNELS.GRAMMAR.GET_NEXT_CARD),
    submitReview: (patternId: number, exampleId: number, recall: GrammarRecall) =>
      ipcRenderer.invoke(IPC_CHANNELS.GRAMMAR.SUBMIT_REVIEW, patternId, exampleId, recall),
    getStats: () => ipcRenderer.invoke(IPC_CHANNELS.GRAMMAR.GET_STATS),
    skipPattern: (patternId: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.GRAMMAR.SKIP_PATTERN, patternId),
    unskipPattern: (patternId: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.GRAMMAR.UNSKIP_PATTERN, patternId),
    getSkippedPatterns: () => ipcRenderer.invoke(IPC_CHANNELS.GRAMMAR.GET_SKIPPED_PATTERNS),
  } satisfies GrammarAPI,

  // Lemmatization operations
  lemmatization: {
    getStatus: () => ipcRenderer.invoke(IPC_CHANNELS.LEMMATIZATION.GET_STATUS),
    loadModel: (language: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.LEMMATIZATION.LOAD_MODEL, language),
    lemmatizeWords: (words: string[], language: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.LEMMATIZATION.LEMMATIZE_WORDS, words, language),
    getWordFrequencies: (words: string[], language: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.LEMMATIZATION.GET_WORD_FREQUENCIES, words, language),
  },

  // Japanese tokenization operations
  japaneseTokenization: {
    tokenize: (sentence: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.JAPANESE_TOKENIZATION.TOKENIZE, sentence),
    getWordReadings: (words: string[]) =>
      ipcRenderer.invoke(IPC_CHANNELS.JAPANESE_TOKENIZATION.GET_WORD_READINGS, words),
    tokenizeWithReadings: (sentence: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.JAPANESE_TOKENIZATION.TOKENIZE_WITH_READINGS, sentence),
  },

  // Dialog operations
  dialog: {
    selectSentence: (excludeIds?: number[]) =>
      ipcRenderer.invoke(IPC_CHANNELS.DIALOG.SELECT_SENTENCE, excludeIds),
    selectSentenceWithTopic: (excludeIds?: number[]) =>
      ipcRenderer.invoke(IPC_CHANNELS.DIALOG.SELECT_SENTENCE_WITH_TOPIC, excludeIds),
    generateVariants: (sentenceId: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.DIALOG.GENERATE_VARIANTS, sentenceId),
    generateFollowUp: (variantId: number, conversationHistory?: string[]) =>
      ipcRenderer.invoke(IPC_CHANNELS.DIALOG.GENERATE_FOLLOW_UP, variantId, conversationHistory),
    analyzeTranscription: (transcription: string, language: string, assistantSentence: string) =>
      ipcRenderer.invoke(
        IPC_CHANNELS.DIALOG.ANALYZE_TRANSCRIPTION,
        transcription,
        language,
        assistantSentence
      ),
    pregenerateSession: () => ipcRenderer.invoke(IPC_CHANNELS.DIALOG.PREGENERATE_SESSION),
    pregenerateSessions: (count: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.DIALOG.PREGENERATE_SESSIONS, count),
  },

  // Flow operations
  flow: {
    getFlowSentences: (language: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.FLOW.GET_FLOW_SENTENCES, language),
    stitchAudio: (audioPaths: string[], language: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.FLOW.STITCH_AUDIO, audioPaths, language),
    stitchAudioWithEnglish: (audioPathPairs: Array<[string, string]>, language: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.FLOW.STITCH_AUDIO_WITH_ENGLISH, audioPathPairs, language),
    getFileStats: (filePath: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.FLOW.GET_FILE_STATS, filePath),
    exportFlowMp3: (language: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.FLOW.EXPORT_FLOW_MP3, language),
  },

  // Scoring operations
  scoring: {
    getNextMode: (options: {
      currentMode: 'topic-selection' | 'learning' | 'quiz' | 'dialog' | 'flow' | null;
      language: string | null;
      initialTakeover: boolean;
    }) => ipcRenderer.invoke(IPC_CHANNELS.SCORING.GET_NEXT_MODE, options),
    getLanguageProficiency: (language: string | null, timeWindowDays?: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.SCORING.GET_LANGUAGE_PROFICIENCY, language, timeWindowDays),
  },

  // Logging operations
  log: {
    log: (
      level: 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal',
      message: string,
      data?: any
    ) => ipcRenderer.invoke(IPC_CHANNELS.LOG.LOG, level, message, data),
  },

  // Topics operations
  topics: {
    getTopics: () => ipcRenderer.invoke(IPC_CHANNELS.TOPICS.GET_TOPICS),
    getThemes: () => ipcRenderer.invoke(IPC_CHANNELS.TOPICS.GET_THEMES),
    getCurrentTheme: () => ipcRenderer.invoke(IPC_CHANNELS.TOPICS.GET_CURRENT_THEME),
    setCurrentTheme: (theme: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.TOPICS.SET_CURRENT_THEME, theme),
  },

  // Tracking operations
  tracking: {
    createSession: (mode: 'learning' | 'quiz' | 'dialog' | 'flow', language: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.TRACKING.CREATE_SESSION, mode, language),
    updateSession: (
      sessionId: number,
      data: { wordCount?: number; sentenceCount?: number; audioPlayedCount?: number }
    ) => ipcRenderer.invoke(IPC_CHANNELS.TRACKING.UPDATE_SESSION, sessionId, data),
    recordAudioPlayback: (data: {
      sessionId?: number;
      sentenceId?: number;
      audioPath: string;
      language: string;
      mode: 'learning' | 'quiz' | 'dialog' | 'flow';
      playbackSpeed?: number;
    }) => ipcRenderer.invoke(IPC_CHANNELS.TRACKING.RECORD_AUDIO_PLAYBACK, data),
    recordNeglectedWords: (
      data: Array<{
        word: string;
        language: string;
        topic?: string;
        translation?: string;
        sessionId?: number;
        frequencyPosition?: number;
      }>
    ) => ipcRenderer.invoke(IPC_CHANNELS.TRACKING.RECORD_NEGLECTED_WORDS, data),
    recordDictionaryHover: (data: {
      word: string;
      language: string;
      sentenceId?: number;
      sessionId?: number;
      hoverDurationMs: number;
      dictionaryKey?: string;
      foundInDict: boolean;
    }) => ipcRenderer.invoke(IPC_CHANNELS.TRACKING.RECORD_DICTIONARY_HOVER, data),
  },
});
// Type declaration for the exposed API
declare global {
  interface Window {
    electronAPI: {
      database: {
        insertWord: (word: any) => Promise<number>;
        updateWordStrength: (wordId: number, strength: number) => Promise<void>;
        markWordKnown: (wordId: number, known: boolean) => Promise<void>;
        markWordIgnored: (wordId: number, ignored: boolean) => Promise<void>;
        getWordsToStudy: (limit: number, language: string) => Promise<any[]>;
        getWordById: (wordId: number) => Promise<any | null>;
        getWordsByIds: (wordIds: number[]) => Promise<any[]>;
        getAllWords: (
          language: string,
          includeKnown?: boolean,
          includeIgnored?: boolean
        ) => Promise<any[]>;
        getAllWordsWithSentences: (language: string) => Promise<any[]>;
        getWordsWithSentences: (
          language: string,
          includeKnown?: boolean,
          includeIgnored?: boolean
        ) => Promise<any[]>;
        getWordsWithSentencesOrderedByStrength: (
          language: string,
          includeKnown?: boolean,
          includeIgnored?: boolean
        ) => Promise<any[]>;
        getRecentStudySessions: (limit?: number) => Promise<any[]>;
        insertSentence: (
          wordId: number,
          sentence: string,
          translation: string,
          audioPath: string,
          contextBefore?: string,
          contextAfter?: string,
          contextBeforeTranslation?: string,
          contextAfterTranslation?: string,
          proficiencyLevel?: string
        ) => Promise<number>;
        getSentencesByWord: (wordId: number) => Promise<any[]>;
        getSentencesByIds: (sentenceIds: number[]) => Promise<any[]>;
        deleteSentence: (sentenceId: number) => Promise<void>;
        updateSentenceLastShown: (sentenceId: number) => Promise<void>;
        updateSentenceAudioPath: (sentenceId: number, audioPath: string) => Promise<void>;
        incrementSentencePlayCount: (sentenceId: number) => Promise<void>;
        incrementGrammarExplanationCount: (wordId: number) => Promise<void>;
        recordPronunciationAttempt: (
          sentenceId: number,
          similarityScore: number,
          expectedText: string,
          transcribedText: string,
          audioPath?: string | null
        ) => Promise<void>;
        getPronunciationHistory: (
          sentenceId: number,
          limit?: number
        ) => Promise<
          Array<{
            id: number;
            sentenceId: number;
            similarityScore: number;
            expectedText: string;
            transcribedText: string;
            audioPath: string | null;
            createdAt: Date;
          }>
        >;
        insertDialogCorrection: (data: {
          sentenceId: number;
          sessionId?: number;
          correctionText: string;
          language: string;
        }) => Promise<number>;
        getDialogCorrections: (
          sentenceId: number,
          language: string,
          limit?: number
        ) => Promise<Array<{ id: number; correctionText: string; createdAt: Date }>>;
        updateLastStudied: (wordId: number) => Promise<void>;
        getStudyStats: (language: string) => Promise<any>;
        recordStudySession: (wordsStudied: number) => Promise<void>;
        getSetting: (key: string) => Promise<string | null>;
        setSetting: (key: string, value: string) => Promise<void>;
        getCurrentLanguage: () => Promise<string>;
        setCurrentLanguage: (language: string) => Promise<void>;
        getAvailableLanguages: () => Promise<string[]>;
        getLanguageStats: () => Promise<
          Array<{
            language: string;
            totalWords: number;
            studiedWords: number;
            averagePronunciationScore: number | null;
            pronunciationAttemptCount: number;
          }>
        >;
        lookupDictionary: (
          word: string,
          language: string
        ) => Promise<
          Array<{
            word: string;
            pos: string;
            glosses: string[];
            lang: string;
          }>
        >;
        getNewWordCount: (language: string) => Promise<number>;
        getAvailableSentencesCount: (language: string) => Promise<number>;
        resetLanguageProgress: (language: string) => Promise<void>;
        getTopicWordCounts: (language: string) => Promise<Array<{ topic: string; count: number }>>;
        getReadAloudCache: (
          text: string,
          language: string
        ) => Promise<{ id: number; rawText: string; audioPath: string } | null>;
        insertReadAloudCache: (
          text: string,
          language: string,
          audioPath: string
        ) => Promise<number>;
      };
      llm: {
        generateWords: (topic: string | undefined, language: string) => Promise<any[]>;
        extractArticleWords: (url: string, language: string) => Promise<any[]>;
        generateSentences: (word: string, language: string, topic?: string) => Promise<any[]>;
        isAvailable: () => Promise<boolean>;
        getAvailableModels: () => Promise<string[]>;
        setModel: (model: string) => Promise<void>;
        getCurrentModel: () => Promise<string>;
        setWordGenerationModel: (model: string) => Promise<void>;
        setSentenceGenerationModel: (model: string) => Promise<void>;
        getWordGenerationModel: () => Promise<string>;
        getSentenceGenerationModel: () => Promise<string>;
        explainGrammar: (
          word: string,
          sentence: string,
          language: string,
          proficiencyLevel: string | undefined,
          wordId: number,
          sentenceId: number
        ) => Promise<string>;
        // Provider management
        getCurrentProvider: () => Promise<'ollama' | 'gemini' | 'mlx-lm'>;
        switchProvider: (
          provider: 'ollama' | 'gemini' | 'mlx-lm',
          geminiApiKey?: string,
          mlxLmBaseUrl?: string
        ) => Promise<void>;
        setGeminiApiKey: (apiKey: string, switchToGemini?: boolean) => Promise<void>;
        getAvailableProviders: () => Promise<Array<'ollama' | 'gemini' | 'mlx-lm'>>;
        getModelsForProvider: (provider: 'ollama' | 'gemini' | 'mlx-lm') => Promise<string[]>;
      };
      audio: {
        generateAudio: (
          text: string,
          language: string,
          word?: string,
          wordId?: number,
          sentenceId?: number,
          variantId?: number
        ) => Promise<string>;
        generateTextAudioRaw: (
          items: Array<{ text: string; language: string }>
        ) => Promise<Array<{ text: string; audioData: ArrayBuffer | null }>>;
        playAudio: (audioPath: string) => Promise<void>;
        stopAudio: () => Promise<void>;
        audioExists: (audioPath: string) => Promise<boolean>;
        normalizeAudioVolume: (audioPath: string, targetDb?: number) => Promise<string | null>;
        loadAudioBase64: (audioPath: string) => Promise<{
          data: ArrayBuffer;
          mimeType: string;
          pauseEndTimestamps?: number[] | null;
        } | null>;
        regenerateAudio: (options: {
          text: string;
          language: string;
          word?: string;
          wordId?: number;
          sentenceId?: number;
          variantId?: number;
          existingPath?: string;
          audioType?: 'before' | 'main' | 'after';
          forceElevenLabs?: boolean;
        }) => Promise<{ audioPath: string }>;
        startRecording: (options?: any) => Promise<any>;
        stopRecording: () => Promise<any>;
        cancelRecording: () => Promise<void>;
        getCurrentRecordingSession: () => Promise<any>;
        isRecording: () => Promise<boolean>;
        getAvailableRecordingDevices: () => Promise<string[]>;
        deleteRecording: (filePath: string) => Promise<void>;
        getRecordingInfo: (filePath: string) => Promise<{ size: number; duration?: number } | null>;
        initializeSpeechRecognition: () => Promise<void>;
        transcribeAudio: (filePath: string, options?: any) => Promise<any>;
        onTranscriptionProgress: (
          callback: (payload: { text: string; isFinal: boolean }) => void
        ) => () => void;
        compareTranscription: (
          transcribed: string,
          expected: string,
          proficiencyLevel?: string | null
        ) => Promise<any>;
        isSpeechRecognitionReady: () => Promise<boolean>;
        switchToElevenLabs: (apiKey: string) => Promise<void>;
        switchToSystemTTS: () => Promise<void>;
        getVoiceMappings: () => Promise<Record<string, string[]>>;
        saveVoiceMappings: (mappings: Record<string, string[]>) => Promise<void>;
        resetVoiceMappingsToDefaults: () => Promise<void>;
      };
      quiz: {
        getWeakestWords: (limit: number, language: string) => Promise<any[]>;
        getRandomSentenceForWord: (wordId: number) => Promise<any | null>;
      };
      lifecycle: {
        createBackup: () => Promise<string>;
        restoreFromBackup: (backupPath: string) => Promise<void>;
        checkForUpdates: () => Promise<boolean>;
        getAppVersion: () => Promise<string>;
        restartAll: (language: string) => Promise<void>;
        openBackupDialog: () => Promise<string | null>;
        openBackupDirectory: () => Promise<void>;
        closeApp: () => Promise<void>;
      };
      export: {
        toAnki: (language: string) => Promise<{
          canceled: boolean;
          filePath: string | null;
          cardCount: number;
          mediaCount: number;
        }>;
      };
      frequency: {
        getProgress: (language: string) => Promise<{
          totalWords: number;
          processedWords: number;
          currentPosition: number;
          percentComplete: number;
        }>;
        getAvailableLanguages: () => Promise<string[]>;
        getAssessmentWords: (
          language: string,
          minPos: number,
          maxPos: number
        ) => Promise<{ word: string; translation: string }[]>;
      };
      jobs: {
        enqueueWordGeneration: (
          wordId: number,
          options?: { language?: string; topic?: string; desiredSentenceCount?: number }
        ) => Promise<void>;
        getWordStatus: (wordId: number) => Promise<{
          processingStatus: 'queued' | 'processing' | 'ready' | 'failed';
          sentenceCount: number;
        } | null>;
        getQueueSummary: (language?: string) => Promise<{
          queued: number;
          processing: number;
          failed: number;
          queuedWords: Array<{
            wordId: number;
            word: string;
            status: 'queued' | 'processing' | 'completed' | 'failed';
            language: string;
            topic?: string;
          }>;
          processingWords: Array<{
            wordId: number;
            word: string;
            status: 'queued' | 'processing' | 'completed' | 'failed';
            language: string;
            topic?: string;
          }>;
        }>;
        onWordUpdated: (
          callback: (payload: {
            wordId: number;
            processingStatus: 'queued' | 'processing' | 'ready' | 'failed';
            sentenceCount: number;
          }) => void
        ) => () => void;
      };
      grammar: GrammarAPI;
      srs: {
        processReview: (wordId: number, recall: 0 | 1 | 2 | 3) => Promise<void>;
        processQuizResults: (
          results: Array<{
            wordId: number;
            correct: boolean;
            responseTime?: number;
            difficulty?: 'easy' | 'medium' | 'hard';
          }>
        ) => Promise<void>;
        getTodaysStudyWords: (language: string, maxWords?: number) => Promise<any[]>;
        getDashboardStats: (language: string) => Promise<{
          totalWords: number;
          dueToday: number;
          overdue: number;
          averageInterval: number;
          averageEaseFactor: number;
          recommendedStudySize: number;
        }>;
        markWordDifficulty: (wordId: number, difficulty: 'easy' | 'hard') => Promise<void>;
        resetWordProgress: (wordId: number) => Promise<void>;
        getOverdueWords: (language: string) => Promise<any[]>;
        initializeExistingWords: (language: string) => Promise<number>;
      };
      lemmatization: {
        getStatus: () => Promise<{
          status: string;
          loadedModels: string[];
          service: string;
        } | null>;
        loadModel: (language: string) => Promise<void>;
        lemmatizeWords: (words: string[], language: string) => Promise<Record<string, string>>;
        getWordFrequencies: (words: string[], language: string) => Promise<Record<string, number>>;
      };
      dialog: {
        selectSentence: (excludeIds?: number[]) => Promise<any | null>;
        selectSentenceWithTopic: (excludeIds?: number[]) => Promise<any | null>;
        generateVariants: (sentenceId: number) => Promise<any[]>;
        generateFollowUp: (
          variantId: number,
          conversationHistory?: string[]
        ) => Promise<{ text: string; translation: string; audio?: string; pronunciation?: string }>;
        analyzeTranscription: (
          transcription: string,
          language: string,
          assistantSentence: string
        ) => Promise<any>;
        pregenerateSession: () => Promise<any | null>;
        pregenerateSessions: (count: number) => Promise<any[]>;
      };
      flow: {
        getFlowSentences: (language: string) => Promise<
          Array<{
            audioPath: string;
            englishAudioPath?: string;
            beforeSentenceAudio?: string;
            afterSentenceAudio?: string;
            continuationAudios: string[];
            variantSentenceAudios: string[];
          }>
        >;
        stitchAudio: (audioPaths: string[], language: string) => Promise<string>;
        stitchAudioWithEnglish: (
          audioPathPairs: Array<[string, string]>,
          language: string
        ) => Promise<string>;
        getFileStats: (filePath: string) => Promise<{ mtime: Date } | null>;
        exportFlowMp3: (
          language: string
        ) => Promise<{ canceled: boolean; filePath: string | null }>;
      };
      scoring: {
        getNextMode: (options: {
          currentMode: 'topic-selection' | 'learning' | 'quiz' | 'dialog' | 'flow' | null;
          language: string | null;
          initialTakeover: boolean;
        }) => Promise<{
          nextMode: 'learning' | 'quiz' | 'dialog' | 'flow' | null;
          rankedModes: Array<'topic-selection' | 'learning' | 'quiz' | 'dialog' | 'flow'>;
        }>;
        getLanguageProficiency: (
          language: string | null,
          timeWindowDays?: number
        ) => Promise<number>;
      };
      topics: {
        getTopics: () => Promise<string[]>;
        getThemes: () => Promise<string[]>;
        getCurrentTheme: () => Promise<string>;
        setCurrentTheme: (theme: string) => Promise<void>;
      };
      japaneseTokenization: {
        tokenize: (sentence: string) => Promise<any[]>;
        getWordReadings: (words: string[]) => Promise<Record<string, string>>;
        tokenizeWithReadings: (
          sentence: string
        ) => Promise<{ text: string; type: string; reading?: string }[]>;
      };
      tracking: {
        createSession: (
          mode: 'learning' | 'quiz' | 'dialog' | 'flow',
          language: string
        ) => Promise<number>;
        updateSession: (
          sessionId: number,
          data: { wordCount?: number; sentenceCount?: number; audioPlayedCount?: number }
        ) => Promise<void>;
        recordAudioPlayback: (data: {
          sessionId?: number;
          sentenceId?: number;
          audioPath: string;
          language: string;
          mode: 'learning' | 'quiz' | 'dialog' | 'flow';
          playbackSpeed?: number;
        }) => Promise<number>;
        recordNeglectedWords: (
          data: Array<{
            word: string;
            language: string;
            topic?: string;
            translation?: string;
            sessionId?: number;
            frequencyPosition?: number;
          }>
        ) => Promise<number>;
        recordDictionaryHover: (data: {
          word: string;
          language: string;
          sentenceId?: number;
          sessionId?: number;
          hoverDurationMs: number;
          dictionaryKey?: string;
          foundInDict: boolean;
        }) => Promise<number>;
      };
    };
  }
}
