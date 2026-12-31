import { SendHorizontal, UserRound } from 'lucide-react';
import { type CSSProperties, type SubmitEvent, useRef, useState } from 'react';
import { Fairy } from '@domain/fairy';
import { Message } from '@domain/message';
import { Refusal } from '@domain/refusal';
import { Session } from '@domain/session';
import { Chat } from '@services/firebase';
import styles from './Composer.module.css';
import { FairyPicker } from './FairyPicker';

interface Props {
    session: Session;
    fairy: Fairy;
    onSelectFairy: (fairy: Fairy) => void;
    onSent: () => void;
    online: number;
    onOpenAccount: () => void;
}

const COUNTER_FROM = Message.MAX_LENGTH - 40;

export const Composer = ({ session, fairy, onSelectFairy, onSent, online, onOpenAccount }: Props) => {
    const [text, setText] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [isSending, setIsSending] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    const left = Message.MAX_LENGTH - Message.length(text);
    const { badge } = Fairy.look(fairy);

    const selectFairy = (selected: Fairy) => {
        onSelectFairy(selected);
        inputRef.current?.focus();
    };

    const send = async (event: SubmitEvent) => {
        event.preventDefault();

        if (isSending || !text.trim()) return;

        setIsSending(true);
        setError(null);

        try {
            await Chat.sendMessage({ text, fairy });
            setText('');
            onSent();
        } catch (reason) {
            setError(Refusal.explain(reason));
        } finally {
            setIsSending(false);
        }
    };

    const isLoading = session.kind === 'loading';
    const memberName = session.kind === 'member' ? (session.name ?? 'Choose a name') : 'Log in';

    const accountName = isLoading ? 'Connecting…' : memberName;

    const bar = (
        <div className={styles['bar']}>
            <button type="button" className={styles['account']} disabled={isLoading} aria-label={`Account: ${accountName}`} onClick={onOpenAccount}>
                <UserRound size={16} aria-hidden="true" />
                <span className={styles['name']}>{accountName}</span>
            </button>
            <span className={styles['online']}>{online} online</span>
        </div>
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
                {bar}
            </div>
        );
    }

    return (
        <form className={styles['composer']} onSubmit={send} style={{ '--badge': badge } as CSSProperties}>
            {error && <p className={styles['error']} role="alert">{error}</p>}
            <div className={styles['row']}>
                <FairyPicker selected={fairy} onSelect={selectFairy} />
                <div className={styles['input']}>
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
                    {text.length >= COUNTER_FROM && <span className={styles['counter']} data-over={left < 0}>{left}</span>}
                    {text.trim() && (
                        <button type="submit" className={styles['send']} aria-label="Send" disabled={isSending || left < 0}>
                            <SendHorizontal size={20} aria-hidden="true" />
                        </button>
                    )}
                </div>
            </div>
            {bar}
        </form>
    );
};
