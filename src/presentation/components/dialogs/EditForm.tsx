import { type KeyboardEvent, type SubmitEvent, useEffect, useRef, useState } from 'react';
import { Message } from '@domain/message';
import { Keyboard } from '@presentation/components/messenger/keyboard';
import { useGrowingField } from '@presentation/components/messenger/useGrowingField';
import styles from './MessageCard.module.css';
import { useAction } from './useAction';

interface Props {
    text: string;
    /** What was typed before the dialog got closed, or empty. */
    draft: string;
    onDraft: (draft: string) => void;
    /** Not when the form only comes back with its draft. On phones, the keyboard would jump up. */
    hasFocus: boolean;
    onSave: (text: string) => Promise<unknown>;
    /** Saved, or changed their mind. */
    onDone: () => void;
}

/** Takes the place of the text of a message while its author changes it. */
export const EditForm = ({ text, draft: kept, onDraft, hasFocus, onSave, onDone }: Props) => {
    const [draft, setDraft] = useState(kept || text);
    const { run, isBusy, error } = useAction();
    const fieldRef = useRef<HTMLTextAreaElement>(null);
    const left = Message.MAX_LENGTH - Message.length(draft);
    const canSave = !isBusy && left >= 0 && draft.trim() !== '' && draft.trim() !== text;

    useGrowingField(fieldRef, draft);

    useEffect(() => {
        const field = fieldRef.current;
        if (!field || !hasFocus) return;

        field.focus();
        field.setSelectionRange(field.value.length, field.value.length);
    }, [hasFocus]);

    const write = (next: string) => {
        setDraft(next);
        onDraft(next === text ? '' : next);
    };

    const save = (event: SubmitEvent) => {
        event.preventDefault();

        if (canSave) void run(() => onSave(draft), onDone);
    };

    const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
        // Only leaves the field. Without this, it would close the whole dialog.
        if (event.key === 'Escape' && !Keyboard.isComposing(event.nativeEvent)) {
            event.preventDefault();

            if (!isBusy) onDone();
        }

        if (Keyboard.isSendKey(event.nativeEvent)) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
        }
    };

    return (
        <form className={styles['edit']} onSubmit={save}>
            <textarea ref={fieldRef} value={draft} rows={2} aria-label="Edit message" autoComplete="off" onChange={event => write(event.target.value)} onKeyDown={onKeyDown} />
            <div className={styles['actions']}>
                <button type="submit" aria-busy={isBusy} disabled={!canSave}>Save</button>
                <button type="button" disabled={isBusy} onClick={onDone}>Cancel</button>
                {left < Message.COUNT_FROM && <span className={styles['left']} data-over={left < 0}>{left}</span>}
            </div>
            {error && <p className="error" role="alert">{error}</p>}
        </form>
    );
};
