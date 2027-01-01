import { SendHorizontal } from 'lucide-react';
import { type CSSProperties, type KeyboardEvent, type RefObject, type SubmitEvent, useState } from 'react';
import { Fairy } from '@domain/fairy';
import { Message } from '@domain/message';
import { Refusal } from '@domain/refusal';
import { Session } from '@domain/session';
import { ActionButton } from '@presentation/components/dialogs/ActionButton';
import { useAction } from '@presentation/components/dialogs/useAction';
import type { Room } from '@services/firebase';
import styles from './Composer.module.css';
import { FairyPicker } from './FairyPicker';
import { useDraft } from './useDraft';
import { useGrowingField } from './useGrowingField';
import { keepFinger } from './keepFinger';
import { Keyboard } from './keyboard';

interface Props {
    session: Session;
    room: Room;
    placeholder: string;
    /** Shown instead of the input while nothing can be written. */
    lockReason: string | null;
    /** Ends the lock. Missing if it is not up to this user. */
    onUnlock?: () => Promise<unknown>;
    fairy: Fairy;
    onSelectFairy: (fairy: Fairy) => void;
    inputRef: RefObject<HTMLTextAreaElement | null>;
    onSent: () => void;
    onLogin: () => void;
}

export const Composer = ({ session, room, placeholder, lockReason, onUnlock, fairy, inputRef, onSelectFairy, onSent, onLogin }: Props) => {
    const { text, setText, restore } = useDraft(room.id);
    const [error, setError] = useState<string | null>(null);
    const [isSending, setIsSending] = useState(false);
    const unlocking = useAction();
    const left = Message.MAX_LENGTH - Message.length(text);
    const { badge } = Fairy.look(fairy);

    useGrowingField(inputRef, text);

    const send = async (event: SubmitEvent) => {
        event.preventDefault();

        if (isSending || !text.trim()) return;

        setIsSending(true);
        setError(null);

        // Right away and not once the server has answered, because people already write the next message by then.
        setText('');

        try {
            await room.send({ text, fairy });
            onSent();
        } catch (reason) {
            restore(text);
            setError(Refusal.explain(reason));
        } finally {
            setIsSending(false);
        }
    };

    const write = (next: string) => {
        setText(next);
        setError(null);
    };

    const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
        if (!Keyboard.isSendKey(event.nativeEvent)) return;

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
                <div className={styles['notice']}>
                    <p>{lockReason}</p>
                    {onUnlock && <ActionButton onClick={() => unlocking.run(onUnlock)}>Unblock</ActionButton>}
                </div>
                {unlocking.error && <p className={styles['error']} role="alert">{unlocking.error}</p>}
            </div>
        );
    }

    return (
        <form ref={keepFinger} className={styles['composer']} onSubmit={send} data-glide="bar" style={{ '--badge': badge } as CSSProperties}>
            {error && <p className={styles['error']} role="alert">{error}</p>}
            <div className={styles['row']}>
                <FairyPicker selected={fairy} onSelect={onSelectFairy} />
                <div className={styles['input']}>
                    <textarea
                        className={styles['field']}
                        ref={inputRef}
                        value={text}
                        onChange={event => write(event.target.value)}
                        onKeyDown={onKeyDown}
                        rows={1}
                        placeholder={placeholder}
                        aria-label="Message"
                        autoComplete="off"
                        enterKeyHint={Keyboard.isTouch() ? 'enter' : 'send'}
                    />
                    {left < Message.COUNT_FROM && <span className={styles['counter']} data-over={left < 0}>{left}</span>}
                    {(isSending || text.trim()) && (
                        <button
                            type="submit"
                            className={styles['send']}
                            aria-busy={isSending}
                            aria-label={isSending ? 'Sending' : 'Send'}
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
