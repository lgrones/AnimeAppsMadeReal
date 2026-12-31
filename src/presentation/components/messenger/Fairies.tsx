import type { CSSProperties } from 'react';
import { Fairy } from '@domain/fairy';
import { Scene, type SceneLayout } from '@domain/scene';
import styles from './Fairies.module.css';

interface Props {
    layout: SceneLayout;
    selected: Fairy;
    /** The fairy that delivered the newest message. */
    sender: Fairy | null;
    onSelect: (fairy: Fairy) => void;
}

export const Fairies = ({ layout, selected, sender, onSelect }: Props) =>
    Fairy.ALL.map((fairy, index) => {
        const look = Fairy.look(fairy);
        const { x, y } = Scene.fairyCenter(fairy, layout);
        const style = {
            '--x': x, '--y': y, '--size': Scene.FAIRY_RADIUS * 2 * layout.fairyScale,
            '--badge': look.badge, '--label': look.label, '--delay': `${index * -0.37}s`,
        } as CSSProperties;

        return (
            <button
                key={fairy}
                type="button"
                className={styles['fairy']}
                style={style}
                aria-pressed={fairy === selected}
                aria-label={`Write with ${look.romaji}'s fairy`}
                onClick={() => onSelect(fairy)}
            >
                <span className={styles['badge']} data-sender={fairy === sender}>
                    <img src={look.icon} alt="" draggable={false} />
                </span>
                <span className={styles['hero']} lang="ja">{look.hero}</span>
            </button>
        );
    });
