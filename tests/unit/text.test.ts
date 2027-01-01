import { expect, test } from 'vitest';
import { Message } from '@domain/message';
import { Text } from '../../functions/src/domain/text';

test.each([
    'I pray that this will get better! ヾ(≧▽≦*)o I BELIEVE IN YOU!',
    'あんたも登録しておいてね。今日みたいに連絡の行き違いが無いよ',
    '次こそはぼた餅食べてくださいね。有無は言わせない。',
    '女の子が好き、嫌いじゃない', 'パチンコ屋', 'Fuu, Togo, Itsuki, Yuna and Karin', 'Fukuoka shiitake', 'oh shit', 'まだ死ねない',
    'I like it. me too', 'so...me?', 'What a fickle classic assassin, Scunthorpe',
    'Scheiße, das war knapp', 'Der Fischer fischt', '👨‍👩‍👧 family', 'ok', '3.5 / 10', 'a b c d', 'oh no.wait', 'Vol.2/3', 'z.B./usw.', 'and/or', '120 km/h...',
])('allows %s', text => expect(Text.checkMessage(Text.clean(text))).toBeNull());

test.each([
    ['fuck you', 'blocked-word'], ['f u c k you', 'blocked-word'], ['motherfucker', 'blocked-word'], ['fuuuck', 'blocked-word'], ['n1gger', 'blocked-word'], ['kill yourself', 'blocked-word'],
    ['du Hurensohn', 'blocked-word'], ['F1ck dich', 'blocked-word'], ['f.i.c.k dich', 'blocked-word'],
    ['死ね', 'blocked-word'], ['チンコ', 'blocked-word'], ['ﾁﾝｺ', 'blocked-word'], ['ち ん こ', 'blocked-word'], ['ぶっ殺す', 'blocked-word'],
    ['fu\u200Bck', 'blocked-word'],
    ['see https://evil.example', 'link'], ['go to evil.com now', 'link'], ['discord.gg/abc', 'link'], ['Y.com', 'link'], ['t.me/abc', 'link'], ['youtu.be/dQw4', 'link'], ['evil.ai', 'link'], ['evil.zip/x', 'link'], ['evil (dot) com', 'link'],
    ['   \u200B ', 'empty'], ['a'.repeat(Message.MAX_LENGTH + 1), 'too-long'], ['Z̷̢̨̛̛̗a̷̢̨̛̗l̷̢̨̛̗go', 'garbled'],
])('rejects %s', (text, problem) => expect(Text.checkMessage(Text.clean(text))).toBe(problem));

test('counts characters, not UTF-16 units', () => expect(Text.checkMessage('😀'.repeat(Message.MAX_LENGTH))).toBeNull());

test('messages keep their line breaks, but not empty lines or more than five', () => {
    expect(Text.cleanLines(' one \r\n\n\n two  three ')).toBe('one\ntwo three');
    expect(Text.cleanLines('1\n2\n3\n4\n5\n6\n7')).toBe('1\n2\n3\n4\n5 6 7');
    expect(Text.clean('a\nname')).toBe('a name');
});

test('a line break hides nothing', () => {
    expect(Text.checkMessage(Text.cleanLines('f\nu\nc\nk you'))).toBe('blocked-word');
    expect(Text.checkMessage(Text.cleanLines('fine\nevil.com'))).toBe('link');
    expect(Text.checkMessage(Text.cleanLines('\n \n'))).toBe('empty');
});
