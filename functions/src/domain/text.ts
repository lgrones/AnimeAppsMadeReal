import { hasBlockedWord } from './blockedWords.js';

// Keep in sync with src/domain/message.ts of the website.
const MAX_MESSAGE = 500;
const MAX_NAME = 20;
/** More would let a few characters cover the whole screen. */
const MAX_LINES = 5;

export type TextProblem = 'empty' | 'too-long' | 'link' | 'blocked-word' | 'garbled';

const TLDS = 'com|net|org|io|gg|tv|me|co|xyz|ru|cn|jp|de|at|ch|uk|eu|info|biz|dev|app|link|site|online|shop|top|club|live|ly|ai';
/** With a path behind it, any ending counts. Without one, only the known endings do, because people forget the space after a period. */
const linkPattern = new RegExp(`https?:|www\\.|[\\p{L}\\d-](?:\\.|\\s?[([]dot[)\\]]\\s?)(?:${TLDS})(?![\\p{L}\\d])|[\\p{L}\\d-]\\.\\p{L}{2,}/\\S`, 'iu');

/** Removes invisible characters and collapses whitespace. This is the text that gets stored. */
const clean = (raw: string) =>
    raw
        .normalize('NFC')
        .replace(/[\p{Cc}\u2028\u2029]/gu, ' ')
        // Zero-width joiner stays: family and skin tone emoji need it.
        .replace(/[\u00AD\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF\u3164\u115F\u1160]/gu, '')
        .replace(/\s+/gu, ' ')
        .trim();

/** Like `clean`, but keeps line breaks. Empty lines go, and whatever is too much joins the last line. */
const cleanLines = (raw: string) => {
    const lines = raw.split(/\r\n|[\r\n\u2028\u2029]/u).map(clean).filter(Boolean);

    return [...lines.slice(0, MAX_LINES - 1), lines.slice(MAX_LINES - 1).join(' ')].filter(Boolean).join('\n');
};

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

// A line break must not hide what a space would not hide either.
const checkMessage = (text: string) => check(text.replaceAll('\n', ' '), MAX_MESSAGE);

const checkName = (name: string) => check(name, MAX_NAME);

export const Text = { clean, cleanLines, checkMessage, checkName };
