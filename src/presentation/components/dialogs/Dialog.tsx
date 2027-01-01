import { X } from 'lucide-react';
import { type ReactNode, useCallback } from 'react';
import styles from './Dialog.module.css';
import { useSettled } from './useSettled';

interface Props {
    title: string;
    onClose: () => void;
    children: ReactNode;
}

export const Dialog = ({ title, onClose, children }: Props) => {
    const isMeant = useSettled();

    const open = useCallback((element: HTMLDialogElement | null) => {
        if (element && !element.open) element.showModal();
    }, []);

    return (
        <dialog
            ref={open}
            className={`frosted ${styles['dialog']}`}
            aria-label={title}
            // React also passes on when a dialog inside this one was closed.
            onClose={event => event.target === event.currentTarget && onClose()}
            // The dialog is filled by what is in it, so a click on the element itself hit the backdrop. The second half
            // of a double-click on what opened the dialog doesn't count.
            onClick={event => event.target === event.currentTarget && isMeant(event) && onClose()}
        >
            <header className={styles['header']}>
                <h2>{title}</h2>
                <button type="button" className={styles['close']} aria-label="Close" onClick={onClose}><X size={20} aria-hidden="true" /></button>
            </header>
            <div className={`stack ${styles['content']}`}>{children}</div>
        </dialog>
    );
};
