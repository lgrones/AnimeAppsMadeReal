import { memo } from 'react';
import { Scene, type SceneLayout } from '@domain/scene';
import { Layer } from './Layer';

/** After this distance a trail does not get any paler. */
const FADE_LENGTH = 340;

/** A long, narrow wedge that gets wider with the distance to its star. */
const wedge = (x: number, top: number, bottom: number): string => {
    const start = 0.35;
    const end = start + (bottom - top) * 0.0046;

    return `M ${x - start} ${top} L ${x + start} ${top} L ${x + end} ${bottom} L ${x - end} ${bottom} Z`;
};

/** Glowing stars that leave a trail behind, as in the anime. */
export const Contrails = memo(({ layout }: { layout: SceneLayout }) => (
    <Layer height={layout.height}>
        <defs>
            <radialGradient id="star-glow">
                <stop offset="0.36" stopColor="#fff" />
                <stop offset="0.5" stopColor="#d9fff2" stopOpacity="0.55" />
                <stop offset="1" stopColor="#b9fff0" stopOpacity="0" />
            </radialGradient>
        </defs>
        {Scene.contrailStars(layout).map(({ x, y: top }, index) => (
            <g key={index}>
                <linearGradient id={`trail-${index}`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={top} y2={top + FADE_LENGTH}>
                    <stop offset="0" stopColor="#f4fffb" />
                    <stop offset="0.35" stopColor="#a9fbe8" stopOpacity="0.85" />
                    <stop offset="1" stopColor="#8ff0dc" stopOpacity="0.3" />
                </linearGradient>
                {/* Noise frays the edges and makes the trail thinner in some places, like vapor. */}
                <filter id={`vapor-${index}`} filterUnits="userSpaceOnUse" x={x - 8} y={top} width="16" height={layout.height - top}>
                    <feTurbulence type="fractalNoise" baseFrequency="1.1 0.6" numOctaves="2" seed={index} result="noise" />
                    <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.4" xChannelSelector="R" yChannelSelector="G" result="frayed" />
                    <feColorMatrix in="noise" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 2.6 0 -0.45" result="gaps" />
                    <feComposite in="frayed" in2="gaps" operator="in" />
                    <feGaussianBlur stdDeviation="0.25" />
                </filter>
                <path d={wedge(x, top, layout.height)} style={{ fill: `url(#trail-${index})` }} filter={`url(#vapor-${index})`} />
                <circle cx={x} cy={top} r="11" fill="url(#star-glow)" />
            </g>
        ))}
    </Layer>
));
