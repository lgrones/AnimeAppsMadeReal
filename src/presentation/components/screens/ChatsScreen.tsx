import { BellOff } from 'lucide-react';
import { type CSSProperties, useState } from 'react';
import { Fairy } from '@domain/fairy';
import type { Invitation } from '@domain/invite';
import { Message } from '@domain/message';
import { type Partner, PrivateChat } from '@domain/privateChat';
import type { Session } from '@domain/session';
import { AddFriendDialog } from '@presentation/components/dialogs/AddFriendDialog';
import { Avatar } from './Avatar';
import styles from './ChatsScreen.module.css';
import { Screen } from './Screen';

interface Props {
    session: Session;
    /** null until they have arrived. */
    chats: PrivateChat[] | null;
    /** How many people are here right now, null without a connection. */
    onlineCount: number | null;
    onOpen: (partner: Partner) => void;
    onOpenPublic: () => void;
    onEnterCode: (code: string, invitation: Invitation) => void;
    onInvite: () => void;
}

const bandColors = (fairy: Fairy | null): CSSProperties => {
    if (!fairy) return {};

    const [from, to] = Fairy.look(fairy).arc;

    return { '--from': from, '--to': to } as CSSProperties;
};

/** What to do about an empty list, or null if there is nothing to say yet, or nothing to do. */
const hintFor = (session: Session, chats: PrivateChat[] | null): string | null => {
    if (session.kind === 'loading' || chats?.length !== 0) return null;
    if (session.kind === 'guest') return 'Log in to write to someone privately.';
    if (session.isBanned) return null;

    return session.name === null
        ? 'Choose a name to write to someone privately.'
        : 'For a private chat, invite a friend or tap a message in the public chat.';
};

/** The public chat and all private ones. */
export const ChatsScreen = ({ session, chats, onlineCount, onOpen, onOpenPublic, onEnterCode, onInvite }: Props) => {
    const [isAddingFriend, setIsAddingFriend] = useState(false);
    const hint = hintFor(session, chats);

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
                    </button>
                </li>
                {chats?.map(chat => (
                    <li key={chat.id}>
                        <button type="button" className={styles['chat']} style={bandColors(chat.partner.fairy)} onClick={() => onOpen(chat.partner)}>
                            <Avatar of={chat.partner.fairy} />
                            <span className={styles['about']}>
                                <span className={styles['title']}>
                                    <span className={styles['name']}>{chat.partner.name}</span>
                                    {chat.last && <span className={styles['side']}>{Message.timeLabel(chat.last)}</span>}
                                </span>
                                <span>{PrivateChat.preview(chat)}</span>
                            </span>
                            {chat.isMuted && <BellOff className={styles['muted']} size={18} role="img" aria-label="muted" />}
                            {chat.unread > 0 && <span className={`badge ${styles['unread']}`}>{chat.unread}<span className="visually-hidden"> unread</span></span>}
                        </button>
                    </li>
                ))}
            </ul>
            {hint && <p className="note">{hint}</p>}
            {isAddingFriend && <AddFriendDialog onEnter={enterCode} onInvite={onInvite} onClose={() => setIsAddingFriend(false)} />}
        </Screen>
    );
};
