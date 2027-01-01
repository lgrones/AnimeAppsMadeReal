import { ChevronUp } from 'lucide-react';
import { type CSSProperties, useState } from 'react';
import { Fairy } from '@domain/fairy';
import { FairyChoice } from './FairyChoice';
import styles from './FairyPicker.module.css';

interface Props {
    selected: Fairy;
    onSelect: (fairy: Fairy) => void;
}

/** Shows the fairy that will deliver the message. A click opens the choice of all five. */
export const FairyPicker = ({ selected, onSelect }: Props) => {
    const [isOpen, setIsOpen] = useState(false);
    const { icon, badge } = Fairy.look(selected);

    const select = (fairy: Fairy) => {
        setIsOpen(false);
        onSelect(fairy);
    };

    return (
        <div onKeyDown={event => event.key === 'Escape' && setIsOpen(false)}>
            <button
                type="button"
                className={styles['current']}
                style={{ '--badge': badge } as CSSProperties}
                aria-label="Choose a fairy"
                aria-expanded={isOpen}
                onClick={() => setIsOpen(!isOpen)}
            >
                <img src={icon} alt="" />
                <ChevronUp className={styles['chevron']} size={14} strokeWidth={3} aria-hidden="true" />
            </button>

            {isOpen && (
                <>
                    <div className={styles['outside']} onClick={() => setIsOpen(false)} />
                    <div className={`frosted ${styles['choice']}`}><FairyChoice selected={selected} onSelect={select} /></div>
                </>
            )}
        </div>
    );
};
