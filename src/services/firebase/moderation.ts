import { get, onValue, ref } from 'firebase/database';
import type { Message } from '@domain/message';
import { db } from './client';
import { live } from './live';
import { toMessages } from './messages';

export interface ReportedMessage {
    message: Message;
    reports: number;
    isHidden: boolean;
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
    const [reports, hidden] = await Promise.all([get(ref(db, 'reports')), get(ref(db, 'hidden'))]);

    const countFor = (id: string) => reports.child(id).child('by').size;

    const visibleIds: string[] = [];

    reports.forEach(report => {
        if (!hidden.hasChild(report.key) && !report.child('kept').exists()) visibleIds.push(report.key);
    });

    const visible = await Promise.all(visibleIds.map(id => get(ref(db, `messages/${id}`))));

    return [
        ...toMessages(hidden).map(message => ({ message, reports: countFor(message.id), isHidden: true })),
        ...visible
            .filter(snapshot => snapshot.exists())
            .map(snapshot => ({ message: { ...snapshot.val(), id: snapshot.key }, reports: countFor(snapshot.key ?? ''), isHidden: false })),
    ];
};

/** Hidden messages first, then those with reports that are still visible. */
export const reportedMessages = live<ReportedMessage[]>([], set => {
    const reload = () => {
        loadReported().then(set, (error: unknown) => console.error('Could not load reports', error));
    };

    const stops = [onValue(ref(db, 'reports'), reload), onValue(ref(db, 'hidden'), reload)];

    return () => stops.forEach(stop => stop());
});
