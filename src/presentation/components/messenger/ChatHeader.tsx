import { ArrowLeft, Ban, Bell, BellOff } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Avatar } from '@presentation/components/screens/Avatar';
import styles from './ChatHeader.module.css';
import { keepFinger } from './keepFinger';

interface Props {
    title: string;
    avatar: ComponentProps<typeof Avatar>['of'];
    /** Who is here right now, null if nobody is. */
    online: string | null;
    /** In all private chats together. The open one has none. */
    unread: number;
    onBack: () => void;
    isMuted: boolean;
    /** Missing if this chat sends no notifications anyway. */
    onMute?: (isMuted: boolean) => void;
    /** Missing in the public chat, and until there is a chat to block. */
    onBlock?: () => void;
}

/** Shows which chat this is, and leads back out of it. */
export const ChatHeader = ({ title, avatar, online, unread, isMuted, onBack, onMute, onBlock }: Props) => (
    <header ref={keepFinger} className="glass-header">
        <button type="button" className={styles['back']} aria-label={unread > 0 ? `Back, ${unread} unread` : 'Back'} onClick={onBack}>
            <ArrowLeft size={22} aria-hidden="true" />
            {unread > 0 && <span className="badge">{unread}</span>}
        </button>
        <Avatar of={avatar} />
        <div className={styles['about']}>
            <h2>{title}</h2>
            {online && <p className={styles['online']}>{online}</p>}
        </div>
        {onMute && (
            <button type="button" aria-label={isMuted ? `Unmute ${title}` : `Mute ${title}`} onClick={() => onMute(!isMuted)}>
                {isMuted ? <BellOff size={20} aria-hidden="true" /> : <Bell size={20} aria-hidden="true" />}
            </button>
        )}
        {onBlock && <button type="button" aria-label={`Block ${title}`} onClick={onBlock}><Ban size={20} aria-hidden="true" /></button>}
    </header>
);
