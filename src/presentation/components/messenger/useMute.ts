import type { PrivateChat } from '@domain/privateChat';
import type { Session } from '@domain/session';
import { useLive } from '@presentation/useLive';
import { Chat, Notifications } from '@services/firebase';

/** How to mute a private chat. undefined while this device gets no notifications that could be muted. */
export const useMute = (session: Session, chat: PrivateChat | null) => {
    const uid = session.kind === 'member' ? session.uid : '';
    const topics = useLive(Notifications.topics(uid));

    if (!uid || !chat || !topics?.private) return undefined;

    return (isMuted: boolean) => {
        Chat.mute(uid, chat.id, isMuted).catch((error: unknown) => console.error('Could not mute a chat', error));
    };
};
