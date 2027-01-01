import { expect, test } from 'vitest';
import { Device } from '../../functions/src/domain/device';
import { Message } from '../../functions/src/domain/message';

const keys = { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) };

test.each([
    'https://fcm.googleapis.com/fcm/send/abc',
    'https://jmt17.google.com/fcm/send/abc',
    'https://updates.push.services.mozilla.com/wpush/v2/abc',
    'https://web.push.apple.com/abc',
    'https://wns2-par02p.notify.windows.com/w/?token=abc',
])('accepts the push service %s', endpoint => {
    expect(Device.parseAddress({ endpoint, keys })).toEqual({ endpoint, ...keys });
});

test.each([
    'http://fcm.googleapis.com/fcm/send/abc',
    'https://fcm.googleapis.com:8443/abc',
    'https://fcm.googleapis.com.evil.example/abc',
    'https://fcm.googleapis.com@evil.example/abc',
    'https://127.0.0.1/abc',
    'https://metadata.google.internal/',
    'not an address',
])('sends nothing to %s', endpoint => {
    expect(Device.parseAddress({ endpoint, keys })).toBeNull();
});

test('refuses incomplete subscriptions', () => {
    const endpoint = 'https://web.push.apple.com/abc';

    for (const broken of [null, 'text', { endpoint }, { endpoint, keys: { ...keys, auth: 'short' } }]) expect(Device.parseAddress(broken)).toBeNull();
});

test('only new messages are worth a notification', () => {
    const message: Message = { uid: 'a', name: 'Fuu', fairy: 'inugami', text: 'hi', ts: 1_000_000 };

    expect(Message.isRecent(message, 1_010_000)).toBe(true);
    expect(Message.isRecent(message, 1_000_000 + 60 * 60_000)).toBe(false);
});
