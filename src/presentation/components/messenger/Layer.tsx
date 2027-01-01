import type { ReactNode } from 'react';
import type { SceneLayout } from '@domain/scene';
import styles from './Scene.module.css';

interface Props {
    /** Of the scene, in its units. */
    size: Pick<SceneLayout, 'width' | 'height'>;
    /** Moves the layer around the top left corner. */
    transform?: string;
    opacity?: number;
    /** Also draws what sticks out of the screen, for layers that are made smaller. Takes the browser longer. */
    isOverflowing?: boolean;
    children: ReactNode;
}

/**
 * One drawing in the size of the scene. Things that move get a layer of their own: the browser can
 * then move the finished picture, instead of painting the whole scene again in every frame.
 */
export const Layer = ({ size: { width, height }, transform, opacity = 1, isOverflowing = false, children }: Props) => (
    <svg viewBox={`0 0 ${width} ${height}`} className={styles['layer']} overflow={isOverflowing ? 'visible' : 'hidden'} opacity={opacity} style={transform ? { transform, willChange: 'transform' } : undefined}>
        {children}
    </svg>
);
