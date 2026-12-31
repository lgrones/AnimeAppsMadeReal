import type { CSSProperties } from 'react';
import styles from './LightBeams.module.css';

const BEAMS = [
    { left: 31, duration: 9, delay: -2 },
    { left: 58, duration: 13, delay: -9 },
    { left: 88, duration: 11, delay: -5 },
];

/** Thin threads of light with a glowing star, as in the anime. */
export const LightBeams = () => (
    <div aria-hidden="true">
        {BEAMS.map(({ left, duration, delay }) => (
            <span key={left} className={styles['beam']} style={{ '--left': `${left}%`, '--duration': `${duration}s`, '--delay': `${delay}s` } as CSSProperties} />
        ))}
    </div>
);
