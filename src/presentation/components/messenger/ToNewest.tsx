import { ArrowDown } from 'lucide-react';
import styles from './ToNewest.module.css';

interface Props {
    /** How many messages arrived while the reader was looking at older ones. */
    unseen: number;
    onClick: () => void;
}

/** Leads back to the newest message after scrolling. */
export const ToNewest = ({ unseen, onClick }: Props) => (
    <button type="button" className={styles['button']} aria-label={unseen === 0 ? 'Back to the newest message' : undefined} onClick={onClick}>
        {unseen > 0 && (unseen === 1 ? '1 new message' : `${unseen} new messages`)}
        <ArrowDown size={18} aria-hidden="true" />
    </button>
);
