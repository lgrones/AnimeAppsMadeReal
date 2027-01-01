import { get, ref } from 'firebase/database';
import { saveDevice } from './calls';
import { type Live, live } from '../live';
import { db, usesEmulators } from './client';

/** What a user wants to be told about on this device. */
export interface Topics {
    private: boolean;
    public: boolean;
}

const NOTHING: Topics = { private: false, public: false };

// Public. Keep in sync with functions/.env.aniapps-40fe8 and scripts/emulators.sh.
const PUBLIC_KEY = usesEmulators
    ? 'BH7QNiZyD8nDU96usyMaKzRL3ljzIxH-YUZ7ZtuxzhT3kFWB_Tlf3PjBZrRsKhhduZ57gob_Hn_w6wl4HU0KIN4'
    : 'BG-IerMjfi5oHAp8eMkZd0oyy4f0_Hl6CAg_5pquT5hkfd8Hee0oHF8Q1qBrUdnGPlAskfeCmBenNGRLy3rQe4A';

/** iPhones only have all of this in the installed app. */
export const isSupported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** Once blocked, a site can't ask again. */
export const isBlocked = () => isSupported && Notification.permission === 'denied';

const findRegistration = async () => (isSupported ? await navigator.serviceWorker.getRegistration() : undefined);

const findSubscription = async () => (await (await findRegistration())?.pushManager.getSubscription()) ?? null;

/** Keep in sync with functions/src/domain/device.ts. */
const idFor = async (endpoint: string): Promise<string> => {
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint));

    return btoa(String.fromCharCode(...new Uint8Array(hash))).replaceAll('+', '-').replaceAll('/', '_').replace('=', '');
};

const loadTopics = async (uid: string): Promise<Topics> => {
    const subscription = await findSubscription();
    if (!subscription || Notification.permission !== 'granted') return NOTHING;

    // Refused if somebody else turned the notifications on in this browser.
    const device = await get(ref(db, `devices/${await idFor(subscription.endpoint)}`)).catch(() => null);
    const saved = device?.val();

    return saved?.uid === uid ? { private: saved.private, public: saved.public } : NOTHING;
};

const reloads = new Set<() => Promise<void>>();

const followed = new Map<string, Live<Topics | null>>();

/** What is turned on for a member on this device, null until that is known. */
export const topics = (uid: string): Live<Topics | null> => {
    const found = followed.get(uid) ?? live<Topics | null>(null, set => {
        const reload = () => loadTopics(uid).then(set, (error: unknown) => console.error('Could not load the notification settings', error));

        reloads.add(reload);
        void reload();

        return () => reloads.delete(reload);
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

const subscribe = async () => {
    await navigator.serviceWorker.register('/sw.js');

    const { pushManager } = await navigator.serviceWorker.ready;

    return (await pushManager.getSubscription()) ?? pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: PUBLIC_KEY });
};

/** Changes nothing if the user does not allow notifications. Has to be called right after a click. */
export const saveTopics = async (wanted: Topics) => {
    if (!wanted.private && !wanted.public) await turnOff();
    else if ((await Notification.requestPermission()) === 'granted') await saveDevice({ subscription: (await subscribe()).toJSON(), ...wanted });

    await Promise.all([...reloads].map(reload => reload()));
};

/** For logging out. The server forgets devices it can't reach, so a failure here is no reason to stay logged in. */
export const forgetDevice = () => turnOff().catch((error: unknown) => console.warn('Could not turn off the notifications', error));

/** Takes away what is still shown about a chat that has been read. */
export const clearNotifications = async (chatId: string) => {
    const shown = (await (await findRegistration())?.getNotifications({ tag: chatId })) ?? [];

    for (const notification of shown) notification.close();
};
