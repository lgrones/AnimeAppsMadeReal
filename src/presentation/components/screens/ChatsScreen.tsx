import { BellOff } from 'lucide-react';
import { type CSSProperties, useState } from 'react';
import { Fairy } from '@domain/fairy';
import type { Invitation } from '@domain/invite';
import { Message } from '@domain/message';
import { type Partner, PrivateChat } from '@domain/privateChat';
import type { Session } from '@domain/session';
import { Unread } from '@domain/unread';
import { AdminBadge } from '@presentation/components/AdminBadge';
import { AddFriendDialog } from '@presentation/components/dialogs/AddFriendDialog';
import { Avatar } from './Avatar';
import { ChatsHint } from './ChatsHint';
import styles from './ChatsScreen.module.css';
import { Screen } from './Screen';

interface Props {
    session: Session;
    /** null until they have arrived. */
    chats: PrivateChat[] | null;
    /** How many people are here right now, null without a connection. */
    onlineCount: number | null;
    publicUnread: number;
    ideasUnread: number;
    onOpen: (partner: Partner) => void;
    onOpenPublic: () => void;
    onOpenIdeas: () => void;
    onEnterCode: (code: string, invitation: Invitation) => void;
    onInvite: () => void;
}

const bandColors = (fairy: Fairy | null): CSSProperties => {
    if (!fairy) return {};

    const [from, to] = Fairy.look(fairy).arc;

    return { '--from': from, '--to': to } as CSSProperties;
};

const UnreadBadge = ({ count }: { count: number }) =>
    count > 0 && <span className={`badge ${styles['unread']}`}>{Unread.label(count)}<span className="visually-hidden"> unread</span></span>;

/** The public rooms and all private chats. */
export const ChatsScreen = ({ session, chats, onlineCount, publicUnread, ideasUnread, onOpen, onOpenPublic, onOpenIdeas, onEnterCode, onInvite }: Props) => {
    const [isAddingFriend, setIsAddingFriend] = useState(false);

    const enterCode = (code: string, invitation: Invitation) => {
        setIsAddingFriend(false);
        onEnterCode(code, invitation);
    };

    return (
        <Screen title="Chats" action={<button type="button" className="text-action" onClick={() => setIsAddingFriend(true)}>Add a friend</button>}>
            <ul className={styles['list']}>
                <li>
                    <button type="button" className={`${styles['chat']} ${styles['public']}`} onClick={onOpenPublic}>
                        <Avatar of="everyone" />
                        <span className={styles['about']}>
                            <span className={styles['title']}>
                                <span className={styles['name']}>Public chat</span>
                                {onlineCount === null ? <span className={styles['side']}>Connecting…</span> : <span className={`${styles['side']} ${styles['online']}`}>{onlineCount} online</span>}
                            </span>
                            <span>Everyone can read along</span>
                        </span>
                        <UnreadBadge count={publicUnread} />
                    </button>
                </li>
                <li>
                    <button type="button" className={`${styles['chat']} ${styles['ideas']}`} onClick={onOpenIdeas}>
                        <Avatar of="ideas" />
                        <span className={styles['about']}>
                            <span className={styles['name']}>Ideas & news</span>
                            <span>What's new, and what you wish for</span>
                        </span>
                        <UnreadBadge count={ideasUnread} />
                    </button>
                </li>
                {chats?.map(chat => (
                    <li key={chat.id}>
                        <button type="button" className={styles['chat']} style={bandColors(chat.partner.fairy)} onClick={() => onOpen(chat.partner)}>
                            <Avatar of={chat.partner.fairy} />
                            <span className={styles['about']}>
                                <span className={styles['title']}>
                                    <span className={styles['name']}>{chat.partner.name} <AdminBadge uid={chat.partner.uid} /></span>
                                    {chat.last && <span className={styles['side']}>{Message.timeLabel(chat.last)}</span>}
                                </span>
                                <span>{PrivateChat.preview(chat)}</span>
                            </span>
                            {chat.isMuted && <BellOff className={styles['muted']} size={18} role="img" aria-label="muted" />}
                            <UnreadBadge count={chat.unread} />
                        </button>
                    </li>
                ))}
            </ul>
            {chats?.length === 0 && <ChatsHint session={session} onInvite={onInvite} />}
            {isAddingFriend && <AddFriendDialog onEnter={enterCode} onInvite={onInvite} onClose={() => setIsAddingFriend(false)} />}
        </Screen>
    );
};
