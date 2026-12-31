import styles from './Scene.module.css';

interface Props {
    radius: number;
    onOpenHistory: () => void;
}

const BAND = 27;
const TAB_START = 20;
const TAB_END = 70;
const ICON_ANGLE = 26;

const point = (radius: number, degrees: number) => {
    const angle = (degrees * Math.PI) / 180;

    return `${radius * Math.sin(angle)} ${radius * Math.cos(angle)}`;
};

const ring = (radius: number, from: number, to: number) => `M ${point(radius, from)} A ${radius} ${radius} 0 0 0 ${point(radius, to)}`;

/** The green disc in the corner with the 履歴 (history) button on its rim. */
export const Hub = ({ radius, onOpenHistory }: Props) => {
    const middle = radius - BAND / 2;
    const [iconX, iconY] = point(middle, ICON_ANGLE).split(' ');

    return (
        <g
            className={styles['hub']}
            role="button"
            tabIndex={0}
            aria-label="Open history"
            onClick={onOpenHistory}
            onKeyDown={event => {
                if (event.key !== 'Enter' && event.key !== ' ') return;

                event.preventDefault();
                onOpenHistory();
            }}
        >
            <circle r={radius} fill="#fff" />
            <circle r={radius - 2} fill="#A0DCEE" />
            <circle r={radius - 10} fill="#fff" />
            <circle r={radius - 12} fill="#BDFBD4" />
            <path d={ring(middle - 2, TAB_START - 0.6, TAB_END + 0.6)} stroke="#fff" strokeWidth={BAND} />
            <path className={styles['tab']} d={ring(middle - 1, TAB_START, TAB_END)} stroke="#86E3FE" strokeWidth={BAND - 2} />
            <g transform={`translate(${iconX} ${iconY}) rotate(-20)`}>
                <circle r="8.5" fill="#fff" />
                <path className={styles['arrow']} d="M 0 -6 L 4.4 -0.6 H 1.7 V 5.5 H -1.7 V -0.6 H -4.4 Z" />
            </g>
            <path id="history-label" d={ring(middle + 4, ICON_ANGLE + (13 / radius) * 57.3, 90)} />
            <text lang="ja">
                <textPath href="#history-label">履歴</textPath>
            </text>
        </g>
    );
};
