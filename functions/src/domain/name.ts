/** Letters that look like a Latin one. "l" and "I" are the same in many fonts, so both become "i". */
const LOOKALIKES: Record<string, string> = {
    l: 'i', '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't',
    // Cyrillic
    а: 'a', в: 'b', е: 'e', к: 'k', м: 'm', н: 'h', о: 'o', р: 'p', с: 'c', т: 't', у: 'y', х: 'x', і: 'i', ј: 'j', ѕ: 's', ԁ: 'd', ӏ: 'i',
    // Greek
    α: 'a', β: 'b', ε: 'e', ι: 'i', κ: 'k', ν: 'v', ο: 'o', ρ: 'p', τ: 't', υ: 'u', χ: 'x',
};

/** Only read as letters when looking for reserved words. Otherwise "Fuu!" would be another name than "Fuu". */
const SIGNS: Record<string, string> = { '@': 'a', $: 's', '!': 'i', '|': 'i' };

/** The same for all ways to write a text that look alike. Accents go, but not the marks that make が out of か. */
const fold = (text: string): string => {
    const plain = text.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036F]/g, '').normalize('NFC');

    return [...plain].map(letter => LOOKALIKES[letter] ?? letter).join('');
};

const withoutSigns = (text: string): string => text.replace(/[^\p{L}\p{N}]/gu, '');

/** Reserved wherever they appear. */
const RESERVED = ['admin', 'админ', 'moderator', 'official', 'aniapps', '管理人', '管理者', '運営', '公式', 'モデレーター'].map(fold);

/** Only reserved as a word of their own, because they are also a part of harmless names. */
const RESERVED_WORDS = new Set(['mod', 'mods', 'staff', 'support'].map(fold));

/** The author of messages from before there were accounts. */
const GUEST = fold('Guest');

const HARMLESS = fold('badminton');

/** Whether a name sounds like somebody who runs this place. */
const isReserved = (name: string): boolean => {
    const readable = fold([...name].map(sign => SIGNS[sign] ?? sign).join('')).replaceAll('rn', 'm');
    const spellings = [fold(name), readable].map(spelling => withoutSigns(spelling).replaceAll(HARMLESS, ''));
    const words = fold(name).split(/[^\p{L}\p{N}]+/u);

    return spellings.some(spelling => spelling === GUEST || RESERVED.some(word => spelling.includes(word))) || words.some(word => RESERVED_WORDS.has(word));
};

/** Two names with the same key can't exist at once. Encoded, because the database refuses some characters in keys. */
const keyOf = (name: string): string => {
    const folded = fold(name);

    // Some names have no letters at all.
    return Buffer.from(withoutSigns(folded) || folded.replace(/\s/gu, '')).toString('base64url');
};

export const Name = { isReserved, keyOf };
