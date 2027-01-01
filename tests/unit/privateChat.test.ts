import { expect, test } from 'vitest';
import { PrivateChat } from '@domain/privateChat';
import { PrivateChat as ServerChat } from '../../functions/src/domain/privateChat';
import { RateLimit } from '../../functions/src/domain/rateLimit';

test('website and server agree on the id of a chat, whoever starts it', () => {
    expect(PrivateChat.idFor('b', 'a')).toBe('a_b');
    expect(ServerChat.idFor('a', 'b')).toBe(PrivateChat.idFor('b', 'a'));
});

test('whoever opens a chat writes once, then waits for the answer', () => {
    expect(ServerChat.mayWrite({ opener: null, isAnswered: null }, 'a')).toBe(true);
    expect(ServerChat.mayWrite({ opener: 'a', isAnswered: null }, 'a')).toBe(false);
    expect(ServerChat.mayWrite({ opener: 'a', isAnswered: null }, 'b')).toBe(true);
    expect(ServerChat.mayWrite({ opener: 'a', isAnswered: true }, 'a')).toBe(true);
});

test('new chats are limited per hour, however slowly they are started', () => {
    let limit: RateLimit | null = null;

    for (let i = 0; i < 5; i += 1) limit = RateLimit.take('newChat', limit, i * 60_000);

    expect(limit).not.toBeNull();
    expect(RateLimit.take('newChat', limit, 6 * 60_000)).toBeNull();
    expect(RateLimit.take('newChat', limit, 61 * 60_000)).not.toBeNull();
});

test('the list explains why nothing can be written', () => {
    const chat: PrivateChat = { id: 'a_b', partner: { uid: 'b', name: 'Togo', fairy: null }, last: null, since: 0, unread: 0, isWaiting: true, isBlocked: false, isMuted: false };

    expect(PrivateChat.lockReason(chat)).toBe('Waiting for Togo to answer…');
    expect(PrivateChat.lockReason({ ...chat, isBlocked: true })).toBe('You blocked Togo.');
    expect(PrivateChat.lockReason({ ...chat, isWaiting: false })).toBeNull();
});
