import { type CSSProperties, useState } from 'react';
import { Fairy } from '@domain/fairy';
import { Message } from '@domain/message';
import type { Session } from '@domain/session';
import { Chat, Moderation } from '@services/firebase';
import { ConfirmButton } from './ConfirmButton';
import styles from './MessageCard.module.css';
import { useAction } from './useAction';

interface Props {
    message: Message;
    session: Session;
    onRemoved?: () => void;
}

/** One message as readable text, with whatever this user may do about it. */
export const MessageCard = ({ message, session, onRemoved }: Props) => {
    const { run, isBusy, error } = useAction();
    const [isReported, setIsReported] = useState(false);
    const [from, to] = Fairy.look(message.fairy).arc;
    const isMember = session.kind === 'member';
    const isOwn = isMember && session.uid === message.uid;
    const { id } = message;

    return (
        <article className={styles['card']} style={{ '--from': from, '--to': to } as CSSProperties}>
            <header>
                <strong>{message.name}</strong>
                <time dateTime={new Date(message.ts).toISOString()}>{Message.fullTimeLabel(message)}</time>
            </header>
            <p>{message.text}</p>
            {isMember && (
                <footer>
                    {isOwn && <ConfirmButton label="Delete" question="Really delete?" disabled={isBusy} onConfirm={() => run(() => Chat.deleteMessage({ id }), onRemoved)} />}
                    {!isOwn && !session.isBanned && (
                        <button type="button" disabled={isBusy || isReported} onClick={() => run(() => Chat.reportMessage({ id }), () => setIsReported(true))}>
                            {isReported ? 'Reported, thank you' : 'Report'}
                        </button>
                    )}
                    {!isOwn && session.isAdmin && (
                        <ConfirmButton label="Remove" question="Really remove?" disabled={isBusy} onConfirm={() => run(() => Moderation.run({ action: 'remove', id }), onRemoved)} />
                    )}
                </footer>
            )}
            {error && <p className="error" role="alert">{error}</p>}
        </article>
    );
};
