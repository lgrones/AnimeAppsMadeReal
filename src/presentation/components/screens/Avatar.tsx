import { UserRound } from 'lucide-react';
import type { CSSProperties } from 'react';
import { Fairy } from '@domain/fairy';
import styles from './Avatar.module.css';

interface Props {
    /** The fairy somebody writes with, null if it is not known, everyone for the public chat, or ideas for the room with them. */
    of: Fairy | 'everyone' | 'ideas' | null;
}

export const Avatar = ({ of }: Props) => {
    if (of === null) return <span className={styles['avatar']} aria-hidden="true"><UserRound size="50%" /></span>;

    if (of === 'ideas') return <span className={styles['avatar']} data-ideas aria-hidden="true"><img src="/assets/ideas-box.svg" alt="" /></span>;

    if (of === 'everyone') return <span className={styles['avatar']} data-everyone aria-hidden="true"><img src="/assets/hero-club.svg" alt="" /></span>;

    const { icon, badge } = Fairy.look(of);

    return <span className={styles['avatar']} style={{ '--badge': badge } as CSSProperties} aria-hidden="true"><img src={icon} alt="" /></span>;
};
