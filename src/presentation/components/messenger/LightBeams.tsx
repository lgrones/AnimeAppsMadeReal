import type { CSSProperties } from 'react';
import styles from './LightBeams.module.css';

/** In percent of the scene. */
const BEAMS = [{ left: 31, star: 80 }, { left: 88, star: 52 }];

/** Thin threads of light with a glowing star, as in the anime. */
export const LightBeams = () => (
    <div aria-hidden="true">
        {BEAMS.map(({ left, star }) => (
            <span key={left} className={styles['beam']} style={{ '--left': `${left}%`, '--star': `${star}%` } as CSSProperties} />
        ))}
    </div>
);
