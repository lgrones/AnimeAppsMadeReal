import { setTimeout as sleep } from 'node:timers/promises';
import { type FirebaseApp, deleteApp, initializeApp } from 'firebase/app';
import { GoogleAuthProvider, connectAuthEmulator, getAuth, signInAnonymously, signInWithCredential } from 'firebase/auth';
import { connectDatabaseEmulator, get, getDatabase, goOffline, ref, set } from 'firebase/database';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const PROJECT = 'demo-aniapps';
const NAMESPACE = `${PROJECT}-default-rtdb`;
/** An id as Firebase makes them, for one open tab. */
const TAB = '-Oabcdefghijklmnopqr';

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
            return { ok: (await httpsCallable(functions, name)(data)).data as { id: string; code: string } };
        } catch (error) {
            return { refused: (error as { details?: { reason?: string } }).details?.reason ?? String(error) };
        }
    };

    const canRead = (path: string) => get(ref(db, path)).then(() => true, () => false);

    const canWrite = (path: string, value: unknown) => set(ref(db, path), value).then(() => true, () => false);

    return { uid: user.uid, call, canRead, canWrite };
};

/** Nobody can have the same name twice, so everybody without one of their own gets a number. */
const namedMember = async (name = `Hero ${counter + 1}`) => {
    const member = await connect('member');

    expect(await member.call('saveProfile', { name })).not.toHaveProperty('refused');

    return member;
};

const send = async (member: Awaited<ReturnType<typeof namedMember>>, text = 'hello') => {
    const { ok } = await member.call('sendMessage', { text, fairy: 'kodama' });
    if (!ok) throw new Error('sending failed');

    return ok.id;
};

type Member = Awaited<ReturnType<typeof namedMember>>;

const chatOf = (a: Member, b: Member) => [a.uid, b.uid].toSorted().join('_');

const sendPrivately = async (from: Member, to: Member, text = 'psst') => {
    const { ok, refused } = await from.call('sendPrivateMessage', { to: to.uid, text, fairy: 'gyuki' });
    if (!ok) throw new Error(`sending failed: ${refused}`);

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
        expect(await visitor.canWrite(`presence/someone-else/${TAB}`, true)).toBe(false);
        expect(await visitor.canWrite(`presence/${visitor.uid}`, 'junk')).toBe(false);
        expect(await visitor.canWrite(`presence/${visitor.uid}/${TAB}`, 'junk')).toBe(false);
        expect(await visitor.canWrite(`presence/${visitor.uid}/junk`, true)).toBe(false);
        expect(await visitor.canWrite(`presence/${visitor.uid}/${TAB}`, true)).toBe(true);
        expect(await visitor.canWrite(`presence/${visitor.uid}/${TAB}`, null)).toBe(true);
    }

    // Everybody may know who the admins are, so that nobody else can pass for one.
    expect(await guest.canRead('admins')).toBe(true);

    for (const path of ['/', 'hidden', 'reports', 'bans', 'limits', 'anilist', 'names', 'profiles', `profiles/${member.uid}`]) {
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
        uid: member.uid, name: 'Itsuki', fairy: 'kodama', text: 'Looking\nforward to it.', ts: expect.any(Number),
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

    for (const reporter of [a, a, a, b]) await reporter.call('reportMessage', { id, isReported: true });

    // Taken back, so that the next report is only the second one.
    await a.call('reportMessage', { id, isReported: false });
    expect(Object.keys((await asOwner(`reports/${id}/by`)) as object)).toEqual([b.uid]);
    await a.call('reportMessage', { id, isReported: true });

    expect(await asOwner(`messages/${id}`)).not.toBeNull();
    await c.call('reportMessage', { id });
    expect(await asOwner(`messages/${id}`)).toBeNull();
    expect(await asOwner(`hidden/${id}`)).not.toBeNull();

    expect(await a.call('moderate', { action: 'keep', id, text: 'hello' })).toEqual({ refused: 'admin-only' });
    await admin.call('moderate', { action: 'keep', id, text: 'hello' });

    for (const reporter of [a, b, c]) await reporter.call('reportMessage', { id });

    expect(await asOwner(`messages/${id}`)).not.toBeNull();
    expect(await asOwner(`hidden/${id}`)).toBeNull();
});

test('only the author can edit a message, and the new text has to follow the same rules', async () => {
    const [author, other] = await Promise.all([namedMember(), namedMember()]);
    const id = await send(author, 'helo');

    expect(await other.call('editMessage', { id, text: 'hacked' })).toEqual({ refused: 'not-yours' });
    expect(await author.call('editMessage', { id, text: 'see www.example.com' })).toEqual({ refused: 'link' });
    expect(await author.call('editMessage', { id, text: ' ' })).toEqual({ refused: 'empty' });
    expect(await asOwner(`messages/${id}`)).toMatchObject({ text: 'helo' });

    const before = await asOwner(`messages/${id}`);

    await sleep(2_100);
    await author.call('editMessage', { id, text: ' hello  there ' });
    expect(await asOwner(`messages/${id}`)).toEqual({ ...before, text: 'hello there', isEdited: true });

    await asOwner('settings/paused', true);
    expect(await author.call('editMessage', { id, text: 'paused' })).toEqual({ refused: 'paused' });
    await asOwner('settings/paused', false);

    await asOwner(`bans/${author.uid}`, { name: 'Fuu', ts: 1 });
    expect(await author.call('editMessage', { id, text: 'banned' })).toEqual({ refused: 'banned' });
    await asOwner(`bans/${author.uid}`, null);

    // What is gone stays gone.
    await author.call('deleteMessage', { id });
    await author.call('editMessage', { id, text: 'back again' });
    expect(await asOwner(`messages/${id}`)).toBeNull();
});

test('an edit hides nothing from the admin, and ends the protection of a kept message', async () => {
    const [author, reporter, admin] = await Promise.all([namedMember(), namedMember(), namedMember()]);

    await asOwner(`admins/${admin.uid}`, true);

    const id = await send(author, 'rude');

    await reporter.call('reportMessage', { id, isReported: true });
    await sleep(2_100);
    await author.call('editMessage', { id, text: 'nice' });
    await sleep(2_100);
    await author.call('editMessage', { id, text: 'even nicer' });
    expect(await asOwner(`reports/${id}`)).toMatchObject({ original: 'rude', by: { [reporter.uid]: expect.any(Number) } });

    // Nothing is left of it once nobody reports the message any more.
    await reporter.call('reportMessage', { id, isReported: false });
    expect(await asOwner(`reports/${id}`)).toBeNull();

    // The admin page may still show the text from before the last edit.
    expect(await admin.call('moderate', { action: 'keep', id, text: 'nice' })).toEqual({ refused: 'edited-meanwhile' });
    expect(await asOwner(`reports/${id}`)).toBeNull();
    await admin.call('moderate', { action: 'keep', id, text: 'even nicer' });
    expect(await asOwner(`reports/${id}`)).toEqual({ kept: true });
    await sleep(4_000);
    await author.call('editMessage', { id, text: 'rude again' });
    expect(await asOwner(`reports/${id}`)).toBeNull();
});

test('an edited private message changes for both, also in their lists, but not for somebody who was blocked', async () => {
    const [fuu, togo] = await Promise.all([namedMember('Fuu'), namedMember('Togo')]);
    const chat = chatOf(fuu, togo);
    const first = await sendPrivately(fuu, togo, 'frist');
    const last = await sendPrivately(togo, fuu, 'lsat');

    expect(await fuu.call('editPrivateMessage', { chat, id: last, text: 'hacked' })).toEqual({ refused: 'not-yours' });

    await sleep(1_100);
    await fuu.call('editPrivateMessage', { chat, id: first, text: 'first' });
    expect(await asOwner(`chats/${chat}/messages/${first}`)).toMatchObject({ text: 'first', isEdited: true });
    expect(await asOwner(`inbox/${togo.uid}/${chat}/last`)).toMatchObject({ text: 'lsat' });

    await sleep(1_100);
    await togo.call('editPrivateMessage', { chat, id: last, text: 'last' });

    for (const { uid } of [fuu, togo]) expect(await asOwner(`inbox/${uid}/${chat}/last`)).toMatchObject({ messageId: last, text: 'last', isOwn: uid === togo.uid });

    await togo.call('blockUser', { uid: fuu.uid, isBlocked: true });
    expect(await fuu.call('editPrivateMessage', { chat, id: first, text: 'let me in' })).toEqual({ refused: 'blocked' });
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

test('only the two people in a private chat can read it, and nobody can write it directly', async () => {
    const [fuu, togo, stranger, admin] = await Promise.all([namedMember('Fuu'), namedMember('Togo'), namedMember(), namedMember()]);

    await asOwner(`admins/${admin.uid}`, true);

    const id = await sendPrivately(fuu, togo);
    const chat = chatOf(fuu, togo);

    for (const member of [fuu, togo]) {
        expect(await member.canRead(`chats/${chat}/messages`)).toBe(true);
        expect(await member.canRead(`inbox/${member.uid}`)).toBe(true);
    }

    for (const other of [stranger, admin, await connect('guest')]) {
        for (const path of ['chats', `chats/${chat}`, `chats/${chat}/messages`, `chats/${chat}/messages/${id}`, 'inbox', `inbox/${fuu.uid}`, `inbox/${fuu.uid}/${chat}/last`, 'blocks']) {
            expect(await other.canRead(path), path).toBe(false);
        }

        expect(await other.canWrite(`chats/${chat}/members/${other.uid}`, true)).toBe(false);
        expect(await other.canWrite(`inbox/${togo.uid}/${chat}/unread`, 0)).toBe(false);
    }

    expect(await stranger.canRead('privateReports')).toBe(false);
    expect(await togo.canWrite(`chats/${chat}/messages/${id}/text`, 'hacked')).toBe(false);
    expect(await togo.canWrite(`chats/${chat}/isAnswered`, true)).toBe(false);
    expect(await togo.canWrite(`inbox/${togo.uid}/${chat}/unread`, 5)).toBe(false);
    expect(await togo.canWrite(`inbox/${togo.uid}/made-up/unread`, 0)).toBe(false);
    expect(await togo.canWrite(`inbox/${togo.uid}/${chat}/unread`, 0)).toBe(true);
    expect(await togo.canWrite(`inbox/${togo.uid}/${chat}/isMuted`, true)).toBe(true);
    expect(await togo.canWrite(`inbox/${togo.uid}/${chat}/isMuted`, 'junk')).toBe(false);
    expect(await togo.canWrite(`inbox/${togo.uid}/${chat}/isMuted`, null)).toBe(true);
    expect(await fuu.canWrite(`inbox/${togo.uid}/${chat}/isMuted`, true)).toBe(false);
});

test('a stranger gets one message until the other one answers', async () => {
    const [fuu, togo] = await Promise.all([namedMember('Fuu'), namedMember('Togo')]);
    const chat = chatOf(fuu, togo);

    await sendPrivately(fuu, togo, 'hello?');
    expect(await fuu.call('sendPrivateMessage', { to: togo.uid, text: 'HELLO??', fairy: 'gyuki' })).toEqual({ refused: 'not-answered' });
    expect(await asOwner(`inbox/${fuu.uid}/${chat}`)).toMatchObject({ uid: togo.uid, name: 'Togo', isWaiting: true, unread: 0, last: { text: 'hello?', isOwn: true } });
    expect(await asOwner(`inbox/${togo.uid}/${chat}`)).toMatchObject({ uid: fuu.uid, name: 'Fuu', fairy: 'gyuki', unread: 1, last: { text: 'hello?', isOwn: false } });

    await sendPrivately(togo, fuu, 'hi!');
    await sleep(1_100);
    await sendPrivately(fuu, togo, 'how are you?');
    expect(await asOwner(`inbox/${fuu.uid}/${chat}/isWaiting`)).toBeNull();
    expect(Object.values(await asOwner(`chats/${chat}/messages`)).map(message => (message as { text: string }).text)).toEqual(['hello?', 'hi!', 'how are you?']);
});

test('private messages need a login, a real recipient and clean text', async () => {
    const [fuu, togo] = await Promise.all([namedMember('Fuu'), namedMember('Togo')]);
    const guest = await connect('guest');
    const message = { to: togo.uid, text: 'hi', fairy: 'gyuki' };

    expect(await guest.call('sendPrivateMessage', message)).toEqual({ refused: 'login-required' });
    expect(await fuu.call('sendPrivateMessage', { ...message, to: fuu.uid })).toEqual({ refused: 'bad-request' });
    expect(await fuu.call('sendPrivateMessage', { ...message, to: '../messages' })).toEqual({ refused: 'bad-request' });
    expect(await fuu.call('sendPrivateMessage', { ...message, text: 'look at evil.com' })).toEqual({ refused: 'link' });
    expect(await fuu.call('sendPrivateMessage', { ...message, to: 'nobody' })).toEqual({ refused: 'unknown-user' });
    expect(await asOwner('chats')).toBeNull();
});

test('nobody can open many chats at once', async () => {
    const sender = await namedMember();
    const others = await Promise.all(Array.from({ length: 6 }, () => namedMember()));
    const results = [];

    for (const other of others) {
        results.push(await sender.call('sendPrivateMessage', { to: other.uid, text: 'hi', fairy: 'gyuki' }));
        await sleep(1_100);
    }

    expect(results.slice(0, 5).every(result => 'ok' in result)).toBe(true);
    expect(results[5]).toEqual({ refused: 'too-many-chats' });
});

test('blocking stops messages in both directions until it is undone', async () => {
    const [fuu, togo, stranger] = await Promise.all([namedMember('Fuu'), namedMember('Togo'), namedMember()]);
    const chat = chatOf(fuu, togo);

    await sendPrivately(fuu, togo);
    await sendPrivately(togo, fuu);
    await togo.call('blockUser', { uid: fuu.uid, isBlocked: true });
    expect(await asOwner(`inbox/${togo.uid}/${chat}/isBlocked`)).toBe(true);
    expect(await fuu.call('sendPrivateMessage', { to: togo.uid, text: 'hey', fairy: 'gyuki' })).toEqual({ refused: 'blocked' });
    expect(await togo.call('sendPrivateMessage', { to: fuu.uid, text: 'hey', fairy: 'gyuki' })).toEqual({ refused: 'blocked' });
    expect(await stranger.call('blockUser', { uid: fuu.uid, isBlocked: true })).toEqual({ refused: 'bad-request' });

    await togo.call('blockUser', { uid: fuu.uid, isBlocked: false });
    // The first message may be so recent that the next one is still too fast.
    await vi.waitFor(() => sendPrivately(fuu, togo), { timeout: 2_000, interval: 200 });
});

test('a deleted private message is gone from the chat and from both lists', async () => {
    const [fuu, togo, stranger] = await Promise.all([namedMember('Fuu'), namedMember('Togo'), namedMember()]);
    const chat = chatOf(fuu, togo);

    await sendPrivately(fuu, togo, 'first');

    const id = await sendPrivately(togo, fuu, 'a secret');

    expect(await fuu.call('deletePrivateMessage', { chat, id })).toEqual({ refused: 'not-yours' });
    expect(await stranger.call('deletePrivateMessage', { chat, id })).toEqual({ refused: 'bad-request' });
    expect(await stranger.call('reportPrivateMessage', { chat, id })).toEqual({ refused: 'bad-request' });
    await togo.call('deletePrivateMessage', { chat, id });

    expect(JSON.stringify(await asOwner(''))).not.toContain('a secret');
    expect(await asOwner(`inbox/${fuu.uid}/${chat}/last`)).toMatchObject({ text: 'first', isOwn: true });
    expect(await asOwner(`inbox/${togo.uid}/${chat}/last`)).toMatchObject({ text: 'first', isOwn: false });
});

test('the admin sees only reported private messages and can keep, remove or ban', async () => {
    const [troll, victim, admin] = await Promise.all([namedMember('Troll'), namedMember('Togo'), namedMember()]);
    const chat = chatOf(troll, victim);

    await asOwner(`admins/${admin.uid}`, true);

    const first = await sendPrivately(troll, victim, 'rude');

    await sendPrivately(victim, troll, 'stop it');
    expect(await troll.call('reportPrivateMessage', { chat, id: first })).toEqual({ refused: 'own-message' });

    await victim.call('reportPrivateMessage', { chat, id: first });
    await victim.call('reportPrivateMessage', { chat, id: first, isReported: false });
    expect(await asOwner(`privateReports/${first}`)).toBeNull();
    await victim.call('reportPrivateMessage', { chat, id: first, isReported: true });
    expect(await admin.canRead('privateReports')).toBe(true);
    expect(await asOwner('privateReports')).toEqual({ [first]: { chat, message: expect.objectContaining({ text: 'rude', uid: troll.uid }) } });

    await admin.call('moderate', { action: 'keep', id: first, text: 'rude' });
    expect(await asOwner('privateReports')).toBeNull();
    expect(await asOwner(`chats/${chat}/messages/${first}`)).not.toBeNull();

    await victim.call('reportPrivateMessage', { chat, id: first });
    await admin.call('moderate', { action: 'remove', id: first });
    expect(await asOwner(`chats/${chat}/messages/${first}`)).toBeNull();
    expect(await asOwner('privateReports')).toBeNull();

    await admin.call('moderate', { action: 'ban', id: troll.uid });
    expect(await asOwner('chats')).toBeNull();
    expect(await asOwner('inbox')).toBeNull();
    expect(await victim.call('sendPrivateMessage', { to: troll.uid, text: 'hi', fairy: 'gyuki' })).toEqual({ refused: 'unknown-user' });
});

test('deleting the account also removes private chats, reports and blocks', async () => {
    const [fuu, togo] = await Promise.all([namedMember('Fuu'), namedMember('Togo')]);
    const id = await sendPrivately(fuu, togo);

    await sendPrivately(togo, fuu);
    await togo.call('reportPrivateMessage', { chat: chatOf(fuu, togo), id });
    await togo.call('blockUser', { uid: fuu.uid, isBlocked: true });
    expect(await fuu.call('deleteAccount')).not.toHaveProperty('refused');
    expect(JSON.stringify(await asOwner(''))).not.toContain(fuu.uid);
});

const inviteOf = async (member: Member, renew = false) => {
    const { ok, refused } = await member.call('createInvite', { renew });
    if (!ok) throw new Error(`no invitation: ${refused}`);

    return ok.code;
};

test('an accepted invitation lets both write right away', async () => {
    const [fuu, togo] = await Promise.all([namedMember('Fuu'), namedMember('Togo')]);
    const guest = await connect('guest');
    const code = await inviteOf(fuu);
    const chat = chatOf(fuu, togo);

    expect(await inviteOf(fuu)).toBe(code);
    expect(await guest.call('readInvite', { code })).toEqual({ ok: { name: 'Fuu', isOwn: false, isFromAdmin: false } });
    expect(await fuu.call('readInvite', { code })).toEqual({ ok: { name: 'Fuu', isOwn: true, isFromAdmin: false } });
    expect(await guest.call('acceptInvite', { code })).toEqual({ refused: 'login-required' });
    expect(await fuu.call('acceptInvite', { code })).toEqual({ refused: 'bad-request' });
    expect(await asOwner('chats')).toBeNull();

    expect(await togo.call('acceptInvite', { code })).toEqual({ ok: { uid: fuu.uid, name: 'Fuu' } });
    expect(await asOwner(`inbox/${fuu.uid}/${chat}`)).toMatchObject({ uid: togo.uid, name: 'Togo', unread: 1 });

    await sendPrivately(togo, fuu, 'one');
    // The new chat itself counted as unread. The first message takes its place.
    expect(await asOwner(`inbox/${fuu.uid}/${chat}/unread`)).toBe(1);
    await sleep(1_100);
    await sendPrivately(togo, fuu, 'two');
    await sendPrivately(fuu, togo, 'three');

    // Accepting again changes nothing in the chat.
    await togo.call('acceptInvite', { code });
    expect(Object.keys(await asOwner(`chats/${chat}/messages`))).toHaveLength(3);
});

test('an invitation also ends the wait for an answer', async () => {
    const [fuu, togo] = await Promise.all([namedMember('Fuu'), namedMember('Togo')]);

    await sendPrivately(togo, fuu);
    await togo.call('acceptInvite', { code: await inviteOf(fuu) });
    expect(await asOwner(`inbox/${togo.uid}/${chatOf(fuu, togo)}/isWaiting`)).toBeNull();
    await sleep(1_100);
    await sendPrivately(togo, fuu);
});

test('replaced, wrong and blocked invitations are refused, and nobody can read codes', async () => {
    const [fuu, togo] = await Promise.all([namedMember('Fuu'), namedMember('Togo')]);
    const old = await inviteOf(fuu);
    const code = await inviteOf(fuu, true);

    expect(code).not.toBe(old);

    for (const wrong of [old, 'ABCD2345', '../admins', '', null, { code }]) {
        expect(await togo.call('readInvite', { code: wrong }), String(wrong)).toEqual({ refused: 'invite-gone' });
        expect(await togo.call('acceptInvite', { code: wrong }), String(wrong)).toEqual({ refused: 'invite-gone' });
    }

    for (const path of ['invites', `invites/byUid/${fuu.uid}`, `invites/byCode/${code}`]) expect(await togo.canRead(path), path).toBe(false);

    await togo.call('acceptInvite', { code });
    await fuu.call('blockUser', { uid: togo.uid, isBlocked: true });
    expect(await togo.call('acceptInvite', { code })).toEqual({ refused: 'blocked' });
});

test('invitations of banned and deleted accounts stop working', async () => {
    const [troll, leaver, admin] = await Promise.all([namedMember('Troll'), namedMember('Leaver'), namedMember()]);
    const codes = [await inviteOf(troll), await inviteOf(leaver)];

    await asOwner(`admins/${admin.uid}`, true);
    await admin.call('moderate', { action: 'ban', id: troll.uid });
    await leaver.call('deleteAccount');

    for (const code of codes) expect(await admin.call('readInvite', { code })).toEqual({ refused: 'invite-gone' });

    expect(await asOwner('invites')).toBeNull();
    expect(await troll.call('createInvite')).toEqual({ refused: 'banned' });
});

const subscriptionOf = (device: string, endpoint = `https://fcm.googleapis.com/fcm/send/${device}`) => ({ endpoint, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } });

test('notification settings are kept per device, and only its user can read them', async () => {
    const [fuu, togo] = await Promise.all([namedMember('Fuu'), namedMember('Togo')]);
    const phone = { subscription: subscriptionOf('phone') };

    await fuu.call('saveDevice', { ...phone, private: true });

    const [[id, device] = []] = Object.entries(await asOwner('devices'));

    expect(device).toEqual({ uid: fuu.uid, endpoint: phone.subscription.endpoint, ...phone.subscription.keys, private: true, public: false, ideas: false, reports: false, ts: expect.any(Number) });
    expect(await fuu.canRead(`devices/${id}`)).toBe(true);
    expect(await togo.canRead(`devices/${id}`)).toBe(false);
    expect(await fuu.canRead('devices')).toBe(false);
    expect(await fuu.canWrite(`devices/${id}/uid`, fuu.uid)).toBe(false);

    // Somebody else can't turn them off, but takes over when they use the same browser.
    await togo.call('saveDevice', phone);
    expect(await asOwner(`devices/${id}/uid`)).toBe(fuu.uid);
    await togo.call('saveDevice', { ...phone, public: true });
    expect(await asOwner('devices')).toEqual({ [id ?? '']: expect.objectContaining({ uid: togo.uid, private: false, public: true }) });

    await togo.call('saveDevice', phone);
    expect(await asOwner('devices')).toBeNull();
});

test('notifications only go to real push services, and to ten devices at most', async () => {
    const [guest, fuu] = await Promise.all([connect('guest'), namedMember('Fuu')]);

    expect(await guest.call('saveDevice', { subscription: subscriptionOf('a'), private: true })).toEqual({ refused: 'login-required' });
    expect(await fuu.call('saveDevice', { subscription: subscriptionOf('a', 'https://evil.example/push'), private: true })).toEqual({ refused: 'bad-request' });
    expect(await fuu.call('saveDevice', { private: true })).toEqual({ refused: 'bad-request' });

    for (let i = 0; i < 12; i += 1) await fuu.call('saveDevice', { subscription: subscriptionOf(`device-${i}`), private: true });

    const endpoints = Object.values<{ endpoint: string }>(await asOwner('devices')).map(({ endpoint }) => endpoint);

    expect(endpoints).toHaveLength(10);
    expect(endpoints).not.toContain(subscriptionOf('device-1').endpoint);
    expect(endpoints).toContain(subscriptionOf('device-11').endpoint);

    await fuu.call('deleteAccount');
    expect(await asOwner('devices')).toBeNull();
});

test('the admin removes a public message that nobody reported', async () => {
    const [author, member, admin] = await Promise.all([namedMember(), namedMember(), namedMember()]);

    await asOwner(`admins/${admin.uid}`, true);

    const id = await send(author);

    expect(await member.call('moderate', { action: 'remove', id })).toEqual({ refused: 'admin-only' });
    await admin.call('moderate', { action: 'remove', id });
    expect(await asOwner(`messages/${id}`)).toBeNull();
});

test('a new name replaces the old one on all messages and in the lists of others', async () => {
    const [togo, fuu] = await Promise.all([namedMember('Togo'), namedMember('Fuu')]);
    const [publicId, privateId, other] = await Promise.all([send(togo), sendPrivately(togo, fuu), send(fuu)]);
    const chat = chatOf(togo, fuu);

    await togo.call('saveProfile', { name: 'Mimori' });

    expect(await asOwner(`messages/${publicId}/name`)).toBe('Mimori');
    expect(await asOwner(`chats/${chat}/messages/${privateId}/name`)).toBe('Mimori');
    expect(await asOwner(`inbox/${fuu.uid}/${chat}/name`)).toBe('Mimori');
    expect(await asOwner(`inbox/${togo.uid}/${chat}/name`)).toBe('Fuu');
    expect(await asOwner(`messages/${other}/name`)).toBe('Fuu');
});

test('ideas are stored apart from the public chat, and everything else works there too', async () => {
    const [author, a, b, c, admin, guest] = await Promise.all([namedMember('Karin'), namedMember(), namedMember(), namedMember(), namedMember(), connect('guest')]);

    await asOwner(`admins/${admin.uid}`, true);

    expect(await author.call('sendMessage', { room: 'bans', text: 'hi', fairy: 'kodama' })).toEqual({ refused: 'bad-request' });

    const { ok } = await author.call('sendMessage', { room: 'ideas', text: 'more udon', fairy: 'kodama' });
    const id = ok?.id ?? '';
    const path = `ideas/${id}`;

    expect(await asOwner('messages')).toBeNull();
    expect(await guest.canRead('ideas')).toBe(true);
    expect(await author.canWrite(`${path}/text`, 'hacked')).toBe(false);

    await author.call('saveProfile', { name: 'Miyoshi' });
    await sleep(2_100);
    expect(await a.call('editMessage', { id, text: 'hacked' })).toEqual({ refused: 'not-yours' });
    await author.call('editMessage', { id, text: 'much more udon' });

    const edited = await asOwner(path);

    expect(edited).toMatchObject({ name: 'Miyoshi', text: 'much more udon', isEdited: true });

    for (const reporter of [a, b, c]) await reporter.call('reportMessage', { id, isReported: true });

    expect(await asOwner(path)).toBeNull();
    expect(await asOwner(`reports/${id}/list`)).toBe('ideas');

    // It comes back to where it was, and exactly as it was.
    await admin.call('moderate', { action: 'keep', id, text: 'much more udon' });
    expect(await asOwner(path)).toEqual(edited);
    expect(await asOwner('messages')).toBeNull();
    expect(await asOwner('hidden')).toBeNull();

    await admin.call('moderate', { action: 'remove', id });
    expect(await asOwner(path)).toBeNull();
});

test('nothing of a deleted or banned account stays among the ideas', async () => {
    const [leaving, troll, admin] = await Promise.all([namedMember(), namedMember(), namedMember()]);

    await asOwner(`admins/${admin.uid}`, true);

    for (const member of [leaving, troll]) {
        expect(await member.call('sendMessage', { room: 'ideas', text: 'an idea', fairy: 'gyuki' })).not.toHaveProperty('refused');
    }

    await leaving.call('deleteAccount');
    await admin.call('moderate', { action: 'ban', id: troll.uid });
    expect(await asOwner('ideas')).toBeNull();
});

test('only admins can ask for notifications about reports', async () => {
    const [member, admin] = await Promise.all([namedMember(), namedMember()]);

    await asOwner(`admins/${admin.uid}`, true);
    await member.call('saveDevice', { subscription: subscriptionOf('member'), private: true, reports: true });
    await admin.call('saveDevice', { subscription: subscriptionOf('admin'), reports: true });

    const devices = Object.values<{ uid: string; reports: boolean }>(await asOwner('devices'));

    expect(devices.find(({ uid }) => uid === member.uid)?.reports).toBe(false);
    expect(devices.find(({ uid }) => uid === admin.uid)?.reports).toBe(true);
});

test('messages from before there were accounts have nobody to ban', async () => {
    const admin = await namedMember();

    await asOwner(`admins/${admin.uid}`, true);
    await asOwner('messages/-Oaaaaaaaaaaaaaaaaaa', { uid: 'before-2027', name: 'Guest', fairy: 'kodama', text: 'old', ts: 1 });

    expect(await admin.call('moderate', { action: 'ban', id: 'before-2027' })).toEqual({ refused: 'bad-request' });
    expect(await asOwner('messages/-Oaaaaaaaaaaaaaaaaaa/text')).toBe('old');
});

test('nobody gets a name that somebody else has, or one that looks like it', async () => {
    const [fuu, other] = await Promise.all([namedMember('Fuu'), namedMember('Togo')]);

    for (const name of ['Fuu', 'fuu', 'F u u', 'Fuu!']) expect(await other.call('saveProfile', { name }), name).toEqual({ refused: 'name-taken' });

    expect(await asOwner(`profiles/${other.uid}/name`)).toBe('Togo');
    expect(await fuu.call('saveProfile', { name: 'FUU' })).not.toHaveProperty('refused');

    // Whoever moves on to another name leaves the old one to others.
    expect(await fuu.call('saveProfile', { name: 'Inubouzaki' })).not.toHaveProperty('refused');
    expect(await other.call('saveProfile', { name: 'Fuu' })).not.toHaveProperty('refused');
    expect(await fuu.call('saveProfile', { name: 'Fuu' })).toEqual({ refused: 'name-taken' });

    await other.call('deleteAccount');
    expect(await fuu.call('saveProfile', { name: 'Fuu' })).not.toHaveProperty('refused');
    expect(Object.values(await asOwner('names'))).toEqual([fuu.uid]);
});

test('two people who want the same name at once do not both get it', async () => {
    const members = await Promise.all(Array.from({ length: 4 }, () => connect('member')));
    const answers = await Promise.all(members.map(member => member.call('saveProfile', { name: 'Sonoko' })));

    expect(answers.filter(answer => 'ok' in answer)).toHaveLength(1);
});

test('only admins can have a name that sounds like one, and only they are marked on invitations', async () => {
    const [member, admin] = await Promise.all([namedMember(), namedMember('Boss')]);

    await asOwner(`admins/${admin.uid}`, true);

    for (const name of ['Admin', 'Boss • 4dmin', 'Moderator']) expect(await member.call('saveProfile', { name }), name).toEqual({ refused: 'name-reserved' });

    expect(await admin.call('saveProfile', { name: 'Boss • Admin' })).not.toHaveProperty('refused');

    const { ok } = await admin.call('createInvite');

    expect(await member.call('readInvite', { code: ok?.code })).toEqual({ ok: { name: 'Boss • Admin', isOwn: false, isFromAdmin: true } });
});
