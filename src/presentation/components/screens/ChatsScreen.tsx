import { BellOff } from 'lucide-react';
import { type CSSProperties, useState } from 'react';
import { Fairy } from '@domain/fairy';
import { type Partner, PrivateChat } from '@domain/privateChat';
import { Session } from '@domain/session';
import { EnterCodeDialog } from '@presentation/components/dialogs/EnterCodeDialog';
import { Avatar } from './Avatar';
import styles from './ChatsScreen.module.css';
import { Screen } from './Screen';

interface Props {
    session: Session;
    chats: PrivateChat[];
    /** How many people are here right now. */
    onlineCount: number;
    onOpen: (partner: Partner) => void;
    onOpenPublic: () => void;
    onEnterCode: (code: string) => void;
}

const bandColors = (fairy: Fairy | null): CSSProperties => {
    if (!fairy) return {};

    const [from, to] = Fairy.look(fairy).arc;

    return { '--from': from, '--to': to } as CSSProperties;
};

/** The public chat and all private ones. */
export const ChatsScreen = ({ session, chats, onlineCount, onOpen, onOpenPublic, onEnterCode }: Props) => {
    const [isEnteringCode, setIsEnteringCode] = useState(false);

    const enterCode = (code: string) => {
        setIsEnteringCode(false);
        onEnterCode(code);
    };

    return (
        <Screen title="Chats" action={<button type="button" className="text-action" onClick={() => setIsEnteringCode(true)}>Enter a code</button>}>
            <ul className={styles['list']}>
                <li>
                    <button type="button" className={`${styles['chat']} ${styles['public']}`} onClick={onOpenPublic}>
                        <Avatar of="everyone" />
                        <span className={styles['about']}>
                            <span className={styles['title']}>
                                Public chat
                                {onlineCount > 0 && <span className={styles['online']}>{onlineCount} online</span>}
                            </span>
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
                            {chat.isMuted && <BellOff className={styles['muted']} size={18} role="img" aria-label="muted" />}
                            {chat.unread > 0 && <span className={`badge ${styles['unread']}`}>{chat.unread}<span className="visually-hidden"> unread</span></span>}
                        </button>
                    </li>
                ))}
            </ul>
            {chats.length === 0 && (
                <p className={styles['hint']}>
                    {Session.canWrite(session)
                        ? 'For a private chat, invite a friend or tap a message in the public chat.'
                        : 'Log in to write to someone privately.'}
                </p>
            )}
            {isEnteringCode && <EnterCodeDialog onEnter={enterCode} onClose={() => setIsEnteringCode(false)} />}
        </Screen>
    );
};
