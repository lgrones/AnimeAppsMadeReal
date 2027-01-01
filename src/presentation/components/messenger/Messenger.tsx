import '@fontsource/kiwi-maru/500.css';
import '@presentation/styles/heroNames.css';
import '@presentation/styles/lowDots.css';
import { useState } from 'react';
import { Fairy } from '@domain/fairy';
import type { Invitation } from '@domain/invite';
import { type Partner, PrivateChat } from '@domain/privateChat';
import { AcceptInviteDialog } from '@presentation/components/dialogs/AcceptInviteDialog';
import { ChatsScreen } from '@presentation/components/screens/ChatsScreen';
import { InviteScreen } from '@presentation/components/screens/InviteScreen';
import { TabBar } from '@presentation/components/screens/TabBar';
import { YouScreen } from '@presentation/components/screens/YouScreen';
import { useLive } from '@presentation/useLive';
import { Account, Chat } from '@services/firebase';
import { Conversation } from './Conversation';
import styles from './Messenger.module.css';
import { Stars } from './Stars';
import { useLinkedChat } from './useLinkedChat';
import { useKeyboardInset } from './useKeyboardInset';
import { useMarkRead } from './useMarkRead';
import { usePendingInvite } from './usePendingInvite';
import { usePlace } from './usePlace';

const FAIRY_KEY = 'fairy';

const rememberedFairy = (): Fairy => {
    const saved = localStorage.getItem(FAIRY_KEY);

    return Fairy.isFairy(saved) ? saved : (Fairy.ALL[Math.floor(Math.random() * Fairy.ALL.length)] ?? 'gyuki');
};

export const Messenger = () => {
    const session = useLive(Account.session);
    const ownUid = session.kind === 'member' ? session.uid : null;
    const inbox = useLive(Chat.inbox(ownUid));
    const chats = inbox ?? [];
    const onlineUsers = useLive(Chat.onlineUsers);
    const isConnected = useLive(Chat.isConnected);
    const [fairy, setFairy] = useState(rememberedFairy);
    const keyboardInset = useKeyboardInset();
    const { place, open, switchTab, back } = usePlace();
    const [invite, setInvite] = usePendingInvite();
    const [typed, setTyped] = useState<{ code: string; invitation: Invitation } | null>(null);

    // While the login is still loading, the private chat stays open instead of showing the public one for a moment.
    const opened = place.kind === 'private' && (session.kind === 'loading' || place.by === ownUid) ? place : null;
    const partner = opened?.partner ?? null;
    const chat = chats.find(({ partner: { uid } }) => uid === partner?.uid) ?? null;
    const room = opened ? Chat.privateRoom(opened.by, opened.partner.uid, chat !== null) : Chat.publicRoom;

    useMarkRead(ownUid, chat);

    const writeTo = (selected: Partner) => {
        if (ownUid) open({ kind: 'private', by: ownUid, partner: selected });
    };

    useLinkedChat(chats, writeTo);

    const selectFairy = (selected: Fairy) => {
        setFairy(selected);
        localStorage.setItem(FAIRY_KEY, selected);
    };

    const enterCode = (code: string, invitation: Invitation) => {
        setTyped({ code, invitation });
        setInvite(code);
    };

    const partnerOnline = partner && onlineUsers.has(partner.uid) ? 'online' : null;
    const unread = PrivateChat.countUnread(chats);

    return (
        <main className="phone" style={keyboardInset}>
            <h1 className="visually-hidden">Yuuki Yuuna Messenger</h1>
            <Stars />
            {place.kind === 'tab' ? (
                <div className={styles['page']}>
                    {place.tab === 'chats' && <ChatsScreen session={session} chats={inbox} onlineCount={isConnected ? onlineUsers.size : null} onOpen={writeTo} onOpenPublic={() => open({ kind: 'public' })} onEnterCode={enterCode} onInvite={() => switchTab('invite')} />}
                    {place.tab === 'invite' && <InviteScreen session={session} />}
                    {place.tab === 'you' && <YouScreen session={session} fairy={fairy} onSelectFairy={selectFairy} />}
                    <TabBar current={place.tab} unread={unread} onSwitch={switchTab} />
                </div>
            ) : (
                <div key={room.id} className={`${styles['page']} ${styles['chat']}`}>
                    <Conversation
                        session={session}
                        room={room}
                        partner={partner}
                        chat={chat}
                        isKnown={partner === null || inbox !== null}
                        unread={unread}
                        online={partner ? partnerOnline : `${onlineUsers.size} online`}
                        isConnected={isConnected}
                        fairy={fairy}
                        onSelectFairy={selectFairy}
                        onBack={back}
                        onWriteTo={writeTo}
                    />
                </div>
            )}
            {invite && (
                <AcceptInviteDialog
                    key={invite}
                    code={invite}
                    known={typed?.code === invite ? typed.invitation : null}
                    session={session}
                    onAccepted={inviter => {
                        setInvite(null);
                        writeTo(inviter);
                    }}
                    onClose={() => setInvite(null)}
                />
            )}
        </main>
    );
};
