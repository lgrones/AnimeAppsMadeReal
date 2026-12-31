import { ChevronUp } from 'lucide-react';
import { type CSSProperties, useState } from 'react';
import { Fairy } from '@domain/fairy';
import styles from './FairyPicker.module.css';

interface Props {
    selected: Fairy;
    onSelect: (fairy: Fairy) => void;
}

const colors = (fairy: Fairy) => {
    const { badge, label } = Fairy.look(fairy);

    return { '--badge': badge, '--label': label } as CSSProperties;
};

/** Shows the fairy that will deliver the message. A click opens the choice of all five. */
export const FairyPicker = ({ selected, onSelect }: Props) => {
    const [isOpen, setIsOpen] = useState(false);

    const select = (fairy: Fairy) => {
        setIsOpen(false);
        onSelect(fairy);
    };

    return (
        <div onKeyDown={event => event.key === 'Escape' && setIsOpen(false)}>
            <button
                type="button"
                className={styles['current']}
                style={colors(selected)}
                aria-label="Choose a fairy"
                aria-expanded={isOpen}
                onClick={() => setIsOpen(!isOpen)}
            >
                <img src={Fairy.look(selected).icon} alt="" />
                <ChevronUp className={styles['chevron']} size={14} strokeWidth={3} aria-hidden="true" />
            </button>

            {isOpen && (
                <>
                    <div className={styles['outside']} onClick={() => setIsOpen(false)} />
                    <div className={styles['choice']} role="group" aria-label="Fairies">
                        {Fairy.ALL.map(fairy => {
                            const { icon, hero, romaji } = Fairy.look(fairy);

                            return (
                                <button
                                    key={fairy}
                                    type="button"
                                    className={styles['option']}
                                    style={colors(fairy)}
                                    aria-pressed={fairy === selected}
                                    aria-label={`Write with ${romaji}'s fairy`}
                                    onClick={() => select(fairy)}
                                >
                                    <img src={icon} alt="" />
                                    <span lang="ja">{hero}</span>
                                </button>
                            );
                        })}
                    </div>
                </>
            )}
        </div>
    );
};
