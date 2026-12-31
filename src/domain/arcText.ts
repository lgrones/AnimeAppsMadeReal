/** Returns the width of a text in scene units. */
export type Measure = (text: string) => number;

const words = new Intl.Segmenter(undefined, { granularity: 'word' });
const characters = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

const splitTooWide = (word: string, maxWidth: number, measure: Measure): string[] =>
    measure(word) <= maxWidth ? [word] : Array.from(characters.segment(word), part => part.segment);

/** Closing punctuation never starts a line, so it is glued to the word before it. */
const isClosing = (text: string): boolean => /^[\p{Pe}\p{Pf}.,!?:;…、。！？ー～]+$/u.test(text);

/** Only Japanese may break inside a run without spaces. Everything else, like ヾ(≧▽≦*)o, stays in one piece. */
const isJapanese = (run: string): boolean => /[\p{Script=Han}ぁ-んァ-ヶ]{2}/u.test(run);

const splitRun = (run: string): string[] => (isJapanese(run) ? Array.from(words.segment(run), part => part.segment) : [run]);

const piecesOf = (text: string): string[] =>
    text.split(/(\s+)/).filter(Boolean).flatMap(splitRun).reduce<string[]>((pieces, piece) => {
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

export const ArcText = { wrap };
