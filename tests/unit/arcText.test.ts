import { afterEach, expect, test, vi } from 'vitest';
import { ArcText } from '@domain/arcText';

afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
});

test.each([
    ['no emoji, only 1 and #2 ©', ['no emoji, only 1 and #2 ©']],
    ['Ok 😊 bye', ['Ok ', '😊', ' bye']],
    ['😂😂', ['', '😂😂', '']],
    ['👩‍❤️‍👨 and 👋🏽', ['', '👩‍❤️‍👨', ' and ', '👋🏽', '']],
    ['❤️🇯🇵1️⃣☝🏽', ['', '❤️🇯🇵1️⃣☝🏽', '']],
    ['ヾ(≧▽≦*)o', ['ヾ(≧▽≦*)o']],
])('finds the emoji in %s', (line, parts) => expect(ArcText.splitEmoji(line)).toEqual(parts));

test('wraps text in browsers without a segmenter', async () => {
    vi.stubGlobal('Intl', {});
    vi.resetModules();

    const { ArcText: old } = await import('@domain/arcText');
    const measure = (text: string) => text.length * 10;

    expect(old.wrap('これから仲良くしてね', 50, measure).join('')).toBe('これから仲良くしてね');
    expect(old.wrap('one two three', 70, measure)).toEqual(['one two', 'three']);
});
