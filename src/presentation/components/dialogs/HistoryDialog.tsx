import type { Message } from '@domain/message';
import type { Partner } from '@domain/privateChat';
import type { Session } from '@domain/session';
import type { Room } from '@services/firebase';
import { ActionButton } from './ActionButton';
import { Dialog } from './Dialog';
import styles from './HistoryDialog.module.css';
import { MessageCard } from './MessageCard';

interface Props {
    messages: Message[];
    hasOlder: boolean;
    room: Room;
    session: Session;
    onWriteTo: (partner: Partner) => void;
    onClose: () => void;
}

/** All messages as a plain list, newest first. */
export const HistoryDialog = ({ messages, hasOlder, room, session, onWriteTo, onClose }: Props) => (
    <Dialog title="履歴 · History" onClose={onClose}>
        {messages.length === 0 && <p>No messages yet.{!room.isPrivate && ' Yours could be the first.'}</p>}
        <ol className={styles['list']}>
            {messages.toReversed().map(message => (
                <li key={message.id}><MessageCard message={message} room={room} session={session} onWriteTo={onWriteTo} /></li>
            ))}
        </ol>
        {hasOlder && <ActionButton onClick={room.loadOlder}>Show older messages</ActionButton>}
    </Dialog>
);
