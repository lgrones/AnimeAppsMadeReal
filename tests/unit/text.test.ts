import { expect, test } from 'vitest';
import { Text } from '../../functions/src/domain/text';

test.each([
    'I pray that this will get better! ヾ(≧▽≦*)o I BELIEVE IN YOU!',
    'あんたも登録しておいてね。今日みたいに連絡の行き違いが無いよ',
    '次こそはぼた餅食べてくださいね。有無は言わせない。',
    '女の子が好き、嫌いじゃない', 'パチンコ屋', 'Fuu, Togo, Itsuki, Yuna and Karin', 'Fukuoka shiitake', 'oh shit', 'まだ死ねない',
    'I like it. me too', 'so...me?', 'What a fickle classic assassin, Scunthorpe',
    'Scheiße, das war knapp', 'Der Fischer fischt', '👨‍👩‍👧 family', 'ok', '3.5 / 10', 'a b c d',
])('allows %s', text => expect(Text.checkMessage(Text.clean(text))).toBeNull());

test.each([
    ['fuck you', 'blocked-word'], ['f u c k you', 'blocked-word'], ['motherfucker', 'blocked-word'], ['fuuuck', 'blocked-word'], ['n1gger', 'blocked-word'], ['kill yourself', 'blocked-word'],
    ['du Hurensohn', 'blocked-word'], ['F1ck dich', 'blocked-word'], ['f.i.c.k dich', 'blocked-word'],
    ['死ね', 'blocked-word'], ['チンコ', 'blocked-word'], ['ﾁﾝｺ', 'blocked-word'], ['ち ん こ', 'blocked-word'], ['ぶっ殺す', 'blocked-word'],
    ['fu\u200Bck', 'blocked-word'],
    ['see https://evil.example', 'link'], ['go to evil.com now', 'link'], ['discord.gg/abc', 'link'], ['evil (dot) com', 'link'],
    ['   \u200B ', 'empty'], ['a'.repeat(161), 'too-long'], ['Z̷̢̨̛̛̗a̷̢̨̛̗l̷̢̨̛̗go', 'garbled'],
])('rejects %s', (text, problem) => expect(Text.checkMessage(Text.clean(text))).toBe(problem));

test('counts characters, not UTF-16 units', () => expect(Text.checkMessage('😀'.repeat(160))).toBeNull());
