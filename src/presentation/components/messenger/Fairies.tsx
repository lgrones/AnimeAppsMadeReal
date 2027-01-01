import type { CSSProperties } from 'react';
import type { Point } from '@domain/arc';
import { Fairy } from '@domain/fairy';
import { Scene } from '@domain/scene';
import styles from './Fairies.module.css';
import { FLOAT_HEIGHT, floatDelay, keepInStep } from './floating';

interface Props {
    scale: number;
    centerOf: (fairy: Fairy) => Point;
    /** The fairy that delivered the newest message. */
    sender: Fairy | null;
    /** A tap on a fairy makes it deliver the next message. Missing for those who can't write. */
    onSelect?: (fairy: Fairy) => void;
}

export const Fairies = ({ scale, centerOf, sender, onSelect }: Props) =>
    Fairy.ALL.map(fairy => {
        const look = Fairy.look(fairy);
        const { x, y } = centerOf(fairy);
        const style = {
            '--x': x, '--y': y, '--size': Scene.FAIRY_RADIUS * 2 * scale,
            '--badge': look.badge, '--label': look.label, '--delay': floatDelay(fairy), '--float': FLOAT_HEIGHT, '--speaker-scale': Scene.SPEAKER_SCALE,
        } as CSSProperties;

        return (
            // Only a shortcut. With a keyboard or screen reader, the choice next to the input is the better way.
            <div key={fairy} ref={keepInStep} className={styles['fairy']} style={style} data-sender={fairy === sender} aria-hidden="true">
                <span className={styles['badge']} data-tappable={onSelect !== undefined} onClick={() => onSelect?.(fairy)}>
                    <img src={look.icon} alt="" draggable={false} />
                </span>
                <span className={styles['hero']} data-name={look.hero} lang="ja">{look.hero}</span>
            </div>
        );
    });
