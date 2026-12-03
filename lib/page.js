import { asrHints, compareWords, dueCards, formatWait, gradeCard, maskPassage, nextDueCard, pagesOf, saveCard } from './learning.js';
import { EXAMPLES, normalizePassage, PASSAGES, pickTopic, SAMPLE_COACH, SAMPLE_WORDS, SAMPLE_WORDS_FOLLOWUP } from './materials.js';
import { askCoach } from './model.js';
import { recordVoice, speakEnglish } from './voice.js';

const STORAGE_KEY = 'english-coach.v1.cards';
const PASSAGES_KEY = 'english-coach.v1.passages';
const MODES = {
  expand: { title: 'Expand + recite', intro: 'Say a sentence to turn it into a short passage and learn it in stages.' },
  words: { title: 'Word brainstorm', intro: 'Say a Chinese expression to explore its English meanings and uses.' },
};
const ASK = ['askPhrase', 'Ask word / phrase'];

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
  data: { title: '', kicker: '', body: '', displayLines: [], compact: false, status: '', rows: [], battery: 'Battery —' },

  onLoad() {
    this.cards = readList(STORAGE_KEY, saveCard(saveCard([], SAMPLE_COACH), SAMPLE_WORDS));
    this.personalPassages = readList(PASSAGES_KEY, []);
    this.topicPart = 0;
    this.libraryIndex = 0;
    this.goHome();
    this.loadBattery();
  },

  onHide() {
    if (['listen', 'busy', 'entryBusy'].includes(this.screen)) this.back();
    else this.cancelJobs();
  },

  onShow() {
    if (this.screen === 'home') this.homeScreen(this.selected);
  },

  onUnload() {
    this.unloaded = true;
    this.cancelJobs();
    this.batteryManager?.removeEventListener('levelchange', this.updateBattery);
  },

  async loadBattery() {
    if (typeof navigator === 'undefined' || !navigator.getBattery) return;
    try {
      const battery = await navigator.getBattery();
      if (this.unloaded) return;
      this.batteryManager = battery;
      this.updateBattery = () => {
        const { level } = battery;
        this.setData({ battery: Number.isFinite(level) && level >= 0 && level <= 1
          ? 'Battery ' + Math.round(level * 100) + '%' : 'Battery —' });
      };
      this.updateBattery();
      battery.addEventListener('levelchange', this.updateBattery);
    } catch (_) {}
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
    const rows = this.actionRows();
    const compact = body.length > 130 || pagesOf(body, 38).length > 5;
    const displayLines = pagesOf(body, compact ? 43 : 38).map((text, id) => ({ text, id }));
    this.setData({
      title, kicker, body, displayLines, compact,
      rows, status: options.status || '',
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
    if (event.code === 'Backspace') {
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

  back() {
    this.cancelJobs();
    if (this.screen === 'entryBusy') {
      const restore = this.restoreEntryExpansion;
      this.restoreEntryExpansion = null;
      restore();
    }
    else if (this.screen === 'saved') this.cancelSaved();
    else if (this.screen === 'helpInput' || this.screen === 'helpReply') this.returnHelp();
    else if (this.screen === 'listen') this.inputScreen();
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
    else if (this.screen === 'practice' && this.practice.level > 0) {
      this.practice.resumeLevel = this.practice.level;
      this.practice.level = 0;
      this.practiceScreen();
    } else if (this.screen === 'practice') this.finishPractice();
    else if (this.screen === 'review' && this.reviewDetail) {
      this.reviewDetail = 0;
      this.reviewScreen(true);
    } else if (this.screen === 'input' && this.topic && this.mode === 'expand') this.showTopic();
    else this.goHome();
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
    this.help = null;
    this.saved = null;
    this.reviewCard = null;
    this.reviewEarly = null;
    this.reviewDetail = 0;
    this.homeScreen();
  },

  homeScreen(selected = 0) {
    const due = dueCards(this.cards).length;
    const actions = [
      ['expand', 'Expand + recite'], ['review', 'Vocab review · ' + due + ' due'],
      ['words', 'Word brainstorm'], ['topic', 'Topic inspiration'],
      ['library', 'Passage library'],
    ];
    this.show('home', 'English Coach', 'VOICE WORKSHOP', 'Say it. Read it. Recall it.', actions, {
      status: 'SWIPE to select  ·  TAP to open', selected,
    });
  },

  openMode(mode, topic = null) {
    this.mode = mode;
    this.topic = topic;
    this.previous = null;
    this.reply = null;
    this.source = '';
    this.practice = null;
    this.transcript = '';
    this.voiceEnglish = false;
    this.inputScreen();
  },

  inputScreen(status = '') {
    this.transcript = '';
    if (this.help) {
      this.helpInput(status);
      return;
    }
    if (this.practice) {
      this.practiceScreen(status);
      return;
    }
    const mode = MODES[this.mode];
    const inWordsFollowUp = this.mode === 'words' && this.previous && this.reply;
    const body = this.topic ? this.topic.text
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
        canDemoFollowUp ? ['demoFollowUp', 'Guided follow-up'] : ['home', 'Home'],
      ];
    } else {
      actions = [['voice', this.mode === 'words' ? 'Speak Chinese' : 'Speak']];
      if (!this.topic) actions.push(['demo', 'Guided example']);
      actions.push(['home', 'Home']);
    }
    this.show('input', mode.title, kicker, body, actions, { status });
  },

  recitePrompt() {
    if (this.help || !this.practice?.level) return null;
    return {
      kicker: 'STAGE ' + this.practice.level + ' OF 2  /  ' + (this.practice.level === 1 ? 'MISSING WORDS' : 'INITIALS ONLY'),
      body: maskPassage(this.practice.target, this.practice.level),
    };
  },

  startVoice(english = false) {
    this.cancelJobs();
    this.voiceEnglish = english;
    const lang = !this.help && this.mode === 'words' && !this.practice && !english ? 'zh-CN' : 'en-US';
    const hints = asrHints(this.cards, this.help?.context || this.previous?.context,
      this.help ? '' : this.practice?.target, lang);
    const recite = this.recitePrompt();
    const showListen = (phase) => {
      const actions = phase.startsWith('Listening') ? [['stop', 'Done'], ['back', 'Cancel']] : [['back', 'Cancel']];
      if (recite) {
        this.show('listen', 'Recite the passage', recite.kicker, recite.body, actions, { status: phase });
      } else {
        this.show('listen', this.help ? 'Ask about a word/phrase' : 'Microphone',
          lang === 'zh-CN' ? 'MANDARIN' : 'ENGLISH', phase, actions);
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
      this.setData({ status: 'No speech recognized. Try again.' });
      return;
    }
    this.transcript = text;
    this.demo = demo;
    this.transcriptPage = 0;
    this.confirm();
  },

  confirm(status = '') {
    const parts = pagesOf(this.transcript, 220);
    const actions = [['accept', 'Confirm'], [this.voiceEnglish ? 'voiceEn' : 'voice', 'Say again']];
    if (parts.length > 1) actions.push(['moreTranscript', 'More text']);
    actions.push(['discard', 'Cancel']);
    this.show('confirm', 'Check transcript',
      (this.demo ? 'GUIDED EXAMPLE' : 'IS THIS WHAT YOU SAID?') + (parts.length > 1 ? '  /  ' + (this.transcriptPage + 1) + ' of ' + parts.length : ''),
      parts[this.transcriptPage], actions, { status });
  },

  accept() {
    if (this.help) {
      this.requestHelp();
      return;
    }
    if (this.practice) {
      this.checkPractice();
      return;
    }
    this.show('busy', 'Coach is thinking', 'ROKID LANGUAGE MODEL', 'Preparing a short reply…', [['discard', 'Cancel']]);
    this.runModel(this.mode, this.transcript, this.previous, this.topic?.text, this.demo, undefined, (result) => {
      this.reply = result.reply;
      this.source = result.source;
      const context = this.reply.text || [this.reply.term, this.reply.example, this.reply.note, this.reply.followUp].filter(Boolean).join(' ');
      this.previous = { learner: this.transcript, context };
      this.transcript = '';
      if (this.mode === 'expand') {
        this.startPractice(this.reply.text, this.reply.cue, this.topic ? 'topic' : 'input', this.reply, this.source);
      } else {
        this.replyPage = 0;
        this.showReply();
      }
    }, (message) => this.confirm(message));
  },

  runModel(mode, text, previous, topic, demo, context, onReply, onError) {
    const model = askCoach(mode, text, previous, topic, demo, context);
    this.model = model;
    model.result.then((result) => {
      if (this.model !== model) return;
      this.model = null;
      onReply(result);
    }, (error) => {
      if (this.model !== model) return;
      this.model = null;
      onError(error.message || 'Could not reach Rokid AI. Please try again.');
    });
  },

  snapshotScreen() {
    const { screen, actions, selected, transcript, transcriptPage, demo, voiceEnglish } = this;
    const { battery, ...presentation } = this.data;
    return (status = presentation.status) => {
      Object.assign(this, { screen, actions, selected, transcript, transcriptPage, demo, voiceEnglish });
      this.setData({ ...presentation, status });
    };
  },

  startHelp(context) {
    this.help = { context, restore: this.snapshotScreen() };
    this.voiceEnglish = false;
    this.transcript = '';
    this.helpInput();
  },

  helpInput(status = '') {
    const actions = [['voice', 'Say word / phrase'], ['returnHelp', 'Return']];
    if (this.help.context === PASSAGES[0].text) actions.splice(1, 0, ['demoHelp', 'Guided example']);
    this.show('helpInput', 'Ask about a word/phrase', 'WORD HELP',
      'Say the word or phrase you want explained.', actions, { status });
  },

  requestHelp() {
    this.show('busy', 'Looking up the phrase', 'WORD HELP', 'Preparing meaning and usage…', [['discard', 'Cancel']]);
    this.runModel('help', this.transcript, undefined, undefined, this.demo, { passage: this.help.context }, (result) => {
      this.help.answer = result.reply;
      this.help.source = result.source;
      this.help.panel = 0;
      this.showHelp();
    }, (message) => this.confirm(message));
  },

  showHelp() {
    const { answer, panel, source } = this.help;
    const panels = [
      ['Meaning', answer.term + '\n' + answer.note],
      ['When to use it', answer.scene],
      ['Example', answer.example],
      ['Compare', answer.contrast],
    ];
    const [title, body] = panels[panel];
    this.show('helpReply', title, source.toUpperCase() + '  /  ' + (panel + 1) + ' of ' + panels.length, body,
      [['helpNext', 'Next detail'], ['returnHelp', 'Return'], ['saveHelp', 'Save expression']]);
  },

  returnHelp() {
    const { restore } = this.help;
    this.help = null;
    restore();
  },

  showReply(status = '') {
    const answer = this.reply;
    const panels = [
      ['Expression', answer.term + '\n' + answer.example],
      ['Meaning', answer.note],
      ['When to use it', answer.term + ' — ' + answer.scene],
      ['Compare', answer.contrast],
      ['Keep talking', answer.followUp],
    ];
    const [title, body] = panels[this.replyPage];
    const actions = this.replyPage === 0
      ? [['replyNext', 'Next detail'], ASK, ['saveReply', 'Save expression'], ['expandReply', 'Use in passage']]
      : this.replyPage === panels.length - 1
        ? [['continue', 'Keep talking'], ASK, ['saveReply', 'Save expression'], ['speakReply', 'Read aloud']]
        : [['replyNext', 'Next detail'], ASK, ['saveReply', 'Save expression'], ['speakReply', 'Read aloud']];
    this.show('reply', title, this.source.toUpperCase() + '  /  ' + (this.replyPage + 1) + ' of ' + panels.length,
      body, actions, { status });
  },

  startPractice(target, cue, returnTo, entry = null, source = '') {
    this.practice = { target, cue, returnTo, entry, source, attempts: 0, level: 0, resumeLevel: 0 };
    this.transcript = '';
    this.practiceScreen();
  },

  practiceScreen(status = '') {
    const practice = this.practice;
    this.transcript = '';
    if (practice.level === 0) {
      const recallLabel = practice.resumeLevel === 2 ? 'Resume stage 2' : 'Start recall';
      const actions = [['startRecall', recallLabel], ['readPractice', 'Read aloud'], ASK];
      if (practice.entry) actions.push(['savePractice', 'Save expression']);
      else actions.push(['finishPractice', 'Back']);
      this.show('practice', 'Read the passage', practice.source.toUpperCase(), practice.target, actions, { status });
    } else {
      const recite = this.recitePrompt();
      const actions = [['voice', 'Speak'], ASK, ['cue', 'Memory cue']];
      actions.push(practice.source === 'Guided example'
        ? ['demoRecall', 'Guided attempt'] : ['resetRecall', 'See passage']);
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
    const misses = tokens.filter((token) => !token.matched).map((token) => token.word);
    const missList = misses.slice(0, 3).join(' · ') + (misses.length > 3 ? ' (+' + (misses.length - 3) + ' more)' : '');
    const extraList = extras.slice(0, 4).join(' · ');
    const feedback = misses.length ? 'Rebuild the idea first: ' + practice.cue + '\nCheck: ' + missList
        : extras.length ? 'All target words matched. Drop extra: ' + extraList
          : 'All target words matched.';
    const actions = [
          ['retryPractice', 'Try stage again'],
          practice.level === 1 ? ['nextRecall', 'Use initials'] : ['finishPractice', 'Finish'],
          ['resetRecall', 'See passage'],
          ASK,
        ];
    const selected = !misses.length && !extras.length ? 1 : 0;
    this.show('feedback', score + '% transcript match', 'RECALL FEEDBACK',
      feedback, actions, { selected, status: 'Text comparison only · not a pronunciation score' });
  },

  finishPractice() {
    const target = this.practice.returnTo;
    this.practice = null;
    if (typeof target === 'function') target();
    else if (target === 'library') this.libraryScreen();
    else if (target === 'topic') this.topicScreen();
    else this.inputScreen();
  },

  persistCards(next) {
    this.cards = next;
    return writeList(STORAGE_KEY, next);
  },

  saveExpression(entry) {
    const { term, example, scene, contrast } = entry;
    const saved = this.persistCards(saveCard(this.cards, { term, example, scene, contrast }));
    this.saved = { entry, restore: this.snapshotScreen() };
    this.show('saved', 'Expression saved', 'VOCAB REVIEW', term + '\n' + example,
      [['expandSaved', 'Use in passage'], ['back', 'Return']],
      { status: saved ? 'Find it in Vocab review.' : 'Saved for this session only.' });
  },

  cancelSaved() {
    const { restore } = this.saved;
    this.saved = null;
    restore();
  },

  expandEntry(entry) {
    const restore = this.snapshotScreen();
    const { help, saved, practice, feedback } = this;
    this.help = null;
    this.saved = null;
    this.practice = null;
    const returnTo = (status) => {
      Object.assign(this, { help, saved, practice, feedback });
      restore(status);
    };
    this.restoreEntryExpansion = returnTo;
    this.show('entryBusy', 'Building your passage', 'EXPAND + RECITE', entry.term, [['back', 'Cancel']]);
    this.runModel('expand', entry.example, undefined, undefined, false,
      { expression: entry.term, example: entry.example, scene: entry.scene }, ({ reply, source }) => {
        this.restoreEntryExpansion = null;
        this.startPractice(reply.text, reply.cue, returnTo, reply, source);
      }, (message) => {
        this.restoreEntryExpansion = null;
        returnTo(message);
      });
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
      const answerBody = pagesOf(withScene, 43).length <= 5 ? withScene : card.term + '\n' + card.example;
      const panels = [answerBody, card.contrast];
      this.show('review', this.reviewDetail ? 'Compare expressions' : 'Answer', countLabel + '  /  RATE YOUR RECALL',
        panels[this.reviewDetail || 0], [['again', 'Forgot'], ['remember', 'Remembered'],
          ['reviewDetails', this.reviewDetail ? 'Example' : 'Compare usage'], ['expandCard', 'Use in passage'],
          ASK, ['readCard', 'Read aloud']],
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
    this.topic = pickTopic(this.lastTopic, Math.random, part);
    this.lastTopic = this.topic;
    this.showTopic(selected);
  },

  showTopic(selected = 0) {
    const part = this.topicPart || 0;
    const filterLabel = part ? 'Part ' + part + ' only' : 'All parts';
    this.show('topic', 'Topic inspiration', this.topic.title.toUpperCase(), this.topic.text,
      [['useTopic', 'Answer and expand'], ['topicNext', 'Draw another'], ['topicPart', filterLabel], ['home', 'Home']],
      { selected });
  },

  allPassages() {
    return [...PASSAGES, ...this.personalPassages].map(normalizePassage);
  },

  libraryScreen(status = '', selected = 0) {
    const passages = this.allPassages();
    const passage = passages[this.libraryIndex];
    const actions = [['usePassage', 'Practise passage'], ['nextPassage', 'Next passage'], ASK];
    actions.push(this.libraryIndex >= PASSAGES.length ? ['removePassage', 'Remove my text'] : ['home', 'Home']);
    this.show('library', passage.title, (this.libraryIndex + 1) + ' / ' + passages.length + '  ·  ' + passage.style,
      passage.text, actions, { status, selected });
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
      case 'expand': case 'words': this.openMode(id); break;
      case 'voice': this.startVoice(); break;
      case 'voiceEn': this.startVoice(true); break;
      case 'stop': this.voice?.stop(); break;
      case 'demo': this.capture(EXAMPLES[this.mode], true); break;
      case 'demoFollowUp': this.capture(SAMPLE_WORDS_FOLLOWUP.input, true); break;
      case 'demoHelp': this.capture(PASSAGES[0].entry.term, true); break;
      case 'demoRecall': this.capture(this.practice.level === 1 ? EXAMPLES.expand : this.practice.target, true); break;
      case 'accept': this.accept(); break;
      case 'discard': this.cancelJobs(); this.transcript = ''; this.inputScreen(); break;
      case 'moreTranscript':
        this.transcriptPage = (this.transcriptPage + 1) % pagesOf(this.transcript, 220).length;
        this.confirm();
        break;
      case 'replyNext': this.replyPage = (this.replyPage + 1) % 5; this.showReply(); break;
      case 'continue': this.inputScreen(); break;
      case 'expandReply': this.expandEntry(this.reply); break;
      case 'saveReply': this.saveExpression(this.reply); break;
      case 'speakReply': this.speak(this.data.body); break;
      case 'readPractice': this.speak(this.practice.target); break;
      case 'startRecall': this.practice.level = this.practice.resumeLevel || 1; this.practice.resumeLevel = 0; this.practiceScreen(); break;
      case 'nextRecall': this.practice.level = 2; this.practice.resumeLevel = 0; this.practiceScreen(); break;
      case 'resetRecall': this.practice.resumeLevel = this.practice.level || this.practice.resumeLevel; this.practice.level = 0; this.practiceScreen(); break;
      case 'retryPractice': this.practiceScreen(); break;
      case 'savePractice': this.saveExpression(this.practice.entry); break;
      case 'saveHelp': this.saveExpression(this.help.answer); break;
      case 'expandSaved': this.expandEntry(this.saved.entry); break;
      case 'askPhrase': {
        const context = this.practice?.target || (this.screen === 'review' ? this.reviewCard.example + '\n' + this.data.body
          : this.screen === 'reply' ? this.reply.example + '\n' + this.data.body : this.data.body);
        this.startHelp(context);
        break;
      }
      case 'returnHelp': this.returnHelp(); break;
      case 'helpNext': this.help.panel = (this.help.panel + 1) % 4; this.showHelp(); break;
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
      case 'expandCard': this.expandEntry(this.reviewCard); break;
      case 'topic': this.topicScreen(0); break;
      case 'topicNext': this.topicScreen(1); break;
      case 'topicPart':
        this.topicPart = ((this.topicPart || 0) + 1) % 4;
        this.topicScreen(2);
        break;
      case 'useTopic': this.openMode('expand', this.topic); break;
      case 'library': this.libraryIndex = 0; this.libraryScreen(); break;
      case 'nextPassage':
        this.libraryIndex = (this.libraryIndex + 1) % (PASSAGES.length + this.personalPassages.length);
        this.libraryScreen('', 1);
        break;
      case 'removePassage': this.removePassage(); break;
      case 'usePassage': {
        const passage = this.allPassages()[this.libraryIndex];
        this.startPractice(passage.text, passage.cue, 'library', passage.entry, passage.style);
        break;
      }
    }
  },
};
