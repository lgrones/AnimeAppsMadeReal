import { ArrowLeft, UserRoundPlus, UsersRound } from 'lucide-react';
import { type CSSProperties, useState } from 'react';
import { Fairy } from '@domain/fairy';
import { type Partner, PrivateChat } from '@domain/privateChat';
import { EnterCodeDialog } from '@presentation/components/dialogs/EnterCodeDialog';
import { InviteDialog } from '@presentation/components/dialogs/InviteDialog';
import { Stars } from '@presentation/components/messenger/Stars';
import styles from './ChatsScreen.module.css';
import { FairyIcon } from './FairyIcon';

interface Props {
    chats: PrivateChat[];
    onOpen: (partner: Partner) => void;
    onOpenPublic: () => void;
    onEnterCode: (code: string) => void;
}

const bandColors = (fairy: Fairy | null): CSSProperties => {
    if (!fairy) return {};

    const [from, to] = Fairy.look(fairy).arc;

    return { '--from': from, '--to': to } as CSSProperties;
};

/** The public chat and all private ones. Covers the chat like another screen of the app. */
export const ChatsScreen = ({ chats, onOpen, onOpenPublic, onEnterCode }: Props) => {
    const [dialog, setDialog] = useState<'invite' | 'code' | null>(null);

    const close = () => setDialog(null);

    return (
        <section className={styles['screen']} aria-label="Chats">
            <Stars />
            <header className="glass-header">
                <button type="button" autoFocus aria-label="Back to the public chat" onClick={onOpenPublic}><ArrowLeft size={22} aria-hidden="true" /></button>
                <h2>Chats</h2>
            </header>
            <ul className={styles['list']}>
                <li>
                    <button type="button" className={`${styles['chat']} ${styles['public']}`} onClick={onOpenPublic}>
                        <span className={styles['everyone']}><UsersRound size={22} aria-hidden="true" /></span>
                        <span className={styles['about']}>
                            <span>Public chat</span>
                            <span>Everyone can read along</span>
                        </span>
                    </button>
                </li>
                {chats.map(chat => (
                    <li key={chat.id}>
                        <button type="button" className={styles['chat']} style={bandColors(chat.partner.fairy)} onClick={() => onOpen(chat.partner)}>
                            <FairyIcon fairy={chat.partner.fairy} />
                            <span className={styles['about']}>
                                <span>{chat.partner.name}</span>
                                <span>{PrivateChat.preview(chat)}</span>
                            </span>
                            {chat.unread > 0 && <span className={styles['unread']}>{chat.unread}<span className="visually-hidden"> unread</span></span>}
                        </button>
                    </li>
                ))}
            </ul>
            {chats.length === 0 && <p className={styles['hint']}>Invite a friend, or tap a message in the public chat to write to its author.</p>}
            <footer className={styles['invites']}>
                <button type="button" onClick={() => setDialog('invite')}><UserRoundPlus size={18} aria-hidden="true" />Invite someone</button>
                <button type="button" onClick={() => setDialog('code')}>Enter a code</button>
            </footer>
            {dialog === 'invite' && <InviteDialog onClose={close} />}
            {dialog === 'code' && (
                <EnterCodeDialog
                    onEnter={code => {
                        close();
                        onEnterCode(code);
                    }}
                    onClose={close}
                />
            )}
        </section>
    );
};
