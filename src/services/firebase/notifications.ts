import { get, ref } from 'firebase/database';
import { saveDevice } from './calls';
import { Errors } from '../errors';
import { type Live, live } from '../live';
import { db, usesEmulators } from './client';

/** What a user wants to be told about on this device. */
export interface Topics {
    private: boolean;
    public: boolean;
    /** The room for ideas and news. */
    ideas: boolean;
    /** Reported messages. Only for admins. */
    reports: boolean;
}

const NOTHING: Topics = { private: false, public: false, ideas: false, reports: false };

// Public. Keep in sync with functions/.env.aniapps-40fe8 and scripts/emulators.sh.
const PUBLIC_KEY = usesEmulators
    ? 'BH7QNiZyD8nDU96usyMaKzRL3ljzIxH-YUZ7ZtuxzhT3kFWB_Tlf3PjBZrRsKhhduZ57gob_Hn_w6wl4HU0KIN4'
    : 'BG-IerMjfi5oHAp8eMkZd0oyy4f0_Hl6CAg_5pquT5hkfd8Hee0oHF8Q1qBrUdnGPlAskfeCmBenNGRLy3rQe4A';

/** iPhones only have all of this in the installed app. */
export const isSupported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** Once blocked, a site can't ask again. */
export const isBlocked = () => isSupported && Notification.permission === 'denied';

/** false also as long as the user has not decided. */
export const isAllowed = () => isSupported && Notification.permission === 'granted';

const findRegistration = async () => (isSupported ? await navigator.serviceWorker.getRegistration() : undefined);

const findSubscription = async () => (await (await findRegistration())?.pushManager.getSubscription()) ?? null;

/** Keep in sync with functions/src/domain/device.ts. */
const idFor = async (endpoint: string): Promise<string> => {
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint));

    return btoa(String.fromCharCode(...new Uint8Array(hash))).replaceAll('+', '-').replaceAll('/', '_').replace('=', '');
};

/** null without permission: nothing arrives then, but the server may still know what was turned on before. */
const loadTopics = async (uid: string): Promise<Topics | null> => {
    if (!isAllowed()) return null;

    const subscription = await findSubscription();
    if (!subscription) return NOTHING;

    // Refused if somebody else turned the notifications on in this browser.
    const device = await get(ref(db, `devices/${await idFor(subscription.endpoint)}`)).catch(() => null);
    const saved = device?.val();

    return saved?.uid === uid ? { private: saved.private, public: saved.public, ideas: saved.ideas === true, reports: saved.reports === true } : NOTHING;
};

/** Everything on the page that shows the settings. */
const followers = new Set<{ show: (topics: Topics) => void; reload: () => Promise<void> }>();

/** One change after the other, so that the last one wins. Never fails itself. */
let saving: Promise<unknown> = Promise.resolve();

/** What is saved or about to be for each member, which every change builds on. Missing as long as it could not be looked up. */
const known = new Map<string, Topics>();

const followed = new Map<string, Live<Topics | null>>();

/** What is turned on for a member on this device, null until that is known. */
export const topics = (uid: string): Live<Topics | null> => {
    const found = followed.get(uid) ?? live<Topics | null>(null, set => {
        const showSaved = (saved: Topics | null) => {
            if (saved) known.set(uid, saved);
            else known.delete(uid);

            set(saved ?? NOTHING);
        };

        const reload = () => loadTopics(uid).then(showSaved, (error: unknown) => Errors.note('Could not load the notification settings', error));

        const follower = { show: set, reload };

        followers.add(follower);
        void saving.then(reload);

        return () => followers.delete(follower);
    });

    followed.set(uid, found);

    return found;
};

const turnOff = async () => {
    const subscription = await findSubscription();
    if (!subscription) return;

    try {
        await saveDevice({ subscription: subscription.toJSON(), ...NOTHING });
    } finally {
        await subscription.unsubscribe();
    }
};

/** Some browsers know notifications but have no service that could deliver them. */
const subscribe = async (pushManager: PushManager) => {
    try {
        return await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: PUBLIC_KEY });
    } catch (error) {
        throw Object.assign(new Error('The browser could not subscribe to notifications', { cause: error }), { details: { reason: 'push-unavailable' } });
    }
};

const turnOn = async (wanted: Topics) => {
    await navigator.serviceWorker.register('/sw.js');

    const { pushManager } = await navigator.serviceWorker.ready;

    const subscription = (await pushManager.getSubscription()) ?? (await subscribe(pushManager));

    await saveDevice({ subscription: subscription.toJSON(), ...wanted });
};

const reloadAll = () => Promise.all([...followers].map(({ reload }) => reload()));

const isAnyOn = (topics: Partial<Topics>) => Object.values(topics).some(Boolean);

/**
 * Changes some of the settings and keeps the others. Returns false and changes nothing if the user does not allow
 * notifications. Has to be called right after a click. The page shows the change right away, and goes back to what is
 * really saved if it fails.
 */
export const saveTopics = async (uid: string, change: Partial<Topics>): Promise<boolean> => {
    if (isAnyOn({ ...known.get(uid), ...change }) && (await Notification.requestPermission()) !== 'granted') {
        await reloadAll();

        return false;
    }

    // Only now that there is permission can the other settings be looked up.
    const saved = known.has(uid) ? null : await loadTopics(uid);

    // Another change may have been faster, so what is known by now comes first.
    const wanted = { ...(known.get(uid) ?? saved ?? NOTHING), ...change };

    known.set(uid, wanted);

    for (const { show } of followers) show(wanted);

    const save = saving.then(() => (isAnyOn(wanted) ? turnOn(wanted) : turnOff()));
    const settled = save.catch(() => {});

    saving = settled;

    try {
        await save;
    } finally {
        // With another change on its way, this would only bring back the past.
        if (saving === settled) await reloadAll();
    }

    return true;
};

/** For logging out. The server forgets devices it can't reach, so a failure here is no reason to stay logged in. */
export const forgetDevice = () => turnOff().catch((error: unknown) => Errors.note('Could not turn off the notifications', error));

/** Takes away what is still shown about a chat that has been read. */
export const clearNotifications = async (chatId: string) => {
    const shown = (await (await findRegistration())?.getNotifications({ tag: chatId })) ?? [];

    for (const notification of shown) notification.close();
};
