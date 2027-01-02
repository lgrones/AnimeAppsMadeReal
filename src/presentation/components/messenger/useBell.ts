import type { PrivateChat } from '@domain/privateChat';
import { Session } from '@domain/session';
import { useLive } from '@presentation/useLive';
import { Device } from '@services/device';
import { Chat, Notifications, type Room, type Topics } from '@services/firebase';
import type { Bell } from './BellButton';
import type { Problem } from './BellProblem';

/** What is in the way before the browser has even been asked. */
const problemOf = (session: Session, isMissingFromHomeScreen: boolean): Problem | null => {
    if (session.kind === 'member' && session.isBanned) return 'banned';
    if (!Notifications.isSupported) return isMissingFromHomeScreen ? 'not-installed' : 'unsupported';
    if (session.kind === 'loading') return 'connecting';

    return Session.canWrite(session) ? null : 'login';
};

/** Changes what this device should tell about. Has to come right after a click, because browsers only ask for permission then. */
const save = async (uid: string, change: Partial<Topics>): Promise<Problem | null> => {
    if (await Notifications.save(uid, change)) return null;

    return Notifications.isBlocked() ? 'blocked' : 'undecided';
};

/**
 * The bell of the open chat. In a public room it turns its notifications on and off for this device. A private chat
 * can only be muted, for all devices. Ringing its bell also turns on private notifications for this device, if need be.
 */
export const useBell = (session: Session, room: Room, chat: PrivateChat | null): Bell => {
    const uid = session.kind === 'member' ? session.uid : '';
    const topics = useLive(Notifications.topics(uid));
    const problem = problemOf(session, useLive(Device.installWay) === 'ios-menu');

    if (problem) return { isOn: false, ring: async () => problem };
    if (!topics) return { isOn: false, ring: async () => 'connecting' };

    if (!room.isPrivate) {
        const topic = room === Chat.ideasRoom ? 'ideas' : 'public';

        return { isOn: topics[topic], ring: isOn => save(uid, { [topic]: isOn }) };
    }

    return {
        isOn: topics.private && !chat?.isMuted,
        ring: async isOn => {
            if (!chat && !isOn) return 'no-chat';

            // The permission may have been taken away since the topics were loaded.
            const canArrive = topics.private && Notifications.isAllowed();
            const obstacle = isOn && !canArrive ? await save(uid, { private: true }) : null;
            if (obstacle) return obstacle;
            if (chat && chat.isMuted === isOn) await Chat.mute(uid, chat.id, !isOn);

            return null;
        },
    };
};
