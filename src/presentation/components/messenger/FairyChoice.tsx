import type { CSSProperties } from 'react';
import { Fairy } from '@domain/fairy';
import styles from './FairyChoice.module.css';

interface Props {
    selected: Fairy;
    onSelect: (fairy: Fairy) => void;
}

/** All five fairies next to each other, to pick the one that delivers the messages. */
export const FairyChoice = ({ selected, onSelect }: Props) => (
    <div className={styles['choice']} role="group" aria-label="Fairies">
        {Fairy.ALL.map(fairy => {
            const { icon, hero, romaji, badge, label } = Fairy.look(fairy);

            return (
                <button
                    key={fairy}
                    type="button"
                    className={styles['option']}
                    style={{ '--badge': badge, '--label': label } as CSSProperties}
                    aria-pressed={fairy === selected}
                    aria-label={`Write with ${romaji}'s fairy`}
                    onClick={() => onSelect(fairy)}
                >
                    <img src={icon} alt="" />
                    <span lang="ja">{hero}</span>
                </button>
            );
        })}
    </div>
);
