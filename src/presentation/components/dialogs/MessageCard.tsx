import { type CSSProperties, type RefObject, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ArcText } from '@domain/arcText';
import { Fairy } from '@domain/fairy';
import { Message } from '@domain/message';
import type { Partner } from '@domain/privateChat';
import { Session } from '@domain/session';
import { AdminBadge } from '@presentation/components/AdminBadge';
import { useDraft } from '@presentation/components/messenger/useDraft';
import { Moderation, type Room } from '@services/firebase';
import { BanButton } from './BanButton';
import { ConfirmButton } from './ConfirmButton';
import { EditForm } from './EditForm';
import styles from './MessageCard.module.css';
import { useReport } from './useReport';

interface Props {
    message: Message;
    room: Room;
    session: Session;
    /** Offered for messages of others in the public chat. */
    onWriteTo?: (partner: Partner) => void;
    onRemoved?: () => void;
}

/** Applies a change that may remove the focused element, and then moves the focus to one that stays. Otherwise it would be lost. */
const keepFocus = (change: () => void, next: RefObject<HTMLElement | null>) => {
    flushSync(change);

    if (document.activeElement === document.body) next.current?.focus({ preventScroll: true });
};

/** One message as readable text, with whatever this user may do about it. */
export const MessageCard = ({ message, room, session, onWriteTo, onRemoved }: Props) => {
    const draft = useDraft(`edit ${message.id}`);
    const [isOpen, setIsOpen] = useState(false);
    const editRef = useRef<HTMLButtonElement>(null);
    const reportRef = useRef<HTMLButtonElement>(null);
    const { isReported, report, error } = useReport(room, message.id);
    const [from, to] = Fairy.look(message.fairy).arc;
    const isMember = session.kind === 'member';
    const isOwn = isMember && session.uid === message.uid;
    const canEdit = isOwn && Session.canWrite(session);
    // An unfinished edit is still there when the dialog opens again.
    const isEditing = canEdit && (isOpen || draft.text !== '');
    const { id, uid, name, fairy } = message;
    const canBan = isMember && session.isAdmin && !isOwn && Message.hasAccount(message);
    const canRemove = isMember && session.isAdmin && !isOwn && !room.isPrivate;
    const canWriteTo = !isOwn && !room.isPrivate && Session.canWrite(session) && Message.hasAccount(message);

    const remove = async (removal: Promise<unknown>) => {
        await removal;
        onRemoved?.();
    };

    const stopEditing = () => {
        keepFocus(() => {
            draft.setText('');
            setIsOpen(false);
        }, editRef);
    };

    return (
        <article className={styles['card']} style={{ '--from': from, '--to': to } as CSSProperties}>
            <header>
                <span><strong>{message.name}</strong> <AdminBadge uid={uid} /></span>
                <span className={styles['when']}>
                    <time dateTime={new Date(message.ts).toISOString()}>{Message.fullTimeLabel(message)}</time>
                    {message.isEdited && ' · edited'}
                </span>
            </header>
            {isEditing ? (
                <EditForm text={message.text} draft={draft.text} onDraft={draft.setText} hasFocus={isOpen} onSave={text => room.editMessage(id, text)} onDone={stopEditing} />
            ) : (
                <p lang={Message.languageOf(message)}>{ArcText.runsOf(message.text).map((run, index) => (ArcText.staysWhole(run) ? <span key={index} className={styles['whole']}>{run}</span> : run))}</p>
            )}
            {isMember && !isEditing && (
                <footer className={styles['actions']}>
                    {canEdit && <button ref={editRef} type="button" onClick={() => setIsOpen(true)}>Edit</button>}
                    {isOwn && (
                        <ConfirmButton label="Delete" title="Delete message?" action="Delete" onConfirm={() => remove(room.deleteMessage(id))}>
                            <p>It disappears for {room.isPrivate ? 'both of you' : 'everyone'}.</p>
                        </ConfirmButton>
                    )}
                    {canWriteTo && onWriteTo && (
                        <button type="button" onClick={() => onWriteTo({ uid, name, fairy })}>Write privately</button>
                    )}
                    {/* Admins don't have to report to themselves. */}
                    {!isOwn && !session.isBanned && !canRemove && (
                        <button ref={reportRef} type="button" aria-disabled={isReported} onClick={() => !isReported && report(true)}>{isReported ? 'Reported' : 'Report'}</button>
                    )}
                    {canRemove && (
                        <ConfirmButton label="Remove" title="Remove message?" action="Remove" onConfirm={() => remove(Moderation.run({ action: 'remove', id }))}>
                            <p>It disappears for everyone.</p>
                        </ConfirmButton>
                    )}
                    {canBan && <BanButton author={message} onBanned={onRemoved} />}
                </footer>
            )}
            {isReported && <p className={styles['thanks']} role="status">Thank you! <button type="button" className="link" onClick={() => keepFocus(() => void report(false), reportRef)}>Undo</button></p>}
            {error && <p className="error" role="alert">{error}</p>}
        </article>
    );
};
