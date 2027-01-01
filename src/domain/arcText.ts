/** Returns the width of a text in scene units, at scale 1. */
export type Measure = (text: string) => number;

const words = new Intl.Segmenter(undefined, { granularity: 'word' });
const characters = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

const splitTooWide = (word: string, maxWidth: number, measure: Measure): string[] =>
    measure(word) <= maxWidth ? [word] : Array.from(characters.segment(word), part => part.segment);

/** Closing punctuation never starts a line, so it is glued to the word before it. */
const isClosing = (text: string): boolean => /^[\p{Pe}\p{Pf}.,!?:;…、。！？ー～]+$/u.test(text);

/** Only Japanese may break inside a run without spaces. Everything else, like ヾ(≧▽≦*)o, stays in one piece. */
const isJapanese = (run: string): boolean => /[\p{Script=Han}ぁ-んァ-ヶ]{2}/u.test(run);

/** Text and the spaces between it, in turns. */
const runsOf = (text: string): string[] => text.split(/(\s+)/).filter(Boolean);

/** Browsers would break something like ヾ(≧▽≦*)o in the middle. Plain words they keep together by themselves. */
const staysWhole = (run: string): boolean => /[^\s\p{Script=Latin}\p{N}\p{P}]/u.test(run) && !isJapanese(run);

const splitRun = (run: string): string[] => (isJapanese(run) ? Array.from(words.segment(run), part => part.segment) : [run]);

const piecesOf = (text: string): string[] =>
    runsOf(text).flatMap(splitRun).reduce<string[]>((pieces, piece) => {
        const previous = pieces.at(-1);
        if (previous?.trim() && isClosing(piece)) return [...pieces.slice(0, -1), previous + piece];

        return [...pieces, piece];
    }, []);

/** Breaks text into lines. Works for Japanese too, which has no spaces between words. */
const wrap = (text: string, maxWidth: number, measure: Measure): string[] => {
    const lines: string[] = [];
    let line = '';

    for (const piece of piecesOf(text).flatMap(word => splitTooWide(word, maxWidth, measure))) {
        if (line && measure((line + piece).trimEnd()) > maxWidth) {
            lines.push(line.trimEnd());
            line = piece.trimStart();
        } else {
            line += piece;
        }
    }

    return line.trim() ? [...lines, line.trimEnd()] : lines;
};

const wrapParagraph = (text: string, maxWidth: number, measure: Measure): string[] => {
    let lines = wrap(text, maxWidth, measure);
    let tooNarrow = maxWidth / 2;
    let wideEnough = maxWidth;

    while (lines.length > 1 && wideEnough - tooNarrow > 10) {
        const width = (tooNarrow + wideEnough) / 2;
        const candidate = wrap(text, width, measure);

        if (candidate.length > lines.length) {
            tooNarrow = width;
        } else {
            lines = candidate;
            wideEnough = width;
        }
    }

    return lines;
};

/**
 * Breaks text into as few lines as possible, all about the same length, so no word is left alone at the end.
 * Line breaks of the author stay.
 */
const wrapEvenly = (text: string, maxWidth: number, measure: Measure): string[] =>
    text.split('\n').flatMap(paragraph => wrapParagraph(paragraph, maxWidth, measure));

export const ArcText = { wrap, wrapEvenly, runsOf, staysWhole };
