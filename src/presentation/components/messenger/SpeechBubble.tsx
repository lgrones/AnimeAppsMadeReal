import type { CSSProperties } from 'react';
import { Fairy } from '@domain/fairy';
import type { Message } from '@domain/message';
import { Scene, type SceneLayout } from '@domain/scene';
import styles from './SpeechBubble.module.css';

const WIDTH = 170;
const MARGIN = 8;

/** Pops up above the fairy that just delivered a message and fades away by itself. */
export const SpeechBubble = ({ message, layout }: { message: Message; layout: SceneLayout }) => {
    const { x, y } = Scene.fairyCenter(message.fairy, layout);
    const left = Scene.clamp(x - WIDTH / 2, MARGIN, Scene.WIDTH - WIDTH - MARGIN);
    const [from, to] = Fairy.look(message.fairy).arc;
    const style = {
        '--left': left, '--width': WIDTH, '--tail': x - left,
        '--bottom': layout.height - y + (Scene.FAIRY_RADIUS + 18) * layout.fairyScale,
        '--from': from, '--to': to,
    } as CSSProperties;

    return (
        <div className={styles['bubble']} style={style} aria-hidden="true">
            <strong>{message.name}</strong>
            <p>{message.text}</p>
        </div>
    );
};
