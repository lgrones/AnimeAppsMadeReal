import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { flush } from '@sentry/browser';
import { Errors } from '../../src/services/errors';

const sent = vi.fn(async (_url: string, _request: { body: unknown }) => new Response());

beforeAll(() => {
    vi.stubEnv('PROD', true);
    vi.stubGlobal('navigator', { onLine: true, userAgent: 'test' });
    vi.stubGlobal('fetch', sent);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    Errors.start();
});

beforeEach(() => sent.mockClear());

afterAll(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

test('an error is sent with its cause', async () => {
    Errors.note('Could not load it', new Error('no permission'));
    await flush();

    expect(sent).toHaveBeenCalledOnce();
    expect(String(sent.mock.calls[0]?.[1].body)).toContain('no permission');
});

test('a lost connection is not sent, also not as the cause of something else', async () => {
    const lost = new Error('Firebase: Error (auth/network-request-failed).');

    Errors.report(lost);
    Errors.note('Guest will not count as online', lost);
    await flush();

    expect(sent).not.toHaveBeenCalled();
});
