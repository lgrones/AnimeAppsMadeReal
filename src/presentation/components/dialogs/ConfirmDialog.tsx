import type { MouseEvent, ReactNode } from 'react';
import { ActionButton } from './ActionButton';
import { Dialog } from './Dialog';
import { useAction } from './useAction';
import { useSettled } from './useSettled';

export interface Question {
    title: string;
    /** What happens then. */
    children: ReactNode;
    /** The name of what is about to happen, for its button. */
    action: string;
    cancel?: string;
    /** May fail. Then the dialog stays open and says why. */
    onConfirm: () => Promise<unknown>;
}

/** Asks before something that can't be undone. */
export const ConfirmDialog = ({ title, children, action, cancel = 'Cancel', onConfirm, onClose }: Question & { onClose: () => void }) => {
    const { run, isBusy, error } = useAction();
    // The dialog may open right where the pointer is, so a double-click would already press one of the buttons.
    const isMeant = useSettled();

    const confirm = async (event: MouseEvent) => {
        if (isMeant(event)) await run(onConfirm, onClose);
    };

    return (
        <Dialog title={title} onClose={onClose}>
            {children}
            <ActionButton className="danger" disabled={isBusy} onClick={confirm}>{action}</ActionButton>
            <button type="button" disabled={isBusy} onClick={event => isMeant(event) && onClose()}>{cancel}</button>
            {error && <p className="error" role="alert">{error}</p>}
        </Dialog>
    );
};
