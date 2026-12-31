import { type LucideIcon, MessagesSquare, UserRound, UserRoundPlus } from 'lucide-react';
import type { Tab } from '@presentation/components/messenger/usePlace';
import styles from './TabBar.module.css';

const TABS: { tab: Tab; label: string; Icon: LucideIcon }[] = [
    { tab: 'chats', label: 'Chats', Icon: MessagesSquare },
    { tab: 'invite', label: 'Invite', Icon: UserRoundPlus },
    { tab: 'you', label: 'You', Icon: UserRound },
];

interface Props {
    current: Tab;
    unread: number;
    onSwitch: (tab: Tab) => void;
}

/** Switches between the main screens. Chats cover it, like in other chat apps. */
export const TabBar = ({ current, unread, onSwitch }: Props) => (
    <nav data-glide="bar" className={styles['bar']} aria-label="Main screens">
        {TABS.map(({ tab, label, Icon }) => {
            const count = tab === 'chats' ? unread : 0;

            return (
                <button
                    key={tab}
                    type="button"
                    aria-label={count > 0 ? `${label}, ${count} unread` : label}
                    aria-current={tab === current ? 'page' : undefined}
                    onClick={() => onSwitch(tab)}
                >
                    <span className={styles['icon']}>
                        <Icon size={22} aria-hidden="true" />
                        {count > 0 && <span className={`badge ${styles['unread']}`}>{count}</span>}
                    </span>
                    {label}
                </button>
            );
        })}
    </nav>
);
