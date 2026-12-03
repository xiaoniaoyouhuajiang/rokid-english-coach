import test from 'node:test';
import assert from 'node:assert/strict';
import { asrHints, compareWords, dueCards, formatWait, gradeCard, maskPassage, nextDueCard, pagesOf, saveCard } from '../lib/learning.js';
import { EXAMPLES, normalizePassage, PASSAGES, SAMPLE_COACH, SAMPLE_WORDS, SAMPLE_WORDS_FOLLOWUP, TOPICS, pickTopic } from '../lib/materials.js';
import { askCoach, parseReply } from '../lib/model.js';
import page from '../lib/page.js';

const tick = () => new Promise((resolve) => setImmediate(resolve));

function runPage() {
  const instance = { ...page, data: { ...page.data }, setData(data) { Object.assign(this.data, data); } };
  instance.onLoad();
  return instance;
}

test('word alignment isolates deletions, substitutions and insertions', () => {
  const result = compareWords("I’m really into photography lately.", "I'm into pottery lately today.");
  assert.deepEqual(result.tokens, [
    { word: "i'm", matched: true }, { word: 'really', matched: false },
    { word: 'into', matched: true }, { word: 'photography', matched: false }, { word: 'lately', matched: true },
  ]);
  assert.deepEqual(result.extras, ['today']);
  assert.equal(result.score, 40);
  assert.equal(compareWords('Hello!', 'hello').score, 100);
});

test('review schedules distinct scenes without resetting existing progress', () => {
  const now = 1000;
  const first = saveCard([], SAMPLE_COACH, now)[0];
  assert.equal(dueCards([first], now).length, 1);
  const next = gradeCard(first, true, now);
  assert.equal(next.due, now + 86400000);
  assert.equal(dueCards([next], now).length, 0);
  const edited = saveCard([next], { ...SAMPLE_COACH, example: 'I am interested in art.' }, now);
  assert.equal(edited[0].box, 1);
  assert.equal(saveCard(edited, { ...SAMPLE_COACH, scene: 'An interview.' }, now).length, 2);
  assert.equal(gradeCard(next, false, now).due, now + 600000);
});

test('coaching biases saved vocabulary but recall does not feed the answer into ASR', () => {
  const cards = saveCard([], SAMPLE_COACH);
  assert.deepEqual(asrHints(cards, 'My previous reply.', '', 'en-US'),
    { phrases: ['be interested in'], context: 'My previous reply.' });
  assert.deepEqual(asrHints(cards, 'My previous reply.', 'recite this', 'en-US'),
    { phrases: [], context: '' });
  assert.deepEqual(asrHints(cards, 'Earlier turn.', '', 'zh-CN'), { phrases: [], context: 'Earlier turn.' });
});

test('recall masks progressively, and long Chinese transcripts split without data loss', () => {
  assert.equal(maskPassage('One two three.', 1), 'One ___ three.');
  assert.equal(maskPassage('One two three.', 2), 'O… t… t….');
  const original = '顺路'.repeat(100);
  const pages = pagesOf(original, 170);
  assert.ok(pages.every((part) => part.length <= 85));
  assert.equal(pages.join(''), original);
});

test('built-in topics and passages are usable without AI', () => {
  assert.equal(TOPICS.length, 108);
  assert.equal(new Set(TOPICS.map((topic) => topic.text)).size, 108);
  assert.notEqual(pickTopic(TOPICS[0], () => 0), TOPICS[0]);
  assert.equal(pickTopic(null, () => 0, 2).part, 2);
  assert.ok(PASSAGES.every((passage) => {
    const normalized = normalizePassage(passage);
    return normalized.text.length <= 220 && normalized.cue
      && (!passage.entry || (passage.entry.term && passage.entry.example && passage.entry.scene && passage.entry.contrast));
  }));
});

test('model validates structured replies and uses previous turn with native Rokid API', async (t) => {
  assert.throws(() => parseReply('help', '{"example":"This is incomplete."}'));
  let prompt;
  let destroyed = false;
  const before = globalThis.LanguageModel;
  t.after(() => { globalThis.LanguageModel = before; });
  globalThis.LanguageModel = {
    availability: async () => 'available',
    create: async ({ initialPrompts }) => {
      assert.equal(initialPrompts[0].role, 'system');
      return {
        prompt: async (input) => { prompt = JSON.parse(input); return JSON.stringify(SAMPLE_COACH); },
        destroy() { destroyed = true; },
      };
    },
  };
  const answer = await askCoach('help', 'be interested in', { context: 'Previous words' }, 'Photography',
    false, { passage: 'I am interested in photography.' }).result;
  assert.equal(answer.source, 'Rokid AI');
  assert.equal(answer.reply.example, SAMPLE_COACH.example);
  assert.equal(prompt.previous.context, 'Previous words');
  assert.equal(prompt.topic, 'Photography');
  assert.equal(prompt.context.passage, SAMPLE_COACH.example);
  assert.equal(destroyed, true);
});

test('Home defaults to Expand + recite and uses voice-only confirmation', () => {
  const ui = runPage();
  assert.equal(ui.actions[ui.selected].id, 'expand');
  assert.equal(ui.actions[1].label, 'Vocab review · 2 due');
  assert.ok(!ui.actions.some(({ id }) => id === 'coach'));
  ui.onKeyUp({ code: 'Enter', preventDefault() {} });
  ui.act('demo');
  assert.equal(ui.screen, 'confirm');
  assert.equal(ui.data.body, EXAMPLES.expand);
  assert.deepEqual(ui.actions.map(({ id }) => id), ['accept', 'voice', 'discard']);
  ui.back();
  assert.equal(ui.screen, 'input');
  assert.deepEqual(ui.actions.map(({ id }) => id), ['voice', 'demo', 'home']);
});

test('guided expansion can be recalled with blanks and with initials', async () => {
  const ui = runPage();
  ui.act('expand');
  ui.act('demo');
  ui.act('accept');
  await tick();
  assert.equal(ui.data.body, PASSAGES[0].text);
  ui.act('savePractice');
  assert.equal(ui.data.title, 'Expression saved');
  assert.ok(ui.cards.some((card) => card.term === PASSAGES[0].entry.term));
  ui.back();
  ui.act('startRecall');
  assert.match(ui.data.body, /___/);
  assert.match(ui.data.kicker, /STAGE 1 OF 2/);
  ui.act('demoRecall');
  ui.act('accept');
  assert.match(ui.data.body, /Rebuild the idea/);
  assert.match(ui.data.body, /\(\+\d+ more\)/);
  assert.equal(ui.selected, 0);
  assert.ok(ui.actions.some(({ id }) => id === 'resetRecall'));
  assert.ok(ui.actions.some(({ id }) => id === 'askPhrase'));
  ui.act('nextRecall');
  assert.match(ui.data.body, /I…/);
  ui.back();
  assert.equal(ui.screen, 'practice');
  assert.equal(ui.practice.level, 0);
  assert.equal(ui.actions[0].label, 'Resume stage 2');
  ui.act('startRecall');
  assert.equal(ui.practice.level, 2);
  assert.match(ui.data.body, /I…/);
  ui.act('demoRecall');
  assert.ok(!ui.actions.some(({ id }) => id === 'moreTranscript'));
  ui.act('accept');
  assert.equal(ui.selected, 1);
  assert.equal(ui.actions[1].id, 'finishPractice');
  ui.act('finishPractice');
  assert.equal(ui.screen, 'input');
});

test('recitation keeps masked passage visible while listening and backs out cleanly', async (t) => {
  const beforeSpeech = globalThis.SpeechRecognition;
  t.after(() => { globalThis.SpeechRecognition = beforeSpeech; });
  globalThis.SpeechRecognition = class {
    start() {}
    stop() {}
    abort() {}
  };
  const ui = runPage();
  ui.act('expand');
  ui.act('demo');
  ui.act('accept');
  await tick();
  ui.act('startRecall');
  ui.act('voice');
  await tick();
  assert.equal(ui.screen, 'listen');
  assert.match(ui.data.body, /___/);
  assert.match(ui.data.status, /Listening/);
  ui.back();
  assert.equal(ui.screen, 'practice');
  assert.equal(ui.practice.level, 1);
  ui.back();
  assert.equal(ui.screen, 'practice');
  assert.equal(ui.practice.level, 0);
  ui.back();
  assert.equal(ui.screen, 'input');
  assert.equal(ui.mode, 'expand');
});

test('browse topic, brainstorm synonyms and review a saved expression', async () => {
  const ui = runPage();
  ui.act('topic');
  const chosen = ui.data.body;
  ui.act('useTopic');
  assert.equal(ui.data.body, chosen);
  ui.act('home');
  ui.act('words');
  ui.act('demo');
  ui.act('accept');
  await tick();
  for (let i = 0; i < 3; i++) ui.act('replyNext');
  assert.match(ui.data.body, /route.*time/);
  ui.act('home');
  ui.act('review');
  assert.match(ui.data.kicker, /2 DUE/);
  ui.act('reveal');
  ui.act('reviewDetails');
  assert.equal(ui.data.title, 'Compare expressions');
  ui.act('remember');
  assert.match(ui.data.kicker, /1 DUE/);
});

test('previously saved personal passages can still be practised and removed', (t) => {
  const values = new Map([['english-coach.v1.passages', JSON.stringify([{
    title: 'My passage', style: 'Personal excerpt',
    text: 'I take a short walk.\n I look for something new on each street.',
  }])]]);
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
  } });
  t.after(() => {
    if (before) Object.defineProperty(globalThis, 'localStorage', before);
    else delete globalThis.localStorage;
  });
  const ui = runPage();
  ui.act('library');
  for (const _ of PASSAGES) ui.act('nextPassage');
  assert.equal(ui.data.title, 'My passage');
  assert.equal(ui.data.displayLines.map(({ text }) => text).join(' '), ui.data.body);
  assert.equal(runPage().personalPassages.length, 1);
  ui.act('usePassage');
  ui.act('startRecall');
  assert.match(ui.data.body, /___/);
  ui.back();
  ui.back();
  ui.act('removePassage');
  assert.equal(runPage().personalPassages.length, 0);
});

test('vocab review keeps scene context, preserves focus on compare toggle, shows schedule, and supports early practice', (t) => {
  const values = new Map();
  const spoken = [];
  const beforeStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const beforeSynth = Object.getOwnPropertyDescriptor(globalThis, 'speechSynthesis');
  const beforeUtter = Object.getOwnPropertyDescriptor(globalThis, 'SpeechSynthesisUtterance');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
  } });
  Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', { configurable: true, value: class { constructor(text) { this.text = text; } } });
  Object.defineProperty(globalThis, 'speechSynthesis', { configurable: true, value: { speak: (u) => spoken.push(u.text) } });
  t.after(() => {
    if (beforeStorage) Object.defineProperty(globalThis, 'localStorage', beforeStorage);
    else delete globalThis.localStorage;
    if (beforeSynth) Object.defineProperty(globalThis, 'speechSynthesis', beforeSynth);
    else delete globalThis.speechSynthesis;
    if (beforeUtter) Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', beforeUtter);
    else delete globalThis.SpeechSynthesisUtterance;
  });

  assert.equal(formatWait(30000), 'under 1 min');
  assert.equal(formatWait(10 * 60000), '10 min');
  assert.equal(formatWait(59 * 60000 + 30000), '1 hr');
  assert.equal(formatWait(2 * 3600000), '2 hr');
  assert.equal(formatWait(86400000 - 2000), '1 day');
  assert.equal(formatWait(86400000), '1 day');
  assert.equal(formatWait(7 * 86400000), '7 days');

  const ui = runPage();
  ui.act('review');
  assert.match(ui.data.kicker, /2 DUE/);
  ui.act('reveal');
  assert.equal(ui.data.title, 'Answer');
  assert.match(ui.data.body, /be interested in/);
  assert.match(ui.data.body, /I am interested in photography\./);
  assert.match(ui.data.body, /Scene: Talking about your hobbies\./);

  ui.act('readCard');
  assert.equal(spoken.at(-1), SAMPLE_COACH.example);

  ui.act('reviewDetails');
  assert.equal(ui.data.title, 'Compare expressions');
  assert.equal(ui.selected, 2);
  ui.act('readCard');
  assert.equal(spoken.at(-1), SAMPLE_COACH.contrast);

  ui.back();
  assert.equal(ui.data.title, 'Answer');

  ui.act('remember');
  assert.match(ui.data.kicker, /1 DUE/);
  assert.equal(ui.data.status, 'Next review in 1 day.');

  ui.act('reveal');
  ui.act('again');
  assert.equal(ui.data.kicker, 'ALL CAUGHT UP');
  assert.match(ui.data.body, /2 saved expressions\. Next review in 10 min\./);
  assert.ok(ui.actions.some(({ id }) => id === 'reviewEarly'));
  assert.equal(nextDueCard(ui.cards)?.term, 'on the way');

  ui.act('reviewEarly');
  assert.match(ui.data.kicker, /2 LEFT/);
  assert.match(ui.data.body, /Offering to run an errand/);
  ui.act('reveal');
  ui.act('remember');
  assert.match(ui.data.kicker, /1 LEFT/);
  ui.act('reveal');
  ui.act('remember');
  assert.equal(ui.data.kicker, 'ALL CAUGHT UP');
  assert.match(ui.data.status, /Next review in 3 days\./);
});

test('topic part filter, temple focus preservation, and library passage help work cleanly', () => {
  const ui = runPage();
  ui.act('topic');
  assert.equal(ui.selected, 0);
  ui.act('topicNext');
  assert.equal(ui.selected, 1);
  ui.act('topicPart');
  assert.equal(ui.selected, 2);
  assert.equal(ui.topic.part, 1);
  ui.act('topicPart');
  assert.equal(ui.topic.part, 2);
  ui.act('useTopic');
  assert.equal(ui.data.kicker, 'IELTS STYLE · PART 2');

  ui.act('library');
  assert.equal(ui.selected, 0);
  ui.act('nextPassage');
  assert.equal(ui.selected, 1);
  ui.act('usePassage');
  ui.act('savePractice');
  assert.match(ui.data.body, /feel at home/);
  ui.back();
  ui.act('startRecall');
  const masked = ui.data.body;
  ui.act('askPhrase');
  assert.equal(ui.help.context, PASSAGES[1].text);
  ui.back();
  assert.equal(ui.data.body, masked);
});

test('README template passage without entry normalizes multiline text and provides default cue', () => {
  const imported = normalizePassage({
    title: 'VOA Lesson 2',
    style: 'VOA Learning English · Level 1',
    text: `
      Hello! I am Anna.
      Welcome to my new apartment in Washington, D.C.
    `,
    sourceUrl: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-two/3166702.html',
  });
  assert.equal(imported.text, 'Hello! I am Anna. Welcome to my new apartment in Washington, D.C.');
  assert.ok(imported.cue.length > 0);
  assert.equal(imported.entry, undefined);
});

test('word brainstorm shows expression first, keeps follow-up context, and steps back cleanly', async () => {
  assert.deepEqual(parseReply('words', JSON.stringify(SAMPLE_WORDS_FOLLOWUP.reply)), SAMPLE_WORDS_FOLLOWUP.reply);
  const ui = runPage();
  ui.act('words');
  ui.act('demo');
  ui.act('accept');
  await tick();
  assert.equal(ui.data.title, 'Expression');
  assert.equal(ui.data.body, SAMPLE_WORDS.term + '\n' + SAMPLE_WORDS.example);
  assert.match(ui.previous.context, /on the way/);
  for (let i = 0; i < 4; i++) ui.act('replyNext');
  assert.equal(ui.data.title, 'Keep talking');
  assert.equal(ui.actions[ui.selected].id, 'continue');
  ui.back();
  assert.equal(ui.replyPage, 3);
  ui.act('continue');
  assert.equal(ui.screen, 'input');
  assert.equal(ui.data.body, SAMPLE_WORDS.followUp);
  assert.match(ui.data.kicker, /ON THE WAY/);
  assert.equal(ui.actions[0].id, 'voiceEn');
  assert.equal(ui.actions[1].id, 'voice');
  assert.ok(ui.actions.some(({ id }) => id === 'demoFollowUp'));
  assert.equal(ui.screen, 'input');
  ui.act('demoFollowUp');
  ui.act('accept');
  await tick();
  assert.equal(ui.data.body, SAMPLE_WORDS_FOLLOWUP.reply.term + '\n' + SAMPLE_WORDS_FOLLOWUP.reply.example);
  ui.act('replyNext');
  ui.back();
  assert.equal(ui.replyPage, 0);
  ui.back();
  assert.equal(ui.screen, 'input');
  assert.equal(ui.data.body, SAMPLE_WORDS_FOLLOWUP.reply.followUp);
  assert.ok(ui.actions.some(({ id }) => id === 'home'));
  ui.back();
  assert.equal(ui.screen, 'home');
});

function mockModel(t, reply) {
  const prompts = [];
  const before = globalThis.LanguageModel;
  t.after(() => { globalThis.LanguageModel = before; });
  globalThis.LanguageModel = {
    availability: async () => 'available',
    create: async () => ({
      prompt: async (input) => {
        prompts.push(JSON.parse(input));
        return JSON.stringify(reply);
      },
      destroy() {},
    }),
  };
  return prompts;
}

test('contextual help explains the phrase, saves it, and resumes the exact recall state', async (t) => {
  const prompts = mockModel(t, { ...PASSAGES[0].entry, note: 'It marks the start, before a change.' });
  const ui = runPage();
  ui.act('expand');
  ui.act('demo');
  ui.act('accept');
  await tick();
  ui.act('startRecall');
  ui.act('demoRecall');
  ui.act('accept');
  ui.act('nextRecall');
  ui.act('cue');
  const { body, kicker, status } = ui.data;
  const practice = ui.practice;
  const attemptCount = practice.attempts;
  ui.act('askPhrase');
  assert.equal(ui.data.title, 'Ask about a word/phrase');
  ui.capture('at first');
  ui.act('accept');
  await tick();
  assert.deepEqual(prompts[0].context, { passage: PASSAGES[0].text });
  assert.equal(ui.data.title, 'Meaning');
  ui.act('helpNext');
  assert.equal(ui.data.body, PASSAGES[0].entry.scene);
  ui.act('saveHelp');
  assert.ok(ui.cards.some(({ term }) => term === 'at first'));
  assert.equal(ui.actions[0].id, 'expandSaved');
  ui.back();
  assert.equal(ui.data.title, 'When to use it');
  ui.act('returnHelp');
  assert.equal(ui.practice, practice);
  assert.equal(practice.level, 2);
  assert.equal(practice.attempts, attemptCount);
  assert.deepEqual({ body: ui.data.body, kicker: ui.data.kicker, status: ui.data.status }, { body, kicker, status });
});

test('saved expressions generate a passage directly from saving or vocab review', async (t) => {
  const passage = PASSAGES[0];
  const prompts = mockModel(t, { ...passage.entry, text: passage.text, cue: passage.cue });
  const ui = runPage();
  ui.act('words');
  ui.act('demo');
  ui.act('accept');
  await tick();
  ui.act('saveReply');
  ui.act('expandSaved');
  await tick();
  assert.equal(ui.data.title, 'Read the passage');
  assert.equal(prompts[0].context.expression, SAMPLE_WORDS.term);
  ui.back();
  assert.equal(ui.data.title, 'Expression saved');
  ui.back();
  assert.equal(ui.data.title, 'Expression');

  ui.act('home');
  ui.act('review');
  ui.act('reveal');
  ui.act('expandCard');
  await tick();
  assert.equal(ui.data.title, 'Read the passage');
  assert.equal(prompts[1].context.expression, SAMPLE_COACH.term);
  ui.back();
  assert.equal(ui.data.title, 'Answer');
  ui.act('remember');
  ui.act('home');
  assert.equal(ui.actions[1].label, 'Vocab review · 1 due');
});

test('completing a topic practice round draws a different topic in the same filter', async (t) => {
  const passage = PASSAGES[0];
  const prompts = mockModel(t, { ...passage.entry, text: passage.text, cue: passage.cue });
  const ui = runPage();
  ui.act('topic');
  ui.act('topicPart');
  const first = ui.topic;
  ui.act('useTopic');
  ui.back();
  assert.equal(ui.topic, first);
  ui.act('useTopic');
  ui.capture('I like to take photos in the evening.');
  ui.act('accept');
  await tick();
  assert.equal(prompts[0].topic, first.text);
  ui.act('startRecall');
  ui.capture(passage.text);
  ui.act('accept');
  ui.act('nextRecall');
  ui.capture(passage.text);
  ui.act('accept');
  ui.act('finishPractice');
  assert.equal(ui.screen, 'topic');
  assert.notEqual(ui.topic, first);
  assert.equal(ui.topic.part, first.part);
});

test('top bar reads and updates battery, and ignores missing host support', async (t) => {
  const battery = new EventTarget();
  battery.level = 0.735;
  const getBattery = Object.getOwnPropertyDescriptor(navigator, 'getBattery');
  Object.defineProperty(navigator, 'getBattery', { configurable: true, value: async () => battery });
  t.after(() => {
    if (getBattery) Object.defineProperty(navigator, 'getBattery', getBattery);
    else delete navigator.getBattery;
  });
  const ui = runPage();
  await tick();
  assert.equal(ui.data.battery, 'Battery 74%');
  battery.level = 0;
  battery.dispatchEvent(new Event('levelchange'));
  assert.equal(ui.data.battery, 'Battery 0%');
  ui.onUnload();
  battery.level = 1;
  battery.dispatchEvent(new Event('levelchange'));
  assert.equal(ui.data.battery, 'Battery 0%');
  Object.defineProperty(navigator, 'getBattery', { configurable: true, value: async () => { throw new Error('Unavailable'); } });
  const withoutBattery = runPage();
  await tick();
  assert.equal(withoutBattery.data.battery, 'Battery —');
});
