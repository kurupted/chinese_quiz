/**
 * Chinese Practice - Chinese Vocabulary & Grammar Practice
 * Supports Book 1 & Book 2 with independent lesson selection,
 * Local vocab_images/*.png with Unsplash fallback,
 * and Grammar Sentence Cloze with full Pinyin & manual advance.
 */

// App State
const state = {
  activeTab: 'practice', // 'practice' | 'vocab' | 'grammar'
  selectedBook: 'all', // 'all' | 1 | 2
  selectedLessonsB1: new Set(), // Book 1: 1..15
  selectedLessonsB2: new Set(), // Book 2: 1..15
  modalBook: 1, // Active book tab inside lesson picker modal (1 or 2)
  mode: 'photo', // 'photo' | 'zh2en' | 'en2zh' | 'grammar' | 'sentence_builder' | 'mixed'
  questionCount: 10,
  pinyinSetting: 'on-answer', // 'always' | 'on-hover' | 'on-answer'
  sbInputStyle: 'type', // 'type' | 'tiles'
  sbToneMode: 'lenient', // 'lenient' | 'strict'
  soundEnabled: true,
  theme: 'dark',

  // Sentence Builder Active Question State
  sbHintLevel: 0,
  sbRevealedCount: 0,
  sbTiles: [],
  sbSelectedTileIds: [],
  sbSpeechRecognition: null,
  sbIsListening: false,

  // Active Round State
  roundItems: [],
  currentIndex: 0,
  streak: 0,
  maxStreak: 0,
  correctCount: 0,
  wrongCount: 0,
  startTime: 0,
  questionStartTime: 0,
  timerInterval: null,
  elapsedMs: 0,
  results: [],
  isAnswerLocked: false,
  cachedImages: new Map(),

  isRetryRound: false,
  autoNextTimeout: null,

  // Vocabulary Explorer State
  vocabFilter: {
    book: 'all', // 'all' | 1 | 2
    lesson: 'all', // 'all' | 1..15
    photosOnly: false,
    search: '',
    renderedCount: 0,
    batchSize: 60
  },

  // Grammar Reference State
  grammarFilter: {
    book: 'all', // 'all' | 1 | 2
    lesson: 'all', // 'all' | 1..15
    search: '',
    renderedCount: 0,
    batchSize: 30
  },

  activeModalItem: null
};

// Common Grammar Target Markers for Cloze Extraction
const GRAMMAR_TARGET_KEYWORDS = [
  "一點也不", "看起來", "聽起來", "聞起來", "吃起來", "做起來", "笑起來", "一邊", "往前", "往後", "往左", "往右",
  "越來越", "沒想到", "過", "著", "了", "把", "被", "比", "離", "從", "往", "得", "的", "地",
  "也", "都", "常", "才", "就", "呢", "嗎", "吧", "啊", "只要", "應該", "本來", "完全", "給", "讓",
  "不見", "看見", "想起", "繼續", "下去", "起來", "左右", "高高興興", "舒舒服服", "漂漂亮亮", "乾乾淨淨",
  "快一點", "慢一點", "好一點", "多一點", "少一點", "多", "少", "要不要", "是不是", "有沒有", "喜不喜歡"
];

// Plausible grammar distractors by category
const GRAMMAR_DISTRACTOR_SETS = {
  "particles": ["得", "的", "地", "在"],
  "disposal": ["把", "被", "給", "讓"],
  "direction": ["往前", "往後", "往左", "往右"],
  "question_particles": ["嗎", "呢", "吧", "啊"],
  "adverbs": ["也", "都", "常", "才", "就"],
  "distance": ["離", "從", "往", "在"],
  "aspect": ["了", "著", "過", "在"],
  "comparison": ["比", "跟", "像", "有"],
  "adjustment": ["快一點", "慢一點", "好一點", "多一點"],
  "sensory": ["看起來", "聽起來", "聞起來", "吃起來"]
};

// Full Term Definitions for Grammar Options (Hanzi -> Pinyin + Meaning)
const GRAMMAR_TERMS_MAP = {
  "得": { pinyin: "de", english: "complement marker (verb degree/manner)" },
  "的": { pinyin: "de", english: "possessive / modifier marker" },
  "地": { pinyin: "de", english: "adverbial marker (-ly)" },
  "在": { pinyin: "zài", english: "at / in / ongoing action" },
  "把": { pinyin: "bǎ", english: "disposal marker (handle/move object)" },
  "被": { pinyin: "bèi", english: "passive marker (by)" },
  "讓": { pinyin: "ràng", english: "to let / allow / make" },
  "給": { pinyin: "gěi", english: "to give / on behalf of / by" },
  "比": { pinyin: "bǐ", english: "compare with / more than" },
  "跟": { pinyin: "gēn", english: "with / and / as... as" },
  "像": { pinyin: "xiàng", english: "like / resemble" },
  "離": { pinyin: "lí", english: "distance from (away from)" },
  "從": { pinyin: "cóng", english: "from (starting point)" },
  "往": { pinyin: "wǎng", english: "toward / heading to" },
  "了": { pinyin: "le", english: "completed action / change of situation" },
  "著": { pinyin: "zhe", english: "ongoing action / continuing state" },
  "過": { pinyin: "guò", english: "experiential aspect (have done before)" },
  "也": { pinyin: "yě", english: "also / too" },
  "都": { pinyin: "dōu", english: "all / both" },
  "常": { pinyin: "cháng", english: "often" },
  "才": { pinyin: "cái", english: "only then / not until" },
  "就": { pinyin: "jiù", english: "then / right away / as early as" },
  "呢": { pinyin: "ne", english: "contrastive question (what about...?)" },
  "嗎": { pinyin: "ma", english: "yes/no question particle" },
  "吧": { pinyin: "ba", english: "suggestion particle" },
  "啊": { pinyin: "a", english: "exclamation particle" },
  "往前": { pinyin: "wǎng qián", english: "forward / ahead" },
  "往後": { pinyin: "wǎng hòu", english: "backward / behind" },
  "往左": { pinyin: "wǎng zuǒ", english: "turn left" },
  "往右": { pinyin: "wǎng yòu", english: "turn right" },
  "一點也不": { pinyin: "yì diǎn yě bù", english: "not at all (emphatic negation)" },
  "看起來": { pinyin: "kàn qǐ lái", english: "looks like / it seems" },
  "聽起來": { pinyin: "tīng qǐ lái", english: "sounds like" },
  "聞起來": { pinyin: "wén qǐ lái", english: "smells like" },
  "吃起來": { pinyin: "chī qǐ lái", english: "tastes like" },
  "做起來": { pinyin: "zuò qǐ lái", english: "to do / execute in practice" },
  "笑起來": { pinyin: "xiào qǐ lái", english: "when smiling / to smile" },
  "一邊": { pinyin: "yī biān", english: "at the same time / while" },
  "越來越": { pinyin: "yuè lái yuè", english: "more and more" },
  "沒想到": { pinyin: "méi xiǎng dào", english: "unexpectedly / didn't expect" },
  "只要": { pinyin: "zhǐ yào", english: "as long as" },
  "應該": { pinyin: "yīng gāi", english: "should / ought to" },
  "本來": { pinyin: "běn lái", english: "originally" },
  "完全": { pinyin: "wán quán", english: "completely" },
  "快一點": { pinyin: "kuài yì diǎn", english: "a bit faster" },
  "慢一點": { pinyin: "màn yì diǎn", english: "a bit slower" },
  "好一點": { pinyin: "hǎo yì diǎn", english: "a bit better" },
  "多一點": { pinyin: "duō yì diǎn", english: "a bit more" },
  "少一點": { pinyin: "shǎo yì diǎn", english: "a bit less" },
  "高高興興": { pinyin: "gāo gāo xìng xìng", english: "happily / delightfully" },
  "舒舒服服": { pinyin: "shū shū fú fú", english: "comfortably" },
  "漂漂亮亮": { pinyin: "piào piào liàng liàng", english: "prettily / beautifully" },
  "乾乾淨淨": { pinyin: "gān gān jìng jìng", english: "cleanly / neatly" },
  "要不要": { pinyin: "yào bú yào", english: "want or not want" },
  "是不是": { pinyin: "shì bú shì", english: "is or is not" },
  "有沒有": { pinyin: "yǒu méi yǒu", english: "have or not have" },
  "喜不喜歡": { pinyin: "xǐ bù xǐ huān", english: "like or not like" },
  "想起": { pinyin: "xiǎng qǐ", english: "to recall / remember" },
  "看見": { pinyin: "kàn jiàn", english: "to see / catch sight of" },
  "不見": { pinyin: "bú jiàn", english: "disappear / lost" },
  "繼續": { pinyin: "jì xù", english: "to continue" },
  "下去": { pinyin: "xià qù", english: "continue on (downward)" },
  "起來": { pinyin: "qǐ lái", english: "start to / upward" }
};

function lookupTermInfo(term) {
  if (GRAMMAR_TERMS_MAP[term]) {
    return GRAMMAR_TERMS_MAP[term];
  }
  if (typeof VOCAB_DATA !== 'undefined') {
    const found = VOCAB_DATA.find(v => v.traditional === term);
    if (found) {
      return { pinyin: found.pinyin, english: found.english };
    }
  }
  return null;
}

// Sound Synthesizer using Web Audio API
const soundEngine = {
  ctx: null,
  init() {
    if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
  },
  playCorrect() {
    if (!state.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'triangle';

    osc1.frequency.setValueAtTime(659.25, now);
    osc1.frequency.exponentialRampToValueAtTime(987.77, now + 0.12);

    osc2.frequency.setValueAtTime(1318.5, now + 0.05);

    gainNode.gain.setValueAtTime(0.18, now);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc1.connect(gainNode);
    osc2.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    osc1.start(now);
    osc2.start(now + 0.05);
    osc1.stop(now + 0.35);
    osc2.stop(now + 0.35);
  },
  playWrong() {
    if (!state.soundEnabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.25);

    gainNode.gain.setValueAtTime(0.2, now);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.28);
  }
};

// Mandarin Text-to-Speech Engine
const ttsEngine = {
  speak(text, { force = false } = {}) {
    if (!state.soundEnabled && !force) return;
    if (!('speechSynthesis' in window)) return;

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'zh-TW';
      utterance.rate = 0.92;

      const voices = window.speechSynthesis.getVoices() || [];
      const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;

      let chosenVoice = null;
      if (isOnline) {
        // Preferred default: use natural cloud voices when connected
        chosenVoice = voices.find(v => v.lang === 'zh-TW' || v.lang === 'zh-HK' || v.lang.startsWith('zh'));
      } else {
        // Offline / Airplane mode: select an on-device local voice
        chosenVoice = voices.find(v => v.localService && (v.lang === 'zh-TW' || v.lang === 'zh-HK' || v.lang.startsWith('zh')));
      }

      if (chosenVoice) {
        utterance.voice = chosenVoice;
      } else if (!isOnline) {
        // When offline and no local Chinese voice is installed, fail gracefully (no voice)
        return;
      }

      utterance.onerror = (e) => {
        // Safely catch any audio abort or network voice interruption
        console.warn('TTS playback notification:', e.error || e);
      };

      window.speechSynthesis.speak(utterance);
    } catch (err) {
      console.warn('Speech synthesis unavailable:', err);
    }
  }
};

// DOM Elements
const elements = {
  // Navigation & Screens
  mainNavTabs: document.querySelectorAll('#mainNavTabs .nav-tab-btn'),
  setupScreen: document.getElementById('setupScreen'),
  precacheScreen: document.getElementById('precacheScreen'),
  quizScreen: document.getElementById('quizScreen'),
  resultsScreen: document.getElementById('resultsScreen'),
  vocabScreen: document.getElementById('vocabScreen'),
  grammarScreen: document.getElementById('grammarScreen'),
  arcadeScreen: document.getElementById('arcadeScreen'),

  vocabNavCount: document.getElementById('vocabNavCount'),
  grammarNavCount: document.getElementById('grammarNavCount'),

  menuToggleBtn: document.getElementById('menuToggleBtn'),
  settingsDropdownMenu: document.getElementById('settingsDropdownMenu'),
  soundToggleBtns: document.querySelectorAll('.sound-toggle-btn'),
  themeToggleBtns: document.querySelectorAll('.theme-toggle-btn'),

  modeCards: document.querySelectorAll('.mode-card-compact'),
  sbSetupOptions: document.getElementById('sbSetupOptions'),
  sbInputStyleChips: document.querySelectorAll('#sbInputStyleChips .chip-btn-c'),
  sbToneCheckGroup: document.getElementById('sbToneCheckGroup'),
  sbToneModeChips: document.querySelectorAll('#sbToneModeChips .chip-btn-c'),
  questionChips: document.querySelectorAll('#questionCountChips .chip-btn-c'),
  pinyinChips: document.querySelectorAll('#pinyinChips .chip-btn-c'),
  openLessonModalBtn: document.getElementById('openLessonModalBtn'),
  lessonTriggerTitle: document.getElementById('lessonTriggerTitle'),
  lessonTriggerSub: document.getElementById('lessonTriggerSub'),
  lessonTriggerBadges: document.getElementById('lessonTriggerBadges'),
  quickSelectAllBtn: document.getElementById('quickSelectAllBtn'),
  quickClearBtn: document.getElementById('quickClearBtn'),
  poolStats: document.getElementById('poolStats'),
  startQuizBtn: document.getElementById('startQuizBtn'),

  // Lesson Picker Modal Elements
  lessonPickerModal: document.getElementById('lessonPickerModal'),
  lessonModalBackdrop: document.getElementById('lessonModalBackdrop'),
  closeLessonModalBtn: document.getElementById('closeLessonModalBtn'),
  applyLessonModalBtn: document.getElementById('applyLessonModalBtn'),
  modalBookTabs: document.querySelectorAll('.modal-book-tab'),
  modalSelectAllBtn: document.getElementById('modalSelectAllBtn'),
  modalClearBtn: document.getElementById('modalClearBtn'),
  modalLessonList: document.getElementById('modalLessonList'),
  modalSelectedSummary: document.getElementById('modalSelectedSummary'),
  modalWordsSummary: document.getElementById('modalWordsSummary'),

  // Vocab Explorer Elements
  vocabFilterStats: document.getElementById('vocabFilterStats'),
  vocabBookChips: document.querySelectorAll('#vocabBookFilter .chip-btn-c'),
  vocabLessonFilter: document.getElementById('vocabLessonFilter'),
  vocabPrevLessonBtn: document.getElementById('vocabPrevLessonBtn'),
  vocabNextLessonBtn: document.getElementById('vocabNextLessonBtn'),
  vocabPhotoFilterBtn: document.getElementById('vocabPhotoFilterBtn'),
  vocabSearchInput: document.getElementById('vocabSearchInput'),
  vocabSearchClear: document.getElementById('vocabSearchClear'),
  vocabGrid: document.getElementById('vocabGrid'),
  vocabLoadMoreWrap: document.getElementById('vocabLoadMoreWrap'),
  vocabLoadMoreBtn: document.getElementById('vocabLoadMoreBtn'),
  vocabRemainingCount: document.getElementById('vocabRemainingCount'),

  // Grammar Reference Elements
  grammarFilterStats: document.getElementById('grammarFilterStats'),
  grammarBookChips: document.querySelectorAll('#grammarBookFilter .chip-btn-c'),
  grammarLessonFilter: document.getElementById('grammarLessonFilter'),
  grammarPrevLessonBtn: document.getElementById('grammarPrevLessonBtn'),
  grammarNextLessonBtn: document.getElementById('grammarNextLessonBtn'),
  grammarSearchInput: document.getElementById('grammarSearchInput'),
  grammarSearchClear: document.getElementById('grammarSearchClear'),
  grammarLessonFocusBanner: document.getElementById('grammarLessonFocusBanner'),
  grammarFocusBadge: document.getElementById('grammarFocusBadge'),
  grammarFocusTitle: document.getElementById('grammarFocusTitle'),
  grammarFocusList: document.getElementById('grammarFocusList'),
  grammarList: document.getElementById('grammarList'),
  grammarLoadMoreWrap: document.getElementById('grammarLoadMoreWrap'),
  grammarLoadMoreBtn: document.getElementById('grammarLoadMoreBtn'),
  grammarRemainingCount: document.getElementById('grammarRemainingCount'),

  // Lightbox Modal Elements
  imageLightboxModal: document.getElementById('imageLightboxModal'),
  lightboxBackdrop: document.getElementById('lightboxBackdrop'),
  lightboxCloseBtn: document.getElementById('lightboxCloseBtn'),
  lightboxImg: document.getElementById('lightboxImg'),
  lightboxHanzi: document.getElementById('lightboxHanzi'),
  lightboxPinyin: document.getElementById('lightboxPinyin'),
  lightboxEnglish: document.getElementById('lightboxEnglish'),
  lightboxBadge: document.getElementById('lightboxBadge'),
  lightboxAudioBtn: document.getElementById('lightboxAudioBtn'),

  precacheProgressBar: document.getElementById('precacheProgressBar'),
  precacheStatusText: document.getElementById('precacheStatusText'),
  precacheProgressPct: document.getElementById('precacheProgressPct'),

  hudProgress: document.getElementById('hudProgress'),
  hudTimer: document.getElementById('hudTimer'),
  hudStreak: document.getElementById('hudStreak'),
  quizProgressBar: document.getElementById('quizProgressBar'),

  imagePromptContainer: document.getElementById('imagePromptContainer'),
  quizImage: document.getElementById('quizImage'),
  imageLoaderOverlay: document.getElementById('imageLoaderOverlay'),

  textPromptContainer: document.getElementById('textPromptContainer'),
  promptModeTag: document.getElementById('promptModeTag'),
  promptMainText: document.getElementById('promptMainText'),
  promptPinyinText: document.getElementById('promptPinyinText'),
  promptAudioBtn: document.getElementById('promptAudioBtn'),

  grammarPromptContainer: document.getElementById('grammarPromptContainer'),
  grammarBookLessonTag: document.getElementById('grammarBookLessonTag'),
  grammarPointPill: document.getElementById('grammarPointPill'),
  grammarSentenceDisplay: document.getElementById('grammarSentenceDisplay'),
  grammarEnglishHint: document.getElementById('grammarEnglishHint'),
  grammarAudioBtn: document.getElementById('grammarAudioBtn'),

  sentenceBuilderContainer: document.getElementById('sentenceBuilderContainer'),
  sbBookLessonTag: document.getElementById('sbBookLessonTag'),
  sbInlineModeToggle: document.getElementById('sbInlineModeToggle'),
  sbMiniToggles: document.querySelectorAll('#sbInlineModeToggle .sb-mini-toggle'),
  sbEnglishPrompt: document.getElementById('sbEnglishPrompt'),
  sbHintBox: document.getElementById('sbHintBox'),
  sbResultReveal: document.getElementById('sbResultReveal'),
  sbRevealSentence: document.getElementById('sbRevealSentence'),
  sbUserEcho: document.getElementById('sbUserEcho'),
  sbCopyBtn: document.getElementById('sbCopyBtn'),
  sbAudioBtn: document.getElementById('sbAudioBtn'),
  sbTypeArea: document.getElementById('sbTypeArea'),
  sbTextInput: document.getElementById('sbTextInput'),
  sbMicBtn: document.getElementById('sbMicBtn'),
  sbInputSubhint: document.getElementById('sbInputSubhint'),
  sbTilesArea: document.getElementById('sbTilesArea'),
  sbTileTray: document.getElementById('sbTileTray'),
  sbTileClearBtn: document.getElementById('sbTileClearBtn'),
  sbTileBank: document.getElementById('sbTileBank'),
  sbControlsRow: document.getElementById('sbControlsRow'),
  sbHintBtn: document.getElementById('sbHintBtn'),
  sbRevealBtn: document.getElementById('sbRevealBtn'),
  sbCheckBtn: document.getElementById('sbCheckBtn'),
  keyboardHintsCompact: document.getElementById('keyboardHintsCompact'),

  promptInstruction: document.getElementById('promptInstruction'),
  optionsGrid: document.getElementById('optionsGrid'),
  feedbackBanner: document.getElementById('feedbackBanner'),
  feedbackIcon: document.getElementById('feedbackIcon'),
  feedbackTitle: document.getElementById('feedbackTitle'),
  feedbackDetails: document.getElementById('feedbackDetails'),
  nextQuestionBtn: document.getElementById('nextQuestionBtn'),

  resultsBadgeIcon: document.getElementById('resultsBadgeIcon'),
  resultsHeadline: document.getElementById('resultsHeadline'),
  resultsSubhead: document.getElementById('resultsSubhead'),
  statAccuracy: document.getElementById('statAccuracy'),
  statTotalTime: document.getElementById('statTotalTime'),
  statAvgSpeed: document.getElementById('statAvgSpeed'),
  statMaxStreak: document.getElementById('statMaxStreak'),

  retryMistakesBtn: document.getElementById('retryMistakesBtn'),
  mistakeCountBadge: document.getElementById('mistakeCountBadge'),
  playAgainBtn: document.getElementById('playAgainBtn'),
  changeSettingsBtn: document.getElementById('changeSettingsBtn'),

  reviewCountPill: document.getElementById('reviewCountPill'),
  tabCountAll: document.getElementById('tabCountAll'),
  tabCountWrong: document.getElementById('tabCountWrong'),
  tabCountCorrect: document.getElementById('tabCountCorrect'),
  reviewList: document.getElementById('reviewList'),
  reviewTabs: document.querySelectorAll('.review-filter-tabs-c .tab-btn-c')
};

// ==========================================================================
// PERSISTENCE (LOCALSTORAGE)
// ==========================================================================
const SETTINGS_STORAGE_KEY = 'chinese_quiz_user_prefs';

function saveSettings() {
  try {
    const data = {
      selectedLessonsB1: Array.from(state.selectedLessonsB1),
      selectedLessonsB2: Array.from(state.selectedLessonsB2),
      mode: state.mode,
      questionCount: state.questionCount,
      pinyinSetting: state.pinyinSetting,
      sbInputStyle: state.sbInputStyle,
      sbToneMode: state.sbToneMode,
      soundEnabled: state.soundEnabled,
      theme: state.theme
    };
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.warn('Could not save settings to localStorage:', e);
  }
}

function loadSettings() {
  try {
    const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (saved) {
      const data = JSON.parse(saved);
      if (Array.isArray(data.selectedLessonsB1)) {
        state.selectedLessonsB1 = new Set(data.selectedLessonsB1);
      }
      if (Array.isArray(data.selectedLessonsB2)) {
        state.selectedLessonsB2 = new Set(data.selectedLessonsB2);
      }
      if (data.mode) state.mode = data.mode;
      if (data.questionCount !== undefined) state.questionCount = data.questionCount;
      if (data.pinyinSetting) {
        state.pinyinSetting = data.pinyinSetting === 'hidden' ? 'on-answer' : data.pinyinSetting;
      }
      if (data.sbInputStyle === 'type' || data.sbInputStyle === 'tiles') state.sbInputStyle = data.sbInputStyle;
      if (data.sbToneMode === 'lenient' || data.sbToneMode === 'strict') state.sbToneMode = data.sbToneMode;
      if (typeof data.soundEnabled === 'boolean') state.soundEnabled = data.soundEnabled;
      if (data.theme) state.theme = data.theme;
      return true;
    }
  } catch (e) {
    console.warn('Could not load settings from localStorage:', e);
  }
  return false;
}

// ==========================================================================
// SOUND & THEME UI SYNCHRONIZATION
// ==========================================================================
function updateSoundUI() {
  const isMuted = !state.soundEnabled;
  const soundIcon = isMuted ? '🔇' : '🔊';
  const statusText = isMuted ? 'OFF' : 'ON';

  elements.soundToggleBtns.forEach(b => {
    const icon = b.querySelector('.icon');
    if (icon) icon.textContent = soundIcon;
    b.title = isMuted ? 'Unmute Sound' : 'Mute Sound';
    b.setAttribute('aria-label', isMuted ? 'Unmute Sound' : 'Mute Sound');
    b.classList.toggle('muted', isMuted);
  });

  const soundMenuIcon = document.getElementById('soundMenuIcon');
  if (soundMenuIcon) soundMenuIcon.textContent = soundIcon;

  const soundStatusBadge = document.getElementById('soundStatusBadge');
  if (soundStatusBadge) {
    soundStatusBadge.textContent = statusText;
    soundStatusBadge.classList.toggle('muted', isMuted);
  }
}

function toggleSound() {
  state.soundEnabled = !state.soundEnabled;
  if (!state.soundEnabled) {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (soundEngine.ctx && soundEngine.ctx.state === 'running') {
      soundEngine.ctx.suspend().catch(() => {});
    }
  } else {
    if (soundEngine.ctx && soundEngine.ctx.state === 'suspended') {
      soundEngine.ctx.resume().catch(() => {});
    }
  }
  updateSoundUI();
  saveSettings();
}

function updateThemeUI() {
  const isLight = state.theme === 'light';
  const themeIcon = isLight ? '☀️' : '🌙';
  const themeText = isLight ? 'Light' : 'Dark';

  document.documentElement.classList.toggle('dark-theme', !isLight);
  document.documentElement.classList.toggle('light-theme', isLight);
  document.documentElement.style.colorScheme = isLight ? 'light' : 'dark';
  document.body.classList.toggle('dark-theme', !isLight);
  document.body.classList.toggle('light-theme', isLight);
  document.body.style.colorScheme = isLight ? 'light' : 'dark';

  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute('content', isLight ? '#f1f5f9' : '#0a0d14');
  }

  elements.themeToggleBtns.forEach(b => {
    const icon = b.querySelector('.icon');
    if (icon) icon.textContent = themeIcon;
    b.title = isLight ? 'Switch to Dark Theme' : 'Switch to Light Theme';
    b.setAttribute('aria-label', isLight ? 'Switch to Dark Theme' : 'Switch to Light Theme');
  });

  const themeMenuIcon = document.getElementById('themeMenuIcon');
  if (themeMenuIcon) themeMenuIcon.textContent = themeIcon;

  const themeStatusBadge = document.getElementById('themeStatusBadge');
  if (themeStatusBadge) {
    themeStatusBadge.textContent = themeText;
  }
}

function toggleTheme() {
  state.theme = state.theme === 'light' ? 'dark' : 'light';
  updateThemeUI();
  saveSettings();
}

// ==========================================================================
// INITIALIZATION
// ==========================================================================
function init() {
  const loaded = loadSettings();

  // If no lessons selected (e.g. first visit), default to Book 1 Lesson 1
  if (state.selectedLessonsB1.size === 0 && state.selectedLessonsB2.size === 0) {
    state.selectedLessonsB1.add(1);
  }

  // Synchronize UI active states with restored state
  elements.modeCards.forEach(c => c.classList.toggle('active', c.dataset.mode === state.mode));
  elements.questionChips.forEach(c => c.classList.toggle('active', c.dataset.count == state.questionCount || (c.dataset.count === 'all' && state.questionCount === 'all')));
  elements.pinyinChips.forEach(c => c.classList.toggle('active', c.dataset.pinyin === state.pinyinSetting));
  syncSentenceBuilderSetupUI();
  initSpeechRecognition();

  updateSoundUI();
  updateThemeUI();

  if (elements.vocabNavCount && typeof VOCAB_DATA !== 'undefined') {
    elements.vocabNavCount.textContent = VOCAB_DATA.length.toLocaleString();
  }
  if (elements.grammarNavCount && typeof GRAMMAR_DATA !== 'undefined') {
    elements.grammarNavCount.textContent = GRAMMAR_DATA.length.toLocaleString();
  }

  updateLessonSummaryCard();
  updatePoolStats();
  bindEvents();
  bindLessonModalEvents();
  initHistoryNavigation();

  if ('speechSynthesis' in window) {
    window.speechSynthesis.onvoiceschanged = () => {
      window.speechSynthesis.getVoices();
    };
  }
}

// Format number arrays into readable ranges e.g. "1–3, 5, 8"
function formatLessonNumberRanges(nums) {
  if (nums.length === 0) return '';
  if (nums.length <= 4) return nums.join(', ');
  const ranges = [];
  let start = nums[0];
  let prev = start;
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] === prev + 1) {
      prev = nums[i];
    } else {
      ranges.push(start === prev ? `${start}` : `${start}–${prev}`);
      start = nums[i];
      prev = start;
    }
  }
  ranges.push(start === prev ? `${start}` : `${start}–${prev}`);
  return ranges.join(', ');
}

// Jump to Nth grammar card from Grammar Focus Banner
function jumpToGrammarCard(idx) {
  const cards = elements.grammarList.querySelectorAll('.grammar-card');
  if (!cards || cards.length === 0) return;
  const targetCard = cards[Math.min(idx, cards.length - 1)];
  if (!targetCard) return;

  targetCard.scrollIntoView({ behavior: 'smooth', block: 'center' });

  // Trigger pulse highlight animation
  targetCard.classList.remove('grammar-card-highlight');
  void targetCard.offsetWidth; // force reflow
  targetCard.classList.add('grammar-card-highlight');
  setTimeout(() => {
    targetCard.classList.remove('grammar-card-highlight');
  }, 2000);
}

// Update the Main Setup Screen Lesson Trigger Card
function updateLessonSummaryCard() {
  if (!elements.lessonTriggerTitle) return;

  const b1Arr = Array.from(state.selectedLessonsB1).sort((a, b) => a - b);
  const b2Arr = Array.from(state.selectedLessonsB2).sort((a, b) => a - b);
  const total = b1Arr.length + b2Arr.length;

  if (total === 0) {
    elements.lessonTriggerTitle.textContent = 'No Lessons Selected';
    elements.lessonTriggerSub.textContent = 'Click to choose lessons for your practice pool';
    elements.lessonTriggerBadges.innerHTML = `<span class="trigger-book-badge" style="opacity: 0.6;">0 lessons active</span>`;
    return;
  }

  if (b1Arr.length === 15 && b2Arr.length === 15) {
    elements.lessonTriggerTitle.textContent = 'All Lessons Selected (30)';
    elements.lessonTriggerSub.textContent = 'Book 1 (1–15) • Book 2 (1–15)';
    elements.lessonTriggerBadges.innerHTML = `
      <span class="trigger-book-badge">Book 1: All 15</span>
      <span class="trigger-book-badge b2">Book 2: All 15</span>
    `;
    return;
  }

  elements.lessonTriggerTitle.textContent = `${total} Lesson${total === 1 ? '' : 's'} Selected`;

  let subText = '';
  if (b1Arr.length > 0 && b2Arr.length > 0) {
    subText = `Book 1 (${b1Arr.length}/15) • Book 2 (${b2Arr.length}/15)`;
  } else if (b1Arr.length > 0) {
    subText = `Book 1 (${b1Arr.length}/15 lessons)`;
  } else {
    subText = `Book 2 (${b2Arr.length}/15 lessons)`;
  }
  elements.lessonTriggerSub.textContent = subText;

  let badgesHtml = '';
  if (b1Arr.length > 0) {
    const listStr = b1Arr.length === 15 ? 'All 15' : formatLessonNumberRanges(b1Arr);
    badgesHtml += `<span class="trigger-book-badge">B1: ${listStr}</span>`;
  }
  if (b2Arr.length > 0) {
    const listStr = b2Arr.length === 15 ? 'All 15' : formatLessonNumberRanges(b2Arr);
    badgesHtml += `<span class="trigger-book-badge b2">B2: ${listStr}</span>`;
  }
  elements.lessonTriggerBadges.innerHTML = badgesHtml;
}

// Update Modal Summary Footer Counter
function updateModalSummaryFooter() {
  if (!elements.modalSelectedSummary || !elements.modalWordsSummary) return;
  const b1Count = state.selectedLessonsB1.size;
  const b2Count = state.selectedLessonsB2.size;
  const total = b1Count + b2Count;

  elements.modalSelectedSummary.textContent = `${total} lesson${total === 1 ? '' : 's'} selected (B1: ${b1Count}, B2: ${b2Count})`;

  const pool = getFilteredPool();
  const grammarPool = getFilteredGrammar();
  elements.modalWordsSummary.textContent = `${pool.length} vocab words • ${grammarPool.length} grammar points`;
}

// Render the 15 lesson items inside the overlay for active modal book tab
function renderModalLessons() {
  if (!elements.modalLessonList) return;
  const currentBook = state.modalBook || 1;
  const targetSet = currentBook === 1 ? state.selectedLessonsB1 : state.selectedLessonsB2;

  if (elements.modalBookTabs) {
    elements.modalBookTabs.forEach(tab => {
      const b = parseInt(tab.dataset.book, 10);
      tab.classList.toggle('active', b === currentBook);
    });
  }

  elements.modalLessonList.innerHTML = '';

  for (let l = 1; l <= 15; l++) {
    const isSelected = targetSet.has(l);
    const meta = (typeof LESSON_METADATA !== 'undefined' && LESSON_METADATA[currentBook] && LESSON_METADATA[currentBook][l]) || {
      title: `Lesson ${l}`,
      objectives: [],
      grammar: []
    };

    const card = document.createElement('div');
    card.className = `lesson-item-card ${isSelected ? 'selected' : ''}`;
    card.dataset.lesson = l;

    const hasObjectives = meta.objectives && meta.objectives.length > 0;
    const hasGrammar = meta.grammar && meta.grammar.length > 0;
    const hasDetails = hasObjectives || hasGrammar;

    const mainRow = document.createElement('div');
    mainRow.className = 'lesson-item-main-row';

    const checkboxWrap = document.createElement('div');
    checkboxWrap.className = 'lesson-checkbox-wrap';
    checkboxWrap.innerHTML = `
      <div class="lesson-custom-checkbox">${isSelected ? '✓' : ''}</div>
      <div class="lesson-card-labels">
        <div class="lesson-card-num-title">
          <span class="lesson-num-pill">L${l}</span>
          <span>${escapeHtml(meta.title)}</span>
        </div>
      </div>
    `;

    checkboxWrap.addEventListener('click', (e) => {
      e.stopPropagation();
      if (targetSet.has(l)) {
        targetSet.delete(l);
        card.classList.remove('selected');
        const cb = card.querySelector('.lesson-custom-checkbox');
        if (cb) cb.textContent = '';
      } else {
        targetSet.add(l);
        card.classList.add('selected');
        const cb = card.querySelector('.lesson-custom-checkbox');
        if (cb) cb.textContent = '✓';
      }
      updatePoolStats();
      updateLessonSummaryCard();
      updateModalSummaryFooter();
      saveSettings();
    });

    mainRow.appendChild(checkboxWrap);

    if (hasDetails) {
      const expandBtn = document.createElement('button');
      expandBtn.type = 'button';
      expandBtn.className = 'lesson-expand-btn';
      expandBtn.title = 'View learning objectives and grammar focus';
      expandBtn.innerHTML = '▼';
      expandBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        card.classList.toggle('expanded');
      });
      mainRow.appendChild(expandBtn);
    }

    card.appendChild(mainRow);

    if (hasDetails) {
      const drawer = document.createElement('div');
      drawer.className = 'lesson-item-drawer';

      let drawerHtml = '';
      if (hasObjectives) {
        drawerHtml += `
          <div class="drawer-section">
            <div class="drawer-section-title">🎯 Learning Objectives</div>
            <ul class="drawer-list">
              ${meta.objectives.map(obj => `<li>${escapeHtml(obj)}</li>`).join('')}
            </ul>
          </div>
        `;
      }
      if (hasGrammar) {
        drawerHtml += `
          <div class="drawer-section grammar-sec">
            <div class="drawer-section-title">📝 Grammar Focus</div>
            <ul class="drawer-list">
              ${meta.grammar.map(pt => `<li>${escapeHtml(pt)}</li>`).join('')}
            </ul>
          </div>
        `;
      }

      drawer.innerHTML = drawerHtml;
      card.appendChild(drawer);
    }

    elements.modalLessonList.appendChild(card);
  }

  updateModalSummaryFooter();
}

function openLessonModal() {
  if (!elements.lessonPickerModal) return;
  state.modalBook = state.modalBook || 1;
  renderModalLessons();
  elements.lessonPickerModal.style.display = 'flex';
  document.body.style.overflow = 'hidden';
}

function closeLessonModal() {
  if (!elements.lessonPickerModal) return;
  elements.lessonPickerModal.style.display = 'none';
  document.body.style.overflow = '';
  updateLessonSummaryCard();
  updatePoolStats();
  saveSettings();
}

function bindLessonModalEvents() {
  if (elements.openLessonModalBtn) {
    elements.openLessonModalBtn.addEventListener('click', openLessonModal);
    elements.openLessonModalBtn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openLessonModal();
      }
    });
  }

  if (elements.quickSelectAllBtn) {
    elements.quickSelectAllBtn.addEventListener('click', () => {
      for (let l = 1; l <= 15; l++) {
        state.selectedLessonsB1.add(l);
        state.selectedLessonsB2.add(l);
      }
      updateLessonSummaryCard();
      updatePoolStats();
      saveSettings();
    });
  }

  if (elements.quickClearBtn) {
    elements.quickClearBtn.addEventListener('click', () => {
      state.selectedLessonsB1.clear();
      state.selectedLessonsB2.clear();
      updateLessonSummaryCard();
      updatePoolStats();
      saveSettings();
    });
  }

  if (elements.closeLessonModalBtn) {
    elements.closeLessonModalBtn.addEventListener('click', closeLessonModal);
  }
  if (elements.applyLessonModalBtn) {
    elements.applyLessonModalBtn.addEventListener('click', closeLessonModal);
  }
  if (elements.lessonModalBackdrop) {
    elements.lessonModalBackdrop.addEventListener('click', closeLessonModal);
  }

  if (elements.modalBookTabs) {
    elements.modalBookTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        state.modalBook = parseInt(tab.dataset.book, 10);
        renderModalLessons();
      });
    });
  }

  if (elements.modalSelectAllBtn) {
    elements.modalSelectAllBtn.addEventListener('click', () => {
      const currentBook = state.modalBook || 1;
      const targetSet = currentBook === 1 ? state.selectedLessonsB1 : state.selectedLessonsB2;
      for (let l = 1; l <= 15; l++) targetSet.add(l);
      renderModalLessons();
      updateLessonSummaryCard();
      updatePoolStats();
      saveSettings();
    });
  }

  if (elements.modalClearBtn) {
    elements.modalClearBtn.addEventListener('click', () => {
      const currentBook = state.modalBook || 1;
      const targetSet = currentBook === 1 ? state.selectedLessonsB1 : state.selectedLessonsB2;
      targetSet.clear();
      renderModalLessons();
      updateLessonSummaryCard();
      updatePoolStats();
      saveSettings();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && elements.lessonPickerModal && elements.lessonPickerModal.style.display === 'flex') {
      closeLessonModal();
    }
  });
}

// Proper names, textbook character names, specific landmarks/streets/cities excluded from Practice & Arcade pools
// (Still viewable in the Vocabulary Explorer tab; easy to add/remove items here.)
const EXCLUDED_PROPER_NOUNS = new Set([
  // Textbook character names & surnames
  '李明華', '王開文', '陳月美', '馬安同', '田中誠一', '張怡君', '白如玉',
  '林', '美美', '黃', '高美玲', '李東健', '馬丁', '林愛麗',
  // Specific schools, streets, landmarks, brands & acronyms
  '師大（師範大學）', '師大路上', '和平東路', '大安', '故宮博物院',
  '世貿展覽館', '台北101', '貓空', '陽明山', '玉山', '綠島', '墾丁',
  '日月潭', '麥當勞', 'KTV', '二號線',
  // Specific cities
  '花蓮', '臺南', '臺東', '台中', '高雄市', '台北', '紐約', '首爾', '巴黎', '香港', '上海'
]);

// Filtered Vocabulary Pool
function getFilteredPool() {
  if (typeof VOCAB_DATA === 'undefined') return [];
  return VOCAB_DATA.filter(item => {
    if (EXCLUDED_PROPER_NOUNS.has(item.traditional)) return false;
    const book = item.book || 1;
    if (book === 1) return state.selectedLessonsB1.has(item.lesson);
    if (book === 2) return state.selectedLessonsB2.has(item.lesson);
    return false;
  });
}

// Filtered Grammar Pool
function getFilteredGrammar() {
  if (typeof GRAMMAR_DATA === 'undefined') return [];
  return GRAMMAR_DATA.filter(item => {
    const book = item.book || 1;
    if (book === 1) return state.selectedLessonsB1.has(item.chapter);
    if (book === 2) return state.selectedLessonsB2.has(item.chapter);
    return false;
  });
}

// Update Pool Counts
function updatePoolStats() {
  const pool = getFilteredPool();
  const grammarPool = getFilteredGrammar();
  const b1Count = pool.filter(w => (w.book || 1) === 1).length;
  const b2Count = pool.filter(w => w.book === 2).length;
  elements.poolStats.innerHTML = `Pool: <strong>${pool.length} vocab</strong> (B1: ${b1Count}, B2: ${b2Count}) • <strong>${grammarPool.length} grammar points</strong>`;
  updateLessonSummaryCard();
  if (window.arcadeEngine && typeof window.arcadeEngine.updateArcadePoolSummary === 'function') {
    window.arcadeEngine.updateArcadePoolSummary();
  }
}

// Event Bindings
function bindEvents() {

  // Mode selection
  elements.modeCards.forEach(card => {
    card.addEventListener('click', () => {
      elements.modeCards.forEach(c => c.classList.remove('active'));
      card.classList.add('active');
      state.mode = card.dataset.mode;
      syncSentenceBuilderSetupUI();
      saveSettings();
    });
  });

  // Sentence Builder setup options
  if (elements.sbInputStyleChips) {
    elements.sbInputStyleChips.forEach(chip => {
      chip.addEventListener('click', () => {
        state.sbInputStyle = chip.dataset.sbStyle;
        syncSentenceBuilderSetupUI();
        saveSettings();
      });
    });
  }

  if (elements.sbToneModeChips) {
    elements.sbToneModeChips.forEach(chip => {
      chip.addEventListener('click', () => {
        state.sbToneMode = chip.dataset.sbTone;
        syncSentenceBuilderSetupUI();
        saveSettings();
      });
    });
  }

  // Sentence Builder in-quiz controls
  if (elements.sbMiniToggles) {
    elements.sbMiniToggles.forEach(btn => {
      btn.addEventListener('click', () => {
        if (state.isAnswerLocked) return;
        const style = btn.dataset.sbStyle;
        if (style === state.sbInputStyle) return;
        state.sbInputStyle = style;
        syncSentenceBuilderSetupUI();
        saveSettings();
        const currentQ = state.roundItems[state.currentIndex];
        if (currentQ && currentQ.isSentenceBuilder) {
          renderSentenceBuilderInputArea(currentQ);
        }
      });
    });
  }

  if (elements.sbCheckBtn) {
    elements.sbCheckBtn.addEventListener('click', () => {
      const currentQ = state.roundItems[state.currentIndex];
      if (currentQ && currentQ.isSentenceBuilder) {
        submitSentenceBuilderAnswer(currentQ, false);
      }
    });
  }

  if (elements.sbHintBtn) {
    elements.sbHintBtn.addEventListener('click', () => {
      const currentQ = state.roundItems[state.currentIndex];
      if (currentQ && currentQ.isSentenceBuilder) {
        triggerSentenceBuilderHint(currentQ);
      }
    });
  }

  if (elements.sbRevealBtn) {
    elements.sbRevealBtn.addEventListener('click', () => {
      const currentQ = state.roundItems[state.currentIndex];
      if (currentQ && currentQ.isSentenceBuilder) {
        submitSentenceBuilderAnswer(currentQ, true);
      }
    });
  }

  if (elements.sbTileClearBtn) {
    elements.sbTileClearBtn.addEventListener('click', () => {
      if (state.isAnswerLocked) return;
      state.sbSelectedTileIds = [];
      renderSentenceBuilderTiles();
    });
  }

  if (elements.sbCopyBtn) {
    let copyResetTimer = null;
    elements.sbCopyBtn.addEventListener('click', async () => {
      const currentQ = state.roundItems[state.currentIndex];
      const text = currentQ && currentQ.fullSentence ? currentQ.fullSentence : '';
      if (!text) return;

      let copied = false;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        try {
          await navigator.clipboard.writeText(text);
          copied = true;
        } catch (err) {
          copied = false;
        }
      }
      if (!copied) {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try {
          copied = document.execCommand('copy');
        } catch (err) {
          copied = false;
        }
        document.body.removeChild(ta);
      }

      if (copied) {
        if (copyResetTimer) clearTimeout(copyResetTimer);
        elements.sbCopyBtn.textContent = '✓ Copied';
        elements.sbCopyBtn.classList.add('copied');
        copyResetTimer = setTimeout(() => {
          elements.sbCopyBtn.textContent = '📋 Copy';
          elements.sbCopyBtn.classList.remove('copied');
        }, 1500);
      }
    });
  }

  if (elements.sbAudioBtn) {
    elements.sbAudioBtn.addEventListener('click', () => {
      const currentQ = state.roundItems[state.currentIndex];
      if (currentQ && currentQ.fullSentence) {
        ttsEngine.speak(currentQ.fullSentence, { force: true });
      }
    });
  }

  if (elements.sbMicBtn) {
    elements.sbMicBtn.addEventListener('click', () => {
      toggleSentenceBuilderVoice();
    });
  }

  if (elements.sbTextInput) {
    elements.sbTextInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (state.isAnswerLocked) {
          advanceToNextQuestion();
        } else {
          const currentQ = state.roundItems[state.currentIndex];
          if (currentQ && currentQ.isSentenceBuilder) {
            submitSentenceBuilderAnswer(currentQ, false);
          }
        }
      }
    });
  }

  // Question count
  elements.questionChips.forEach(chip => {
    chip.addEventListener('click', () => {
      elements.questionChips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      const count = chip.dataset.count;
      state.questionCount = count === 'all' ? 'all' : parseInt(count, 10);
      saveSettings();
    });
  });

  // Pinyin setting
  elements.pinyinChips.forEach(chip => {
    chip.addEventListener('click', () => {
      elements.pinyinChips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      state.pinyinSetting = chip.dataset.pinyin;
      saveSettings();
    });
  });

  // Sound toggles (desktop & mobile sync)
  elements.soundToggleBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleSound();
    });
  });

  const soundMenuRow = document.getElementById('soundMenuRow');
  if (soundMenuRow) {
    soundMenuRow.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleSound();
    });
  }

  // Theme toggles (desktop & mobile sync)
  elements.themeToggleBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleTheme();
    });
  });

  const themeMenuRow = document.getElementById('themeMenuRow');
  if (themeMenuRow) {
    themeMenuRow.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleTheme();
    });
  }

  // Start button
  elements.startQuizBtn.addEventListener('click', () => {
    startRound(false);
  });

  // Next button
  elements.nextQuestionBtn.addEventListener('click', () => {
    advanceToNextQuestion();
  });

  // Results Actions
  elements.playAgainBtn.addEventListener('click', () => {
    startRound(false);
  });

  elements.retryMistakesBtn.addEventListener('click', () => {
    startRound(true);
  });

  elements.changeSettingsBtn.addEventListener('click', () => {
    switchScreen('setupScreen');
  });

  // Review Filter Tabs
  elements.reviewTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      elements.reviewTabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      renderReviewList(tab.dataset.filter);
    });
  });

  // Prompt Audio Buttons
  elements.promptAudioBtn.addEventListener('click', () => {
    const currentQ = state.roundItems[state.currentIndex];
    if (currentQ && currentQ.traditional) {
      ttsEngine.speak(currentQ.traditional, { force: true });
    }
  });

  elements.grammarAudioBtn.addEventListener('click', () => {
    const currentQ = state.roundItems[state.currentIndex];
    if (currentQ && currentQ.fullSentence) {
      ttsEngine.speak(currentQ.fullSentence, { force: true });
    }
  });

  // Main Navigation Tabs
  elements.mainNavTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.tab;
      const prevScreen = getActiveScreenId();
      syncCurrentHistoryState({ scrollY: window.scrollY });

      if (prevScreen === 'arcadeScreen' && target !== 'arcade' && window.arcadeEngine) {
        window.arcadeEngine.stopRainGame(true);
      }

      if (target === 'practice') {
        if (prevScreen === 'quizScreen') {
          stopQuizClock();
          clearTimeout(state.autoNextTimeout);
          stopSentenceBuilderVoice();
        }
        switchScreen('setupScreen');
      } else if (target === 'arcade') {
        if (prevScreen === 'quizScreen') {
          stopQuizClock();
          clearTimeout(state.autoNextTimeout);
          stopSentenceBuilderVoice();
        }
        if (window.arcadeEngine) {
          window.arcadeEngine.stopRainGame(true);
        }
        switchScreen('arcadeScreen');
      } else if (target === 'vocab') {
        if (prevScreen === 'quizScreen') {
          stopQuizClock();
          clearTimeout(state.autoNextTimeout);
          stopSentenceBuilderVoice();
        }
        if (prevScreen === 'grammarScreen') {
          state.vocabFilter.book = state.grammarFilter.book;
          state.vocabFilter.lesson = state.grammarFilter.lesson;
          syncVocabFilterUI();
        }
        switchScreen('vocabScreen');
        renderVocabExplorer(true);
      } else if (target === 'grammar') {
        if (prevScreen === 'quizScreen') {
          stopQuizClock();
          clearTimeout(state.autoNextTimeout);
          stopSentenceBuilderVoice();
        }
        if (prevScreen === 'vocabScreen') {
          state.grammarFilter.book = state.vocabFilter.book;
          state.grammarFilter.lesson = state.vocabFilter.lesson;
          syncGrammarFilterUI();
        }
        switchScreen('grammarScreen');
        renderGrammarExplorer(true);
      }
    });
  });

  // Hamburger Settings Menu Toggle
  if (elements.menuToggleBtn && elements.settingsDropdownMenu) {
    elements.menuToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const isVisible = elements.settingsDropdownMenu.style.display === 'flex';
      elements.settingsDropdownMenu.style.display = isVisible ? 'none' : 'flex';
      elements.menuToggleBtn.classList.toggle('active', !isVisible);
    });

    const closeDropdown = (e) => {
      if (!elements.settingsDropdownMenu.contains(e.target) && !elements.menuToggleBtn.contains(e.target)) {
        elements.settingsDropdownMenu.style.display = 'none';
        elements.menuToggleBtn.classList.remove('active');
      }
    };
    document.addEventListener('click', closeDropdown);
    document.addEventListener('touchend', closeDropdown);
  }

  // Vocab Explorer Book Chips
  elements.vocabBookChips.forEach(chip => {
    chip.addEventListener('click', () => {
      elements.vocabBookChips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      const b = chip.dataset.book;
      const parsedBook = b === 'all' ? 'all' : parseInt(b, 10);
      state.vocabFilter.book = parsedBook;
      state.grammarFilter.book = parsedBook;
      syncGrammarFilterUI();
      renderVocabExplorer(true);
    });
  });

  // Helper to step a select element forward or backward
  function stepSelect(selectEl, delta) {
    const total = selectEl.options.length;
    if (total === 0) return;
    let nextIdx = (selectEl.selectedIndex + delta) % total;
    if (nextIdx < 0) nextIdx += total;
    selectEl.selectedIndex = nextIdx;
    selectEl.dispatchEvent(new Event('change'));
  }

  // Vocab Explorer Lesson Filter & Step Buttons
  elements.vocabLessonFilter.addEventListener('change', (e) => {
    const val = e.target.value;
    const parsedLesson = val === 'all' ? 'all' : parseInt(val, 10);
    state.vocabFilter.lesson = parsedLesson;
    state.grammarFilter.lesson = parsedLesson;
    syncGrammarFilterUI();
    renderVocabExplorer(true);
  });

  elements.vocabPrevLessonBtn.addEventListener('click', (e) => {
    stepSelect(elements.vocabLessonFilter, -1);
    e.currentTarget.blur();
  });

  elements.vocabNextLessonBtn.addEventListener('click', (e) => {
    stepSelect(elements.vocabLessonFilter, 1);
    e.currentTarget.blur();
  });

  // Vocab Photos Only Toggle
  elements.vocabPhotoFilterBtn.addEventListener('click', () => {
    state.vocabFilter.photosOnly = !state.vocabFilter.photosOnly;
    elements.vocabPhotoFilterBtn.classList.toggle('active', state.vocabFilter.photosOnly);
    renderVocabExplorer(true);
  });

  // Vocab Search Input
  elements.vocabSearchInput.addEventListener('input', (e) => {
    state.vocabFilter.search = e.target.value;
    elements.vocabSearchClear.style.display = e.target.value ? 'flex' : 'none';
    renderVocabExplorer(true);
  });

  elements.vocabSearchClear.addEventListener('click', () => {
    elements.vocabSearchInput.value = '';
    state.vocabFilter.search = '';
    elements.vocabSearchClear.style.display = 'none';
    elements.vocabSearchInput.focus();
    renderVocabExplorer(true);
  });

  // Vocab Load More
  elements.vocabLoadMoreBtn.addEventListener('click', () => {
    renderVocabExplorer(false);
  });

  // Grammar Reference Book Chips
  elements.grammarBookChips.forEach(chip => {
    chip.addEventListener('click', () => {
      elements.grammarBookChips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      const b = chip.dataset.book;
      const parsedBook = b === 'all' ? 'all' : parseInt(b, 10);
      state.grammarFilter.book = parsedBook;
      state.vocabFilter.book = parsedBook;
      syncVocabFilterUI();
      renderGrammarExplorer(true);
    });
  });

  // Grammar Reference Lesson Filter & Step Buttons
  elements.grammarLessonFilter.addEventListener('change', (e) => {
    const val = e.target.value;
    const parsedLesson = val === 'all' ? 'all' : parseInt(val, 10);
    state.grammarFilter.lesson = parsedLesson;
    state.vocabFilter.lesson = parsedLesson;
    syncVocabFilterUI();
    renderGrammarExplorer(true);
  });

  elements.grammarPrevLessonBtn.addEventListener('click', (e) => {
    stepSelect(elements.grammarLessonFilter, -1);
    e.currentTarget.blur();
  });

  elements.grammarNextLessonBtn.addEventListener('click', (e) => {
    stepSelect(elements.grammarLessonFilter, 1);
    e.currentTarget.blur();
  });

  // Grammar Search Input
  elements.grammarSearchInput.addEventListener('input', (e) => {
    state.grammarFilter.search = e.target.value;
    elements.grammarSearchClear.style.display = e.target.value ? 'flex' : 'none';
    renderGrammarExplorer(true);
  });

  elements.grammarSearchClear.addEventListener('click', () => {
    elements.grammarSearchInput.value = '';
    state.grammarFilter.search = '';
    elements.grammarSearchClear.style.display = 'none';
    elements.grammarSearchInput.focus();
    renderGrammarExplorer(true);
  });

  // Grammar Load More
  elements.grammarLoadMoreBtn.addEventListener('click', () => {
    renderGrammarExplorer(false);
  });

  // Grammar Focus Banner Jump to Card
  if (elements.grammarFocusList) {
    elements.grammarFocusList.addEventListener('click', (e) => {
      const item = e.target.closest('li[data-index]');
      if (!item) return;
      const idx = parseInt(item.dataset.index, 10);
      jumpToGrammarCard(idx);
    });
  }

  // Lightbox Modal Listeners
  elements.lightboxCloseBtn.addEventListener('click', closeImageLightbox);
  elements.lightboxBackdrop.addEventListener('click', closeImageLightbox);
  elements.lightboxAudioBtn.addEventListener('click', () => {
    if (state.activeModalItem && state.activeModalItem.traditional) {
      ttsEngine.speak(state.activeModalItem.traditional, { force: true });
    }
  });

  // Keyboard Shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && elements.imageLightboxModal.style.display === 'flex') {
      closeImageLightbox();
      return;
    }

    if (!elements.quizScreen.classList.contains('active')) return;

    const activeTag = document.activeElement ? document.activeElement.tagName : '';
    const isTypingInField = activeTag === 'INPUT' || activeTag === 'TEXTAREA';
    const currentQ = state.roundItems[state.currentIndex];
    const isSentenceBuilderQ = currentQ && currentQ.isSentenceBuilder;

    if (isSentenceBuilderQ) {
      if (e.key === 'Enter' && !isTypingInField) {
        e.preventDefault();
        if (state.isAnswerLocked) {
          advanceToNextQuestion();
        } else {
          submitSentenceBuilderAnswer(currentQ, false);
        }
      } else if (e.code === 'Space' && state.isAnswerLocked && !isTypingInField) {
        e.preventDefault();
        advanceToNextQuestion();
      }
      return;
    }

    if (isTypingInField) return;

    if (['1', '2', '3', '4'].includes(e.key)) {
      const idx = parseInt(e.key, 10) - 1;
      const buttons = elements.optionsGrid.querySelectorAll('.option-btn');
      if (buttons[idx] && !buttons[idx].disabled && !state.isAnswerLocked) {
        buttons[idx].click();
      }
    } else if (['a', 'b', 'c', 'd'].includes(e.key.toLowerCase())) {
      const map = { 'a': 0, 'b': 1, 'c': 2, 'd': 3 };
      const idx = map[e.key.toLowerCase()];
      const buttons = elements.optionsGrid.querySelectorAll('.option-btn');
      if (buttons[idx] && !buttons[idx].disabled && !state.isAnswerLocked) {
        buttons[idx].click();
      }
    } else if (e.code === 'Space' || e.key === 'Enter') {
      if (state.isAnswerLocked) {
        e.preventDefault();
        advanceToNextQuestion();
      }
    }
  });
}

let isHandlingPopState = false;
let historyScrollTimer = null;

function getActiveScreenId() {
  return ['setupScreen', 'precacheScreen', 'quizScreen', 'resultsScreen', 'vocabScreen', 'grammarScreen', 'arcadeScreen']
    .find(id => elements[id] && elements[id].classList.contains('active')) || 'setupScreen';
}

function buildHistoryState(overrides = {}) {
  const activeScreen = getActiveScreenId();
  return {
    screen: overrides.screen || activeScreen,
    scrollY: overrides.scrollY !== undefined ? overrides.scrollY : window.scrollY,
    highlightGrammarId: overrides.highlightGrammarId !== undefined ? overrides.highlightGrammarId : null,
    vocabFilter: {
      book: state.vocabFilter.book,
      lesson: state.vocabFilter.lesson,
      photosOnly: state.vocabFilter.photosOnly,
      search: state.vocabFilter.search,
      renderedCount: state.vocabFilter.renderedCount
    },
    grammarFilter: {
      book: state.grammarFilter.book,
      lesson: state.grammarFilter.lesson,
      search: state.grammarFilter.search,
      renderedCount: state.grammarFilter.renderedCount
    }
  };
}

function syncCurrentHistoryState(overrides = {}) {
  if (isHandlingPopState || typeof history === 'undefined' || !history.replaceState) return;
  const current = history.state || {};
  const nextState = buildHistoryState({
    screen: overrides.screen || current.screen || getActiveScreenId(),
    scrollY: overrides.scrollY !== undefined ? overrides.scrollY : window.scrollY,
    highlightGrammarId: overrides.highlightGrammarId !== undefined
      ? overrides.highlightGrammarId
      : (current.highlightGrammarId || null)
  });
  try {
    history.replaceState(nextState, '');
  } catch (e) {}
}

function syncVocabFilterUI() {
  if (elements.vocabBookChips) {
    elements.vocabBookChips.forEach(c => {
      c.classList.toggle('active', c.dataset.book === String(state.vocabFilter.book));
    });
  }
  if (elements.vocabLessonFilter) {
    elements.vocabLessonFilter.value = String(state.vocabFilter.lesson);
  }
  if (elements.vocabPhotoFilterBtn) {
    elements.vocabPhotoFilterBtn.classList.toggle('active', Boolean(state.vocabFilter.photosOnly));
  }
  if (elements.vocabSearchInput) {
    elements.vocabSearchInput.value = state.vocabFilter.search || '';
  }
  if (elements.vocabSearchClear) {
    elements.vocabSearchClear.style.display = state.vocabFilter.search ? 'flex' : 'none';
  }
}

function syncGrammarFilterUI() {
  if (elements.grammarBookChips) {
    elements.grammarBookChips.forEach(c => {
      c.classList.toggle('active', c.dataset.book === String(state.grammarFilter.book));
    });
  }
  if (elements.grammarLessonFilter) {
    elements.grammarLessonFilter.value = String(state.grammarFilter.lesson);
  }
  if (elements.grammarSearchInput) {
    elements.grammarSearchInput.value = state.grammarFilter.search || '';
  }
  if (elements.grammarSearchClear) {
    elements.grammarSearchClear.style.display = state.grammarFilter.search ? 'flex' : 'none';
  }
}

function highlightGrammarCardById(grammarId) {
  if (!grammarId || !elements.grammarList) return;
  const targetCard = elements.grammarList.querySelector(`.grammar-card[data-grammar-id="${grammarId}"]`);
  if (targetCard) {
    targetCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
    targetCard.classList.remove('grammar-card-highlight');
    void targetCard.offsetWidth;
    targetCard.classList.add('grammar-card-highlight');
    setTimeout(() => {
      targetCard.classList.remove('grammar-card-highlight');
    }, 2000);
  }
}

function initHistoryNavigation() {
  if (typeof history === 'undefined' || !history.replaceState) return;
  if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
  }

  try {
    history.replaceState(buildHistoryState({ screen: getActiveScreenId(), scrollY: 0 }), '');
  } catch (e) {}

  window.addEventListener('scroll', () => {
    if (isHandlingPopState) return;
    if (historyScrollTimer) clearTimeout(historyScrollTimer);
    historyScrollTimer = setTimeout(() => {
      if (isHandlingPopState || !history.state) return;
      try {
        const updated = Object.assign({}, history.state, { scrollY: window.scrollY });
        history.replaceState(updated, '');
      } catch (e) {}
    }, 120);
  }, { passive: true });

  window.addEventListener('popstate', (e) => {
    const targetState = e.state;
    if (!targetState || !targetState.screen) return;

    isHandlingPopState = true;
    try {
      if (targetState.vocabFilter) {
        state.vocabFilter.book = targetState.vocabFilter.book;
        state.vocabFilter.lesson = targetState.vocabFilter.lesson;
        state.vocabFilter.photosOnly = Boolean(targetState.vocabFilter.photosOnly);
        state.vocabFilter.search = targetState.vocabFilter.search || '';
        syncVocabFilterUI();
      }

      if (targetState.grammarFilter) {
        state.grammarFilter.book = targetState.grammarFilter.book;
        state.grammarFilter.lesson = targetState.grammarFilter.lesson;
        state.grammarFilter.search = targetState.grammarFilter.search || '';
        syncGrammarFilterUI();
      }

      let targetScreen = targetState.screen;
      // Fallback to setupScreen if returning to quizScreen/resultsScreen when no active round exists
      if ((targetScreen === 'quizScreen' || targetScreen === 'resultsScreen') && (!state.roundItems || state.roundItems.length === 0)) {
        targetScreen = 'setupScreen';
      }

      switchScreen(targetScreen, { pushHistory: false });

      if (targetScreen === 'vocabScreen') {
        const minCount = targetState.vocabFilter && targetState.vocabFilter.renderedCount;
        renderVocabExplorer(true, minCount);
      } else if (targetScreen === 'grammarScreen') {
        const minCount = targetState.grammarFilter && targetState.grammarFilter.renderedCount;
        renderGrammarExplorer(true, minCount);
      }

      const savedScrollY = targetState.scrollY || 0;
      const highlightId = targetState.highlightGrammarId;

      requestAnimationFrame(() => {
        if (targetScreen === 'grammarScreen' && highlightId) {
          highlightGrammarCardById(highlightId);
        } else {
          window.scrollTo({ top: savedScrollY, behavior: 'instant' });
        }
        isHandlingPopState = false;
      });
    } catch (err) {
      isHandlingPopState = false;
    }
  });
}

function switchScreen(screenName, { pushHistory = true, highlightGrammarId = null } = {}) {
  const prevScreen = getActiveScreenId();

  // Save current scroll position on the screen we are leaving before switching
  if (pushHistory && !isHandlingPopState && prevScreen !== 'precacheScreen' && typeof history !== 'undefined' && history.replaceState) {
    try {
      const prevState = history.state || buildHistoryState({ screen: prevScreen });
      prevState.scrollY = window.scrollY;
      history.replaceState(prevState, '');
    } catch (e) {}
  }

  ['setupScreen', 'precacheScreen', 'quizScreen', 'resultsScreen', 'vocabScreen', 'grammarScreen', 'arcadeScreen'].forEach(id => {
    if (elements[id]) elements[id].classList.remove('active');
  });
  if (elements[screenName]) {
    elements[screenName].classList.add('active');
  }

  // Update nav tabs active indicator
  elements.mainNavTabs.forEach(tab => {
    const target = tab.dataset.tab;
    if (target === 'vocab' && screenName === 'vocabScreen') {
      tab.classList.add('active');
      state.activeTab = 'vocab';
    } else if (target === 'grammar' && screenName === 'grammarScreen') {
      tab.classList.add('active');
      state.activeTab = 'grammar';
    } else if (target === 'arcade' && screenName === 'arcadeScreen') {
      tab.classList.add('active');
      state.activeTab = 'arcade';
    } else if (target === 'practice' && ['setupScreen', 'precacheScreen', 'quizScreen', 'resultsScreen'].includes(screenName)) {
      tab.classList.add('active');
      state.activeTab = 'practice';
    } else {
      tab.classList.remove('active');
    }
  });

  if (!isHandlingPopState) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (pushHistory && screenName !== 'precacheScreen' && (prevScreen !== screenName || highlightGrammarId !== null) && typeof history !== 'undefined' && history.pushState) {
      try {
        history.pushState(buildHistoryState({ screen: screenName, scrollY: 0, highlightGrammarId }), '');
      } catch (e) {}
    }
  }
}

// ==========================================================================
// ROUND INITIALIZATION & IMAGE RESOLUTION
// ==========================================================================
async function startRound(isRetryMistakes = false) {
  state.isRetryRound = isRetryMistakes;
  let itemsToPlay = [];

  if (isRetryMistakes) {
    const wrongResults = state.results.filter(r => !r.isCorrect);
    if (wrongResults.length === 0) return;
    itemsToPlay = shuffleArray([...wrongResults.map(r => r.item)]);
  } else {
    const hasLessons = state.selectedLessonsB1.size > 0 || state.selectedLessonsB2.size > 0;

    if (!hasLessons) {
      alert('Please select at least one lesson before starting.');
      return;
    }

    if (state.mode === 'grammar') {
      const grammarPool = getFilteredGrammar();
      if (grammarPool.length === 0) {
        alert('No grammar points found for your selection.');
        return;
      }
      const questions = [];
      grammarPool.forEach(g => {
        if (g.exampleDetails && g.exampleDetails.length > 0) {
          g.exampleDetails.forEach((exDetail, exIdx) => {
            const trans = exDetail.english || (g.exampleTranslations && g.exampleTranslations[exIdx]) || '';
            const q = createGrammarClozeQuestion(g, exDetail.chinese, exDetail.pinyin, exDetail.charDetails, trans);
            if (q) questions.push(q);
          });
        } else {
          g.examples.forEach((ex, exIdx) => {
            const trans = (g.exampleTranslations && g.exampleTranslations[exIdx]) || '';
            const q = createGrammarClozeQuestion(g, ex, '', [], trans);
            if (q) questions.push(q);
          });
        }
      });
      const shuffled = shuffleArray(questions);
      const count = state.questionCount === 'all' ? shuffled.length : Math.min(state.questionCount, shuffled.length);
      itemsToPlay = shuffled.slice(0, count);

    } else if (state.mode === 'sentence_builder') {
      const grammarPool = getFilteredGrammar();
      if (grammarPool.length === 0) {
        alert('No sentences found for your selection. Please select at least one lesson.');
        return;
      }

      // Group valid questions by chapter -> grammar point so sampling is balanced across chapters and grammar rules
      const chapterBuckets = new Map();
      let totalAvailable = 0;

      grammarPool.forEach(g => {
        if (!g.exampleDetails || g.exampleDetails.length === 0) return;
        const gpQuestions = [];
        g.exampleDetails.forEach((exDetail, exIdx) => {
          const trans = exDetail.english || (g.exampleTranslations && g.exampleTranslations[exIdx]) || '';
          if (exDetail.chinese && trans) {
            gpQuestions.push(createSentenceBuilderQuestion(g, exDetail.chinese, exDetail.pinyin, exDetail.charDetails, trans));
          }
        });
        if (gpQuestions.length === 0) return;

        const chapterKey = `${g.book}-${g.chapter}`;
        if (!chapterBuckets.has(chapterKey)) {
          chapterBuckets.set(chapterKey, []);
        }
        chapterBuckets.get(chapterKey).push({
          questions: shuffleArray(gpQuestions)
        });
        totalAvailable += gpQuestions.length;
      });

      if (totalAvailable === 0) {
        alert('No translated example sentences found for your selection.');
        return;
      }

      // Track a shuffled turn queue of grammar points per chapter so each rule in a chapter is sampled evenly
      const chapters = Array.from(chapterBuckets.values()).map(gpList => ({
        gpList,
        queue: shuffleArray([...gpList])
      }));

      const targetCount = state.questionCount === 'all' ? totalAvailable : Math.min(state.questionCount, totalAvailable);
      const selected = [];

      while (selected.length < targetCount && chapters.length > 0) {
        const roundChapters = shuffleArray([...chapters]);
        for (let i = 0; i < roundChapters.length && selected.length < targetCount; i++) {
          const ch = roundChapters[i];
          if (ch.queue.length === 0) {
            const nonEmpty = ch.gpList.filter(gp => gp.questions.length > 0);
            if (nonEmpty.length === 0) continue;
            ch.queue = shuffleArray([...nonEmpty]);
          }
          const gp = ch.queue.pop();
          if (gp && gp.questions.length > 0) {
            selected.push(gp.questions.pop());
          }
          // Prune exhausted grammar points and chapters
          if (gp && gp.questions.length === 0) {
            ch.gpList = ch.gpList.filter(item => item.questions.length > 0);
            ch.queue = ch.queue.filter(item => item.questions.length > 0);
          }
        }
        for (let j = chapters.length - 1; j >= 0; j--) {
          if (chapters[j].gpList.length === 0) {
            chapters.splice(j, 1);
          }
        }
      }

      itemsToPlay = selected;

    } else if (state.mode === 'photo') {
      let pool = getFilteredPool().filter(item => item.isVisual || item.localImage || item.photoUrl);
      if (pool.length === 0) {
        alert('No visual objects found for your selection. Please select more lessons or switch modes.');
        return;
      }
      const shuffled = shuffleArray([...pool]);
      const count = state.questionCount === 'all' ? shuffled.length : Math.min(state.questionCount, shuffled.length);
      itemsToPlay = shuffled.slice(0, count);

    } else if (state.mode === 'mixed') {
      // Blend Vocab + Grammar
      const vocabPool = getFilteredPool();
      const grammarPool = getFilteredGrammar();
      const grammarQuestions = [];
      grammarPool.forEach(g => {
        if (g.exampleDetails && g.exampleDetails.length > 0) {
          g.exampleDetails.forEach((exDetail, exIdx) => {
            const trans = exDetail.english || (g.exampleTranslations && g.exampleTranslations[exIdx]) || '';
            const q = createGrammarClozeQuestion(g, exDetail.chinese, exDetail.pinyin, exDetail.charDetails, trans);
            if (q) grammarQuestions.push(q);
          });
        } else {
          g.examples.forEach((ex, exIdx) => {
            const trans = (g.exampleTranslations && g.exampleTranslations[exIdx]) || '';
            const q = createGrammarClozeQuestion(g, ex, '', [], trans);
            if (q) grammarQuestions.push(q);
          });
        }
      });

      const combined = [...vocabPool, ...grammarQuestions];
      if (combined.length === 0) {
        alert('No items found for your selection.');
        return;
      }
      const shuffled = shuffleArray(combined);
      const count = state.questionCount === 'all' ? shuffled.length : Math.min(state.questionCount, shuffled.length);
      itemsToPlay = shuffled.slice(0, count);

    } else {
      // zh2en or en2zh
      const pool = getFilteredPool();
      if (pool.length === 0) {
        alert('No vocabulary items found for your selection.');
        return;
      }
      const shuffled = shuffleArray([...pool]);
      const count = state.questionCount === 'all' ? shuffled.length : Math.min(state.questionCount, shuffled.length);
      itemsToPlay = shuffled.slice(0, count);
    }
  }

  state.roundItems = itemsToPlay;
  state.currentIndex = 0;
  state.streak = 0;
  state.maxStreak = 0;
  state.correctCount = 0;
  state.wrongCount = 0;
  state.results = [];
  state.isAnswerLocked = false;

  const requiresPhotos = state.roundItems.some(i => i.isVisual || i.localImage || i.photoUrl);

  if (requiresPhotos && (state.mode === 'photo' || state.mode === 'mixed')) {
    switchScreen('precacheScreen');
    await precacheRoundImages(state.roundItems.filter(i => i.photoUrl || i.localImage));
  }

  switchScreen('quizScreen');
  startQuizClock();
  loadQuestion(0);
}

// Convert a Grammar point & sentence into a cloze question with full Pinyin & charDetails
function createGrammarClozeQuestion(grammarPoint, sentence, sentencePinyin = '', charDetails = [], sentenceTranslation = '') {
  let target = null;
  for (const kw of GRAMMAR_TARGET_KEYWORDS) {
    if (sentence.includes(kw)) {
      target = kw;
      break;
    }
  }

  if (!target) {
    const cleanPoint = grammarPoint.pointZh.replace(/[^一-龥]/g, '');
    if (cleanPoint && sentence.includes(cleanPoint)) {
      target = cleanPoint;
    } else {
      return null;
    }
  }

  const blankSentence = sentence.replace(target, " ____ ");

  let distractors = [];
  for (const [cat, list] of Object.entries(GRAMMAR_DISTRACTOR_SETS)) {
    if (list.includes(target)) {
      distractors = list.filter(w => w !== target);
      break;
    }
  }

  if (distractors.length < 3) {
    const otherKeywords = GRAMMAR_TARGET_KEYWORDS.filter(w => w !== target && w.length === target.length);
    distractors = shuffleArray(otherKeywords).slice(0, 3);
  }

  return {
    isGrammar: true,
    id: `g_${grammarPoint.id}_${Math.random()}`,
    book: grammarPoint.book,
    chapter: grammarPoint.chapter,
    grammarPoint: grammarPoint.pointZh,
    pinyin: grammarPoint.pinyin,
    english: grammarPoint.english,
    explanation: grammarPoint.explanation,
    fullSentence: sentence,
    sentencePinyin: sentencePinyin,
    sentenceTranslation: sentenceTranslation,
    charDetails: charDetails,
    blankSentence: blankSentence,
    target: target,
    distractors: distractors.slice(0, 3)
  };
}

// Try local vocab_images first, with graceful local SVG fallback
async function resolveItemImage(item) {
  if (state.cachedImages.has(item.id)) {
    return state.cachedImages.get(item.id);
  }

  if (item.localImage) {
    const works = await testImageLoads(item.localImage);
    if (works) {
      state.cachedImages.set(item.id, item.localImage);
      return item.localImage;
    }
  }

  const cleanEng = (item.searchTerm || item.english || '').toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
  const candidates = [
    `vocab_images/${cleanEng}.png`,
    `vocab_images/${cleanEng.replace(/^to\s+/, '')}.png`,
    `vocab_images/${cleanEng.replace(/^(a|an)\s+/, '')}.png`
  ];

  for (const cPath of candidates) {
    const works = await testImageLoads(cPath);
    if (works) {
      state.cachedImages.set(item.id, cPath);
      return cPath;
    }
  }

  if (item.photoUrl) {
    const isRemote = item.photoUrl.startsWith('http://') || item.photoUrl.startsWith('https://');
    if (!isRemote || (typeof navigator === 'undefined' || navigator.onLine !== false)) {
      const works = await testImageLoads(item.photoUrl);
      if (works) {
        state.cachedImages.set(item.id, item.photoUrl);
        return item.photoUrl;
      }
    }
  }

  const fallbackUrl = 'vocab_images/placeholder.svg';
  state.cachedImages.set(item.id, fallbackUrl);
  return fallbackUrl;
}

function testImageLoads(url) {
  if (!url) return Promise.resolve(false);
  const isRemote = url.startsWith('http://') || url.startsWith('https://');
  if (isRemote && typeof navigator !== 'undefined' && navigator.onLine === false) {
    // Instantly bypass external network requests in airplane mode without waiting 1.2s timeout
    return Promise.resolve(false);
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    const timer = setTimeout(() => resolve(false), 1200);

    img.onload = () => {
      clearTimeout(timer);
      resolve(true);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(false);
    };
    img.src = url;
  });
}

// Pre-cache all round images
async function precacheRoundImages(items) {
  if (items.length === 0) return;

  let loadedCount = 0;
  const total = items.length;

  elements.precacheProgressBar.style.width = '0%';
  elements.precacheProgressPct.textContent = '0%';
  elements.precacheStatusText.textContent = `Loading 0 of ${total} images...`;

  const promises = items.map(async (item) => {
    try {
      const url = await resolveItemImage(item);
      state.cachedImages.set(item.id, url);
    } catch (e) {
      console.warn('Preload error for', item.english, e);
    } finally {
      loadedCount++;
      const pct = Math.round((loadedCount / total) * 100);
      elements.precacheProgressBar.style.width = `${pct}%`;
      elements.precacheProgressPct.textContent = `${pct}%`;
      elements.precacheStatusText.textContent = `Loaded ${loadedCount} of ${total} images...`;
    }
  });

  await Promise.all(promises);
  await new Promise(r => setTimeout(r, 100));
}

// ==========================================================================
// TIMER & HUD
// ==========================================================================
function startQuizClock() {
  if (state.timerInterval) clearInterval(state.timerInterval);
  state.startTime = performance.now();
  state.elapsedMs = 0;

  state.timerInterval = setInterval(() => {
    state.elapsedMs = performance.now() - state.startTime;
    elements.hudTimer.textContent = formatTime(state.elapsedMs);
  }, 100);
}

function stopQuizClock() {
  if (state.timerInterval) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  }
}

function formatTime(ms) {
  const totalSeconds = ms / 1000;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const tenths = Math.floor((ms % 1000) / 100);

  const mStr = String(minutes).padStart(2, '0');
  const sStr = String(seconds).padStart(2, '0');
  return `${mStr}:${sStr}.${tenths}`;
}

// ==========================================================================
// QUESTION DISPLAY & GAMEPLAY
// ==========================================================================
function loadQuestion(index) {
  clearTimeout(state.autoNextTimeout);
  state.currentIndex = index;
  state.isAnswerLocked = false;
  state.questionStartTime = performance.now();

  const total = state.roundItems.length;
  const currentItem = state.roundItems[index];

  // Update HUD
  elements.hudProgress.textContent = `${index + 1}/${total}`;
  elements.hudStreak.textContent = state.streak;
  elements.quizProgressBar.style.width = `${((index) / total) * 100}%`;

  elements.feedbackBanner.className = 'feedback-banner-compact';
  elements.feedbackBanner.classList.remove('active', 'correct', 'wrong');

  elements.imagePromptContainer.style.display = 'none';
  elements.textPromptContainer.style.display = 'none';
  elements.grammarPromptContainer.style.display = 'none';
  if (elements.sentenceBuilderContainer) {
    elements.sentenceBuilderContainer.style.display = 'none';
  }
  elements.optionsGrid.style.display = '';
  elements.promptInstruction.style.display = '';

  stopSentenceBuilderVoice();

  let qType = state.mode;
  if (currentItem.isSentenceBuilder) {
    qType = 'sentence_builder';
  } else if (currentItem.isGrammar) {
    qType = 'grammar';
  } else if (state.mode === 'mixed') {
    const hasImage = currentItem.isVisual || currentItem.localImage || currentItem.photoUrl;
    const modes = hasImage ? ['photo', 'zh2en', 'en2zh'] : ['zh2en', 'en2zh'];
    qType = modes[Math.floor(Math.random() * modes.length)];
  }

  if (elements.keyboardHintsCompact) {
    if (qType === 'sentence_builder') {
      elements.keyboardHintsCompact.innerHTML = '<span><kbd>Enter</kbd> check / next • <kbd>Space</kbd> next after grading</span>';
    } else {
      elements.keyboardHintsCompact.innerHTML = '<span><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> <kbd>4</kbd> to pick • <kbd>Space</kbd> next</span>';
    }
  }

  // Setup Layout based on question type
  if (qType === 'sentence_builder') {
    elements.optionsGrid.style.display = 'none';
    elements.promptInstruction.style.display = 'none';
    loadSentenceBuilderQuestion(currentItem);

  } else if (qType === 'grammar') {
    elements.grammarPromptContainer.style.display = 'block';
    elements.grammarBookLessonTag.textContent = `BOOK ${currentItem.book} • LESSON ${currentItem.chapter}`;
    elements.grammarPointPill.textContent = currentItem.grammarPoint;

    elements.grammarSentenceDisplay.classList.toggle('pinyin-hover-mode', state.pinyinSetting === 'on-hover');
    if (state.pinyinSetting === 'always' || state.pinyinSetting === 'on-hover') {
      elements.grammarSentenceDisplay.innerHTML = renderQuestionSentenceWithCharPinyin(
        currentItem.fullSentence,
        currentItem.charDetails,
        currentItem.target
      );
    } else {
      const parts = currentItem.blankSentence.split('____');
      elements.grammarSentenceDisplay.innerHTML = `
        ${parts[0]}<span class="grammar-blank-slot">____</span>${parts[1] || ''}
      `;
    }

    elements.grammarEnglishHint.textContent = `${currentItem.english}`;
    elements.promptInstruction.textContent = 'Choose the word that correctly completes the sentence:';

    const options = generateGrammarOptions(currentItem);
    renderGrammarOptions(options, currentItem);

  } else if (qType === 'photo') {
    elements.imagePromptContainer.style.display = 'flex';
    elements.promptInstruction.textContent = 'Select the correct Chinese word/phrase:';

    const photoUrl = state.cachedImages.get(currentItem.id) || currentItem.localImage || currentItem.photoUrl || 'vocab_images/placeholder.svg';
    elements.quizImage.onerror = () => {
      elements.quizImage.src = 'vocab_images/placeholder.svg';
    };
    elements.quizImage.src = photoUrl;

    const options = generateOptions(currentItem, qType);
    renderOptions(options, currentItem, qType);

  } else if (qType === 'zh2en') {
    elements.textPromptContainer.style.display = 'block';
    elements.textPromptContainer.classList.remove('answered', 'pinyin-hover-mode');
    elements.promptModeTag.textContent = `CHINESE (B${currentItem.book || 1} • L${currentItem.lesson})`;
    elements.promptMainText.textContent = currentItem.traditional;
    elements.promptPinyinText.textContent = currentItem.pinyin;
    elements.promptInstruction.textContent = 'Select the correct English meaning:';

    if (state.pinyinSetting === 'always') {
      elements.promptPinyinText.classList.remove('hidden-pinyin');
    } else if (state.pinyinSetting === 'on-hover') {
      elements.promptPinyinText.classList.remove('hidden-pinyin');
      elements.textPromptContainer.classList.add('pinyin-hover-mode');
    } else {
      elements.promptPinyinText.classList.add('hidden-pinyin');
    }

    const options = generateOptions(currentItem, qType);
    renderOptions(options, currentItem, qType);

  } else if (qType === 'en2zh') {
    elements.textPromptContainer.style.display = 'block';
    elements.textPromptContainer.classList.remove('answered', 'pinyin-hover-mode');
    elements.promptPinyinText.classList.remove('hidden-pinyin');
    elements.promptModeTag.textContent = `ENGLISH (B${currentItem.book || 1} • L${currentItem.lesson})`;
    elements.promptMainText.textContent = currentItem.english;
    elements.promptPinyinText.textContent = `Lesson ${currentItem.lesson}`;
    elements.promptInstruction.textContent = 'Select the correct Chinese Hanzi:';

    const options = generateOptions(currentItem, qType);
    renderOptions(options, currentItem, qType);
  }
}

// Generate Grammar Options
function generateGrammarOptions(currentItem) {
  const correct = currentItem.target;
  let distractors = [...(currentItem.distractors || [])];

  if (distractors.length < 3) {
    const extra = GRAMMAR_TARGET_KEYWORDS.filter(w => w !== correct && !distractors.includes(w));
    distractors = [...distractors, ...shuffleArray(extra).slice(0, 3 - distractors.length)];
  }

  const all4 = [correct, ...distractors.slice(0, 3)];
  return shuffleArray(all4);
}

// Render Grammar Option Buttons
function renderGrammarOptions(options, currentItem) {
  elements.optionsGrid.innerHTML = '';
  const keyShortcuts = ['1', '2', '3', '4'];

  options.forEach((optText, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'option-btn';
    btn.dataset.index = idx;

    let secHtml = '';
    if (state.pinyinSetting === 'always' || state.pinyinSetting === 'on-hover') {
      const info = lookupTermInfo(optText);
      if (info) {
        const hoverCls = state.pinyinSetting === 'on-hover' ? ' pinyin-hover-reveal' : '';
        secHtml = `<div class="option-secondary${hoverCls}">${info.pinyin}</div>`;
      }
    }

    btn.innerHTML = `
      <div class="option-key">${keyShortcuts[idx]}</div>
      <div class="option-content">
        <div class="option-primary">${optText}</div>
        ${secHtml}
      </div>
    `;

    btn.addEventListener('click', () => {
      handleGrammarAnswer(optText, currentItem, btn);
    });

    elements.optionsGrid.appendChild(btn);
  });
}

// Helper: Render Question Sentence with Blank Slot and Pinyin under each known character
function renderQuestionSentenceWithCharPinyin(sentence, charDetails, target) {
  if (!charDetails || charDetails.length === 0) {
    const parts = sentence.split(target);
    return `${parts[0]}<span class="grammar-blank-slot">____</span>${parts[1] || ''}`;
  }

  const targetStartIndex = sentence.indexOf(target);
  const targetEndIndex = targetStartIndex >= 0 ? targetStartIndex + target.length : -1;

  let html = '<div class="sentence-char-group">';
  let inTargetSlot = false;

  charDetails.forEach((item, idx) => {
    const isPunct = !item.pinyin || "，。！？、,!?.;:…—（）() ".includes(item.char);
    const isTargetChar = (targetStartIndex >= 0 && idx >= targetStartIndex && idx < targetEndIndex);

    if (isTargetChar) {
      if (!inTargetSlot) {
        inTargetSlot = true;
        html += `
          <div class="char-unit char-blank-unit" style="align-self: center;">
            <span class="grammar-blank-slot">____</span>
            <span class="char-pinyin" style="visibility: hidden;">____</span>
          </div>
        `;
      }
    } else {
      let extraClass = isPunct ? ' char-punct' : '';
      html += `
        <div class="char-unit${extraClass}">
          <span class="char-hanzi">${item.char}</span>
          ${item.pinyin ? `<span class="char-pinyin">${item.pinyin}</span>` : ''}
        </div>
      `;
    }
  });
  html += '</div>';
  return html;
}

// Helper: Render Sentence with Character-by-Character Pinyin Grid
function renderSentenceWithCharPinyin(sentence, charDetails, target, isCorrect) {
  if (!charDetails || charDetails.length === 0) {
    return sentence.replace(
      target,
      `<span style="color: ${isCorrect ? 'var(--success)' : 'var(--error)'}; font-weight: 800; text-decoration: underline;">${target}</span>`
    );
  }

  const targetStartIndex = sentence.indexOf(target);
  const targetEndIndex = targetStartIndex >= 0 ? targetStartIndex + target.length : -1;

  let html = '<div class="sentence-char-group">';
  charDetails.forEach((item, idx) => {
    const isPunct = !item.pinyin || "，。！？、,!?.;:…—（）() ".includes(item.char);
    const isTargetChar = (targetStartIndex >= 0 && idx >= targetStartIndex && idx < targetEndIndex);

    let extraClass = '';
    if (isPunct) extraClass += ' char-punct';
    if (isTargetChar) {
      extraClass += isCorrect ? ' target-char' : ' target-char wrong-choice';
    }

    html += `
      <div class="char-unit${extraClass}">
        <span class="char-hanzi">${item.char}</span>
        ${item.pinyin ? `<span class="char-pinyin">${item.pinyin}</span>` : ''}
      </div>
    `;
  });
  html += '</div>';
  return html;
}

// Handle Grammar Answer Click (NO AUTO-ADVANCE: USER CLICKS NEXT OR PRESSES SPACE)
function handleGrammarAnswer(selectedText, currentItem, clickedBtn) {
  if (state.isAnswerLocked) return;
  state.isAnswerLocked = true;

  const timeSpentMs = performance.now() - state.questionStartTime;
  const isCorrect = selectedText === currentItem.target;

  if (state.soundEnabled && currentItem.fullSentence) {
    ttsEngine.speak(currentItem.fullSentence);
  }

  if (isCorrect) {
    state.correctCount++;
    state.streak++;
    if (state.streak > state.maxStreak) state.maxStreak = state.streak;
    soundEngine.playCorrect();
    clickedBtn.style.borderColor = 'var(--success)';
    clickedBtn.style.background = 'var(--success-bg)';
  } else {
    state.wrongCount++;
    state.streak = 0;
    soundEngine.playWrong();
    clickedBtn.style.borderColor = 'var(--error)';
    clickedBtn.style.background = 'var(--error-bg)';
  }

  // Update all 4 option buttons to reveal Pinyin and English translation
  const allButtons = elements.optionsGrid.querySelectorAll('.option-btn');
  allButtons.forEach(b => {
    const optHanzi = b.querySelector('.option-primary').textContent.trim();
    const info = lookupTermInfo(optHanzi);

    if (info) {
      let sec = b.querySelector('.option-secondary');
      if (!sec) {
        sec = document.createElement('div');
        sec.className = 'option-secondary';
        b.querySelector('.option-content').appendChild(sec);
      }
      sec.classList.remove('pinyin-hover-reveal');
      sec.textContent = `${info.pinyin} • ${info.english}`;
    }

    if (optHanzi === currentItem.target) {
      b.style.borderColor = 'var(--success)';
      b.style.background = 'var(--success-bg)';
    }
  });

  elements.hudStreak.textContent = state.streak;

  // Reveal filled sentence with Pinyin directly under each Hanzi character!
  elements.grammarSentenceDisplay.classList.remove('pinyin-hover-mode');
  elements.grammarSentenceDisplay.innerHTML = renderSentenceWithCharPinyin(
    currentItem.fullSentence,
    currentItem.charDetails,
    currentItem.target,
    isCorrect
  );

  state.results.push({
    item: currentItem,
    isGrammar: true,
    promptType: 'grammar',
    userChoice: selectedText,
    isCorrect,
    timeSpentMs
  });

  elements.feedbackBanner.className = `feedback-banner-compact active ${isCorrect ? 'correct' : 'wrong'}`;
  elements.feedbackIcon.textContent = isCorrect ? '✅' : '❌';
  elements.feedbackTitle.textContent = isCorrect ? `Correct! (${currentItem.target})` : `Incorrect (Answer: ${currentItem.target})`;
  
  const transHtml = currentItem.sentenceTranslation ? `
    <div class="feedback-sentence-translation">“${escapeHtml(currentItem.sentenceTranslation)}”</div>
  ` : '';

  elements.feedbackDetails.innerHTML = `
    ${transHtml}
    <div class="feedback-grammar-rule"><strong>${escapeHtml(currentItem.grammarPoint)}</strong> (${escapeHtml(currentItem.pinyin)}) — ${escapeHtml(currentItem.explanation)}</div>
  `;

  // Note: NO auto-advance timer for grammar mode so user can comfortably read the explanation and pinyin!
}

// Generate Vocab Options
function generateOptions(correctItem, qType) {
  let pool = getFilteredPool();

  if (qType === 'photo') {
    pool = pool.filter(w => w.isVisual || w.localImage);
  }

  const sameLesson = pool.filter(w => w.id !== correctItem.id && w.lesson === correctItem.lesson);
  const otherLessons = pool.filter(w => w.id !== correctItem.id && w.lesson !== correctItem.lesson);

  const shuffledDistractors = [
    ...shuffleArray(sameLesson),
    ...shuffleArray(otherLessons)
  ];

  const chosenDistractors = [];
  const usedLabels = new Set();

  const getLabel = (item) => qType === 'zh2en' ? item.english : item.traditional;
  usedLabels.add(getLabel(correctItem));

  for (const item of shuffledDistractors) {
    const label = getLabel(item);
    if (!usedLabels.has(label)) {
      usedLabels.add(label);
      chosenDistractors.push(item);
      if (chosenDistractors.length === 3) break;
    }
  }

  const all4 = [correctItem, ...chosenDistractors];
  return shuffleArray(all4);
}

// Render Vocab Option Buttons
function renderOptions(options, correctItem, qType) {
  elements.optionsGrid.innerHTML = '';
  const keyShortcuts = ['1', '2', '3', '4'];

  options.forEach((item, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'option-btn';
    btn.dataset.index = idx;
    btn._vocabItem = item;

    let primaryText = '';
    let secondaryText = '';
    let secondaryClass = 'option-secondary';

    if (qType === 'photo' || qType === 'en2zh') {
      primaryText = item.traditional;
      if (state.pinyinSetting === 'always' || state.pinyinSetting === 'on-hover') {
        secondaryText = item.pinyin;
        if (state.pinyinSetting === 'on-hover') {
          secondaryClass += ' pinyin-hover-reveal';
        }
      }
    } else {
      primaryText = item.english;
    }

    btn.innerHTML = `
      <div class="option-key">${keyShortcuts[idx]}</div>
      <div class="option-content">
        <div class="option-primary">${primaryText}</div>
        ${secondaryText ? `<div class="${secondaryClass}">${secondaryText}</div>` : ''}
      </div>
    `;

    btn.addEventListener('click', () => {
      handleAnswer(item, correctItem, btn, qType);
    });

    elements.optionsGrid.appendChild(btn);
  });
}

// Handle Vocab Answer Click
function handleAnswer(selectedItem, correctItem, clickedBtn, qType) {
  if (state.isAnswerLocked) return;
  state.isAnswerLocked = true;

  const timeSpentMs = performance.now() - state.questionStartTime;
  const isCorrect = selectedItem.id === correctItem.id;

  if (state.soundEnabled && correctItem.traditional) {
    ttsEngine.speak(correctItem.traditional);
  }

  if (isCorrect) {
    state.correctCount++;
    state.streak++;
    if (state.streak > state.maxStreak) state.maxStreak = state.streak;
    soundEngine.playCorrect();
    clickedBtn.style.borderColor = 'var(--success)';
    clickedBtn.style.background = 'var(--success-bg)';
  } else {
    state.wrongCount++;
    state.streak = 0;
    soundEngine.playWrong();
    clickedBtn.style.borderColor = 'var(--error)';
    clickedBtn.style.background = 'var(--error-bg)';

    const allButtons = elements.optionsGrid.querySelectorAll('.option-btn');
    allButtons.forEach(b => {
      if (b._vocabItem && b._vocabItem.id === correctItem.id) {
        b.style.borderColor = 'var(--success)';
        b.style.background = 'var(--success-bg)';
      }
    });
  }

  // Update all 4 option buttons to reveal Pinyin and translations upon answering
  const allButtons = elements.optionsGrid.querySelectorAll('.option-btn');
  allButtons.forEach(b => {
    if (!b._vocabItem) return;
    let sec = b.querySelector('.option-secondary');
    if (!sec) {
      sec = document.createElement('div');
      sec.className = 'option-secondary';
      b.querySelector('.option-content').appendChild(sec);
    }
    sec.classList.remove('pinyin-hover-reveal');

    if (qType === 'en2zh' || qType === 'photo') {
      // Primary is Hanzi -> Reveal: Pinyin • English translation
      sec.textContent = `${b._vocabItem.pinyin} • ${b._vocabItem.english}`;
    } else if (qType === 'zh2en') {
      // Primary is English -> Reveal: Hanzi (Pinyin)
      sec.textContent = `${b._vocabItem.traditional} (${b._vocabItem.pinyin})`;
    }
  });

  elements.hudStreak.textContent = state.streak;

  state.results.push({
    item: correctItem,
    promptType: qType,
    userChoice: selectedItem,
    isCorrect,
    timeSpentMs,
    imageSrc: qType === 'photo' ? (state.cachedImages.get(correctItem.id) || correctItem.localImage || correctItem.photoUrl) : null
  });

  if (qType === 'zh2en') {
    elements.promptPinyinText.classList.remove('hidden-pinyin');
    elements.textPromptContainer.classList.add('answered');
    elements.textPromptContainer.classList.remove('pinyin-hover-mode');
  }

  elements.feedbackBanner.className = `feedback-banner-compact active ${isCorrect ? 'correct' : 'wrong'}`;
  elements.feedbackIcon.textContent = isCorrect ? '✅' : '❌';
  elements.feedbackTitle.textContent = isCorrect ? 'Correct!' : 'Incorrect';
  elements.feedbackDetails.textContent = `${correctItem.traditional} (${correctItem.pinyin}) — ${correctItem.english}`;

  // Advance behavior: Auto-advance only when correct; require clicking Next button when incorrect!
  clearTimeout(state.autoNextTimeout);
  if (isCorrect) {
    state.autoNextTimeout = setTimeout(() => {
      if (state.isAnswerLocked && elements.quizScreen.classList.contains('active')) {
        advanceToNextQuestion();
      }
    }, 850);
  }
}

function advanceToNextQuestion() {
  clearTimeout(state.autoNextTimeout);
  if (state.currentIndex + 1 < state.roundItems.length) {
    loadQuestion(state.currentIndex + 1);
  } else {
    finishRound();
  }
}

// ==========================================================================
// RESULTS & REVIEW
// ==========================================================================
function finishRound() {
  stopQuizClock();
  elements.quizProgressBar.style.width = '100%';

  const total = state.roundItems.length;
  const accuracyPct = total > 0 ? Math.round((state.correctCount / total) * 100) : 0;
  const totalSeconds = (state.elapsedMs / 1000).toFixed(1);
  const avgSeconds = total > 0 ? ((state.elapsedMs / 1000) / total).toFixed(1) : 0;

  elements.statAccuracy.textContent = `${accuracyPct}%`;
  elements.statTotalTime.textContent = `${totalSeconds}s`;
  elements.statAvgSpeed.textContent = `${avgSeconds}s`;
  elements.statMaxStreak.textContent = state.maxStreak;

  if (accuracyPct === 100) {
    elements.resultsBadgeIcon.textContent = '🏆';
    elements.resultsHeadline.textContent = 'Flawless!';
    elements.resultsSubhead.textContent = `100% accuracy in ${totalSeconds}s.`;
  } else if (accuracyPct >= 80) {
    elements.resultsBadgeIcon.textContent = '🌟';
    elements.resultsHeadline.textContent = 'Great Round!';
    elements.resultsSubhead.textContent = `${state.correctCount} of ${total} correct.`;
  } else {
    elements.resultsBadgeIcon.textContent = '💪';
    elements.resultsHeadline.textContent = 'Good Effort!';
    elements.resultsSubhead.textContent = `Review mistakes below or retry.`;
  }

  const wrongCount = state.results.filter(r => !r.isCorrect).length;
  elements.mistakeCountBadge.textContent = wrongCount;
  elements.retryMistakesBtn.style.display = wrongCount > 0 ? 'inline-flex' : 'none';

  elements.reviewCountPill.textContent = `${total} items`;
  elements.tabCountAll.textContent = total;
  elements.tabCountWrong.textContent = wrongCount;
  elements.tabCountCorrect.textContent = state.correctCount;

  elements.reviewTabs.forEach(t => t.classList.remove('active'));
  elements.reviewTabs[0].classList.add('active');
  renderReviewList('all');

  switchScreen('resultsScreen');
}

function renderReviewList(filterType) {
  elements.reviewList.innerHTML = '';

  let items = state.results;
  if (filterType === 'wrong') {
    items = state.results.filter(r => !r.isCorrect);
  } else if (filterType === 'correct') {
    items = state.results.filter(r => r.isCorrect);
  }

  if (items.length === 0) {
    elements.reviewList.innerHTML = `
      <div style="text-align: center; padding: 1.5rem; color: var(--text-muted); font-size: 0.85rem;">
        No items.
      </div>
    `;
    return;
  }

  items.forEach(res => {
    const { item, userChoice, isCorrect, timeSpentMs, imageSrc, promptType, isGrammar } = res;
    const itemEl = document.createElement('div');
    itemEl.className = 'review-item';
    const timeSec = (timeSpentMs / 1000).toFixed(1);

    if (promptType === 'sentence_builder') {
      const userAnswerText = userChoice ? escapeHtml(userChoice) : '<em>(Revealed / Skipped)</em>';
      const sentenceCharGrid = renderSentenceBuilderDiffGrid(item.charDetails, res.diffStatuses || null);
      const userAnswerHtml = !isCorrect
        ? `<div style="margin-top: 0.25rem; font-size: 0.76rem;"><span style="color: var(--error);">❌ Your answer: <strong>${userAnswerText}</strong></span></div>`
        : (userChoice ? `<div style="margin-top: 0.2rem; font-size: 0.74rem; color: var(--text-muted);">Your answer: ${userAnswerText}${res.overridden ? ' <em>(marked correct)</em>' : ''}</div>` : '');

      itemEl.innerHTML = `
        <div style="font-size: 1.15rem; flex-shrink: 0; align-self: flex-start; margin-top: 0.2rem;">${isCorrect ? '✅' : '❌'}</div>
        <div class="review-details">
          <div class="review-word-row" style="margin-bottom: 0.3rem;">
            <span class="review-lesson-badge">B${item.book} • L${item.chapter}</span>
            <span style="font-size: 0.72rem; color: var(--text-muted); margin-left: auto;">⏱️ ${timeSec}s</span>
          </div>
          <div class="review-sentence-translation" style="margin-bottom: 0.35rem;">“${escapeHtml(item.sentenceTranslation)}”</div>
          <div style="margin-bottom: 0.35rem;">${sentenceCharGrid}</div>
          <div class="review-english"><strong>${escapeHtml(item.grammarPoint)}</strong> (${escapeHtml(item.pinyin)}) — ${escapeHtml(item.explanation)}</div>
          ${userAnswerHtml}
        </div>
        <div style="flex-shrink: 0; align-self: flex-start; margin-top: 0.2rem;">
          <button type="button" class="review-audio-btn" title="Pronounce">🔊</button>
        </div>
      `;
      itemEl.querySelector('.review-audio-btn').addEventListener('click', () => {
        ttsEngine.speak(item.fullSentence, { force: true });
      });

    } else if (isGrammar) {
      let grammarChoiceHtml = '';
      if (!isCorrect) {
        grammarChoiceHtml = `
          <div style="margin-top: 0.2rem; font-size: 0.75rem;">
            <span style="color: var(--error);">❌ Your answer: <strong>${userChoice}</strong></span> • <span style="color: var(--success);">✅ Correct: <strong>${item.target}</strong></span>
          </div>
        `;
      }

      const sentenceCharGrid = renderSentenceWithCharPinyin(item.fullSentence, item.charDetails, item.target, isCorrect);

      itemEl.innerHTML = `
        <div style="font-size: 1.15rem; flex-shrink: 0; align-self: flex-start; margin-top: 0.2rem;">${isCorrect ? '✅' : '❌'}</div>
        <div class="review-details">
          <div class="review-word-row" style="margin-bottom: 0.35rem;">
            <span class="review-lesson-badge">B${item.book} • L${item.chapter}</span>
            <span style="font-size: 0.72rem; color: var(--text-muted); margin-left: auto;">⏱️ ${timeSec}s</span>
          </div>
          <div style="margin-bottom: 0.35rem;">${sentenceCharGrid}</div>
          ${item.sentenceTranslation ? `<div class="review-sentence-translation">“${escapeHtml(item.sentenceTranslation)}”</div>` : ''}
          <div class="review-english"><strong>${escapeHtml(item.grammarPoint)}</strong> (${escapeHtml(item.pinyin)}) — ${escapeHtml(item.explanation)}</div>
          ${grammarChoiceHtml}
        </div>
        <div style="flex-shrink: 0; align-self: flex-start; margin-top: 0.2rem;">
          <button type="button" class="review-audio-btn" title="Pronounce">🔊</button>
        </div>
      `;
      itemEl.querySelector('.review-audio-btn').addEventListener('click', () => {
        ttsEngine.speak(item.fullSentence, { force: true });
      });

    } else {
      const thumbHtml = imageSrc
        ? `<div class="review-thumb-frame"><img src="${imageSrc}" alt="${item.english}" class="review-thumb" referrerpolicy="no-referrer" /></div>`
        : '';

      let choiceComparisonHtml = '';
      if (!isCorrect) {
        const chosenText = promptType === 'zh2en' ? userChoice.english : `${userChoice.traditional} (${userChoice.pinyin})`;
        const correctText = promptType === 'zh2en' ? item.english : `${item.traditional} (${item.pinyin})`;
        choiceComparisonHtml = `
          <div style="margin-top: 0.2rem; font-size: 0.75rem;">
            <span style="color: var(--error);">❌ ${chosenText}</span> • <span style="color: var(--success);">✅ ${correctText}</span>
          </div>
        `;
      }

      itemEl.innerHTML = `
        <div style="font-size: 1.15rem; flex-shrink: 0;">${isCorrect ? '✅' : '❌'}</div>
        ${thumbHtml}
        <div class="review-details">
          <div class="review-word-row">
            <span class="review-hanzi">${item.traditional}</span>
            <span class="review-pinyin">${item.pinyin}</span>
            <span class="review-lesson-badge">B${item.book || 1} • L${item.lesson}</span>
            <span style="font-size: 0.72rem; color: var(--text-muted); margin-left: auto;">⏱️ ${timeSec}s</span>
          </div>
          <div class="review-english">${item.english}</div>
          ${choiceComparisonHtml}
        </div>
        <div style="flex-shrink: 0;">
          <button type="button" class="review-audio-btn" title="Pronounce">🔊</button>
        </div>
      `;
      itemEl.querySelector('.review-audio-btn').addEventListener('click', () => {
        ttsEngine.speak(item.traditional, { force: true });
      });
    }

    elements.reviewList.appendChild(itemEl);
  });
}

function shuffleArray(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ==========================================================================
// VOCABULARY & GRAMMAR EXPLORER ENGINE
// ==========================================================================
function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function normalizePinyin(str) {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // strip tone marks/diacritics
    .toLowerCase()
    .replace(/ü/g, 'u')
    .replace(/v/g, 'u');
}

function matchPinyin(source, query) {
  if (!source || !query) return false;
  const normSource = normalizePinyin(source);
  const normQuery = normalizePinyin(query);

  if (normSource.includes(normQuery)) return true;

  // Also match ignoring spaces, hyphens, and apostrophes (e.g. "kafei" matches "kā fēi")
  const compactSource = normSource.replace(/[\s\-_'’]/g, '');
  const compactQuery = normQuery.replace(/[\s\-_'’]/g, '');
  if (compactQuery.length > 0 && compactSource.includes(compactQuery)) {
    return true;
  }

  return false;
}

function openImageLightbox(item) {
  state.activeModalItem = item;
  const imgSrc = item.localImage || item.photoUrl || 'vocab_images/placeholder.svg';
  elements.lightboxImg.onerror = () => {
    elements.lightboxImg.src = 'vocab_images/placeholder.svg';
  };
  elements.lightboxImg.src = imgSrc;
  elements.lightboxImg.alt = item.traditional;
  elements.lightboxHanzi.textContent = item.traditional;
  elements.lightboxPinyin.textContent = item.pinyin;
  elements.lightboxEnglish.textContent = item.english;
  elements.lightboxBadge.textContent = `Book ${item.book} • Lesson ${item.lesson}`;
  elements.imageLightboxModal.style.display = 'flex';
}

function closeImageLightbox() {
  elements.imageLightboxModal.style.display = 'none';
  state.activeModalItem = null;
}

// ==========================================================================
// VOCAB-TO-GRAMMAR LINKING
// ==========================================================================
const GRAMMAR_META_WORDS = new Set([
  '動詞', '肯定回答', '重複動詞', '否定回答', '表示所有', '修飾語標記', '有的否定', '問句',
  '數量結構', '時間詞的位置', '主題句', '量詞', '指示詞', '省略名詞', '數字後', '補語標記',
  '動詞重複', '主題前置', '地方標記', '存在句', '動詞重疊', '疑問句', '否定', '活動地點',
  '事件的時間與地點', '進行式', '否定差異', '疑問', '時間點', '時間長度', '狀態動詞重疊',
  '強調', '子句修飾名詞', '子句', '句尾了', '情況改變', '存在主語', '存在句否定', '存在問句',
  '能力', '未來', '省略主語或受詞', '強調句', '完成', '動詞否定', '狀態動詞否定', '過程未完成',
  '疑問詞', '時間', '比較疑問句', '非特指語氣', '補語', '分離動詞', '否定與疑問', '四字格'
]);

const LESSON_STRICT_VOCAB_TERMS = new Set([
  '走', '過', '下', '好', '叫', '對', '會', '到', '在', '得', '了', '是', '有', '沒',
  '不', '看', '來', '去', '多', '少', '快', '一', '上', '起', '還是', '起來', '像', '又', '那麼'
]);

let cachedGrammarKeywords = null;

function getGrammarKeywordsMap() {
  if (cachedGrammarKeywords) return cachedGrammarKeywords;
  cachedGrammarKeywords = new Map();
  if (typeof GRAMMAR_DATA === 'undefined') return cachedGrammarKeywords;

  GRAMMAR_DATA.forEach(g => {
    const cleaned = (g.pointZh || '').replace(/（.*?）|\(.*?\)/g, ' ');
    const tokens = cleaned.match(/[\u4e00-\u9fff]+/g) || [];
    const kws = [];
    tokens.forEach(t => {
      if (GRAMMAR_META_WORDS.has(t)) return;
      if (t === '句尾了') {
        kws.push('了');
      } else {
        kws.push(t);
      }
    });
    if ((g.pointZh || '').includes('句尾了') && !kws.includes('了')) {
      kws.push('了');
    }
    cachedGrammarKeywords.set(g.id, kws);
  });
  return cachedGrammarKeywords;
}

function getRelatedGrammarForVocab(vocabItem) {
  if (typeof GRAMMAR_DATA === 'undefined' || !vocabItem) return [];
  const kwMap = getGrammarKeywordsMap();
  const trad = (vocabItem.traditional || '').replace(/（.*?）|\(.*?\)/g, '').trim();
  const eng = (vocabItem.english || '').toLowerCase();
  const book = vocabItem.book || 1;
  const lesson = vocabItem.lesson;

  const sameLesson = [];
  const otherLesson = [];

  GRAMMAR_DATA.forEach(g => {
    const kws = kwMap.get(g.id) || [];
    const isSameLesson = g.book === book && g.chapter === lesson;
    let matched = false;

    if (kws.includes(trad)) {
      if (isSameLesson || !LESSON_STRICT_VOCAB_TERMS.has(trad)) {
        matched = true;
      } else if (trad === '對' && (eng.includes('toward') || eng.includes('to /')) && g.id === 139) {
        matched = true;
      } else if (trad === '了' && eng.includes('certainty') && g.id === 73) {
        matched = true;
      } else if (trad === '得' && eng.includes('complement') && g.id === 34) {
        matched = true;
      } else if (trad === '那麼' && eng.includes('so') && g.id === 106) {
        matched = true;
      }
    }

    if (!matched) {
      if ((trad === '聽起來' || trad === '看起來' || trad === '做起來') && g.id === 119) {
        matched = true;
      } else if (trad === '往前' && g.id === 118) {
        matched = true;
      } else if ((trad === '東部' || trad === '東南邊' || trad === '海邊') && isSameLesson && g.id === 128) {
        matched = true;
      } else if ((trad === '開過來' || trad === '走出來' || trad === '走過去' || trad === '丟進去') && g.id === 150) {
        matched = true;
      } else if (trad === '學會' && g.id === 157) {
        matched = true;
      } else if (trad === '起不來' && g.id === 158) {
        matched = true;
      } else if ((trad === '走不了路' || trad === '忘不了') && g.id === 159) {
        matched = true;
      } else if (trad === '買得起' && g.id === 168) {
        matched = true;
      } else if (trad === '看不出來' && g.id === 169) {
        matched = true;
      } else if ((trad === '其他' || trad === '別的' || trad === '另外') && g.id === 174) {
        matched = true;
      } else if (trad === '愛上' && g.id === 180) {
        matched = true;
      } else if (trad === '越來越' && g.id === 185) {
        matched = true;
      } else if (trad === '拿走' && g.id === 188) {
        matched = true;
      } else if (trad === '不得了' && g.id === 167) {
        matched = true;
      }
    }

    if (matched) {
      if (isSameLesson) {
        sameLesson.push(g);
      } else {
        otherLesson.push(g);
      }
    }
  });

  if (sameLesson.length > 0) return sameLesson;

  otherLesson.sort((a, b) => {
    const aSameBook = a.book === book ? 0 : 1;
    const bSameBook = b.book === book ? 0 : 1;
    if (aSameBook !== bSameBook) return aSameBook - bSameBook;
    if (a.book !== b.book) return a.book - b.book;
    if (a.chapter !== b.chapter) return a.chapter - b.chapter;
    return a.id - b.id;
  });

  return otherLesson;
}

function navigateToGrammarEntry(grammarId) {
  if (typeof GRAMMAR_DATA === 'undefined') return;
  const targetRule = GRAMMAR_DATA.find(g => g.id === grammarId);
  if (!targetRule) return;

  // Save current screen's filter state and scroll position before changing grammar filters
  syncCurrentHistoryState({ scrollY: window.scrollY });

  // Filter grammar reference to the target rule's book & lesson and clear search
  state.grammarFilter.book = targetRule.book;
  state.grammarFilter.lesson = targetRule.chapter;
  state.grammarFilter.search = '';
  syncGrammarFilterUI();

  switchScreen('grammarScreen', { pushHistory: true, highlightGrammarId: grammarId });
  renderGrammarExplorer(true);

  requestAnimationFrame(() => {
    highlightGrammarCardById(grammarId);
  });
}

// Vocabulary Explorer
function getExplorerVocabList() {
  if (typeof VOCAB_DATA === 'undefined') return [];
  const q = state.vocabFilter.search.trim().toLowerCase();
  const book = state.vocabFilter.book;
  const lesson = state.vocabFilter.lesson;
  const photosOnly = state.vocabFilter.photosOnly;

  return VOCAB_DATA.filter(item => {
    if (book !== 'all' && item.book !== book) return false;
    if (lesson !== 'all' && item.lesson !== lesson) return false;
    if (photosOnly && !item.localImage && !item.photoUrl) return false;
    if (q) {
      const matchZh = item.traditional && item.traditional.toLowerCase().includes(q);
      const matchPy = matchPinyin(item.pinyin, q);
      const matchEn = item.english && item.english.toLowerCase().includes(q);
      if (!matchZh && !matchPy && !matchEn) return false;
    }
    return true;
  });
}

function renderVocabExplorer(reset = true, minRenderCount = null) {
  const filtered = getExplorerVocabList();
  elements.vocabFilterStats.textContent = `Showing ${filtered.length.toLocaleString()} word${filtered.length === 1 ? '' : 's'}`;

  if (reset) {
    elements.vocabGrid.innerHTML = '';
    state.vocabFilter.renderedCount = 0;
  }

  if (filtered.length === 0) {
    elements.vocabGrid.innerHTML = `
      <div class="empty-state-card" style="grid-column: 1 / -1;">
        <div class="empty-state-icon">🔍</div>
        <div class="empty-state-text">No vocabulary words match your search or filter.</div>
      </div>
    `;
    elements.vocabLoadMoreWrap.style.display = 'none';
    syncCurrentHistoryState();
    return;
  }

  const start = state.vocabFilter.renderedCount;
  const batch = (reset && minRenderCount) ? Math.max(minRenderCount, state.vocabFilter.batchSize) : state.vocabFilter.batchSize;
  const end = Math.min(start + batch, filtered.length);
  const chunk = filtered.slice(start, end);

  const fragment = document.createDocumentFragment();
  chunk.forEach(item => {
    const card = document.createElement('div');
    card.className = 'vocab-card';

    const imgSrc = item.localImage || item.photoUrl;
    const hasImg = Boolean(imgSrc);
    const relatedGrammar = getRelatedGrammarForVocab(item);
    const primaryGrammar = relatedGrammar.length > 0 ? relatedGrammar[0] : null;
    const grammarLinksHtml = primaryGrammar ? `
      <div class="vocab-grammar-links">
        <button type="button" class="vocab-grammar-link" data-grammar-id="${primaryGrammar.id}" title="View grammar (B${primaryGrammar.book} • L${primaryGrammar.chapter}): ${escapeHtml(primaryGrammar.pointZh)}">
          <span>📝</span>
          <span class="vocab-grammar-link-text">Related grammar</span>
          <span class="vocab-grammar-link-arrow">➔</span>
        </button>
      </div>
    ` : '';

    card.innerHTML = `
      <div class="vocab-card-body">
        <div class="vocab-card-text">
          <div class="vocab-hanzi-row">
            <span class="vocab-hanzi">${escapeHtml(item.traditional)}</span>
          </div>
          <div class="vocab-pinyin">${escapeHtml(item.pinyin)}</div>
          <div class="vocab-english">${escapeHtml(item.english)}</div>
          ${grammarLinksHtml}
        </div>
        ${hasImg ? `
          <div class="vocab-thumb-wrap" title="Click to view image">
            <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(item.traditional)}" class="vocab-thumb-img" loading="lazy" />
          </div>
        ` : ''}
      </div>
      <div class="vocab-card-footer">
        <span class="vocab-lesson-pill b${item.book}">Book ${item.book} • L${item.lesson}</span>
        <button type="button" class="vocab-audio-btn" title="Pronounce ${escapeHtml(item.traditional)}">🔊</button>
      </div>
    `;

    // Related grammar link clicks
    card.querySelectorAll('.vocab-grammar-link').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const gId = parseInt(btn.dataset.grammarId, 10);
        if (gId) navigateToGrammarEntry(gId);
      });
    });

    // Audio click
    card.querySelector('.vocab-audio-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      ttsEngine.speak(item.traditional, { force: true });
    });

    // Thumb click for modal
    if (hasImg) {
      card.querySelector('.vocab-thumb-wrap').addEventListener('click', (e) => {
        e.stopPropagation();
        openImageLightbox(item);
      });
    }

    fragment.appendChild(card);
  });

  elements.vocabGrid.appendChild(fragment);
  state.vocabFilter.renderedCount = end;

  const remaining = filtered.length - end;
  if (remaining > 0) {
    elements.vocabLoadMoreWrap.style.display = 'flex';
    elements.vocabRemainingCount.textContent = remaining.toLocaleString();
  } else {
    elements.vocabLoadMoreWrap.style.display = 'none';
  }

  syncCurrentHistoryState();
}

// Grammar Reference Explorer
function getExplorerGrammarList() {
  if (typeof GRAMMAR_DATA === 'undefined') return [];
  const q = state.grammarFilter.search.trim().toLowerCase();
  const book = state.grammarFilter.book;
  const lesson = state.grammarFilter.lesson;

  return GRAMMAR_DATA.filter(item => {
    if (book !== 'all' && item.book !== book) return false;
    if (lesson !== 'all' && item.chapter !== lesson) return false;
    if (q) {
      const matchZh = item.pointZh && item.pointZh.toLowerCase().includes(q);
      const matchEn = item.english && item.english.toLowerCase().includes(q);
      const matchPy = matchPinyin(item.pinyin, q);
      const matchExpl = item.explanation && item.explanation.toLowerCase().includes(q);
      // Example sentences are intentionally excluded from search per user specification
      if (!matchZh && !matchEn && !matchPy && !matchExpl) return false;
    }
    return true;
  });
}

// Update Grammar Lesson Focus Banner at top of Grammar Reference Page
function updateGrammarLessonFocusBanner() {
  if (!elements.grammarLessonFocusBanner) return;
  const lesson = state.grammarFilter.lesson;
  if (lesson === 'all') {
    elements.grammarLessonFocusBanner.style.display = 'none';
    return;
  }

  const book = state.grammarFilter.book === 2 ? 2 : 1;
  const meta = (typeof LESSON_METADATA !== 'undefined' && LESSON_METADATA[book] && LESSON_METADATA[book][lesson]);

  if (!meta || !meta.grammar || meta.grammar.length === 0) {
    elements.grammarLessonFocusBanner.style.display = 'none';
    return;
  }

  elements.grammarFocusBadge.textContent = `BOOK ${book} • LESSON ${lesson}`;
  elements.grammarFocusTitle.textContent = `Lesson ${lesson}: ${meta.title}`;
  elements.grammarFocusList.innerHTML = meta.grammar.map((pt, idx) => 
    `<li class="grammar-focus-item" data-index="${idx}" title="Jump to rule ${idx + 1}">${escapeHtml(pt)}</li>`
  ).join('');
  elements.grammarLessonFocusBanner.style.display = 'block';
}

function renderGrammarExplorer(reset = true, minRenderCount = null) {
  updateGrammarLessonFocusBanner();

  const filtered = getExplorerGrammarList();
  elements.grammarFilterStats.textContent = `Showing ${filtered.length.toLocaleString()} rule${filtered.length === 1 ? '' : 's'}`;

  if (reset) {
    elements.grammarList.innerHTML = '';
    state.grammarFilter.renderedCount = 0;
  }

  if (filtered.length === 0) {
    elements.grammarList.innerHTML = `
      <div class="empty-state-card">
        <div class="empty-state-icon">🔍</div>
        <div class="empty-state-text">No grammar rules match your search or filter.</div>
      </div>
    `;
    elements.grammarLoadMoreWrap.style.display = 'none';
    syncCurrentHistoryState();
    return;
  }

  const start = state.grammarFilter.renderedCount;
  const batch = (reset && minRenderCount) ? Math.max(minRenderCount, state.grammarFilter.batchSize) : state.grammarFilter.batchSize;
  const end = Math.min(start + batch, filtered.length);
  const chunk = filtered.slice(start, end);

  const fragment = document.createDocumentFragment();
  chunk.forEach(item => {
    const card = document.createElement('div');
    card.className = 'grammar-card';
    card.dataset.grammarId = item.id;

    // Build example items
    let exampleItems = [];
    if (item.exampleDetails && item.exampleDetails.length > 0) {
      exampleItems = item.exampleDetails.map(ex => {
        const sentenceHtml = (ex.charDetails && ex.charDetails.length > 0)
          ? renderSentenceBuilderDiffGrid(ex.charDetails, null)
          : `<div class="grammar-example-zh">${escapeHtml(ex.chinese)}</div>
             <div class="grammar-example-pinyin">${escapeHtml(ex.pinyin)}</div>`;
        return `
        <div class="grammar-example-item">
          <div class="grammar-example-lines">
            ${sentenceHtml}
            ${ex.english ? `<div class="grammar-example-en">“${escapeHtml(ex.english)}”</div>` : ''}
          </div>
          <button type="button" class="grammar-example-audio" title="Listen" data-sentence="${escapeHtml(ex.chinese)}">🔊</button>
        </div>
      `;
      });
    } else if (item.examples && item.examples.length > 0) {
      exampleItems = item.examples.map((ex, exIdx) => {
        const trans = (item.exampleTranslations && item.exampleTranslations[exIdx]) || '';
        return `
        <div class="grammar-example-item">
          <div class="grammar-example-lines">
            <div class="grammar-example-zh">${escapeHtml(ex)}</div>
            ${trans ? `<div class="grammar-example-en">“${escapeHtml(trans)}”</div>` : ''}
          </div>
          <button type="button" class="grammar-example-audio" title="Listen" data-sentence="${escapeHtml(ex)}">🔊</button>
        </div>
      `;
      });
    }

    const visibleExamplesHtml = exampleItems.slice(0, 3).join('');
    const extraExamples = exampleItems.slice(3);
    const extraExamplesHtml = extraExamples.length > 0
      ? `<div class="grammar-examples-extra" hidden>${extraExamples.join('')}</div>
         <button type="button" class="grammar-examples-toggle" data-extra-count="${extraExamples.length}" aria-expanded="false">Show ${extraExamples.length} more</button>`
      : '';

    card.innerHTML = `
      <div class="grammar-card-header">
        <div>
          <div class="grammar-point-title">${escapeHtml(item.pointZh)}</div>
          <div class="grammar-sub-row">
            ${item.pinyin ? `<span class="grammar-pinyin-pill">${escapeHtml(item.pinyin)}</span>` : ''}
            <span class="grammar-english-tag">${escapeHtml(item.english)}</span>
          </div>
        </div>
        <span class="vocab-lesson-pill b${item.book}">Book ${item.book} • L${item.chapter}</span>
      </div>

      ${item.explanation ? `
        <div class="grammar-explanation-box">${escapeHtml(item.explanation)}</div>
      ` : ''}

      ${exampleItems.length > 0 ? `
        <div class="grammar-examples-container">
          <div class="grammar-examples-label">Example Sentences</div>
          <div class="grammar-examples-list">
            ${visibleExamplesHtml}
            ${extraExamplesHtml}
          </div>
        </div>
      ` : ''}
    `;

    // Example audio click listeners
    card.querySelectorAll('.grammar-example-audio').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const sentence = btn.dataset.sentence;
        if (sentence) ttsEngine.speak(sentence, { force: true });
      });
    });

    const toggleBtn = card.querySelector('.grammar-examples-toggle');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        const extraWrap = card.querySelector('.grammar-examples-extra');
        if (!extraWrap) return;
        const isHidden = extraWrap.hasAttribute('hidden');
        if (isHidden) {
          extraWrap.removeAttribute('hidden');
          toggleBtn.textContent = 'Show less';
          toggleBtn.setAttribute('aria-expanded', 'true');
        } else {
          extraWrap.setAttribute('hidden', '');
          toggleBtn.textContent = `Show ${toggleBtn.dataset.extraCount} more`;
          toggleBtn.setAttribute('aria-expanded', 'false');
        }
      });
    }

    fragment.appendChild(card);
  });

  elements.grammarList.appendChild(fragment);
  state.grammarFilter.renderedCount = end;

  const remaining = filtered.length - end;
  if (remaining > 0) {
    elements.grammarLoadMoreWrap.style.display = 'flex';
    elements.grammarRemainingCount.textContent = remaining.toLocaleString();
  } else {
    elements.grammarLoadMoreWrap.style.display = 'none';
  }

  syncCurrentHistoryState();
}

document.addEventListener('DOMContentLoaded', init);

// Register Service Worker and Manifest for Offline / Airplane Mode Support (HTTP/HTTPS only)
if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
  const manifestLink = document.createElement('link');
  manifestLink.rel = 'manifest';
  manifestLink.href = 'manifest.json';
  document.head.appendChild(manifestLink);

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js')
        .then(reg => {
          console.log('ServiceWorker registered successfully with scope:', reg.scope);
        })
        .catch(err => {
          console.warn('ServiceWorker registration error:', err);
        });
    });
  }
}

// Ensure speech synthesis voices are ready when loaded asynchronously by browsers
if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.onvoiceschanged !== undefined) {
  window.speechSynthesis.onvoiceschanged = () => {
    // Voices list loaded
  };
}



// ==========================================================================
// SENTENCE BUILDER ENGINE (ENGLISH -> CHINESE PRODUCTION)
// ==========================================================================

const SB_PUNCT_REGEX = /[\s，。！？、；：,!?.;:…—（）()「」『』""''《》·~～\-_\/\\]/;

// Complete Mandarin base pinyin syllable table (with ü normalized to u)
const MANDARIN_SYLLABLES = new Set([
  'a','ai','an','ang','ao',
  'ba','bai','ban','bang','bao','bei','ben','beng','bi','bian','biao','bie','bin','bing','bo','bu',
  'ca','cai','can','cang','cao','ce','cen','ceng','cha','chai','chan','chang','chao','che','chen','cheng','chi','chong','chou','chu','chua','chuai','chuan','chuang','chui','chun','chuo','ci','cong','cou','cu','cuan','cui','cun','cuo',
  'da','dai','dan','dang','dao','de','dei','den','deng','di','dia','dian','diao','die','ding','diu','dong','dou','du','duan','dui','dun','duo',
  'e','ei','en','eng','er',
  'fa','fan','fang','fei','fen','feng','fo','fou','fu',
  'ga','gai','gan','gang','gao','ge','gei','gen','geng','gong','gou','gu','gua','guai','guan','guang','gui','gun','guo',
  'ha','hai','han','hang','hao','he','hei','hen','heng','hong','hou','hu','hua','huai','huan','huang','hui','hun','huo',
  'ji','jia','jian','jiang','jiao','jie','jin','jing','jiong','jiu','ju','juan','jue','jun',
  'ka','kai','kan','kang','kao','ke','kei','ken','keng','kong','kou','ku','kua','kuai','kuan','kuang','kui','kun','kuo',
  'la','lai','lan','lang','lao','le','lei','leng','li','lia','lian','liang','liao','lie','lin','ling','liu','lo','long','lou','lu','luan','lue','lun','luo',
  'ma','mai','man','mang','mao','me','mei','men','meng','mi','mian','miao','mie','min','ming','miu','mo','mou','mu',
  'na','nai','nan','nang','nao','ne','nei','nen','neng','ni','nian','niang','niao','nie','nin','ning','niu','nong','nou','nu','nuan','nue','nun','nuo',
  'o','ou',
  'pa','pai','pan','pang','pao','pei','pen','peng','pi','pian','piao','pie','pin','ping','po','pou','pu',
  'qi','qia','qian','qiang','qiao','qie','qin','qing','qiong','qiu','qu','quan','que','qun',
  'r','ran','rang','rao','re','ren','reng','ri','rong','rou','ru','rua','ruan','rui','run','ruo',
  'sa','sai','san','sang','sao','se','sen','seng','sha','shai','shan','shang','shao','she','shei','shen','sheng','shi','shou','shu','shua','shuai','shuan','shuang','shui','shun','shuo','si','song','sou','su','suan','sui','sun','suo',
  'ta','tai','tan','tang','tao','te','tei','teng','ti','tian','tiao','tie','ting','tong','tou','tu','tuan','tui','tun','tuo',
  'wa','wai','wan','wang','wei','wen','weng','wo','wu',
  'xi','xia','xian','xiang','xiao','xie','xin','xing','xiong','xiu','xu','xuan','xue','xun',
  'ya','yan','yang','yao','ye','yi','yin','ying','yo','yong','you','yu','yuan','yue','yun',
  'za','zai','zan','zang','zao','ze','zei','zen','zeng','zha','zhai','zhan','zhang','zhao','zhe','zhei','zhen','zheng','zhi','zhong','zhou','zhu','zhua','zhuai','zhuan','zhuang','zhui','zhun','zhuo','zi','zong','zou','zu','zuan','zui','zun','zuo'
]);

const TONE_MARK_MAP = {
  'ā': ['a', 1], 'á': ['a', 2], 'ǎ': ['a', 3], 'à': ['a', 4],
  'ē': ['e', 1], 'é': ['e', 2], 'ě': ['e', 3], 'è': ['e', 4],
  'ī': ['i', 1], 'í': ['i', 2], 'ǐ': ['i', 3], 'ì': ['i', 4],
  'ō': ['o', 1], 'ó': ['o', 2], 'ǒ': ['o', 3], 'ò': ['o', 4],
  'ū': ['u', 1], 'ú': ['u', 2], 'ǔ': ['u', 3], 'ù': ['u', 4],
  'ǖ': ['u', 1], 'ǘ': ['u', 2], 'ǚ': ['u', 3], 'ǜ': ['u', 4],
  'ü': ['u', 0]
};

let cachedCharPinyinMap = null;
let cachedWordDict = null;

function extractPinyinTone(rawSyllable) {
  if (!rawSyllable) return { base: '', tone: 5 };
  const s = rawSyllable.trim().toLowerCase();
  let tone = 0;
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (TONE_MARK_MAP[ch]) {
      out += TONE_MARK_MAP[ch][0];
      if (TONE_MARK_MAP[ch][1] > 0) tone = TONE_MARK_MAP[ch][1];
    } else if (ch >= '1' && ch <= '5') {
      tone = parseInt(ch, 10);
    } else if (ch >= 'a' && ch <= 'z') {
      out += ch;
    }
  }
  // Normalize lv/nv -> lu/nu (pinyin ü typed as v) without corrupting loanwords like KTV
  out = out.replace(/([ln])v/g, '$1u');
  return { base: out, tone: tone || 5 };
}

function getCharToPinyinMap() {
  if (cachedCharPinyinMap) return cachedCharPinyinMap;
  cachedCharPinyinMap = new Map();

  const addEntry = (ch, rawPy) => {
    if (!ch || !rawPy || !/[\u4e00-\u9fff]/.test(ch)) return;
    const { base, tone } = extractPinyinTone(rawPy);
    if (!base) return;
    if (!cachedCharPinyinMap.has(ch)) {
      cachedCharPinyinMap.set(ch, { bases: new Set(), pairs: new Set() });
    }
    const entry = cachedCharPinyinMap.get(ch);
    entry.bases.add(base);
    entry.pairs.add(`${base}${tone}`);
  };

  if (typeof GRAMMAR_DATA !== 'undefined') {
    GRAMMAR_DATA.forEach(g => {
      (g.exampleDetails || []).forEach(ex => {
        (ex.charDetails || []).forEach(cd => {
          addEntry(cd.char, cd.pinyin);
        });
      });
    });
  }

  if (typeof VOCAB_DATA !== 'undefined') {
    VOCAB_DATA.forEach(v => {
      if (!v.traditional || !v.pinyin) return;
      const chars = v.traditional.replace(/[^\u4e00-\u9fff]/g, '');
      const pys = v.pinyin.trim().split(/\s+/);
      if (chars.length === pys.length) {
        for (let i = 0; i < chars.length; i++) {
          addEntry(chars[i], pys[i]);
        }
      }
    });
  }

  // Common Simplified <-> Traditional homophone helpers
  const simpToTrad = {
    '台': '臺', '湾': '灣', '国': '國', '这': '這', '个': '個', '吗': '嗎', '们': '們',
    '来': '來', '时': '時', '间': '間', '欢': '歡', '说': '說', '话': '話', '听': '聽',
    '写': '寫', '读': '讀', '学': '學', '习': '習', '买': '買', '卖': '賣', '点': '點',
    '电': '電', '脑': '腦', '视': '視', '车': '車', '东': '東', '书': '書', '馆': '館',
    '饭': '飯', '菜': '菜', '面': '麵', '茶': '茶', '热': '熱', '冷': '冷', '觉': '覺',
    '得': '得', '对': '對', '错': '錯', '请': '請', '问': '問', '谢': '謝', '没': '沒',
    '关': '關', '系': '係', '给': '給', '让': '讓', '从': '從', '离': '離', '进': '進',
    '过': '過', '着': '著', '还': '還', '边': '邊', '里': '裡', '后': '後', '几': '幾',
    '两': '兩', '块': '塊', '钱': '錢', '贵': '貴', '便': '便', '宜': '宜', '兴': '興',
    '开': '開', '关': '關', '门': '門', '机': '機', '场': '場', '飞': '飛', '气': '氣',
    '经': '經', '常': '常', '虽': '雖', '然': '然', '为': '為', '什': '什', '么': '麼',
    '怎': '怎', '样': '樣', '发': '發', '现': '現', '实': '實', '际': '際', '题': '題',
    '帮': '幫', '忙': '忙', '找': '找', '带': '帶', '穿': '穿', '红': '紅', '蓝': '藍',
    '绿': '綠', '黄': '黃', '黑': '黑', '白': '白', '长': '長', '短': '短', '远': '遠',
    '近': '近', '轻': '輕', '重': '重', '干': '乾', '净': '淨', '漂': '漂', '亮': '亮',
    '舒': '舒', '服': '服', '网': '網', '络': '絡', '邮': '郵', '局': '局', '银': '銀',
    '行': '行', '医': '醫', '院': '院', '药': '藥', '头': '頭', '痛': '痛', '发': '發',
    '烧': '燒', '感': '感', '冒': '冒', '休': '休', '息': '息', '运': '運', '动': '動',
    '游': '游', '泳': '泳', '篮': '籃', '球': '球', '唱': '唱', '歌': '歌', '跳': '跳',
    '舞': '舞', '画': '畫', '照': '照', '片': '片', '旅': '旅', '行': '行', '风': '風',
    '景': '景', '海': '海', '山': '山', '树': '樹', '花': '花', '鸟': '鳥', '鱼': '魚',
    '猫': '貓', '狗': '狗', '马': '馬', '牛': '牛', '羊': '羊', '鸡': '雞', '猪': '豬'
  };

  Object.entries(simpToTrad).forEach(([simp, trad]) => {
    if (cachedCharPinyinMap.has(trad) && !cachedCharPinyinMap.has(simp)) {
      const src = cachedCharPinyinMap.get(trad);
      cachedCharPinyinMap.set(simp, {
        bases: new Set(src.bases),
        pairs: new Set(src.pairs)
      });
    }
  });

  return cachedCharPinyinMap;
}

function getWordSegmentationDict() {
  if (cachedWordDict) return cachedWordDict;
  cachedWordDict = new Set();

  if (typeof VOCAB_DATA !== 'undefined') {
    VOCAB_DATA.forEach(v => {
      const clean = (v.traditional || '').replace(/（.*?）|\(.*?\)/g, '').replace(/[^\u4e00-\u9fff]/g, '');
      if (clean.length >= 2 && clean.length <= 4) {
        cachedWordDict.add(clean);
      }
    });
  }

  GRAMMAR_TARGET_KEYWORDS.forEach(kw => {
    if (kw.length >= 2 && kw.length <= 4) {
      cachedWordDict.add(kw);
    }
  });

  [
    '先生', '小姐', '老師', '學生', '朋友', '同學', '爸爸', '媽媽', '哥哥', '姊姊', '弟弟', '妹妹',
    '臺灣', '台灣', '美國', '中國', '日本', '法國', '英國', '德國', '師大', '台北', '臺北',
    '咖啡', '烏龍茶', '珍珠奶茶', '什麼', '怎麼', '哪裡', '哪兒', '這裡', '那裡', '時候',
    '今天', '明天', '昨天', '今年', '明年', '去年', '現在', '以前', '以後', '早上', '中午', '下午', '晚上',
    '因為', '所以', '可是', '但是', '如果', '雖然', '而且', '或者', '還是', '就是', '已經', '正在',
    '非常', '特別', '比較', '一點', '一下', '一起', '大家', '自己', '別人', '東西', '地方', '問題',
    '喜歡', '覺得', '知道', '認識', '以為', '希望', '打算', '決定', '準備', '開始', '結束', '忘記',
    '要不要', '是不是', '有沒有', '好不好', '對不對', '行不行', '可不可以', '能不能', '會不會', '喜不喜歡'
  ].forEach(w => cachedWordDict.add(w));

  return cachedWordDict;
}

// Split a continuous lowercase pinyin string (no spaces/numbers) into Mandarin syllables via DP
function splitConcatenatedPinyin(str) {
  if (!str) return [];
  const n = str.length;
  // dp[i] = { count, unknownChars, parts } for prefix str[0..i]
  const dp = new Array(n + 1).fill(null);
  dp[0] = { count: 0, unknownChars: 0, parts: [] };

  for (let i = 0; i < n; i++) {
    if (!dp[i]) continue;
    let matchedAny = false;
    const maxLen = Math.min(6, n - i);
    for (let len = maxLen; len >= 1; len--) {
      const sub = str.slice(i, i + len);
      if (MANDARIN_SYLLABLES.has(sub)) {
        matchedAny = true;
        const cand = {
          count: dp[i].count + 1,
          unknownChars: dp[i].unknownChars,
          parts: [...dp[i].parts, sub]
        };
        const cur = dp[i + len];
        if (
          !cur ||
          cand.unknownChars < cur.unknownChars ||
          (cand.unknownChars === cur.unknownChars && cand.count < cur.count)
        ) {
          dp[i + len] = cand;
        }
      }
    }
    // Fallback: advance 1 unknown char so parser never fails completely
    if (!matchedAny || !dp[i + 1]) {
      const fallback = {
        count: dp[i].count + 1,
        unknownChars: dp[i].unknownChars + 1,
        parts: [...dp[i].parts, str[i]]
      };
      const cur = dp[i + 1];
      if (!cur || fallback.unknownChars < cur.unknownChars) {
        dp[i + 1] = fallback;
      }
    }
  }

  return dp[n] ? dp[n].parts : [str];
}

// Parse user input containing Hanzi, Pinyin (spaced or unspaced, tone marks or tone numbers), or mixed
function parseMixedChineseInput(inputStr) {
  const tokens = [];
  if (!inputStr) return tokens;

  const charMap = getCharToPinyinMap();
  let i = 0;
  const len = inputStr.length;

  while (i < len) {
    const ch = inputStr[i];

    // Skip whitespace & punctuation
    if (SB_PUNCT_REGEX.test(ch)) {
      i++;
      continue;
    }

    // CJK Hanzi character
    if (/[\u4e00-\u9fff]/.test(ch)) {
      const info = charMap.get(ch);
      tokens.push({
        type: 'hanzi',
        char: ch,
        bases: info ? info.bases : new Set(),
        pairs: info ? info.pairs : new Set()
      });
      i++;
      continue;
    }

    // Latin / tone-marked Pinyin / digits chunk
    if (/[a-zA-Z0-9āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüÜ]/.test(ch)) {
      let chunk = '';
      while (i < len && /[a-zA-Z0-9āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüÜ']/.test(inputStr[i])) {
        chunk += inputStr[i];
        i++;
      }

      // Split on apostrophes and after tone digits (e.g. "wo3yao4" -> ["wo3", "yao4"])
      const subChunks = chunk
        .split("'")
        .flatMap(part => part.match(/[a-zA-ZāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüÜ]+[1-5]?/g) || []);

      subChunks.forEach(sc => {
        const digitMatch = sc.match(/([1-5])$/);
        const explicitDigitTone = digitMatch ? parseInt(digitMatch[1], 10) : null;
        const textOnly = digitMatch ? sc.slice(0, -1) : sc;

        // Check if textOnly contains tone marks (could be concatenated like "kāfēi")
        let normalized = '';
        const tonePositions = [];
        for (let k = 0; k < textOnly.length; k++) {
          const c = textOnly[k].toLowerCase();
          if (TONE_MARK_MAP[c]) {
            normalized += TONE_MARK_MAP[c][0];
            if (TONE_MARK_MAP[c][1] > 0) {
              tonePositions.push({ idx: normalized.length - 1, tone: TONE_MARK_MAP[c][1] });
            }
          } else if (c >= 'a' && c <= 'z') {
            normalized += c;
          }
        }

        if (!normalized) return;
        normalized = normalized.replace(/([ln])v/g, '$1u');

        // Keep uppercase acronyms/loanwords like KTV intact as single token if all letters match
        const isLoanword = /^[A-Z]{2,}$/.test(textOnly);
        const syllables = isLoanword ? [normalized] : splitConcatenatedPinyin(normalized);
        let cursor = 0;
        syllables.forEach((syl, sIdx) => {
          const start = cursor;
          const end = cursor + syl.length;
          cursor = end;

          let tone = null;
          const markInSyl = tonePositions.find(tp => tp.idx >= start && tp.idx < end);
          if (markInSyl) {
            tone = markInSyl.tone;
          } else if (explicitDigitTone !== null && sIdx === syllables.length - 1) {
            tone = explicitDigitTone;
          }

          tokens.push({
            type: 'pinyin',
            base: syl,
            tone
          });
        });
      });
      continue;
    }

    i++;
  }

  return tokens;
}

function getAllowedTonesForTarget(targetUnit) {
  const allowed = new Set([targetUnit.tone]);
  // Tone sandhi leniency for 不 (bù/bú) and 一 (yī/yí/yì)
  if (targetUnit.char === '不') {
    allowed.add(4);
    allowed.add(2);
  } else if (targetUnit.char === '一') {
    allowed.add(1);
    allowed.add(2);
    allowed.add(4);
  }
  return allowed;
}

// Compare a single user token against a target char unit -> 'match' | 'tone_mismatch' | 'miss'
function compareTokenWithTarget(userToken, targetUnit, toneMode) {
  if (!userToken || !targetUnit) return 'miss';

  if (userToken.type === 'hanzi') {
    if (userToken.char === targetUnit.char) return 'match';
    // Accept homophones / simplified variants if their pronunciation matches
    if (userToken.bases && userToken.bases.has(targetUnit.base)) {
      if (toneMode === 'lenient') return 'match';
      const allowed = getAllowedTonesForTarget(targetUnit);
      for (const t of allowed) {
        if (userToken.pairs.has(`${targetUnit.base}${t}`)) return 'match';
      }
      return 'tone_mismatch';
    }
    return 'miss';
  }

  if (userToken.type === 'pinyin') {
    if (userToken.base !== targetUnit.base) return 'miss';
    if (toneMode === 'lenient') return 'match';

    // Strict tone check
    const allowed = getAllowedTonesForTarget(targetUnit);
    if (targetUnit.tone === 5 && (userToken.tone === null || userToken.tone === 5)) {
      return 'match';
    }
    if (userToken.tone !== null && allowed.has(userToken.tone)) {
      return 'match';
    }
    return 'tone_mismatch';
  }

  return 'miss';
}

// Grade user input against a Sentence Builder question using LCS alignment
function gradeSentenceBuilderAnswer(userInput, currentItem, toneMode = 'lenient') {
  const targetUnits = [];
  const charDetails = currentItem.charDetails || [];

  charDetails.forEach((cd, origIdx) => {
    if (!cd.char || SB_PUNCT_REGEX.test(cd.char) || !cd.pinyin) return;
    // If charDetails contains an ASCII loanword like "KTV" as a single charDetail or individual letters
    const { base, tone } = extractPinyinTone(cd.pinyin);
    if (!base) return;
    targetUnits.push({
      origIdx,
      char: cd.char,
      rawPinyin: cd.pinyin,
      base,
      tone
    });
  });

  const userTokens = parseMixedChineseInput(userInput);
  const m = userTokens.length;
  const n = targetUnits.length;

  // LCS DP where 'match' = 2 pts, 'tone_mismatch' = 1 pt
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      const cmp = compareTokenWithTarget(userTokens[i], targetUnits[j], toneMode);
      const diagScore = cmp === 'match' ? 2 : (cmp === 'tone_mismatch' ? 1 : 0);
      if (diagScore > 0) {
        dp[i][j] = Math.max(diagScore + dp[i + 1][j + 1], dp[i + 1][j], dp[i][j + 1]);
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  // Backtrack to assign status per target unit
  const targetStatuses = new Array(n).fill('miss');
  let i = 0;
  let j = 0;
  let matchedCount = 0;
  let toneMismatchCount = 0;

  while (i < m && j < n) {
    const cmp = compareTokenWithTarget(userTokens[i], targetUnits[j], toneMode);
    const diagScore = cmp === 'match' ? 2 : (cmp === 'tone_mismatch' ? 1 : 0);
    if (diagScore > 0 && dp[i][j] === diagScore + dp[i + 1][j + 1]) {
      targetStatuses[j] = cmp;
      if (cmp === 'match') matchedCount++;
      else if (cmp === 'tone_mismatch') toneMismatchCount++;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i++;
    } else {
      j++;
    }
  }

  // Map statuses back to original charDetails indices
  const diffStatuses = {};
  targetUnits.forEach((tu, idx) => {
    diffStatuses[tu.origIdx] = targetStatuses[idx];
  });

  const hasExtraTokens = m > n;
  const isCorrect = n > 0 && matchedCount === n && !hasExtraTokens;

  return {
    isCorrect,
    matchedCount,
    toneMismatchCount,
    totalCount: n,
    hasExtraTokens,
    diffStatuses
  };
}

// Segment sentence into natural word tiles using textbook vocabulary dictionary
function segmentSentenceIntoTiles(charDetails) {
  const dict = getWordSegmentationDict();
  const nonPunct = (charDetails || []).filter(cd => cd.char && !SB_PUNCT_REGEX.test(cd.char) && cd.pinyin);
  const tiles = [];
  let idx = 0;
  let tileId = 0;

  while (idx < nonPunct.length) {
    let matchedLen = 1;
    const maxTry = Math.min(4, nonPunct.length - idx);
    for (let len = maxTry; len >= 2; len--) {
      const candidate = nonPunct.slice(idx, idx + len).map(c => c.char).join('');
      if (dict.has(candidate)) {
        matchedLen = len;
        break;
      }
    }
    const slice = nonPunct.slice(idx, idx + matchedLen);
    tiles.push({
      id: `tile_${tileId++}`,
      hanzi: slice.map(c => c.char).join(''),
      pinyin: slice.map(c => c.pinyin).join(' ')
    });
    idx += matchedLen;
  }

  return tiles;
}

function createSentenceBuilderQuestion(grammarPoint, sentence, sentencePinyin = '', charDetails = [], sentenceTranslation = '') {
  return {
    isSentenceBuilder: true,
    id: `sb_${grammarPoint.id}_${Math.random()}`,
    book: grammarPoint.book,
    chapter: grammarPoint.chapter,
    grammarPoint: grammarPoint.pointZh,
    pinyin: grammarPoint.pinyin,
    english: grammarPoint.english,
    explanation: grammarPoint.explanation,
    fullSentence: sentence,
    sentencePinyin: sentencePinyin,
    sentenceTranslation: sentenceTranslation,
    charDetails: charDetails || []
  };
}

function syncSentenceBuilderSetupUI() {
  if (elements.sbSetupOptions) {
    elements.sbSetupOptions.style.display = state.mode === 'sentence_builder' ? 'grid' : 'none';
  }
  if (elements.sbInputStyleChips) {
    elements.sbInputStyleChips.forEach(c => {
      c.classList.toggle('active', c.dataset.sbStyle === state.sbInputStyle);
    });
  }
  if (elements.sbToneModeChips) {
    elements.sbToneModeChips.forEach(c => {
      c.classList.toggle('active', c.dataset.sbTone === state.sbToneMode);
    });
  }
  if (elements.sbToneCheckGroup) {
    elements.sbToneCheckGroup.style.opacity = state.sbInputStyle === 'type' ? '1' : '0.45';
    elements.sbToneCheckGroup.style.pointerEvents = state.sbInputStyle === 'type' ? 'auto' : 'none';
  }
  if (elements.sbMiniToggles) {
    elements.sbMiniToggles.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.sbStyle === state.sbInputStyle);
    });
  }
}

function loadSentenceBuilderQuestion(currentItem) {
  elements.sentenceBuilderContainer.style.display = 'flex';
  elements.sbBookLessonTag.textContent = `BOOK ${currentItem.book} • LESSON ${currentItem.chapter}`;
  elements.sbEnglishPrompt.textContent = currentItem.sentenceTranslation || currentItem.english;

  state.sbHintLevel = 0;
  state.sbRevealedCount = 0;
  state.sbTiles = segmentSentenceIntoTiles(currentItem.charDetails);
  state.sbShuffledTiles = shuffleArray(state.sbTiles);
  state.sbSelectedTileIds = [];

  elements.sbHintBox.style.display = 'none';
  elements.sbHintBox.innerHTML = '';
  elements.sbResultReveal.style.display = 'none';
  elements.sbRevealSentence.innerHTML = '';
  elements.sbUserEcho.innerHTML = '';
  if (elements.sbInlineModeToggle) {
    elements.sbInlineModeToggle.style.display = '';
  }

  elements.sbControlsRow.style.display = 'flex';
  elements.sbHintBtn.disabled = false;
  elements.sbRevealBtn.disabled = false;
  elements.sbCheckBtn.disabled = false;

  if (elements.sbTextInput) {
    elements.sbTextInput.value = '';
    elements.sbTextInput.disabled = false;
    elements.sbTextInput.classList.remove('input-correct', 'input-wrong');
  }

  const trayWrap = elements.sbTileTray ? elements.sbTileTray.closest('.sb-tile-tray-wrap') : null;
  if (trayWrap) trayWrap.classList.remove('tray-correct', 'tray-wrong');

  syncSentenceBuilderSetupUI();
  renderSentenceBuilderInputArea(currentItem);
}

function renderSentenceBuilderInputArea(currentItem) {
  if (state.sbInputStyle === 'tiles') {
    elements.sbTypeArea.style.display = 'none';
    elements.sbTilesArea.style.display = 'flex';
    renderSentenceBuilderTiles();
  } else {
    elements.sbTilesArea.style.display = 'none';
    elements.sbTypeArea.style.display = 'flex';
    if (elements.sbInputSubhint) {
      elements.sbInputSubhint.textContent = state.sbToneMode === 'strict'
        ? 'Strict tones ON — include tone numbers (e.g. wo3 yao4 he1 ka1 fei1) or Hanzi.'
        : 'Accepts Traditional Hanzi, Pinyin (with or without spaces), or mixed!';
    }
    setTimeout(() => {
      if (elements.sbTextInput && !state.isAnswerLocked) {
        elements.sbTextInput.focus();
      }
    }, 40);
  }
}

function renderSentenceBuilderTiles() {
  if (!elements.sbTileTray || !elements.sbTileBank) return;

  const selectedSet = new Set(state.sbSelectedTileIds);
  const tileById = new Map(state.sbTiles.map(t => [t.id, t]));
  const showInlinePinyin = state.pinyinSetting === 'always';
  const showTooltipPinyin = state.pinyinSetting === 'on-hover' && !state.isAnswerLocked;

  // Render Tray (placed tiles support click-to-remove AND drag-to-reorder)
  elements.sbTileTray.innerHTML = '';
  if (state.sbSelectedTileIds.length === 0) {
    elements.sbTileTray.innerHTML = state.isAnswerLocked
      ? '<span class="sb-tray-placeholder">No tiles placed</span>'
      : '<span class="sb-tray-placeholder">Tap word tiles below to build the Chinese sentence...</span>';
    if (elements.sbTileClearBtn) elements.sbTileClearBtn.style.display = 'none';
  } else {
    if (elements.sbTileClearBtn) elements.sbTileClearBtn.style.display = state.isAnswerLocked ? 'none' : 'inline-flex';
    let draggedTileId = null;

    const reorderSelectedTiles = (fromId, toId, insertAfter = false) => {
      if (!fromId || !toId || fromId === toId) return;
      const ids = [...state.sbSelectedTileIds];
      const fromIdx = ids.indexOf(fromId);
      if (fromIdx === -1) return;
      ids.splice(fromIdx, 1);
      let toIdx = ids.indexOf(toId);
      if (toIdx === -1) return;
      if (insertAfter) toIdx += 1;
      ids.splice(toIdx, 0, fromId);
      state.sbSelectedTileIds = ids;
      renderSentenceBuilderTiles();
    };

    const clearDropIndicators = () => {
      elements.sbTileTray.querySelectorAll('.sb-tile.placed').forEach(el => {
        el.classList.remove('drag-over-before', 'drag-over-after', 'dragging');
      });
    };

    state.sbSelectedTileIds.forEach(tid => {
      const tile = tileById.get(tid);
      if (!tile) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `sb-tile placed${showTooltipPinyin ? ' has-pinyin-tooltip' : ''}`;
      btn.disabled = state.isAnswerLocked;
      btn.dataset.tileId = tid;
      if (!state.isAnswerLocked) btn.draggable = true;
      if (showTooltipPinyin) btn.dataset.pinyinTooltip = tile.pinyin;
      btn.innerHTML = `
        <span class="sb-tile-hanzi">${escapeHtml(tile.hanzi)}</span>
        ${showInlinePinyin ? `<span class="sb-tile-pinyin">${escapeHtml(tile.pinyin)}</span>` : ''}
      `;

      let didTouchDrag = false;

      btn.addEventListener('click', () => {
        if (state.isAnswerLocked || didTouchDrag) {
          didTouchDrag = false;
          return;
        }
        state.sbSelectedTileIds = state.sbSelectedTileIds.filter(id => id !== tid);
        renderSentenceBuilderTiles();
      });

      if (!state.isAnswerLocked) {
        // Desktop HTML5 Drag & Drop
        btn.addEventListener('dragstart', (e) => {
          draggedTileId = tid;
          btn.classList.add('dragging');
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', tid);
          }
        });

        btn.addEventListener('dragover', (e) => {
          if (!draggedTileId || draggedTileId === tid) return;
          e.preventDefault();
          if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
          const rect = btn.getBoundingClientRect();
          const isAfter = e.clientX > rect.left + rect.width / 2;
          btn.classList.toggle('drag-over-before', !isAfter);
          btn.classList.toggle('drag-over-after', isAfter);
        });

        btn.addEventListener('dragleave', () => {
          btn.classList.remove('drag-over-before', 'drag-over-after');
        });

        btn.addEventListener('drop', (e) => {
          e.preventDefault();
          const fromId = draggedTileId || (e.dataTransfer && e.dataTransfer.getData('text/plain'));
          const rect = btn.getBoundingClientRect();
          const isAfter = e.clientX > rect.left + rect.width / 2;
          clearDropIndicators();
          draggedTileId = null;
          reorderSelectedTiles(fromId, tid, isAfter);
        });

        btn.addEventListener('dragend', () => {
          clearDropIndicators();
          draggedTileId = null;
        });

        // Mobile Touch Drag Reorder
        let touchStartX = 0;
        let touchStartY = 0;
        let touchTargetId = null;
        let touchInsertAfter = false;

        btn.addEventListener('touchstart', (e) => {
          if (e.touches.length !== 1) return;
          touchStartX = e.touches[0].clientX;
          touchStartY = e.touches[0].clientY;
          didTouchDrag = false;
          touchTargetId = null;
        }, { passive: true });

        btn.addEventListener('touchmove', (e) => {
          if (e.touches.length !== 1) return;
          const t = e.touches[0];
          const dx = Math.abs(t.clientX - touchStartX);
          const dy = Math.abs(t.clientY - touchStartY);
          if (!didTouchDrag && (dx > 8 || dy > 8)) {
            didTouchDrag = true;
            btn.classList.add('dragging');
          }
          if (!didTouchDrag) return;
          e.preventDefault();

          clearDropIndicators();
          btn.classList.add('dragging');
          const elUnder = document.elementFromPoint(t.clientX, t.clientY);
          const targetTile = elUnder ? elUnder.closest('.sb-tile.placed') : null;
          if (targetTile && targetTile.dataset.tileId && targetTile.dataset.tileId !== tid) {
            const rect = targetTile.getBoundingClientRect();
            touchTargetId = targetTile.dataset.tileId;
            touchInsertAfter = t.clientX > rect.left + rect.width / 2;
            targetTile.classList.toggle('drag-over-before', !touchInsertAfter);
            targetTile.classList.toggle('drag-over-after', touchInsertAfter);
          } else {
            touchTargetId = null;
          }
        }, { passive: false });

        btn.addEventListener('touchend', () => {
          if (didTouchDrag) {
            const targetId = touchTargetId;
            const insertAfter = touchInsertAfter;
            clearDropIndicators();
            if (targetId) {
              reorderSelectedTiles(tid, targetId, insertAfter);
            }
          }
        });
      }

      elements.sbTileTray.appendChild(btn);
    });
  }

  // Render Bank
  elements.sbTileBank.innerHTML = '';
  (state.sbShuffledTiles || []).forEach(tile => {
    const isUsed = selectedSet.has(tile.id);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `sb-tile${isUsed ? ' used' : ''}${showTooltipPinyin && !isUsed ? ' has-pinyin-tooltip' : ''}`;
    btn.disabled = state.isAnswerLocked || isUsed;
    if (showTooltipPinyin && !isUsed) btn.dataset.pinyinTooltip = tile.pinyin;
    btn.innerHTML = `
      <span class="sb-tile-hanzi">${escapeHtml(tile.hanzi)}</span>
      ${showInlinePinyin ? `<span class="sb-tile-pinyin">${escapeHtml(tile.pinyin)}</span>` : ''}
    `;
    btn.addEventListener('click', () => {
      if (state.isAnswerLocked || isUsed) return;
      state.sbSelectedTileIds.push(tile.id);
      renderSentenceBuilderTiles();
    });
    elements.sbTileBank.appendChild(btn);
  });
}

function triggerSentenceBuilderHint(currentItem) {
  if (state.isAnswerLocked) return;
  state.sbHintLevel++;

  const nonPunct = (currentItem.charDetails || []).filter(cd => cd.char && !SB_PUNCT_REGEX.test(cd.char) && cd.pinyin);

  if (state.sbInputStyle === 'tiles' && state.sbHintLevel >= 2) {
    // Auto-place the next correct tile
    const correctOrderIds = state.sbTiles.map(t => t.id);
    // Keep only the valid prefix of already-selected tiles
    let validPrefixLen = 0;
    while (
      validPrefixLen < state.sbSelectedTileIds.length &&
      validPrefixLen < correctOrderIds.length &&
      state.sbSelectedTileIds[validPrefixLen] === correctOrderIds[validPrefixLen]
    ) {
      validPrefixLen++;
    }
    state.sbSelectedTileIds = state.sbSelectedTileIds.slice(0, validPrefixLen);
    if (validPrefixLen < correctOrderIds.length) {
      state.sbSelectedTileIds.push(correctOrderIds[validPrefixLen]);
    }
    renderSentenceBuilderTiles();
  }

  if (state.sbHintLevel >= 3 && state.sbInputStyle === 'type') {
    state.sbRevealedCount = Math.min(nonPunct.length, state.sbRevealedCount + 2);
  }

  const lines = [];
  // Step 1: Grammar Pattern
  lines.push(`
    <div class="sb-hint-line">
      <span class="sb-hint-tag">Pattern</span>
      <span><strong>${escapeHtml(currentItem.grammarPoint)}</strong> — ${escapeHtml(currentItem.english)}</span>
    </div>
  `);

  // Step 2: Syllable initials skeleton (in Type mode)
  if (state.sbInputStyle === 'type' && state.sbHintLevel >= 2 && nonPunct.length > 0) {
    const skeleton = nonPunct.map((cd, idx) => {
      if (idx < state.sbRevealedCount) {
        return `<span class="sb-hint-revealed">${escapeHtml(cd.char)}(${escapeHtml(cd.pinyin)})</span>`;
      }
      const { base } = extractPinyinTone(cd.pinyin);
      const first = base ? base[0] : '?';
      return `${escapeHtml(first)}___`;
    }).join(' ');
    lines.push(`
      <div class="sb-hint-line">
        <span class="sb-hint-tag">Pinyin</span>
        <span class="sb-hint-skeleton">${skeleton}</span>
      </div>
    `);
  }

  elements.sbHintBox.innerHTML = lines.join('');
  elements.sbHintBox.style.display = 'flex';
}

function renderSentenceBuilderDiffGrid(charDetails, diffStatuses) {
  if (!charDetails || charDetails.length === 0) return '';
  let html = '<div class="sentence-char-group">';
  charDetails.forEach((item, idx) => {
    const isPunct = !item.pinyin || SB_PUNCT_REGEX.test(item.char);
    let extraClass = isPunct ? ' char-punct' : '';
    if (diffStatuses && !isPunct) {
      const st = diffStatuses[idx];
      if (st === 'match') extraClass += ' sb-char-match';
      else if (st === 'tone_mismatch') extraClass += ' sb-char-tone';
      else if (st === 'miss') extraClass += ' sb-char-miss';
    }
    html += `
      <div class="char-unit${extraClass}">
        <span class="char-hanzi">${escapeHtml(item.char)}</span>
        ${item.pinyin ? `<span class="char-pinyin">${escapeHtml(item.pinyin)}</span>` : ''}
      </div>
    `;
  });
  html += '</div>';
  return html;
}

function submitSentenceBuilderAnswer(currentItem, isReveal = false) {
  if (state.isAnswerLocked) return;

  let userAnswer = '';
  if (!isReveal) {
    if (state.sbInputStyle === 'tiles') {
      const tileById = new Map(state.sbTiles.map(t => [t.id, t]));
      userAnswer = state.sbSelectedTileIds.map(id => (tileById.get(id) ? tileById.get(id).hanzi : '')).join('');
    } else {
      userAnswer = (elements.sbTextInput ? elements.sbTextInput.value : '').trim();
    }

    if (!userAnswer) {
      if (state.sbInputStyle === 'type' && elements.sbTextInput) {
        elements.sbTextInput.focus();
      }
      return;
    }
  }

  stopSentenceBuilderVoice();
  state.isAnswerLocked = true;
  const timeSpentMs = performance.now() - state.questionStartTime;

  const grade = isReveal
    ? { isCorrect: false, matchedCount: 0, toneMismatchCount: 0, totalCount: 0, hasExtraTokens: false, diffStatuses: null }
    : gradeSentenceBuilderAnswer(userAnswer, currentItem, state.sbInputStyle === 'tiles' ? 'lenient' : state.sbToneMode);

  const isCorrect = grade.isCorrect;

  if (state.soundEnabled && currentItem.fullSentence) {
    ttsEngine.speak(currentItem.fullSentence);
  }

  if (isCorrect) {
    state.correctCount++;
    state.streak++;
    if (state.streak > state.maxStreak) state.maxStreak = state.streak;
    soundEngine.playCorrect();
  } else {
    state.wrongCount++;
    state.streak = 0;
    soundEngine.playWrong();
  }

  elements.hudStreak.textContent = state.streak;

  // Lock inputs & highlight
  if (elements.sbTextInput) {
    elements.sbTextInput.disabled = true;
    elements.sbTextInput.classList.add(isCorrect ? 'input-correct' : 'input-wrong');
  }
  const trayWrap = elements.sbTileTray ? elements.sbTileTray.closest('.sb-tile-tray-wrap') : null;
  if (isReveal) {
    if (elements.sbTilesArea) elements.sbTilesArea.style.display = 'none';
    if (elements.sbTypeArea) elements.sbTypeArea.style.display = 'none';
  } else {
    if (trayWrap && state.sbInputStyle === 'tiles') {
      trayWrap.classList.add(isCorrect ? 'tray-correct' : 'tray-wrong');
    }
    if (state.sbInputStyle === 'tiles') {
      renderSentenceBuilderTiles();
    }
  }
  elements.sbControlsRow.style.display = 'none';
  if (elements.sbInlineModeToggle) {
    elements.sbInlineModeToggle.style.display = 'none';
  }

  // Show character-by-character diff & full reveal
  elements.sbRevealSentence.innerHTML = renderSentenceBuilderDiffGrid(currentItem.charDetails, grade.diffStatuses);
  if (isReveal) {
    elements.sbUserEcho.innerHTML = '<em>Answer revealed</em>';
  } else {
    const scoreSummary = !isCorrect && grade.totalCount > 0
      ? ` (${grade.matchedCount}/${grade.totalCount} matched${grade.toneMismatchCount > 0 ? `, ${grade.toneMismatchCount} tone diff` : ''})`
      : '';
    elements.sbUserEcho.innerHTML = `You answered: <strong>${escapeHtml(userAnswer)}</strong>${escapeHtml(scoreSummary)}`;
  }
  elements.sbResultReveal.style.display = 'flex';

  const resultRecord = {
    item: currentItem,
    isGrammar: true,
    promptType: 'sentence_builder',
    userChoice: userAnswer,
    isCorrect,
    timeSpentMs,
    diffStatuses: grade.diffStatuses,
    overridden: false
  };
  state.results.push(resultRecord);

  // Feedback banner
  elements.feedbackBanner.className = `feedback-banner-compact active ${isCorrect ? 'correct' : 'wrong'}`;
  elements.feedbackIcon.textContent = isCorrect ? '✅' : '❌';
  elements.feedbackTitle.textContent = isCorrect
    ? 'Nice! Exact Match'
    : (isReveal ? 'Answer Revealed' : (grade.toneMismatchCount > 0 && grade.matchedCount + grade.toneMismatchCount === grade.totalCount ? 'Right words, check tones!' : 'Not quite — compare above'));

  const overrideBtnHtml = (!isCorrect && !isReveal)
    ? `<div><button type="button" id="sbOverrideCorrectBtn" class="sb-override-btn">✓ My phrasing is also valid — Mark Correct</button></div>`
    : '';

  elements.feedbackDetails.innerHTML = `
    <div class="feedback-grammar-rule"><strong>${escapeHtml(currentItem.grammarPoint)}</strong> (${escapeHtml(currentItem.pinyin)}) — ${escapeHtml(currentItem.explanation)}</div>
    ${overrideBtnHtml}
  `;

  const overrideBtn = document.getElementById('sbOverrideCorrectBtn');
  if (overrideBtn) {
    overrideBtn.addEventListener('click', () => {
      if (resultRecord.isCorrect) return;
      resultRecord.isCorrect = true;
      resultRecord.overridden = true;
      state.wrongCount = Math.max(0, state.wrongCount - 1);
      state.correctCount++;
      state.streak++;
      if (state.streak > state.maxStreak) state.maxStreak = state.streak;
      elements.hudStreak.textContent = state.streak;
      soundEngine.playCorrect();

      elements.feedbackBanner.className = 'feedback-banner-compact active correct';
      elements.feedbackIcon.textContent = '✅';
      elements.feedbackTitle.textContent = 'Marked as Correct';
      overrideBtn.remove();
    });
  }
}

// Web Speech API (Mandarin Voice Input)
function initSpeechRecognition() {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec || !elements.sbMicBtn) return;

  elements.sbMicBtn.style.display = 'flex';
  const rec = new SpeechRec();
  rec.lang = 'zh-TW';
  rec.interimResults = true;
  rec.continuous = false;

  rec.onstart = () => {
    state.sbIsListening = true;
    elements.sbMicBtn.classList.add('listening');
    elements.sbMicBtn.title = 'Listening... Click to stop';
  };

  rec.onresult = (event) => {
    let transcript = '';
    for (let i = 0; i < event.results.length; i++) {
      transcript += event.results[i][0].transcript;
    }
    if (elements.sbTextInput && !state.isAnswerLocked) {
      elements.sbTextInput.value = transcript;
    }
  };

  rec.onerror = (e) => {
    console.warn('Speech recognition error:', e.error);
    state.sbIsListening = false;
    elements.sbMicBtn.classList.remove('listening');
    elements.sbMicBtn.title = 'Speak in Mandarin (zh-TW)';
  };

  rec.onend = () => {
    state.sbIsListening = false;
    elements.sbMicBtn.classList.remove('listening');
    elements.sbMicBtn.title = 'Speak in Mandarin (zh-TW)';
  };

  state.sbSpeechRecognition = rec;
}

function toggleSentenceBuilderVoice() {
  if (!state.sbSpeechRecognition || state.isAnswerLocked) return;
  if (state.sbIsListening) {
    stopSentenceBuilderVoice();
  } else {
    try {
      state.sbSpeechRecognition.start();
    } catch (e) {
      console.warn('Could not start speech recognition:', e);
    }
  }
}

function stopSentenceBuilderVoice() {
  if (state.sbSpeechRecognition && state.sbIsListening) {
    try {
      state.sbSpeechRecognition.stop();
    } catch (e) {}
  }
  state.sbIsListening = false;
  if (elements.sbMicBtn) {
    elements.sbMicBtn.classList.remove('listening');
  }
}
