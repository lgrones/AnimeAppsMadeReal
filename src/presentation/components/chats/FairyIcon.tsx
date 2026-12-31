import { UserRound } from 'lucide-react';
import type { CSSProperties } from 'react';
import { Fairy } from '@domain/fairy';
import styles from './FairyIcon.module.css';

/** The fairy somebody writes with, as a small picture of them. */
export const FairyIcon = ({ fairy }: { fairy: Fairy | null }) => (
    <span className={styles['icon']} style={{ '--badge': fairy ? Fairy.look(fairy).badge : undefined } as CSSProperties} aria-hidden="true">
        {fairy ? <img src={Fairy.look(fairy).icon} alt="" /> : <UserRound size={20} />}
    </span>
);
