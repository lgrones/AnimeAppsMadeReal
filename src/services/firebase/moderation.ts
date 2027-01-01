import { get, onValue, ref } from 'firebase/database';
import type { Message } from '@domain/message';
import { db } from './client';
import { live } from '../live';
import { toMessages } from './messages';

export interface ReportedMessage {
    message: Message;
    reports: number;
    /** Where the message is right now. From private chats the admin only sees reported messages. */
    place: 'public' | 'hidden' | 'private';
}

export interface Ban {
    uid: string;
    name: string;
    ts: number;
}

export const isPaused = live(false, set => onValue(ref(db, 'settings/paused'), snapshot => set(snapshot.val() === true)));

export const bans = live<Ban[]>([], set =>
    onValue(ref(db, 'bans'), snapshot => {
        const found: Ban[] = [];

        snapshot.forEach(child => {
            found.push({ ...child.val(), uid: child.key });
        });

        set(found);
    }),
);

const loadReported = async (): Promise<ReportedMessage[]> => {
    const [reports, hidden, privateReports] = await Promise.all([get(ref(db, 'reports')), get(ref(db, 'hidden')), get(ref(db, 'privateReports'))]);

    const countFor = (id: string) => reports.child(id).child('by').size;

    const visibleIds: string[] = [];

    reports.forEach(report => {
        if (!hidden.hasChild(report.key) && !report.child('kept').exists()) visibleIds.push(report.key);
    });

    const visible = await Promise.all(visibleIds.map(id => get(ref(db, `messages/${id}`))));

    const found: ReportedMessage[] = toMessages(hidden).map(message => ({ message, reports: countFor(message.id), place: 'hidden' }));

    for (const snapshot of visible) {
        if (snapshot.exists()) found.push({ message: { ...snapshot.val(), id: snapshot.key }, reports: countFor(snapshot.key ?? ''), place: 'public' });
    }

    privateReports.forEach(report => {
        found.push({ message: { ...report.child('message').val(), id: report.key }, reports: 1, place: 'private' });
    });

    return found;
};

/** Hidden messages first, then public ones with reports, then those from private chats. */
export const reportedMessages = live<ReportedMessage[]>([], set => {
    const reload = () => {
        loadReported().then(set, (error: unknown) => console.error('Could not load reports', error));
    };

    const stops = ['reports', 'hidden', 'privateReports'].map(path => onValue(ref(db, path), reload));

    return () => stops.forEach(stop => stop());
});
