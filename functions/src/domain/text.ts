import { hasBlockedWord } from './blockedWords.js';

// Keep in sync with src/domain/message.ts of the website.
const MAX_MESSAGE = 160;
const MAX_NAME = 20;

export type TextProblem = 'empty' | 'too-long' | 'link' | 'blocked-word' | 'garbled';

const TLDS = 'com|net|org|io|gg|tv|me|co|xyz|ru|cn|jp|de|at|ch|uk|eu|info|biz|dev|app|link|site|online|shop|top|club|live|ly';
const linkPattern = new RegExp(`https?:|www\\.|[\\p{L}\\d-]{2,}(?:\\.|\\s?[([]dot[)\\]]\\s?)(?:${TLDS})(?![\\p{L}\\d])`, 'iu');

/** Removes invisible characters and collapses whitespace. This is the text that gets stored. */
const clean = (raw: string) =>
    raw
        .normalize('NFC')
        .replace(/[\p{Cc}\u2028\u2029]/gu, ' ')
        // Zero-width joiner stays: family and skin tone emoji need it.
        .replace(/[\u00AD\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF\u3164\u115F\u1160]/gu, '')
        .replace(/\s+/gu, ' ')
        .trim();

const length = (text: string) => [...text].length;

const check = (text: string, max: number): TextProblem | null => {
    if (!/[\p{L}\p{N}\p{S}\p{P}]/u.test(text)) return 'empty';
    if (length(text) > max) return 'too-long';

    // Stacked accents ("zalgo") spill over the whole screen.
    if (/\p{M}{4,}/u.test(text.normalize('NFD'))) return 'garbled';
    if (linkPattern.test(text.normalize('NFKC'))) return 'link';
    if (hasBlockedWord(text)) return 'blocked-word';

    return null;
};

const checkMessage = (text: string) => check(text, MAX_MESSAGE);

const checkName = (name: string) => check(name, MAX_NAME);

export const Text = { clean, checkMessage, checkName };
