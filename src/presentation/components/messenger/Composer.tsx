import { SendHorizontal } from 'lucide-react';
import { type CSSProperties, type SubmitEvent, type RefObject, useState } from 'react';
import { Fairy } from '@domain/fairy';
import { Message } from '@domain/message';
import { Refusal } from '@domain/refusal';
import { Session } from '@domain/session';
import { Chat } from '@services/firebase';
import styles from './Composer.module.css';

interface Props {
    session: Session;
    fairy: Fairy;
    inputRef: RefObject<HTMLInputElement | null>;
    onLogin: () => void;
}

const COUNTER_FROM = Message.MAX_LENGTH - 40;

export const Composer = ({ session, fairy, inputRef, onLogin }: Props) => {
    const [text, setText] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [isSending, setIsSending] = useState(false);
    const left = Message.MAX_LENGTH - Message.length(text);
    const { badge, label } = Fairy.look(fairy);

    const send = async (event: SubmitEvent) => {
        event.preventDefault();

        if (isSending || !text.trim()) return;

        setIsSending(true);
        setError(null);

        try {
            await Chat.sendMessage({ text, fairy });
            setText('');
        } catch (reason) {
            setError(Refusal.explain(reason));
        } finally {
            setIsSending(false);
        }
    };

    if (!Session.canWrite(session)) {
        const isBanned = session.kind === 'member' && session.isBanned;

        return (
            <div className={styles['composer']}>
                {isBanned ? (
                    <p className={styles['notice']}>This account can no longer write here.</p>
                ) : (
                    <button type="button" className={styles['join']} disabled={session.kind === 'loading'} onClick={onLogin}>
                        {session.kind === 'member' ? 'Choose a name to write' : 'Log in to write'}
                    </button>
                )}
            </div>
        );
    }

    return (
        <form className={styles['composer']} onSubmit={send} style={{ '--badge': badge, '--label': label } as CSSProperties}>
            {error && <p className={styles['error']} role="alert">{error}</p>}
            <div className={styles['field']}>
                <input
                    ref={inputRef}
                    value={text}
                    onChange={event => setText(event.target.value)}
                    placeholder="Write a message"
                    aria-label="Message"
                    autoComplete="off"
                    enterKeyHint="send"
                />
                {text.length >= COUNTER_FROM && <span className={styles['counter']} data-over={left < 0}>{left}</span>}
                <button type="submit" aria-label="Send" disabled={isSending || left < 0 || !text.trim()}>
                    <SendHorizontal size={18} aria-hidden="true" />
                </button>
            </div>
        </form>
    );
};
