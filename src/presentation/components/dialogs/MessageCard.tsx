import { type CSSProperties, useState } from 'react';
import { Fairy } from '@domain/fairy';
import { Message } from '@domain/message';
import type { Partner } from '@domain/privateChat';
import { Session } from '@domain/session';
import { Moderation, type Room } from '@services/firebase';
import { ConfirmButton } from './ConfirmButton';
import styles from './MessageCard.module.css';
import { useAction } from './useAction';

interface Props {
    message: Message;
    room: Room;
    session: Session;
    /** Offered for messages of others in the public chat. */
    onWriteTo?: (partner: Partner) => void;
    onRemoved?: () => void;
}

/** One message as readable text, with whatever this user may do about it. */
export const MessageCard = ({ message, room, session, onWriteTo, onRemoved }: Props) => {
    const { run, isBusy, error } = useAction();
    const [isReported, setIsReported] = useState(false);
    const [from, to] = Fairy.look(message.fairy).arc;
    const isMember = session.kind === 'member';
    const isOwn = isMember && session.uid === message.uid;
    const { id, uid, name, fairy } = message;
    const canRemove = isMember && session.isAdmin && !isOwn && !room.isPrivate;
    const canWriteTo = !isOwn && !room.isPrivate && Session.canWrite(session) && Message.hasAccount(message);

    return (
        <article className={styles['card']} style={{ '--from': from, '--to': to } as CSSProperties}>
            <header>
                <strong>{message.name}</strong>
                <time dateTime={new Date(message.ts).toISOString()}>{Message.fullTimeLabel(message)}</time>
            </header>
            <p>{message.text}</p>
            {isMember && (
                <footer>
                    {isOwn && <ConfirmButton label="Delete" question="Really delete?" disabled={isBusy} onConfirm={() => run(() => room.deleteMessage(id), onRemoved)} />}
                    {canWriteTo && onWriteTo && (
                        <button type="button" onClick={() => onWriteTo({ uid, name, fairy })}>Write privately</button>
                    )}
                    {/* Admins don't have to report to themselves. */}
                    {!isOwn && !session.isBanned && !canRemove && (
                        <button type="button" disabled={isBusy || isReported} onClick={() => run(() => room.reportMessage(id), () => setIsReported(true))}>
                            {isReported ? 'Reported, thank you' : 'Report'}
                        </button>
                    )}
                    {canRemove && (
                        <ConfirmButton label="Remove" question="Really remove?" disabled={isBusy} onConfirm={() => run(() => Moderation.run({ action: 'remove', id }), onRemoved)} />
                    )}
                </footer>
            )}
            {error && <p className="error" role="alert">{error}</p>}
        </article>
    );
};
