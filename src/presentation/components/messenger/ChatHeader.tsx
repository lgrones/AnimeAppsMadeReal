import { ArrowLeft, Ban } from 'lucide-react';
import type { ComponentProps } from 'react';
import type { Session } from '@domain/session';
import { Unread } from '@domain/unread';
import { AdminBadge } from '@presentation/components/AdminBadge';
import { Avatar } from '@presentation/components/screens/Avatar';
import styles from './ChatHeader.module.css';
import { type Bell, BellButton } from './BellButton';
import { keepFinger } from './keepFinger';

interface Props {
    title: string;
    /** The other person in a private chat. */
    partnerUid?: string;
    avatar: ComponentProps<typeof Avatar>['of'];
    /** Who is here right now. */
    online: { label: string; isSomebody: boolean };
    /** Otherwise nobody can know who is here. */
    isConnected: boolean;
    /** In all other chats together. */
    unread: number;
    onBack: () => void;
    bell: Bell;
    session: Session;
    /** Missing in the public chat, until there is a chat to block, and once it is blocked. */
    onBlock?: () => void;
}

/** Shows which chat this is, and leads back out of it. */
export const ChatHeader = ({ title, partnerUid, avatar, online, isConnected, unread, bell, session, onBack, onBlock }: Props) => (
    <header ref={keepFinger} className="glass-header">
        <button type="button" className={styles['back']} aria-label={unread > 0 ? `Back, ${unread} unread` : 'Back'} onClick={onBack}>
            <ArrowLeft size={22} aria-hidden="true" />
            {unread > 0 && <span className="badge">{Unread.label(unread)}</span>}
        </button>
        <Avatar of={avatar} />
        <div className={styles['about']}>
            <h2>{title} {partnerUid && <AdminBadge uid={partnerUid} />}</h2>
            {isConnected ? <p className={styles['status']} data-online={online.isSomebody}>{online.label}</p> : <p className={styles['status']}>Connecting…</p>}
        </div>
        <BellButton bell={bell} chat={title} session={session} />
        {onBlock && <button type="button" aria-label={`Block ${title}`} onClick={onBlock}><Ban size={20} aria-hidden="true" /></button>}
    </header>
);
