import { UserRound, UsersRound } from 'lucide-react';
import type { CSSProperties } from 'react';
import { Fairy } from '@domain/fairy';
import styles from './Avatar.module.css';

interface Props {
    /** The fairy somebody writes with, null if it is not known, or everyone for the public chat. */
    of: Fairy | 'everyone' | null;
}

export const Avatar = ({ of }: Props) => {
    if (of === null || of === 'everyone') {
        const Icon = of ? UsersRound : UserRound;

        return <span className={styles['avatar']} data-everyone={of !== null} aria-hidden="true"><Icon size="50%" /></span>;
    }

    const { icon, badge } = Fairy.look(of);

    return <span className={styles['avatar']} style={{ '--badge': badge } as CSSProperties} aria-hidden="true"><img src={icon} alt="" /></span>;
};
