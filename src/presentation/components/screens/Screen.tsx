import type { ReactNode } from 'react';
import styles from './Screen.module.css';

interface Props {
    title: string;
    /** A button next to the title. */
    action?: ReactNode;
    children: ReactNode;
}

/** One of the main screens of the app: a title, and below it whatever fits or scrolls. */
export const Screen = ({ title, action, children }: Props) => (
    <section className={styles['screen']} aria-label={title}>
        <header className="glass-header"><h2>{title}</h2>{action}</header>
        <div className={styles['content']}>{children}</div>
    </section>
);

/** A sheet of glass for text and forms, which would be hard to read on the sky. */
export const Card = ({ children }: { children: ReactNode }) => <div className="panel stack">{children}</div>;
