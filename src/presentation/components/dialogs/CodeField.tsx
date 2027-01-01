import { type ChangeEvent, type ClipboardEvent, type CompositionEvent, type MouseEvent, type SyntheticEvent, useEffect, useRef, useState } from 'react';
import { Invite } from '@domain/invite';
import styles from './Code.module.css';
import { CodeCells } from './CodeCells';

interface Props {
    label: string;
    value: string;
    onChange: (value: string) => void;
}

/** A single invisible field on top of the boxes. With one field per box, pasting and keyboards of phones cause trouble. */
export const CodeField = ({ label, value, onChange }: Props) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const cellsRef = useRef<HTMLSpanElement>(null);
    /** The box whose letter gets replaced. */
    const [chosen, setChosen] = useState<number | null>(null);

    // The dialog opens first and puts the focus on its close button.
    useEffect(() => inputRef.current?.focus(), []);

    const change = ({ currentTarget, nativeEvent }: ChangeEvent<HTMLInputElement>) => {
        // Keyboards get confused if their text changes while they still work on it. The boxes only show what counts anyway.
        const isComposing = 'isComposing' in nativeEvent && nativeEvent.isComposing === true;

        setChosen(null);
        onChange(isComposing ? currentTarget.value : Invite.clean(currentTarget.value));
    };

    /**
     * A whole code replaces what is there already. So does one inside a link, without the page mentioning it: links are
     * meant to be opened, but on iPhones they open in Safari and never in the app on the home screen.
     */
    const paste = (event: ClipboardEvent) => {
        const code = Invite.parse(event.clipboardData.getData('text'));
        if (!code) return;

        event.preventDefault();
        onChange(code);
    };

    /** The letter in a tapped box gets selected, so that the next one replaces it. The boxes have to be searched, because the field lies on top of them. */
    const choose = ({ currentTarget, clientX }: MouseEvent<HTMLInputElement>) => {
        const boxes = [...(cellsRef.current?.querySelectorAll('[data-next]') ?? [])];
        const index = boxes.findIndex(box => box.getBoundingClientRect().right >= clientX);

        if (index < 0 || index >= currentTarget.value.length) return;

        currentTarget.setSelectionRange(index, index + 1);

        // React doesn't tell about selections that were made by code.
        setChosen(index);
    };

    /** The boxes fill from left to right, so there is no place to write but the end and in a chosen box. */
    const followSelection = ({ currentTarget }: SyntheticEvent<HTMLInputElement>) => {
        const { selectionStart, selectionEnd, value: { length } } = currentTarget;
        const start = selectionStart ?? length;
        const end = selectionEnd ?? length;

        setChosen(end - start === 1 ? start : null);

        if (start === end && end !== length) currentTarget.setSelectionRange(length, length);
    };

    return (
        <label>
            {label}
            <span className={styles['field']}>
                <span ref={cellsRef} aria-hidden="true"><CodeCells code={Invite.clean(value)} next={chosen} /></span>
                <input
                    ref={inputRef}
                    value={value}
                    onChange={change}
                    onCompositionEnd={(event: CompositionEvent<HTMLInputElement>) => onChange(Invite.clean(event.currentTarget.value))}
                    onPaste={paste}
                    onClick={choose}
                    onSelect={followSelection}
                    autoCapitalize="characters"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                />
            </span>
        </label>
    );
};
