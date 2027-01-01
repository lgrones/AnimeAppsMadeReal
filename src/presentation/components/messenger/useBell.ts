import type { PrivateChat } from '@domain/privateChat';
import { Session } from '@domain/session';
import { useLive } from '@presentation/useLive';
import { Chat, Notifications } from '@services/firebase';
import type { Bell } from './BellButton';

/**
 * The bell of the open chat. In the public chat it turns its notifications on and off for this device. A private chat
 * can only be muted, for all devices, so it has no bell as long as this device gets no private notifications anyway.
 */
export const useBell = (session: Session, isPrivate: boolean, chat: PrivateChat | null): Bell | undefined => {
    const uid = session.kind === 'member' ? session.uid : '';
    const topics = useLive(Notifications.topics(uid));

    if (!Session.canWrite(session) || !Notifications.isSupported || !topics) return undefined;

    if (!isPrivate) {
        return {
            isOn: topics.public,
            ring: async isOn => {
                await Notifications.save({ ...topics, public: isOn });

                return !isOn || !Notifications.isBlocked();
            },
        };
    }

    if (!chat || !topics.private) return undefined;

    return {
        isOn: !chat.isMuted,
        ring: async isOn => {
            await Chat.mute(uid, chat.id, !isOn);

            return true;
        },
    };
};
