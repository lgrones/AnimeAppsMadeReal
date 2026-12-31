import { UserRound } from 'lucide-react';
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
    online: number;
    onOpenAccount: () => void;
}

const COUNTER_FROM = Message.MAX_LENGTH - 40;

export const Composer = ({ session, fairy, inputRef, online, onOpenAccount }: Props) => {
    const [text, setText] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [isSending, setIsSending] = useState(false);
    const left = Message.MAX_LENGTH - Message.length(text);
    const { badge } = Fairy.look(fairy);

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

    const isLoading = session.kind === 'loading';
    const memberName = session.kind === 'member' ? (session.name ?? 'Choose a name') : 'Log in';

    const account = (
        <button type="button" className={styles['account']} disabled={isLoading} onClick={onOpenAccount}>
            <UserRound size={16} aria-hidden="true" />
            <span className={styles['name']}>{isLoading ? 'Connecting…' : memberName}</span>
            <span className={styles['online']}>{online} online</span>
        </button>
    );

    if (!Session.canWrite(session)) {
        const isBanned = session.kind === 'member' && session.isBanned;

        return (
            <div className={styles['composer']}>
                {isBanned ? (
                    <p className={styles['notice']}>This account can no longer write here.</p>
                ) : (
                    <button type="button" className={styles['join']} disabled={isLoading} onClick={onOpenAccount}>
                        {isLoading && 'Connecting…'}
                        {session.kind === 'guest' && 'Log in to write'}
                        {session.kind === 'member' && 'Choose a name to write'}
                    </button>
                )}
                <div className={styles['bar']}>{account}</div>
            </div>
        );
    }

    return (
        <form className={styles['composer']} onSubmit={send} style={{ '--badge': badge } as CSSProperties}>
            {error && <p className={styles['error']} role="alert">{error}</p>}
            <input
                className={styles['field']}
                ref={inputRef}
                value={text}
                onChange={event => setText(event.target.value)}
                placeholder="Write a message"
                aria-label="Message"
                autoComplete="off"
                enterKeyHint="send"
            />
            <div className={styles['bar']}>
                {account}
                {text.length >= COUNTER_FROM && <span className={styles['counter']} data-over={left < 0}>{left}</span>}
                <button type="submit" className={styles['send']} aria-label="Send" disabled={isSending || left < 0 || !text.trim()}>
                    <svg viewBox="0 0 46 28" aria-hidden="true">
                        <path d="M 22 1 C 34 1 43 6 43 12.5 C 43 16 40.5 19 36.5 21 L 45 27 L 31 23 C 28 23.7 25 24 22 24 C 10 24 1 19 1 12.5 C 1 6 10 1 22 1 Z" />
                    </svg>
                </button>
            </div>
        </form>
    );
};
