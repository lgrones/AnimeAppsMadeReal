import { type DataSnapshot, onValue, ref } from 'firebase/database';
import type { Message } from '@domain/message';
import { db } from './client';
import { type Live, live } from '../live';
import { toMessages } from './messages';

export interface ReportedMessage {
    message: Message;
    reports: number;
    /** What it said when it was reported, if it was edited since. */
    original: string | null;
    /** Where the message is right now. From private chats the admin only sees reported messages. */
    place: 'public' | 'hidden' | 'private';
    /** Whether it was written in the room for ideas and news. */
    isIdea: boolean;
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

const LISTS = ['reports', 'hidden', 'privateReports'] as const;

type Lists = Record<(typeof LISTS)[number], DataSnapshot>;

/** Where a reported message is stored. Reports from before there was a second room don't say. */
const listOf = (reports: DataSnapshot, id: string): string => reports.child(id).child('list').val() ?? 'messages';

/** Reported messages that everybody still sees. They are stored with all the others. */
const visibleIdsIn = ({ reports, hidden }: Lists): string[] => {
    const ids: string[] = [];

    reports.forEach(report => {
        if (!hidden.hasChild(report.key) && !report.child('kept').exists()) ids.push(report.key);
    });

    return ids;
};

const collect = ({ reports, hidden, privateReports }: Lists, visible: DataSnapshot[]): ReportedMessage[] => {
    const detailsOf = (id: string) => ({ reports: reports.child(id).child('by').size, original: reports.child(id).child('original').val() as string | null, isIdea: listOf(reports, id) === 'ideas' });

    const found: ReportedMessage[] = toMessages(hidden).map(message => ({ message, ...detailsOf(message.id), place: 'hidden' }));

    for (const snapshot of visible) {
        const id = snapshot.key ?? '';

        if (snapshot.exists()) found.push({ message: { ...snapshot.val(), id }, ...detailsOf(id), place: 'public' });
    }

    privateReports.forEach(report => {
        found.push({ message: { ...report.child('message').val(), id: report.key }, reports: 1, original: null, place: 'private', isIdea: false });
    });

    return found;
};

const NOTHING = live<ReportedMessage[]>([], () => () => {});

/** Hidden messages first, then public ones with reports, then those from private chats. Follows the messages too, because they can still be edited. */
const everythingReported = live<ReportedMessage[]>([], set => {
    const lists: Partial<Lists> = {};
    const followed = new Map<string, DataSnapshot | null>();
    const stops: (() => void)[] = [];

    const update = () => {
        const { reports, hidden, privateReports } = lists;
        if (!reports || !hidden || !privateReports) return;

        const all = { reports, hidden, privateReports };
        const ids = visibleIdsIn(all);

        for (const id of ids.filter(id => !followed.has(id))) {
            // Before listening, because the answer may come at once.
            followed.set(id, null);

            stops.push(onValue(ref(db, `${listOf(reports, id)}/${id}`), snapshot => {
                followed.set(id, snapshot);
                update();
            }));
        }

        const visible = ids.map(id => followed.get(id)).filter(snapshot => snapshot != null);

        // The rest is still on its way.
        if (visible.length === ids.length) set(collect(all, visible));
    };

    for (const path of LISTS) {
        stops.push(onValue(ref(db, path), snapshot => {
            lists[path] = snapshot;
            update();
        }));
    }

    return () => stops.forEach(stop => stop());
});

/** What waits for an admin. Nobody else may read it. */
export const reportedMessages = (isAdmin: boolean): Live<ReportedMessage[]> => (isAdmin ? everythingReported : NOTHING);
