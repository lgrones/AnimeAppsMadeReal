import { sendNotification, WebPushError } from 'web-push';

/** Proves to the push services of the browsers that the messages come from this site. */
export interface PushSender {
    publicKey: string;
    privateKey: string;
    /** Where a push service can complain. */
    contact: string;
}

export interface Notification {
    title: string;
    body: string;
    /** A new notification replaces the previous one with the same tag. */
    tag: string;
    /** What a tap opens. */
    url: string;
}

const DAY = 24 * 60 * 60;

/** Delivers one notification. Returns false if the browser does not exist anymore or has withdrawn its permission. */
const send = async (to: { endpoint: string; p256dh: string; auth: string }, notification: Notification, sender: PushSender): Promise<boolean> => {
    const { publicKey, privateKey, contact: subject } = sender;

    try {
        await sendNotification(
            { endpoint: to.endpoint, keys: { p256dh: to.p256dh, auth: to.auth } },
            JSON.stringify(notification),
            { vapidDetails: { subject, publicKey, privateKey }, TTL: DAY, urgency: 'high', timeout: 10_000 },
        );

        return true;
    } catch (error) {
        if (error instanceof WebPushError && (error.statusCode === 404 || error.statusCode === 410)) return false;

        throw error;
    }
};

export const Push = { send };
