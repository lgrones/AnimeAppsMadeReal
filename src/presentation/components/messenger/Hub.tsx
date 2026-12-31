import styles from './Scene.module.css';

interface Props {
    radius: number;
    onOpenHistory: () => void;
}

const BAND = 26;

const point = (radius: number, degrees: number) => {
    const angle = (degrees * Math.PI) / 180;

    return `${radius * Math.sin(angle)} ${radius * Math.cos(angle)}`;
};

const ring = (radius: number, from: number, to: number) => `M ${point(radius, from)} A ${radius} ${radius} 0 0 0 ${point(radius, to)}`;

/** The green disc in the corner with the 履歴 (history) button on its rim. */
export const Hub = ({ radius, onOpenHistory }: Props) => {
    const middle = radius - BAND / 2;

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
            <circle r={radius - 9} fill="#fff" />
            <circle r={radius - 11} fill="#BDFBD4" />
            <path d={ring(middle - 2, 19, 71)} stroke="#fff" strokeWidth={BAND + 4} />
            <path d={ring(middle, 20, 70)} stroke="#86E3FE" strokeWidth={BAND} />
            <path id="history-label" d={ring(middle + 6, 26, 70)} />
            <text>
                <textPath href="#history-label">↑ 履歴</textPath>
            </text>
        </g>
    );
};
