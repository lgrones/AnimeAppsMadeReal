import styles from './Stars.module.css';

const COUNT = 130;

/** A number from 0 to 1 that looks random but is the same on every visit. */
const scatter = (seed: number): number => {
    const value = Math.sin(seed * 12.9898) * 43758.5453;

    return value - Math.floor(value);
};

const STARS = Array.from({ length: COUNT }, (_, index) => ({
    x: scatter(index + 1) * 100,
    y: scatter(index + 101) * 100,
    radius: 0.7 + scatter(index + 201) ** 3 * 1.1,
    opacity: 0.5 + scatter(index + 301) * 0.5,
}));

export const Stars = () => (
    <svg className={styles['stars']} aria-hidden="true">
        {STARS.map(({ x, y, radius, opacity }) => <circle key={x} cx={`${x}%`} cy={`${y}%`} r={radius} opacity={opacity} />)}
    </svg>
);
