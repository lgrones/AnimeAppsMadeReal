import { type LucideIcon, MessagesSquare, Shield, UserRound, UserRoundPlus } from 'lucide-react';
import { Unread } from '@domain/unread';
import type { Tab } from '@presentation/components/messenger/usePlace';
import styles from './TabBar.module.css';

/** Only admins have the last one. */
const TABS: { tab: Tab; label: string; Icon: LucideIcon }[] = [
    { tab: 'chats', label: 'Chats', Icon: MessagesSquare },
    { tab: 'invite', label: 'Invite', Icon: UserRoundPlus },
    { tab: 'you', label: 'You', Icon: UserRound },
    { tab: 'admin', label: 'Admin', Icon: Shield },
];

interface Props {
    current: Tab;
    unread: number;
    /** How many reports wait for an admin, null for everybody else. */
    openReports: number | null;
    /** Whether a keyboard lies on top of the page. */
    isCovered: boolean;
    onSwitch: (tab: Tab) => void;
}

/** Switches between the main screens. Chats cover it, like in other chat apps. */
export const TabBar = ({ current, unread, openReports, isCovered, onSwitch }: Props) => (
    <nav className={`${styles['bar']} ${isCovered ? styles['covered'] : ''}`} aria-label="Main screens">
        {TABS.filter(({ tab }) => tab !== 'admin' || openReports !== null).map(({ tab, label, Icon }) => {
            const count = { chats: unread, invite: 0, you: 0, admin: openReports ?? 0 }[tab];

            return (
                <button
                    key={tab}
                    type="button"
                    aria-label={count > 0 ? `${label}, ${count} ${tab === 'admin' ? 'open' : 'unread'}` : label}
                    aria-current={tab === current ? 'page' : undefined}
                    onClick={() => onSwitch(tab)}
                >
                    <span className={styles['icon']}>
                        <Icon size={22} aria-hidden="true" />
                        {count > 0 && <span className={`badge ${styles['unread']}`}>{Unread.label(count)}</span>}
                    </span>
                    {label}
                </button>
            );
        })}
    </nav>
);
