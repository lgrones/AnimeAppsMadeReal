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
}

export const Fairies = ({ scale, centerOf, sender }: Props) =>
    Fairy.ALL.map(fairy => {
        const look = Fairy.look(fairy);
        const { x, y } = centerOf(fairy);
        const style = {
            '--x': x, '--y': y, '--size': Scene.FAIRY_RADIUS * 2 * scale,
            '--badge': look.badge, '--label': look.label, '--delay': floatDelay(fairy), '--float': FLOAT_HEIGHT, '--speaker-scale': Scene.SPEAKER_SCALE,
        } as CSSProperties;

        return (
            <div key={fairy} ref={keepInStep} className={styles['fairy']} style={style} data-sender={fairy === sender} aria-hidden="true">
                <span className={styles['badge']}>
                    <img src={look.icon} alt="" draggable={false} />
                </span>
                <span className={styles['hero']} lang="ja">{look.hero}</span>
            </div>
        );
    });
