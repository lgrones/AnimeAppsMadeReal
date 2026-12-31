import type { Message } from '@domain/message';
import type { Partner } from '@domain/privateChat';
import type { Session } from '@domain/session';
import type { Room } from '@services/firebase';
import { Dialog } from './Dialog';
import { MessageCard } from './MessageCard';

interface Props {
    message: Message;
    room: Room;
    session: Session;
    onWriteTo: (partner: Partner) => void;
    onClose: () => void;
}

export const MessageDialog = ({ message, room, session, onWriteTo, onClose }: Props) => (
    <Dialog title="Message" onClose={onClose}>
        <MessageCard message={message} room={room} session={session} onWriteTo={onWriteTo} onRemoved={onClose} />
    </Dialog>
);
