import { type ReactNode, useState } from 'react';

interface Props {
    label: ReactNode;
    question: string;
    disabled?: boolean;
    onConfirm: () => void;
}

/** Asks once more on a second click, for things that can't be undone. */
export const ConfirmButton = ({ label, question, disabled, onConfirm }: Props) => {
    const [isAsking, setIsAsking] = useState(false);

    return (
        <button
            type="button"
            className="danger"
            disabled={disabled}
            onBlur={() => setIsAsking(false)}
            onClick={() => (isAsking ? onConfirm() : setIsAsking(true))}
        >
            {isAsking ? question : label}
        </button>
    );
};
