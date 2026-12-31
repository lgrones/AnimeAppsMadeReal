import type { ReactNode } from 'react';
import styles from './Screen.module.css';

/** One of the main screens of the app: a title, and below it whatever fits or scrolls. */
export const Screen = ({ title, children }: { title: string; children: ReactNode }) => (
    <section className={styles['screen']} aria-label={title}>
        <header className="glass-header"><h2>{title}</h2></header>
        <div className={styles['content']}>{children}</div>
    </section>
);

/** A sheet of paper for text and forms, which would be hard to read on the sky. */
export const Card = ({ children }: { children: ReactNode }) => <div className={styles['card']}>{children}</div>;
