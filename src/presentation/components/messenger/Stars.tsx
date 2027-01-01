import styles from './Stars.module.css';

/** A number from 0 to 1 that looks random but is the same on every visit. */
const scatter = (seed: number): number => {
    const value = Math.sin(seed * 12.9898) * 43758.5453;

    return value - Math.floor(value);
};

/** One path that draws a dot at every point. Needs round line caps. Much lighter than thousands of circles. */
const dotsPath = (points: { x: number; y: number }[]): string => points.map(({ x, y }) => `M${x.toFixed(1)} ${y.toFixed(1)}h.01`).join('');

const WIDTH = 400;
const HEIGHT = 1000;

/** From many faint stars to a few bright ones. */
const SIZES = [
    { count: 900, diameter: 0.8, opacity: 0.55 },
    { count: 500, diameter: 1.1, opacity: 0.8 },
    { count: 200, diameter: 1.6, opacity: 1 },
];

const STARS = SIZES.map(({ count, diameter, opacity }, size) => {
    const points = Array.from({ length: count }, (_, index) => {
        const seed = size * 10_000 + index * 2;

        return { x: scatter(seed + 1) * WIDTH, y: scatter(seed + 2) * HEIGHT };
    });

    return { path: dotsPath(points), diameter, opacity };
});

export const Stars = () => (
    <svg className={styles['stars']} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        {STARS.map(({ path, diameter, opacity }) => <path key={diameter} d={path} strokeWidth={diameter} opacity={opacity} />)}
    </svg>
);
