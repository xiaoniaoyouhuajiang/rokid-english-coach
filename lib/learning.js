const DAY = 86400000;
const INTERVALS = [0, 1, 3, 7, 14, 30];

export function dueCards(cards, now = Date.now()) {
  return cards.filter((card) => card.due <= now).sort((a, b) => a.due - b.due);
}

export function gradeCard(card, remembered, now = Date.now()) {
  const box = remembered ? Math.min((card.box || 0) + 1, INTERVALS.length - 1) : 0;
  return { ...card, box, due: now + (remembered ? INTERVALS[box] * DAY : 10 * 60000) };
}

export function nextDueCard(cards, now = Date.now()) {
  return cards.filter((card) => card.due > now).sort((a, b) => a.due - b.due)[0] || null;
}

export function formatWait(ms) {
  if (ms <= 60000) return 'under 1 min';
  const mins = Math.ceil(ms / 60000);
  if (mins < 60) return mins + ' min';
  const hours = Math.ceil(ms / 3600000);
  if (hours < 24) return hours + ' hr';
  const days = Math.round(ms / DAY);
  return days + (days === 1 ? ' day' : ' days');
}

export function saveCard(cards, entry, now = Date.now()) {
  const id = [entry.term, entry.scene].map((text) => text.trim().toLowerCase()).join('|');
  const existing = cards.find((card) => card.id === id);
  if (existing) {
    return cards.map((card) => card.id === id ? { ...card, ...entry } : card);
  }
  return [...cards, { ...entry, id, box: 0, due: now }];
}

function words(text) {
  return text.toLowerCase().replace(/’/g, "'").match(/[a-z0-9]+(?:'[a-z0-9]+)*/g) || [];
}

export function compareWords(target, heard) {
  const expected = words(target);
  const actual = words(heard);
  const editCost = expected.length + 1;
  const grid = Array.from({ length: expected.length + 1 }, (_, i) =>
    Array.from({ length: actual.length + 1 }, (_, j) => i === 0 || j === 0 ? (i + j) * editCost : 0));
  for (let i = 1; i <= expected.length; i++) {
    for (let j = 1; j <= actual.length; j++) {
      grid[i][j] = Math.min(grid[i - 1][j] + editCost, grid[i][j - 1] + editCost,
        grid[i - 1][j - 1] + (expected[i - 1] === actual[j - 1] ? -1 : editCost));
    }
  }
  let i = expected.length;
  let j = actual.length;
  const tokens = [];
  const extras = [];
  let errors = 0;
  while (i || j) {
    const matched = i && j && expected[i - 1] === actual[j - 1];
    if (matched && grid[i][j] === grid[i - 1][j - 1] - 1) {
      tokens.unshift({ word: expected[--i], matched: true });
      j--;
      continue;
    }
    errors++;
    if (i && j && grid[i][j] === grid[i - 1][j - 1] + editCost) {
      tokens.unshift({ word: expected[--i], matched: false });
      j--;
    } else if (i && grid[i][j] === grid[i - 1][j] + editCost) {
      tokens.unshift({ word: expected[--i], matched: false });
    } else {
      extras.unshift(actual[--j]);
    }
  }
  return { tokens, extras, score: Math.max(0, Math.round(100 * (1 - errors / Math.max(1, expected.length)))) };
}

export function maskPassage(text, level) {
  if (!level) return text;
  let index = 0;
  return text.replace(/[A-Za-z0-9]+(?:['’][A-Za-z0-9]+)*/g, (word) => {
    const hide = level === 2 || index % 3 === 1;
    index++;
    return hide ? (level === 2 ? word[0] + '…' : '___') : word;
  });
}

export function asrHints(cards, lastReply, target, lang) {
  if (target) return { phrases: [], context: '' };
  const entries = cards.slice(-20).reverse().map((card) => card.term);
  if (lang === 'en-US') {
    return { phrases: [...new Set(entries)].filter(Boolean).slice(0, 12), context: lastReply || '' };
  }
  return { phrases: [], context: lastReply || '' };
}

export function pagesOf(text, max = 220) {
  const lines = [];
  for (const paragraph of text.split(/\n+/).filter(Boolean)) {
    let line = '';
    let width = 0;
    for (const word of paragraph.split(/\s+/)) {
      for (let offset = 0; offset < word.length;) {
        let size = 0;
        let end = offset;
        while (end < word.length && size < max - 2) {
          size += word.charCodeAt(end++) > 255 ? 2 : 1;
        }
        if (line && width + size + 1 > max) {
          lines.push(line);
          line = '';
          width = 0;
        }
        line += (line ? ' ' : '') + word.slice(offset, end);
        width += size + 1;
        offset = end;
      }
    }
    if (line) lines.push(line);
  }
  return lines.length ? lines : [''];
}
