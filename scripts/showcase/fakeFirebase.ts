// Takes the place of src/services/firebase while pictures are taken. Same shape, but nothing ever leaves the browser.
import { Fairy } from '@domain/fairy';
import type { Message } from '@domain/message';
import { type Partner, PrivateChat } from '@domain/privateChat';
import type { Session } from '@domain/session';
import { type Live, live } from '@services/live';
import type * as Real from '../../src/services/firebase';

type Line = readonly [fairy: Fairy, text: string];

const NAMES: Record<Fairy, string> = { inugami: 'Fuu', aobozu: 'Togo', kodama: 'Itsuki', gyuki: 'Yuuna', yoshiteru: 'Karin' };

/** Who the pictures are taken for. */
const SELF: Fairy = 'gyuki';

const PUBLIC_CHAT: readonly Line[] = [
    ['inugami', 'Ok who ate my udon'],
    ['gyuki', 'Not me!'],
    ['kodama', 'Karin was in the club room earlier…'],
    ['yoshiteru', 'I was TRAINING'],
    ['aobozu', 'Nobody said it was you, Karin.'],
    ['gyuki', '😂😂'],
];

const CHAT_WITH_TOGO: readonly Line[] = [
    ['gyuki', 'Are you still awake?'],
    ['aobozu', "Yes. I'm making botamochi."],
    ['gyuki', "Now?? It's so late!"],
    ['aobozu', 'You said you were hungry.'],
    ['gyuki', 'That was at lunch 😅'],
];

const MINUTE = 60_000;

const always = <T>(value: T): Live<T> => live(value, () => () => {});

const nothing = async () => null;

/** No two messages may share an id, not even in different chats, because the app remembers their arcs by it. */
const messagesOf = (room: string, lines: readonly Line[]): Message[] =>
    lines.map(([fairy, text], index) => ({
        id: `${room}-${String(index).padStart(3, '0')}`, uid: fairy, name: NAMES[fairy], fairy, text, ts: Date.now() - (lines.length - index) * MINUTE,
    }));

const roomOf = (id: string, lines: readonly Line[]): Real.Room => ({
    id,
    isPrivate: id !== 'public' && id !== 'ideas',
    feed: always({ messages: messagesOf(id, lines), hasOlder: false, isCurrent: true }),
    loadOlder: async () => {},
    send: nothing,
    editMessage: nothing,
    deleteMessage: nothing,
    reportMessage: nothing,
});

const partner = (fairy: Fairy): Partner => ({ uid: fairy, name: NAMES[fairy], fairy });

const chatWith = (fairy: Fairy, text: string, minutesAgo: number, more: Partial<PrivateChat> = {}): PrivateChat => ({
    id: PrivateChat.idFor(SELF, fairy),
    partner: partner(fairy),
    last: { text, ts: Date.now() - minutesAgo * MINUTE, isOwn: false },
    since: 0, unread: 0, isWaiting: false, isBlocked: false, isMuted: false,
    ...more,
});

const lastToTogo = { text: CHAT_WITH_TOGO.at(-1)![1], ts: Date.now() - 4 * MINUTE, isOwn: true };

const inbox = always<PrivateChat[] | null>([
    chatWith('inugami', 'Can you bring the key tomorrow?', 2, { unread: 1 }),
    chatWith('aobozu', '', 4, { last: lastToTogo }),
    chatWith('yoshiteru', "I'm not mad about the udon.", 71),
    chatWith('kodama', 'Found it, it was in my bag', 138),
]);

const publicRoom = roomOf('public', PUBLIC_CHAT);
const ideasRoom = roomOf('ideas', []);
const privateRoom = roomOf(PrivateChat.idFor(SELF, 'aobozu'), CHAT_WITH_TOGO);

export const Chat: typeof Real.Chat = {
    publicRoom,
    ideasRoom,
    privateRoom: () => privateRoom,
    inbox: () => inbox,
    markRead: async () => {},
    mute: async () => {},
    blockUser: nothing,
    onlineUsers: always<ReadonlySet<string>>(new Set(Fairy.ALL)),
    isConnected: always(true),
    admins: always<ReadonlySet<string>>(new Set()),
};

const topics = always<Real.Topics | null>({ private: true, public: true, ideas: false, reports: false });

export const Notifications: typeof Real.Notifications = {
    isSupported: true, isAllowed: () => true, isBlocked: () => false, topics: () => topics, save: async () => true, clear: async () => {},
};

/** The pictures only need the session. Everything else would be a click that nobody makes. */
export const Account = {
    session: always<Session>({ kind: 'member', uid: SELF, name: NAMES[SELF], isAdmin: false, isBanned: false }),
} as typeof Real.Account;

export const Invites = {} as typeof Real.Invites;

const noReports = always<Real.ReportedMessage[]>([]);

export const Moderation: typeof Real.Moderation = {
    reportedMessages: () => noReports, bans: always([]), isPaused: always(false), run: nothing,
};
