import { RegExpMatcher, englishDataset, englishRecommendedTransformers } from 'obscenity';

// Mild words are allowed. "fuck" is matched below instead: the stock rule also hits "Fuu", a hero, and "Fukuoka".
const NOT_BLOCKED = ['ass', 'boob', 'damn', 'fuck', 'hentai', 'sex', 'shit', 'tit'];
const dataset = englishDataset.removePhrasesIf(({ metadata }) => NOT_BLOCKED.includes(metadata?.originalWord ?? ''));
const english = new RegExpMatcher({ ...dataset.build(), ...englishRecommendedTransformers });

// Slurs, sexual insults and threats. Mild swearing ("scheiße", "くそ") is allowed on purpose.
const german = [
    'arschfick', 'arschloch', 'fick(?!le)', 'fotze', 'hure', 'hurensohn', 'judensau', 'kanake', 'missgeburt', 'neger',
    'nigger', 'nutte', 'schlampe', 'schwanzlutsch', 'schwuchtel', 'titten', 'vergas', 'vergewaltig', 'wichs',
    'heil hitler', 'sieg heil', 'bring dich um',
];

const englishThreats = ['kill yourself', 'kill urself', 'kys', 'heil hitler', 'gas the jews'];
const germanPattern = new RegExp(`(?<![\\p{L}])(?:${german.join('|')})`, 'u');
const englishPattern = new RegExp(`f+u+c+k|(?<![\\p{L}])(?:fuk|fck|fuc|fcuk)(?![\\p{L}])|(?<![\\p{L}])(?:${englishThreats.join('|')})(?![\\p{L}])`, 'u');

// Written in hiragana where possible: katakana is folded to hiragana before matching.
// The lookbehinds spare ぱちんこ (pachinko) and ぷれいぷれい.
const japanesePattern = new RegExp([
    '(?<!ぱ)ちんこ', 'ちんぽ', 'まんこ', '(?<!ぷ)れいぷ', '強姦', '輪姦', '獣姦', '中出し', '射精', '手こき', '肛門', '膣',
    '陰茎', '淫乱', '乱交', '援交', '売春婦', '児童ぽるの', 'にがー', '支那人', 'きちがい', '死ね(?![なばる])', 'ぶっ殺',
    '殺すぞ', '殺してやる',
].join('|'), 'u');

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's', '!': 'i' };


const katakanaToHiragana = (text: string) =>
    text.replace(/[\u30A1-\u30F6]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));

export const hasBlockedWord = (text: string) => {
    const plain = text.normalize('NFKC').toLowerCase().replaceAll('\u200D', '');
    const unleet = plain.replace(/[013457@$!]/g, c => LEET[c]);

    // "f i c k" and "f.i.c.k" -> "fick", only for runs of single letters.
    const joined = unleet.replace(/(?<![\p{L}])(?:\p{L}[\s._*-]+){2,}\p{L}(?![\p{L}])/gu, run => run.replace(/[\s._*-]+/g, ''));
    const kana = katakanaToHiragana(plain).replace(/[\s・.。、*_-]+/gu, '');

    return (
        [plain, joined].some(t => english.hasMatch(t) || englishPattern.test(t) || germanPattern.test(t)) ||
        japanesePattern.test(kana)
    );
};
