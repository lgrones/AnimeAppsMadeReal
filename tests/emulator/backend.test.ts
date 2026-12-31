import { type FirebaseApp, deleteApp, initializeApp } from 'firebase/app';
import { GoogleAuthProvider, connectAuthEmulator, getAuth, signInAnonymously, signInWithCredential } from 'firebase/auth';
import { connectDatabaseEmulator, get, getDatabase, goOffline, ref, set } from 'firebase/database';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';
import { afterEach, beforeEach, expect, test } from 'vitest';

const PROJECT = 'demo-aniapps';
const NAMESPACE = `${PROJECT}-default-rtdb`;
const apps: FirebaseApp[] = [];
let counter = 0;

/** Reads or writes past the rules, like the Firebase console does. */
const asOwner = async (path: string, value?: unknown) => {
    const response = await fetch(`http://127.0.0.1:9000/${path}.json?ns=${NAMESPACE}`, {
        method: value === undefined ? 'GET' : 'PUT',
        headers: { Authorization: 'Bearer owner' },
        ...(value === undefined ? {} : { body: JSON.stringify(value) }),
    });

    return response.json();
};

const connect = async (kind: 'guest' | 'member') => {
    counter += 1;

    const app = initializeApp({ apiKey: 'demo', projectId: PROJECT }, `app-${counter}`);

    apps.push(app);

    const auth = getAuth(app);

    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });

    const db = getDatabase(app, `http://127.0.0.1:9000?ns=${NAMESPACE}`);

    connectDatabaseEmulator(db, '127.0.0.1', 9000);

    const functions = getFunctions(app, 'europe-west1');

    connectFunctionsEmulator(functions, '127.0.0.1', 5001);

    const { user } = kind === 'guest'
        ? await signInAnonymously(auth)
        : await signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub: `u${counter}-${Date.now()}`, email: `u${counter}@example.com`, email_verified: true })));

    const call = async (name: string, data: object = {}) => {
        try {
            return { ok: (await httpsCallable(functions, name)(data)).data as { id: string } };
        } catch (error) {
            return { refused: (error as { details?: { reason?: string } }).details?.reason ?? String(error) };
        }
    };

    const canRead = (path: string) => get(ref(db, path)).then(() => true, () => false);

    const canWrite = (path: string, value: unknown) => set(ref(db, path), value).then(() => true, () => false);

    return { uid: user.uid, call, canRead, canWrite };
};

const namedMember = async (name = 'Fuu') => {
    const member = await connect('member');

    expect(await member.call('saveProfile', { name })).not.toHaveProperty('refused');

    return member;
};

const send = async (member: Awaited<ReturnType<typeof namedMember>>, text = 'hello') => {
    const { ok } = await member.call('sendMessage', { text, fairy: 'kodama' });
    if (!ok) throw new Error('sending failed');

    return ok.id;
};

beforeEach(async () => { await asOwner('', {}); });

afterEach(async () => {
    for (const app of apps.splice(0)) {
        goOffline(getDatabase(app, `http://127.0.0.1:9000?ns=${NAMESPACE}`));
        await deleteApp(app);
    }
});

test('visitors read messages but write nothing directly', async () => {
    const guest = await connect('guest');
    const member = await namedMember();
    const id = await send(member);

    expect(await guest.canRead('messages')).toBe(true);

    for (const visitor of [guest, member]) {
        expect(await visitor.canWrite('messages', null)).toBe(false);
        expect(await visitor.canWrite(`messages/${id}/text`, 'hacked')).toBe(false);
        expect(await visitor.canWrite(`admins/${visitor.uid}`, true)).toBe(false);
        expect(await visitor.canWrite('settings/paused', true)).toBe(false);
        expect(await visitor.canWrite('presence/someone-else', true)).toBe(false);
        expect(await visitor.canWrite(`presence/${visitor.uid}`, 'junk')).toBe(false);
        expect(await visitor.canWrite(`presence/${visitor.uid}`, true)).toBe(true);
    }

    for (const path of ['/', 'hidden', 'reports', 'bans', 'limits', 'anilist', 'profiles', `profiles/${member.uid}`]) {
        expect(await guest.canRead(path), path).toBe(false);
    }
});

test('sending needs a login and a name', async () => {
    const guest = await connect('guest');

    expect(await guest.call('sendMessage', { text: 'hi', fairy: 'kodama' })).toEqual({ refused: 'login-required' });

    const member = await connect('member');

    expect(await member.call('sendMessage', { text: 'hi', fairy: 'kodama' })).toEqual({ refused: 'name-required' });
});

test('stores the cleaned text with name, fairy and server time', async () => {
    const member = await namedMember('Itsuki');
    const id = await send(member, '  Looking \n forward  to it. ');

    expect(await asOwner(`messages/${id}`)).toEqual({
        uid: member.uid, name: 'Itsuki', fairy: 'kodama', text: 'Looking forward to it.', ts: expect.any(Number),
    });
});

test('refuses bad text, bad input and messages sent too fast', async () => {
    const member = await namedMember();

    expect(await member.call('sendMessage', { text: 'see evil.com', fairy: 'kodama' })).toEqual({ refused: 'link' });
    expect(await member.call('sendMessage', { text: 'hi', fairy: 'dragon' })).toEqual({ refused: 'bad-request' });
    expect(await member.call('sendMessage', { text: { a: 1 }, fairy: 'kodama' })).toEqual({ refused: 'bad-request' });
    expect(await member.call('deleteMessage', { id: '../admins' })).toEqual({ refused: 'bad-request' });
    expect(await member.call('saveProfile', { name: 'Hurensohn' })).toEqual({ refused: 'blocked-word' });
    await send(member);
    expect(await member.call('sendMessage', { text: 'again', fairy: 'kodama' })).toEqual({ refused: 'too-fast' });
});

test('parallel sends cannot get around the rate limit', async () => {
    const member = await namedMember();
    const results = await Promise.all([1, 2, 3, 4].map(n => member.call('sendMessage', { text: `m${n}`, fairy: 'kodama' })));

    expect(results.filter(result => 'ok' in result)).toHaveLength(1);
});

test('members delete only their own messages', async () => {
    const [author, other] = await Promise.all([namedMember(), namedMember()]);
    const id = await send(author);

    expect(await other.call('deleteMessage', { id })).toEqual({ refused: 'not-yours' });
    await author.call('deleteMessage', { id });
    expect(await asOwner(`messages/${id}`)).toBeNull();
});

test('three different reporters hide a message, and the admin can bring it back for good', async () => {
    const [author, a, b, c, admin] = await Promise.all([namedMember(), namedMember(), namedMember(), namedMember(), namedMember()]);

    await asOwner(`admins/${admin.uid}`, true);

    const id = await send(author);

    expect(await author.call('reportMessage', { id })).toEqual({ refused: 'own-message' });

    for (const reporter of [a, a, a, b]) await reporter.call('reportMessage', { id });

    expect(await asOwner(`messages/${id}`)).not.toBeNull();
    await c.call('reportMessage', { id });
    expect(await asOwner(`messages/${id}`)).toBeNull();
    expect(await asOwner(`hidden/${id}`)).not.toBeNull();

    expect(await a.call('moderate', { action: 'keep', id })).toEqual({ refused: 'admin-only' });
    await admin.call('moderate', { action: 'keep', id });

    for (const reporter of [a, b, c]) await reporter.call('reportMessage', { id });

    expect(await asOwner(`messages/${id}`)).not.toBeNull();
    expect(await asOwner(`hidden/${id}`)).toBeNull();
});

test('a ban removes the messages and blocks sending, renaming and re-registering', async () => {
    const [troll, admin] = await Promise.all([namedMember(), namedMember()]);

    await asOwner(`admins/${admin.uid}`, true);

    const id = await send(troll);

    await admin.call('moderate', { action: 'ban', id: troll.uid });
    expect(await asOwner(`messages/${id}`)).toBeNull();

    for (const [name, data] of [['sendMessage', { text: 'hi', fairy: 'kodama' }], ['saveProfile', { name: 'New' }], ['deleteAccount', {}]] as const) {
        expect(await troll.call(name, data)).toEqual({ refused: 'banned' });
    }

    expect(await admin.call('moderate', { action: 'ban', id: admin.uid })).toEqual({ refused: 'own-account' });
});

test('pausing stops everyone but the admin', async () => {
    const [member, admin] = await Promise.all([namedMember(), namedMember()]);

    await asOwner(`admins/${admin.uid}`, true);
    await admin.call('moderate', { action: 'pause' });
    expect(await member.call('sendMessage', { text: 'hi', fairy: 'kodama' })).toEqual({ refused: 'paused' });
    await send(admin);
    await admin.call('moderate', { action: 'resume' });
    await send(member);
});

test('deleting the account removes everything stored about the user', async () => {
    const member = await namedMember();

    await send(member);
    expect(await member.call('deleteAccount')).not.toHaveProperty('refused');
    expect(JSON.stringify(await asOwner(''))).not.toContain(member.uid);
});
