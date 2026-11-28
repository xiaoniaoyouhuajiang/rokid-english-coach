import { asrHints, compareWords, dueCards, formatWait, gradeCard, maskPassage, nextDueCard, pagesOf, saveCard } from './learning.js';
import { EXAMPLES, normalizePassage, PASSAGES, personalPassage, pickTopic, SAMPLE_COACH, SAMPLE_WORDS, SAMPLE_WORDS_FOLLOWUP } from './materials.js';
import { askCoach } from './model.js';
import { recordVoice, speakEnglish } from './voice.js';

const STORAGE_KEY = 'english-coach.v1.cards';
const PASSAGES_KEY = 'english-coach.v1.passages';
const MODES = {
  coach: { title: 'Coach chat', intro: 'Tell me what you see or what you did. I’ll help you say it naturally.' },
  expand: { title: 'Expand + recite', intro: 'Say a sentence to turn it into a short passage and learn it in stages.' },
  words: { title: 'Word brainstorm', intro: 'Say a Chinese expression to explore its English meanings and uses.' },
};
const HOME = [
  ['coach', '01  Coach chat'], ['expand', '02  Expand + recite'],
  ['words', '03  Word brainstorm'], ['review', '04  Vocab review'],
  ['topic', '05  Topic inspiration'], ['library', '06  Passage library'],
];

function readList(key, fallback) {
  try {
    const stored = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(stored)) return stored;
  } catch (_) {}
  return fallback;
}

function writeList(key, items) {
  try {
    localStorage.setItem(key, JSON.stringify(items));
    return true;
  } catch (_) {
    return false;
  }
}

export default {
  data: { title: '', kicker: '', body: '', displayLines: [], compact: false, status: '', rows: [], typing: false, draft: '', placeholder: '' },

  onLoad() {
    this.cards = readList(STORAGE_KEY, saveCard(saveCard([], SAMPLE_COACH), SAMPLE_WORDS));
    this.personalPassages = readList(PASSAGES_KEY, []);
    this.topicPart = 0;
    this.libraryIndex = 0;
    this.goHome();
  },

  onHide() {
    this.cancelJobs();
    if (['listen', 'busy'].includes(this.screen)) this.inputScreen('Interrupted. You can try again.');
  },

  onUnload() {
    this.cancelJobs();
  },

  cancelJobs() {
    if (this.voice) this.voice.close();
    if (this.model) this.model.close();
    this.voice = null;
    this.model = null;
  },

  show(screen, title, kicker, body, actions, options = {}) {
    this.screen = screen;
    this.actions = actions.map(([id, label]) => ({ id, label }));
    this.selected = options.selected || 0;
    this.draft = options.draft || '';
    const rows = this.actionRows();
    const compact = body.length > 130 || pagesOf(body, 38).length > 5;
    const displayLines = pagesOf(body, compact ? 43 : 38).map((text, id) => ({ text, id }));
    this.setData({
      title, kicker, body, displayLines, compact,
      rows, status: options.status || '',
      typing: Boolean(options.typing), draft: this.draft,
      placeholder: options.placeholder || 'Type what you said…',
    });
  },

  actionRows() {
    const rows = [];
    for (let i = 0; i < this.actions.length; i += 2) {
      rows.push({
        id: i,
        items: this.actions.slice(i, i + 2).map((action, j) => ({ ...action, active: i + j === this.selected })),
      });
    }
    return rows;
  },

  onKeyUp(event) {
    if (event.code === 'Backspace' && !this.data.typing) {
      if (this.screen === 'home') return;
      event.preventDefault();
      this.back();
    } else if (event.code === 'ArrowDown' || event.code === 'ArrowUp') {
      if (!this.actions.length) return;
      event.preventDefault();
      const delta = event.code === 'ArrowDown' ? 1 : -1;
      this.selected = (this.selected + delta + this.actions.length) % this.actions.length;
      this.setData({ rows: this.actionRows() });
    } else if (event.code === 'Enter') {
      if (!this.actions.length) return;
      event.preventDefault();
      this.act(this.actions[this.selected].id);
    }
  },

  onAction(event) {
    const id = event.currentTarget.dataset.action;
    if (this.actions.some((action) => action.id === id)) this.act(id);
  },

  setDraft(event) {
    this.draft = event.detail.value;
  },

  back() {
    this.cancelJobs();
    if (this.screen === 'addPassage') this.libraryScreen();
    else if (this.screen === 'listen' || this.screen === 'type') this.inputScreen();
    else if (this.screen === 'busy') {
      if (this.transcript) this.confirm();
      else this.inputScreen();
    } else if (this.screen === 'confirm') {
      this.transcript = '';
      this.inputScreen();
    } else if (this.screen === 'reply') {
      if (this.replyPage > 0) {
        this.replyPage--;
        this.showReply();
      } else {
        this.inputScreen();
      }
    } else if (this.screen === 'feedback') this.practiceScreen();
    else if (this.screen === 'practice' && this.practice.returnTo === 'input' && this.practice.level > 0) {
      this.practice.resumeLevel = this.practice.level;
      this.practice.level = 0;
      this.practiceScreen();
    } else if (this.screen === 'practice') this.finishPractice();
    else if (this.screen === 'review' && this.reviewDetail) {
      this.reviewDetail = 0;
      this.reviewScreen(true);
    } else this.goHome();
  },

  goHome() {
    this.cancelJobs();
    this.mode = '';
    this.previous = null;
    this.reply = null;
    this.source = '';
    this.topic = null;
    this.practice = null;
    this.transcript = '';
    this.reviewCard = null;
    this.reviewEarly = null;
    this.reviewDetail = 0;
    this.show('home', 'English Coach', 'VOICE WORKSHOP  /  01', 'A little English, every day.', HOME, {
      status: 'SWIPE to select  ·  TAP to open',
    });
  },

  openMode(mode, topic = null, seed = '') {
    this.mode = mode;
    this.topic = topic;
    this.previous = null;
    this.reply = null;
    this.source = '';
    this.practice = null;
    this.transcript = '';
    this.voiceEnglish = false;
    this.seed = seed;
    this.inputScreen();
  },

  inputScreen(status = '') {
    this.transcript = '';
    if (this.practice) {
      this.practiceScreen(status);
      return;
    }
    const mode = MODES[this.mode];
    const inWordsFollowUp = this.mode === 'words' && this.previous && this.reply;
    const body = this.topic ? this.topic.text
      : this.seed ? 'Start from: ' + this.seed
      : inWordsFollowUp ? this.reply.followUp
      : mode.intro;
    const kicker = this.topic
      ? this.topic.title.toUpperCase()
      : (inWordsFollowUp ? 'KEEP TALKING  /  ' + this.reply.term.toUpperCase() : 'YOUR TURN');
    let actions;
    if (inWordsFollowUp) {
      const canDemoFollowUp = this.source === 'Guided example' && this.reply.term !== SAMPLE_WORDS_FOLLOWUP.reply.term;
      actions = [
        ['voiceEn', 'Speak English'],
        ['voice', 'Speak Chinese'],
        ['type', 'Type'],
        canDemoFollowUp ? ['demoFollowUp', 'Guided follow-up'] : ['home', 'Home'],
      ];
    } else {
      actions = [['voice', this.mode === 'words' ? 'Speak Chinese' : 'Speak'], ['type', 'Type']];
      if (this.seed) actions.push(['seed', 'Use this sentence']);
      else actions.push(['demo', 'Guided example']);
      actions.push(['home', 'Home']);
    }
    this.show('input', mode.title, kicker, body, actions, { status });
  },

  recitePrompt() {
    if (!this.practice || this.practice.kind !== 'recite' || !this.practice.level) return null;
    return {
      kicker: 'STAGE ' + this.practice.level + ' OF 2  /  ' + (this.practice.level === 1 ? 'MISSING WORDS' : 'INITIALS ONLY'),
      body: maskPassage(this.practice.target, this.practice.level),
    };
  },

  typeScreen() {
    const recite = this.recitePrompt();
    if (recite) {
      this.show('type', 'Recite the passage', recite.kicker, recite.body, [['typed', 'Check text'], ['back', 'Back']],
        { typing: true, draft: this.transcript, placeholder: 'Type your recitation…' });
      return;
    }
    const repeating = this.practice?.kind === 'repeat';
    const body = this.practice
      ? this.practice.target
      : this.mode === 'words' && this.previous && this.reply
        ? this.reply.followUp
        : 'Type the words as you would say them.';
    this.show('type', this.practice ? 'Type practice attempt' : MODES[this.mode].title,
      repeating ? 'REPEAT SENTENCE  /  TYPE' : 'SIMULATOR INPUT',
      body, [['typed', 'Check text'], ['back', 'Back']],
      { typing: true, draft: this.transcript });
  },

  startVoice(english = false) {
    this.cancelJobs();
    this.voiceEnglish = english;
    const lang = this.mode === 'words' && !this.practice && !english ? 'zh-CN' : 'en-US';
    const hints = asrHints(this.cards, this.previous?.context, this.practice?.target, lang);
    const recite = this.recitePrompt();
    const showListen = (phase) => {
      const actions = phase.startsWith('Listening') ? [['stop', 'Done'], ['back', 'Cancel']] : [['back', 'Cancel']];
      if (recite) {
        this.show('listen', 'Recite the passage', recite.kicker, recite.body, actions, { status: phase });
      } else {
        this.show('listen', 'Microphone', lang === 'zh-CN' ? 'MANDARIN' : 'ENGLISH', phase, actions);
      }
    };
    showListen('Opening microphone…');
    this.voice = recordVoice({
      lang, ...hints,
      onPhase: showListen,
      onResult: (text) => {
        this.voice = null;
        this.capture(text);
      },
      onError: (message) => {
        this.voice = null;
        this.inputScreen(message);
      },
    });
  },

  capture(text, demo = false) {
    text = text.trim().slice(0, 420);
    if (!text) {
      this.setData({ status: 'Enter something first.' });
      return;
    }
    this.transcript = text;
    this.demo = demo;
    this.transcriptPage = 0;
    this.confirm();
  },

  confirm(status = '') {
    const parts = pagesOf(this.transcript, 220);
    const actions = [['accept', 'Confirm'], [this.voiceEnglish ? 'voiceEn' : 'voice', 'Say again'], ['type', 'Edit text']];
    if (parts.length > 1) actions.push(['moreTranscript', 'More text']);
    else actions.push(['discard', 'Cancel']);
    this.show('confirm', 'Check transcript',
      (this.demo ? 'GUIDED EXAMPLE' : 'IS THIS WHAT YOU SAID?') + (parts.length > 1 ? '  /  ' + (this.transcriptPage + 1) + ' of ' + parts.length : ''),
      parts[this.transcriptPage], actions, { status });
  },

  accept() {
    if (this.practice) {
      this.checkPractice();
      return;
    }
    this.show('busy', 'Coach is thinking', 'ROKID LANGUAGE MODEL', 'Preparing a short reply…', [['discard', 'Cancel']]);
    const model = askCoach(this.mode, this.transcript, this.previous, this.topic?.text, this.demo);
    this.model = model;
    model.result.then((result) => {
      if (this.model !== model) return;
      this.model = null;
      this.reply = result.reply;
      this.source = result.source;
      const context = this.reply.text || [this.reply.term, this.reply.example, this.reply.note, this.reply.followUp].filter(Boolean).join(' ');
      this.previous = { learner: this.transcript, context };
      this.transcript = '';
      if (this.mode === 'expand') {
        this.startPractice(this.reply.text, this.reply.cue, 'recite', 'input', this.reply, this.source);
      } else {
        this.replyPage = 0;
        this.showReply();
      }
    }).catch((error) => {
      if (this.model !== model) return;
      this.model = null;
      this.confirm(error.message || 'Could not reach Rokid AI. Please try again.');
    });
  },

  showReply(status = '') {
    const answer = this.reply;
    const panels = [
      [this.mode === 'words' ? 'Expression' : 'Natural English',
        this.mode === 'words' ? answer.term + '\n' + answer.example : answer.example],
      ['Why it works', answer.note],
      ['When to use it', answer.term + ' — ' + answer.scene],
      ['Compare', answer.contrast],
      ['Keep talking', answer.followUp],
    ];
    const [title, body] = panels[this.replyPage];
    const actions = this.replyPage === 0
      ? [['replyNext', 'Next detail'], ['repeat', 'Repeat sentence'], ['saveReply', 'Save expression'], ['expandReply', 'Expand sentence']]
      : this.replyPage === panels.length - 1
        ? [['repeat', 'Repeat sentence'], ['continue', 'Keep talking'], ['saveReply', 'Save expression'], ['speakReply', 'Read aloud']]
        : [['replyNext', 'Next detail'], ['continue', 'Keep talking'], ['saveReply', 'Save expression'], ['speakReply', 'Read aloud']];
    const selected = this.mode === 'words' && this.replyPage === panels.length - 1 ? 1 : 0;
    this.show('reply', title, this.source.toUpperCase() + '  /  ' + (this.replyPage + 1) + ' of ' + panels.length,
      body, actions, { status, selected });
  },

  startPractice(target, cue, kind, returnTo, entry = null, source = '') {
    this.practice = { target, cue, kind, returnTo, entry, source, attempts: 0, level: 0, resumeLevel: 0 };
    this.transcript = '';
    this.practiceScreen();
  },

  practiceScreen(status = '') {
    const practice = this.practice;
    this.transcript = '';
    if (practice.kind === 'repeat') {
      const actions = practice.attempts < 3 ? [['voice', 'Speak'], ['type', 'Type']] : [];
      actions.push(['readPractice', 'Read aloud']);
      if (practice.attempts >= 2) actions.push(['finishPractice', 'Finish']);
      this.show('practice', 'Repeat the sentence', 'ATTEMPTS  ' + practice.attempts + ' / 2–3',
        practice.target, actions, { status });
    } else if (practice.level === 0) {
      const recallLabel = practice.resumeLevel === 2 ? 'Resume stage 2' : 'Start recall';
      const actions = [['startRecall', recallLabel], ['readPractice', 'Read aloud']];
      if (practice.entry) actions.push(['savePractice', 'Save expression']);
      actions.push(['finishPractice', 'Back']);
      this.show('practice', 'Read the passage', practice.source.toUpperCase(), practice.target, actions, { status });
    } else {
      const recite = this.recitePrompt();
      const actions = [['voice', 'Speak'], ['type', 'Type'], ['cue', 'Memory cue'], ['resetRecall', 'See passage']];
      this.show('practice', 'Recite the passage', recite.kicker, recite.body, actions, { status });
    }
  },

  checkPractice() {
    const practice = this.practice;
    const match = compareWords(practice.target, this.transcript);
    this.transcript = '';
    practice.attempts++;
    this.feedback = match;
    this.showFeedback();
  },

  showFeedback() {
    const practice = this.practice;
    const { score, tokens, extras } = this.feedback;
    const repeat = practice.kind === 'repeat';
    const misses = tokens.filter((token) => !token.matched).map((token) => token.word);
    const missList = misses.slice(0, 3).join(' · ') + (misses.length > 3 ? ' (+' + (misses.length - 3) + ' more)' : '');
    const extraList = extras.slice(0, 4).join(' · ');
    const feedback = repeat
      ? tokens.map((token) => token.matched ? token.word : '[' + token.word + ']').join(' ') +
        (extras.length ? '\nExtra: ' + extras.slice(0, 5).join(' ') : '')
      : misses.length ? 'Rebuild the idea first: ' + practice.cue + '\nCheck: ' + missList
        : extras.length ? 'All target words matched. Drop extra: ' + extraList
          : 'All target words matched.';
    const actions = repeat
      ? (practice.attempts < 3 ? [['retryPractice', 'Next attempt']] : [])
      : [
          ['retryPractice', 'Try stage again'],
          practice.level === 1 ? ['nextRecall', 'Use initials'] : ['finishPractice', 'Finish'],
          ['resetRecall', 'See passage'],
          ['readPractice', 'Read aloud'],
        ];
    if (repeat && practice.attempts >= 2) actions.push(['finishPractice', 'Finish']);
    if (repeat) actions.push(['readPractice', 'Read aloud']);
    const selected = !repeat && !misses.length && !extras.length ? 1 : 0;
    const repeatKicker = 'ATTEMPT ' + practice.attempts + ' / 2–3  ·  '
      + (misses.length ? '[WORD] = CHECK' : extras.length ? 'CHECK EXTRA WORDS' : 'ALL WORDS MATCHED');
    this.show('feedback', score + '% transcript match', repeat ? repeatKicker : 'RECALL FEEDBACK',
      feedback, actions, { selected, status: 'Text comparison only · not a pronunciation score' });
  },

  finishPractice() {
    const target = this.practice.returnTo;
    this.practice = null;
    if (target === 'reply') this.showReply();
    else if (target === 'library') this.libraryScreen();
    else this.inputScreen();
  },

  persistCards(next) {
    this.cards = next;
    return writeList(STORAGE_KEY, next);
  },

  saveExpression(entry) {
    const { term, example, scene, contrast } = entry;
    const saved = this.persistCards(saveCard(this.cards, { term, example, scene, contrast }));
    return saved ? 'Saved “' + term + '” to vocab review.' : 'Saved “' + term + '” for this session only.';
  },

  reviewScreen(revealed = false, status = '', options = {}) {
    let card = this.reviewCard;
    let countLabel = this.reviewCountLabel || '';
    if (!revealed) {
      const due = dueCards(this.cards);
      if (this.reviewEarly) {
        const earlyCards = this.reviewEarly.map((id) => this.cards.find((c) => c.id === id)).filter(Boolean);
        if (earlyCards.length) {
          card = earlyCards[0];
          countLabel = earlyCards.length + ' LEFT';
        } else {
          this.reviewEarly = null;
          card = due[0] || null;
          countLabel = due.length + ' DUE';
        }
      } else {
        card = due[0] || null;
        countLabel = due.length + ' DUE';
      }
      this.reviewCard = card;
      this.reviewCountLabel = countLabel;
    } else if (!card) {
      const due = dueCards(this.cards);
      card = due[0] || null;
      countLabel = due.length + ' DUE';
      this.reviewCard = card;
      this.reviewCountLabel = countLabel;
    }
    if (!card) {
      if (!this.cards.length) {
        this.show('review', 'Vocab review', 'NO SAVED EXPRESSIONS',
          'Save expressions from coaching or passages to review them here.', [['home', 'Home']], { status });
        return;
      }
      const upcoming = nextDueCard(this.cards);
      const wait = upcoming ? 'Next review in ' + formatWait(upcoming.due - Date.now()) + '.' : 'Come back when more are due.';
      const noun = this.cards.length === 1 ? 'expression' : 'expressions';
      this.show('review', 'Vocab review', 'ALL CAUGHT UP', this.cards.length + ' saved ' + noun + '. ' + wait,
        [['reviewEarly', 'Practice early'], ['home', 'Home']], { status });
    } else if (!revealed) {
      this.show('review', 'Vocab review', countLabel + '  /  RECALL THE EXPRESSION', card.scene,
        [['reveal', 'Show answer'], ['home', 'Home']], { status });
    } else {
      const withScene = card.term + '\n' + card.example + '\nScene: ' + card.scene;
      const answerBody = pagesOf(withScene, 43).length <= 6 ? withScene : card.term + '\n' + card.example;
      const panels = [answerBody, card.contrast];
      this.show('review', this.reviewDetail ? 'Compare expressions' : 'Answer', countLabel + '  /  RATE YOUR RECALL',
        panels[this.reviewDetail || 0], [['again', 'Forgot'], ['remember', 'Remembered'],
          ['reviewDetails', this.reviewDetail ? 'Example' : 'Compare usage'], ['readCard', 'Read aloud']],
        { status, selected: options.selected });
    }
  },

  grade(remembered) {
    const now = Date.now();
    const changed = gradeCard(this.reviewCard, remembered, now);
    const saved = this.persistCards(this.cards.map((card) => card.id === changed.id ? changed : card));
    if (this.reviewEarly) this.reviewEarly = this.reviewEarly.filter((id) => id !== changed.id);
    this.reviewDetail = 0;
    const note = remembered ? 'Next review in ' + formatWait(changed.due - now) + '.' : 'Try this again in 10 minutes.';
    this.reviewScreen(false, saved ? note : 'Progress is saved for this session only.');
  },

  topicScreen(selected = 0) {
    const part = this.topicPart || 0;
    this.topic = pickTopic(this.topic, Math.random, part);
    const filterLabel = part ? 'Part ' + part + ' only' : 'All parts';
    this.show('topic', 'Topic inspiration', this.topic.title.toUpperCase(), this.topic.text,
      [['useTopic', 'Start coaching'], ['topicNext', 'Draw another'], ['topicPart', filterLabel], ['home', 'Home']],
      { selected });
  },

  allPassages() {
    return [...PASSAGES, ...this.personalPassages].map(normalizePassage);
  },

  libraryScreen(status = '', selected = 0) {
    const passages = this.allPassages();
    const passage = passages[this.libraryIndex];
    const actions = [['usePassage', 'Practise passage'], ['nextPassage', 'Next passage'], ['addPassage', 'Add my text']];
    actions.push(this.libraryIndex >= PASSAGES.length ? ['removePassage', 'Remove my text'] : ['home', 'Home']);
    this.show('library', passage.title, (this.libraryIndex + 1) + ' / ' + passages.length + '  ·  ' + passage.style,
      passage.text, actions, { status, selected });
  },

  addPassage() {
    this.show('addPassage', 'Add my text', 'PERSONAL PASSAGE', 'Enter a short English excerpt you can use.',
      [['savePassage', 'Add to library'], ['back', 'Back']], { typing: true, placeholder: 'Up to 220 characters…' });
  },

  savePassage() {
    let passage;
    try {
      passage = personalPassage(this.draft);
    } catch (error) {
      this.setData({ status: error.message });
      return;
    }
    this.personalPassages.push(passage);
    const saved = writeList(PASSAGES_KEY, this.personalPassages);
    this.libraryIndex = PASSAGES.length + this.personalPassages.length - 1;
    this.libraryScreen(saved ? 'Saved on this device only.' : 'Saved for this session only: storage unavailable.');
  },

  removePassage() {
    this.personalPassages.splice(this.libraryIndex - PASSAGES.length, 1);
    const saved = writeList(PASSAGES_KEY, this.personalPassages);
    this.libraryIndex = Math.min(this.libraryIndex, PASSAGES.length + this.personalPassages.length - 1);
    this.libraryScreen(saved ? 'Personal passage removed.' : 'Removed for this session only.');
  },

  speak(text) {
    try {
      speakEnglish(text);
      this.setData({ status: 'Read-aloud requested.' });
    } catch (error) {
      this.setData({ status: error.message || 'Could not start read-aloud.' });
    }
  },

  act(id) {
    switch (id) {
      case 'home': this.goHome(); break;
      case 'back': this.back(); break;
      case 'coach': case 'expand': case 'words': this.openMode(id); break;
      case 'voice': this.startVoice(); break;
      case 'voiceEn': this.startVoice(true); break;
      case 'stop': this.voice?.stop(); break;
      case 'type': this.typeScreen(); break;
      case 'typed': this.capture(this.draft); break;
      case 'demo': this.capture(EXAMPLES[this.mode], true); break;
      case 'demoFollowUp': this.capture(SAMPLE_WORDS_FOLLOWUP.input, true); break;
      case 'seed': this.capture(this.seed); break;
      case 'accept': this.accept(); break;
      case 'discard': this.cancelJobs(); this.transcript = ''; this.inputScreen(); break;
      case 'moreTranscript':
        this.transcriptPage = (this.transcriptPage + 1) % pagesOf(this.transcript, 220).length;
        this.confirm();
        break;
      case 'replyNext': this.replyPage = (this.replyPage + 1) % 5; this.showReply(); break;
      case 'continue': this.inputScreen(); break;
      case 'repeat': this.startPractice(this.reply.example, '', 'repeat', 'reply'); break;
      case 'expandReply': this.openMode('expand', null, this.reply.example); break;
      case 'saveReply': this.showReply(this.saveExpression(this.reply)); break;
      case 'speakReply': this.speak(this.data.body); break;
      case 'readPractice': this.speak(this.practice.target); break;
      case 'startRecall': this.practice.level = this.practice.resumeLevel || 1; this.practice.resumeLevel = 0; this.practiceScreen(); break;
      case 'nextRecall': this.practice.level = 2; this.practice.resumeLevel = 0; this.practiceScreen(); break;
      case 'resetRecall': this.practice.resumeLevel = this.practice.level || this.practice.resumeLevel; this.practice.level = 0; this.practiceScreen(); break;
      case 'retryPractice': this.practiceScreen(); break;
      case 'savePractice': this.practiceScreen(this.saveExpression(this.practice.entry)); break;
      case 'finishPractice': this.finishPractice(); break;
      case 'cue': this.setData({ status: this.practice.cue }); break;
      case 'review': this.reviewEarly = null; this.reviewDetail = 0; this.reviewScreen(); break;
      case 'reviewEarly':
        this.reviewEarly = [...this.cards].sort((a, b) => a.due - b.due).map((card) => card.id);
        this.reviewDetail = 0;
        this.reviewScreen();
        break;
      case 'reveal': this.reviewDetail = 0; this.reviewScreen(true); break;
      case 'reviewDetails': this.reviewDetail = 1 - this.reviewDetail; this.reviewScreen(true, '', { selected: 2 }); break;
      case 'remember': this.grade(true); break;
      case 'again': this.grade(false); break;
      case 'readCard': this.speak(this.reviewDetail ? this.reviewCard.contrast : this.reviewCard.example); break;
      case 'topic': this.topicScreen(0); break;
      case 'topicNext': this.topicScreen(1); break;
      case 'topicPart':
        this.topicPart = ((this.topicPart || 0) + 1) % 4;
        this.topicScreen(2);
        break;
      case 'useTopic': this.openMode('coach', this.topic); break;
      case 'library': this.libraryIndex = 0; this.libraryScreen(); break;
      case 'nextPassage':
        this.libraryIndex = (this.libraryIndex + 1) % (PASSAGES.length + this.personalPassages.length);
        this.libraryScreen('', 1);
        break;
      case 'addPassage': this.addPassage(); break;
      case 'savePassage': this.savePassage(); break;
      case 'removePassage': this.removePassage(); break;
      case 'usePassage': {
        const passage = this.allPassages()[this.libraryIndex];
        this.startPractice(passage.text, passage.cue, 'recite', 'library', passage.entry, passage.style);
        break;
      }
    }
  },
};
