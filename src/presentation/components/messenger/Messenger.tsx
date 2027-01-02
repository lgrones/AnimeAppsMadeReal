import '@fontsource/kiwi-maru/500.css';
import '@presentation/styles/heroNames.css';
import '@presentation/styles/lowDots.css';
import { useState } from 'react';
import { Fairy } from '@domain/fairy';
import type { Invitation } from '@domain/invite';
import { type Partner, PrivateChat } from '@domain/privateChat';
import { AcceptInviteDialog } from '@presentation/components/dialogs/AcceptInviteDialog';
import { AdminScreen } from '@presentation/components/screens/AdminScreen';
import { ChatsScreen } from '@presentation/components/screens/ChatsScreen';
import { InviteScreen } from '@presentation/components/screens/InviteScreen';
import { TabBar } from '@presentation/components/screens/TabBar';
import { YouScreen } from '@presentation/components/screens/YouScreen';
import { useLive } from '@presentation/useLive';
import { Account, Chat, Moderation } from '@services/firebase';
import { Conversation } from './Conversation';
import styles from './Messenger.module.css';
import { Stars } from './Stars';
import { useLinkedChat } from './useLinkedChat';
import { useKeyboardInset } from './useKeyboardInset';
import { useMarkRead } from './useMarkRead';
import { usePendingInvite } from './usePendingInvite';
import { startAt, usePlace } from './usePlace';
import { useRoomUnread } from './useRoomUnread';

const FAIRY_KEY = 'fairy';

const rememberedFairy = (): Fairy => {
    const saved = localStorage.getItem(FAIRY_KEY);

    return Fairy.isFairy(saved) ? saved : (Fairy.ALL[Math.floor(Math.random() * Fairy.ALL.length)] ?? 'gyuki');
};

const Started = () => {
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
    const room = opened ? Chat.privateRoom(opened.by, opened.partner.uid, chat !== null) : place.kind === 'ideas' ? Chat.ideasRoom : Chat.publicRoom;

    useMarkRead(ownUid, chat);

    const writeTo = (selected: Partner) => {
        if (ownUid) open({ kind: 'private', by: ownUid, partner: selected });
    };

    useLinkedChat(chats, selected => {
        if (ownUid) startAt({ kind: 'private', by: ownUid, partner: selected });
    });

    const selectFairy = (selected: Fairy) => {
        setFairy(selected);
        localStorage.setItem(FAIRY_KEY, selected);
    };

    const enterCode = (code: string, invitation: Invitation) => {
        setTyped({ code, invitation });
        setInvite(code);
    };

    const isPartnerOnline = partner !== null && onlineUsers.has(partner.uid);

    const online = partner
        ? { label: isPartnerOnline ? 'online' : 'offline', isSomebody: isPartnerOnline }
        : { label: `${onlineUsers.size} online`, isSomebody: true };

    // While a chat is open, its own messages are being read.
    const isInPublic = place.kind !== 'tab' && room === Chat.publicRoom;
    const isInIdeas = place.kind === 'ideas';
    const publicUnread = useRoomUnread(Chat.publicRoom, ownUid, isInPublic);
    const ideasUnread = useRoomUnread(Chat.ideasRoom, ownUid, isInIdeas);
    const unread = PrivateChat.countUnread(chats) + (isInPublic ? 0 : publicUnread) + (isInIdeas ? 0 : ideasUnread);

    const isAdmin = session.kind === 'member' && session.isAdmin;
    const openReports = useLive(Moderation.reportedMessages(isAdmin)).length;
    // Whoever is no admin any more lands on the first screen.
    const tab = place.kind === 'tab' && place.tab === 'admin' && !isAdmin && session.kind !== 'loading' ? 'chats' : place.kind === 'tab' && place.tab;

    return (
        <main className="phone" style={keyboardInset}>
            <h1 className="visually-hidden">Yuuki Yuuna Messenger</h1>
            <Stars />
            {tab ? (
                <div className={styles['page']}>
                    {tab === 'chats' && <ChatsScreen session={session} chats={inbox} onlineCount={isConnected ? onlineUsers.size : null} publicUnread={publicUnread} ideasUnread={ideasUnread} onOpen={writeTo} onOpenPublic={() => open({ kind: 'public' })} onOpenIdeas={() => open({ kind: 'ideas' })} onEnterCode={enterCode} onInvite={() => switchTab('invite')} />}
                    {tab === 'invite' && <InviteScreen session={session} />}
                    {tab === 'you' && <YouScreen session={session} fairy={fairy} onSelectFairy={selectFairy} />}
                    {tab === 'admin' && <AdminScreen session={session} openReports={openReports} />}
                    <TabBar current={tab} unread={unread} openReports={isAdmin ? openReports : null} isCovered={keyboardInset !== undefined} onSwitch={switchTab} />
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
                        online={online}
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

/** In a browser that is too old it would only crash. BrowserSupport.astro finds that out, and index.astro tells the visitor. */
export const Messenger = () => ('outdated' in document.documentElement.dataset ? null : <Started />);
