import type { PrivateChat } from '@domain/privateChat';
import { Session } from '@domain/session';
import { useLive } from '@presentation/useLive';
import { Chat, Notifications, type Room } from '@services/firebase';
import type { Bell } from './BellButton';

/**
 * The bell of the open chat. In a public room it turns its notifications on and off for this device. A private chat
 * can only be muted, for all devices. Ringing its bell also turns on private notifications for this device, if need be.
 */
export const useBell = (session: Session, room: Room, chat: PrivateChat | null): Bell | undefined => {
    const uid = session.kind === 'member' ? session.uid : '';
    const topics = useLive(Notifications.topics(uid));

    if (!Session.canWrite(session) || !Notifications.isSupported || !topics) return undefined;

    if (!room.isPrivate) {
        const topic = room === Chat.ideasRoom ? 'ideas' : 'public';

        return {
            isOn: topics[topic],
            ring: async isOn => {
                await Notifications.save({ ...topics, [topic]: isOn });

                return !isOn || !Notifications.isBlocked();
            },
        };
    }

    if (!chat) return undefined;

    return {
        isOn: topics.private && !chat.isMuted,
        ring: async isOn => {
            // First, because browsers only ask for permission right after a click.
            if (isOn && !topics.private) await Notifications.save({ ...topics, private: true });
            if (isOn && Notifications.isBlocked()) return false;
            if (chat.isMuted === isOn) await Chat.mute(uid, chat.id, !isOn);

            return true;
        },
    };
};
