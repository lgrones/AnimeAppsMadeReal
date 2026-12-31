import { X } from 'lucide-react';
import { type ReactNode, useCallback } from 'react';
import styles from './Dialog.module.css';

interface Props {
    title: string;
    onClose: () => void;
    children: ReactNode;
}

export const Dialog = ({ title, onClose, children }: Props) => {
    const open = useCallback((element: HTMLDialogElement | null) => {
        if (element && !element.open) element.showModal();
    }, []);

    return (
        <dialog
            ref={open}
            className={styles['dialog']}
            aria-label={title}
            onClose={onClose}
            // The dialog fills its box with .content, so a click on the element itself hit the backdrop.
            onClick={event => event.target === event.currentTarget && onClose()}
        >
            <div className={styles['content']}>
                <header>
                    <h2>{title}</h2>
                    <button type="button" className={styles['close']} aria-label="Close" onClick={onClose}><X size={20} aria-hidden="true" /></button>
                </header>
                {children}
            </div>
        </dialog>
    );
};
