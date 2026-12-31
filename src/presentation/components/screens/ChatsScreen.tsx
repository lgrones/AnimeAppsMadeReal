import type { CSSProperties } from 'react';
import { Fairy } from '@domain/fairy';
import { type Partner, PrivateChat } from '@domain/privateChat';
import { Session } from '@domain/session';
import { Avatar } from './Avatar';
import styles from './ChatsScreen.module.css';
import { Card, Screen } from './Screen';

interface Props {
    session: Session;
    chats: PrivateChat[];
    onOpen: (partner: Partner) => void;
    onOpenPublic: () => void;
}

const bandColors = (fairy: Fairy | null): CSSProperties => {
    if (!fairy) return {};

    const [from, to] = Fairy.look(fairy).arc;

    return { '--from': from, '--to': to } as CSSProperties;
};

/** The public chat and all private ones. */
export const ChatsScreen = ({ session, chats, onOpen, onOpenPublic }: Props) => (
    <Screen title="Chats">
        <ul className={styles['list']}>
            <li>
                <button type="button" className={`${styles['chat']} ${styles['public']}`} onClick={onOpenPublic}>
                    <Avatar of="everyone" />
                    <span className={styles['about']}>
                        <span>Public chat</span>
                        <span>Everyone can read along</span>
                    </span>
                </button>
            </li>
            {chats.map(chat => (
                <li key={chat.id}>
                    <button type="button" className={styles['chat']} style={bandColors(chat.partner.fairy)} onClick={() => onOpen(chat.partner)}>
                        <Avatar of={chat.partner.fairy} />
                        <span className={styles['about']}>
                            <span>{chat.partner.name}</span>
                            <span>{PrivateChat.preview(chat)}</span>
                        </span>
                        {chat.unread > 0 && <span className={`badge ${styles['unread']}`}>{chat.unread}<span className="visually-hidden"> unread</span></span>}
                    </button>
                </li>
            ))}
        </ul>
        {chats.length === 0 && (
            <Card>
                <p>
                    {Session.canWrite(session)
                        ? 'Invite a friend, or tap a message in the public chat to write to its author.'
                        : 'Log in to write to someone privately.'}
                </p>
            </Card>
        )}
    </Screen>
);
