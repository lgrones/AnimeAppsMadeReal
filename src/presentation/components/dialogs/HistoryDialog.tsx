import type { Message } from '@domain/message';
import type { Session } from '@domain/session';
import { Chat } from '@services/firebase';
import { Dialog } from './Dialog';
import styles from './HistoryDialog.module.css';
import { MessageCard } from './MessageCard';

interface Props {
    messages: Message[];
    hasOlder: boolean;
    session: Session;
    onClose: () => void;
}

/** All messages as a plain list, newest first. */
export const HistoryDialog = ({ messages, hasOlder, session, onClose }: Props) => (
    <Dialog title="履歴 · History" onClose={onClose}>
        {messages.length === 0 && <p>No messages yet. Yours could be the first.</p>}
        <ol className={styles['list']}>
            {messages.toReversed().map(message => (
                <li key={message.id}><MessageCard message={message} session={session} /></li>
            ))}
        </ol>
        {hasOlder && <button type="button" onClick={Chat.loadOlder}>Show older messages</button>}
    </Dialog>
);
