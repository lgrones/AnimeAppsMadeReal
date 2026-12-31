import '@fontsource/kiwi-maru/500.css';
import '@fontsource/m-plus-rounded-1c/800.css';
import { useState } from 'react';
import { Fairy } from '@domain/fairy';
import { type Partner, PrivateChat } from '@domain/privateChat';
import { ChatsScreen } from '@presentation/components/chats/ChatsScreen';
import { AcceptInviteDialog } from '@presentation/components/dialogs/AcceptInviteDialog';
import { useLive } from '@presentation/useLive';
import { Account, Chat } from '@services/firebase';
import { Conversation } from './Conversation';
import styles from './Messenger.module.css';
import { Stars } from './Stars';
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
    const chats = useLive(Chat.inbox(ownUid));
    const onlineUsers = useLive(Chat.onlineUsers);
    const [fairy, setFairy] = useState(rememberedFairy);
    const keyboardInset = useKeyboardInset();
    const [place, goTo] = usePlace();
    const [invite, setInvite] = usePendingInvite();

    // While the login is still loading, the private chat stays open instead of showing the public one for a moment.
    const opened = place.kind === 'private' && (session.kind === 'loading' || place.by === ownUid) ? place : null;
    const partner = opened?.partner ?? null;
    const chat = chats.find(({ partner: { uid } }) => uid === partner?.uid) ?? null;
    const room = opened ? Chat.privateRoom(opened.by, opened.partner.uid, chat !== null) : Chat.publicRoom;

    useMarkRead(ownUid, chat);

    const openPublic = () => goTo({ kind: 'public' });

    const writeTo = (selected: Partner) => {
        if (ownUid) goTo({ kind: 'private', by: ownUid, partner: selected });
    };

    const selectFairy = (selected: Fairy) => {
        setFairy(selected);
        localStorage.setItem(FAIRY_KEY, selected);
    };

    const isListOpen = place.kind === 'chats' && session.kind !== 'guest';
    const partnerOnline = partner && onlineUsers.has(partner.uid) ? 'online' : null;

    return (
        <main className={styles['messenger']} style={keyboardInset}>
            <h1 className="visually-hidden">Yuuki Yuuna Messenger</h1>
            <Stars />
            <div className={styles['chat']} inert={isListOpen}>
                <Conversation
                    key={room.id}
                    session={session}
                    room={room}
                    partner={partner}
                    chat={chat}
                    unread={PrivateChat.countUnread(chats)}
                    online={partner ? partnerOnline : `${onlineUsers.size} online`}
                    fairy={fairy}
                    onSelectFairy={selectFairy}
                    onOpenChats={() => goTo({ kind: 'chats' })}
                    onOpenPublic={openPublic}
                    onWriteTo={writeTo}
                />
            </div>
            {isListOpen && <ChatsScreen chats={chats} onOpen={writeTo} onOpenPublic={openPublic} onEnterCode={setInvite} />}
            {invite && (
                <AcceptInviteDialog
                    key={invite}
                    code={invite}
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
