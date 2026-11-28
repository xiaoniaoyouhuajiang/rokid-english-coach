export const EXAMPLES = {
  coach: 'I am interesting in photography.',
  expand: 'I started taking photos on my evening walks.',
  words: '顺路',
};

export const SAMPLE_COACH = {
  note: 'Use “interested” to describe how you feel. Use “interesting” to describe what makes you feel that way.',
  term: 'be interested in',
  example: 'I am interested in photography.',
  scene: 'Talking about your hobbies.',
  contrast: 'Interested = how you feel. Interesting = what holds your attention.',
  followUp: 'What do you like to photograph?',
};

export const SAMPLE_WORDS = {
  note: '“On the way” works for a stop along an existing route.',
  term: 'on the way',
  example: 'I can pick up some milk on the way home.',
  scene: 'Offering to run an errand while already travelling somewhere.',
  contrast: '“On the way” stresses the route. “While I’m out” stresses the time, not the route.',
  followUp: 'What could you pick up on the way home?',
};

export const SAMPLE_WORDS_FOLLOWUP = {
  input: 'I could pick up some bread on the way home.',
  reply: {
    note: 'Natural! You can also use “stop by” for a quick errand along your route.',
    term: 'stop by',
    example: 'I can stop by the bakery on the way home.',
    scene: 'Making a brief, casual stop at a shop or a friend’s place.',
    contrast: '“Stop by” is a quick visit on a route. “Drop in” often means visiting without a plan.',
    followUp: 'Which shop do you often stop by after work?',
  },
};

export const PASSAGES = [
  {
    title: 'An evening walk',
    style: 'Original · Everyday narrative',
    text: 'I started taking photos on my evening walks. At first, I looked only for beautiful views. Now I notice smaller things, like the shadow of a bicycle or the light in an empty shop.',
    cue: 'Start with the habit. Contrast what you looked for then with what you notice now.',
    entry: {
      term: 'at first', scene: 'Contrasting the beginning of an experience with what happened later.',
      example: 'At first, I looked only for beautiful views.',
      contrast: '“At first” implies a later change. “First” can simply mark the first step.',
    },
  },
  {
    title: 'A useful gift',
    style: 'Original · IELTS Part 2 style',
    text: 'My sister gave me a small notebook before I moved away. I used it to record new places and people. The gift mattered because it helped me feel at home in an unfamiliar city.',
    cue: 'Gift and occasion → how you used it → why it mattered.',
    entry: {
      term: 'feel at home', scene: 'Describing how comfortable you feel in a new place.',
      example: 'The notebook helped me feel at home in an unfamiliar city.',
      contrast: '“Feel at home” adds belonging. “Feel comfortable” can just mean being at ease.',
    },
  },
  {
    title: 'Libraries today',
    style: 'Original · IELTS Part 3 style',
    text: 'Public libraries offer more than books. They give people a quiet place to study and free access to technology. For these reasons, a library can make a neighbourhood feel more connected.',
    cue: 'State the claim, give two examples, then explain the wider benefit.',
    entry: {
      term: 'free access to', scene: 'Discussing shared resources that people can use without paying.',
      example: 'Libraries give people free access to technology.',
      contrast: '“Free access to” stresses the ability to use something. “Free of charge” stresses no fee.',
    },
  },
  {
    title: 'A rainy morning',
    style: 'Original · Everyday narrative',
    text: 'The bus was late, so I waited under the shop awning. A stranger offered me a spare umbrella. We never exchanged names, but that small act of kindness changed my whole morning.',
    cue: 'Set the scene, name the unexpected action, and end with its effect.',
    entry: {
      term: 'an act of kindness', scene: 'Describing one specific helpful thing that someone did.',
      example: 'That small act of kindness changed my whole morning.',
      contrast: '“An act of kindness” is one event. “Generosity” is often a general quality.',
    },
  },
  {
    title: 'Working from home',
    style: 'Original · IELTS Part 3 style',
    text: 'Working from home can save time because there is no commute. However, some people miss the conversations that happen in an office. A mix of both arrangements may suit more workers.',
    cue: 'Advantage → limitation → balanced conclusion.',
    entry: {
      term: 'suit', scene: 'Saying that an arrangement works well for particular people.',
      example: 'A mix of both arrangements may suit more workers.',
      contrast: '“Suit” means being a good match. “Fit” often refers to shape, size, or a schedule.',
    },
  },
  {
    title: 'A skill I learned',
    style: 'Original · IELTS Part 2 style',
    text: 'I learned to bake bread from my neighbour. My first loaf was flat, but she showed me how to knead the dough. After a few weeks, I could make bread for my friends.',
    cue: 'Who helped? What went wrong? What could you do by the end?',
    entry: {
      term: 'show someone how to', scene: 'Describing a practical demonstration.',
      example: 'She showed me how to knead the dough.',
      contrast: '“Show how to” suggests a demonstration. “Tell how to” can be spoken instructions only.',
    },
  },
  {
    title: 'Nice to meet you',
    style: 'VOA Learning English · Level 1',
    sourceUrl: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-one/3111026.html',
    text: 'Hi! Are you Anna? Yes! Hi there! Are you Pete? I am Pete. Nice to meet you.',
    cue: 'Remember the two name checks, then give the polite greeting.',
    entry: {
      term: 'nice to meet you', scene: 'Greeting someone you have just been introduced to.',
      example: 'I am Pete. Nice to meet you.',
      contrast: '“Nice to meet you” is for a first meeting. “Nice to see you” can greet someone you already know.',
    },
  },
  {
    title: 'Talking about work',
    style: 'VOA Learning English · Level 2',
    sourceUrl: 'https://learningenglish.voanews.com/a/lets-learn-english-level-2-lesson1/3960391.html',
    text: "Hi! I'm Professor Bot! This video is all about work. People talk about jobs and things that happen at work. Your assignment is to find as many work words as you can. Don't worry, I'll help.",
    cue: 'Introduction → subject of the video → assignment → reassurance.',
    entry: {
      term: 'as many as you can', scene: 'Asking someone to find or do the largest number possible.',
      example: 'Find as many work words as you can.',
      contrast: '“As many” counts items. Use “as much” with uncountable things such as time or information.',
    },
  },
];

const DEFAULT_CUE = 'Recall the main idea, then rebuild each sentence from its first key word.';

export function normalizePassage(passage) {
  const text = String(passage.text || '').trim().replace(/\s+/g, ' ');
  const cue = String(passage.cue || '').trim().replace(/\s+/g, ' ') || DEFAULT_CUE;
  return { ...passage, text, cue };
}

export function personalPassage(value) {
  const text = value.trim().replace(/\s+/g, ' ');
  if (text.length > 220) throw new Error('Choose a shorter excerpt: 220 characters maximum.');
  if ((text.match(/[A-Za-z]+/g) || []).length < 5) throw new Error('Paste an English excerpt of at least five words.');
  return {
    title: 'My passage',
    style: 'Personal excerpt',
    text,
    cue: DEFAULT_CUE,
  };
}

const PARTS = [
  [
    'What do you usually notice on your way home?',
    'Do you prefer to cook alone or with someone?',
    'What kind of photos do you take most often?',
    'When do you usually listen to music?',
    'Do you like visiting local markets?',
    'What is your favourite part of your neighbourhood?',
    'How do you normally spend a rainy day?',
    'What time of day do you feel most productive?',
    'Do you keep a regular sleep schedule?',
    'How often do you meet friends in person?',
    'Which room do you spend the most time in?',
    'Do you enjoy looking after plants?',
    'What kind of weather makes you feel energetic?',
    'Do you prefer reading paper books or e-books?',
    'What do you usually carry with you?',
    'How do you remember important dates?',
    'Do you like trying food you have never had before?',
    'What is a place you would like to visit nearby?',
    'How do you decide what to watch?',
    'Do you use a notebook in your daily life?',
    'What do you like about your morning routine?',
    'Do you usually plan your weekend in advance?',
    'Where do you go when you need a quiet place?',
    'Do you prefer working at a desk or moving around?',
    'What small task do you often put off?',
    'What is an app that you use nearly every day?',
    'Do you enjoy long walks?',
    'Which season is best for outdoor activities where you live?',
    'Do you wear something that has a special meaning?',
    'What form of transport do you use most?',
    'What makes a cafe comfortable for you?',
    'Do you enjoy giving people advice?',
    'How do you find out about events near you?',
    'Do you like changing the layout of your room?',
    'What is something you recently learned to do?',
    'How do you practise English outside lessons?',
  ],
  [
    'Describe a place where you can think clearly. Say what you do there and why it helps.',
    'Describe a gift you still use. Say who gave it to you and what makes it useful.',
    'Describe a time you changed a habit. Say what helped you keep it up.',
    'Describe a short trip you remember. Explain what surprised you.',
    'Describe a person who taught you a skill. Say how they helped you improve.',
    'Describe a meal you enjoyed with someone. Explain why you remember it.',
    'Describe a photo you would like to take. Say what it would show and why.',
    'Describe a time you solved a problem with someone else. Explain each person’s role.',
    'Describe an object you repaired instead of replacing. Say how you fixed it.',
    'Describe a shop you would recommend. Explain what makes it different.',
    'Describe a small achievement you felt proud of. Say what made it difficult.',
    'Describe a journey that did not go as planned. Say how you adapted.',
    'Describe a conversation that made you change your mind. Explain why.',
    'Describe a movie scene you can still remember. Say what made it memorable.',
    'Describe an outdoor activity you want to try. Say what you would need to learn.',
    'Describe a song connected to a memory. Explain the connection.',
    'Describe a tool that saves you time. Say how you used to do the same task.',
    'Describe an event you helped organise. Say what went well and what you would change.',
    'Describe a time you lent something to a friend. Say why they needed it.',
    'Describe a building you find unusual. Say what stands out about it.',
    'Describe a time you found something you had lost. Explain how you found it.',
    'Describe a class you would like to join. Explain what you hope to learn.',
    'Describe an old object you would never throw away. Explain what it means to you.',
    'Describe a time somebody made you feel welcome. Say what they did.',
    'Describe a task you learned by watching someone. Explain the hardest step.',
    'Describe a quiet day you enjoyed. Say what you did and how you felt.',
    'Describe an interesting street in your area. Say who uses it and what happens there.',
    'Describe a mistake that taught you something. Say what you do differently now.',
    'Describe a time when you worked under a deadline. Say how you managed your time.',
    'Describe an item you bought second-hand. Say how you chose it.',
    'Describe a celebration that was new to you. Explain what you noticed.',
    'Describe a message you were happy to receive. Say when it arrived and why it mattered.',
    'Describe a time you asked for directions. Explain how the person helped.',
    'Describe a routine you would recommend. Say how someone could start it.',
    'Describe a small change that improved your home. Explain the difference it made.',
    'Describe a situation where speaking English helped you. Say what you learned from it.',
  ],
  [
    'What can libraries offer that people cannot get online?',
    'How might cities make walking more attractive?',
    'What makes advice useful rather than annoying?',
    'How should schools teach students to give feedback?',
    'What do communities gain from public gardens?',
    'Do flexible work schedules benefit everyone equally?',
    'What makes a local market different from a supermarket?',
    'How does easy access to maps change the way people explore?',
    'Should cities reserve more space for independent shops?',
    'What makes a public space welcoming across age groups?',
    'How can workplaces help new employees feel included?',
    'What do people lose when they rarely write by hand?',
    'Should public transport cost less at busy times or quiet times?',
    'Why do some people find it hard to try new activities?',
    'How can technology support friendships without replacing face-to-face time?',
    'What should companies do to make products easier to repair?',
    'How important is privacy in public places?',
    'Can online classes replace practical training?',
    'What makes a useful work meeting?',
    'How can museums attract people who do not usually visit?',
    'Should communities invest more in sports or the arts?',
    'Why might people prefer second-hand goods?',
    'How can schools help students manage time?',
    'When is working alone better than working in a team?',
    'What should cities do about noise in shared spaces?',
    'Why do some traditions survive while others disappear?',
    'How can people tell whether an online review is reliable?',
    'Should repairs be taught as part of general education?',
    'How might tourism change an ordinary neighbourhood?',
    'What encourages people to use more than one language?',
    'How should cities prepare for hotter summers?',
    'Can taking photos change the way people remember events?',
    'What helps people stick with a long-term goal?',
    'Should employers encourage people to take regular breaks?',
    'What can volunteers do that public services cannot?',
    'How might AI change the way people practise a language?',
  ],
];

export const TOPICS = PARTS.flatMap((questions, part) => questions.map((text) => ({
  part: part + 1,
  title: 'IELTS style · Part ' + (part + 1),
  text,
})));

export function pickTopic(previous, random = Math.random, part = 0) {
  const pool = part ? TOPICS.filter((topic) => topic.part === part) : TOPICS;
  const options = pool.filter((topic) => topic !== previous);
  const list = options.length ? options : pool;
  return list[Math.floor(random() * list.length)];
}
