import { SendHorizontal } from 'lucide-react';
import { type CSSProperties, type KeyboardEvent, type SubmitEvent, useRef, useState } from 'react';
import { Fairy } from '@domain/fairy';
import { Message } from '@domain/message';
import { Refusal } from '@domain/refusal';
import { Session } from '@domain/session';
import type { Room } from '@services/firebase';
import styles from './Composer.module.css';
import { FairyPicker } from './FairyPicker';
import { useDraft } from './useDraft';
import { keepFinger } from './keepFinger';

interface Props {
    session: Session;
    room: Room;
    placeholder: string;
    /** Shown instead of the input while nothing can be written. */
    lockReason: string | null;
    fairy: Fairy;
    onSelectFairy: (fairy: Fairy) => void;
    onSent: () => void;
    onLogin: () => void;
}

const COUNTER_FROM = Message.MAX_LENGTH - 40;

/** On a touch keyboard there is no Shift+Enter, so Enter breaks the line there and only the button sends. */
const hasTouchKeyboard = () => matchMedia('(pointer: coarse)').matches;

export const Composer = ({ session, room, placeholder, lockReason, fairy, onSelectFairy, onSent, onLogin }: Props) => {
    const [text, setText] = useDraft(room.id);
    const [error, setError] = useState<string | null>(null);
    const [isSending, setIsSending] = useState(false);
    const inputRef = useRef<HTMLTextAreaElement>(null);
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
            await room.send({ text, fairy });
            setText('');
            onSent();
        } catch (reason) {
            setError(Refusal.explain(reason));
        } finally {
            setIsSending(false);
        }
    };

    const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
        // While composing Japanese, Enter confirms the characters.
        if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing || hasTouchKeyboard()) return;

        event.preventDefault();
        event.currentTarget.form?.requestSubmit();
    };

    const isLoading = session.kind === 'loading';

    if (!Session.canWrite(session)) {
        const isBanned = session.kind === 'member' && session.isBanned;

        return (
            <div className={styles['composer']}>
                {isBanned ? (
                    <p className={styles['notice']}>This account can no longer write here.</p>
                ) : (
                    <button type="button" className={styles['join']} disabled={isLoading} onClick={onLogin}>
                        {isLoading && 'Connecting…'}
                        {session.kind === 'guest' && 'Log in to write'}
                        {session.kind === 'member' && 'Choose a name to write'}
                    </button>
                )}
            </div>
        );
    }

    if (lockReason) {
        return (
            <div className={styles['composer']}>
                <p className={styles['notice']}>{lockReason}</p>
            </div>
        );
    }

    return (
        <form ref={keepFinger} className={styles['composer']} onSubmit={send} data-glide="bar" style={{ '--badge': badge } as CSSProperties}>
            {error && <p className={styles['error']} role="alert">{error}</p>}
            <div className={styles['row']}>
                <FairyPicker selected={fairy} onSelect={selectFairy} />
                <div className={styles['input']}>
                    <textarea
                        className={styles['field']}
                        ref={inputRef}
                        value={text}
                        onChange={event => setText(event.target.value)}
                        onKeyDown={onKeyDown}
                        rows={1}
                        placeholder={placeholder}
                        aria-label="Message"
                        autoComplete="off"
                        enterKeyHint={hasTouchKeyboard() ? 'enter' : 'send'}
                    />
                    {text.length >= COUNTER_FROM && <span className={styles['counter']} data-over={left < 0}>{left}</span>}
                    {text.trim() && (
                        <button
                            type="submit"
                            className={styles['send']}
                            aria-label="Send"
                            disabled={isSending || left < 0}
                            // The focus stays in the field. Otherwise phones close the keyboard after every message.
                            onMouseDown={event => event.preventDefault()}
                        >
                            <SendHorizontal size={20} aria-hidden="true" />
                        </button>
                    )}
                </div>
            </div>
        </form>
    );
};
