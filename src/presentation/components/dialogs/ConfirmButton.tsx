import { type ReactNode, useState } from 'react';
import { ConfirmDialog, type Question } from './ConfirmDialog';

interface Props extends Question {
    label: ReactNode;
    disabled?: boolean;
}

/** A button for something that can't be undone. It only asks, the button in the dialog does it. */
export const ConfirmButton = ({ label, disabled, ...question }: Props) => {
    const [isAsking, setIsAsking] = useState(false);

    return (
        <>
            <button type="button" className="danger" disabled={disabled} onClick={() => setIsAsking(true)}>{label}</button>
            {isAsking && <ConfirmDialog {...question} onClose={() => setIsAsking(false)} />}
        </>
    );
};
