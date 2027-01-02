import { Suspense, useRef, useState } from 'react';
import type { Fairy } from '@domain/fairy';
import type { Message } from '@domain/message';
import { type Partner, PrivateChat } from '@domain/privateChat';
import { Session } from '@domain/session';
import { BlockDialog } from '@presentation/components/dialogs/BlockDialog';
import { HistoryDialog } from '@presentation/components/dialogs/HistoryDialog';
import { LoginDialog } from '@presentation/components/dialogs/LoginDialog';
import { MessageDialog } from '@presentation/components/dialogs/MessageDialog';
import { useLive } from '@presentation/useLive';
import { Chat, type Room } from '@services/firebase';
import { ChatHeader } from './ChatHeader';
import { Composer } from './Composer';
import { MessageList } from './MessageList';
import styles from './Messenger.module.css';
import { Scene } from './Scene';
import { useElementSize } from './useElementSize';
import { useBell } from './useBell';

type OpenDialog = { kind: 'login' } | { kind: 'block' } | { kind: 'history' } | { kind: 'message'; message: Message };

interface Props {
    session: Session;
    room: Room;
    /** The other person in a private chat, null in the public rooms. */
    partner: Partner | null;
    /** The private chat, null as long as nobody has written in it. */
    chat: PrivateChat | null;
    /** Whether the list of private chats has arrived. Until then, nobody knows if there is one. */
    isKnown: boolean;
    /** In all other chats together. */
    unread: number;
    /** Who is here right now. */
    online: { label: string; isSomebody: boolean };
    isConnected: boolean;
    fairy: Fairy;
    onSelectFairy: (fairy: Fairy) => void;
    onBack: () => void;
    onWriteTo: (partner: Partner) => void;
}

/** One chat with everything that belongs to it. Has to be keyed by room, so that nothing moves on to another chat. */
export const Conversation = ({ session, room, partner, chat, isKnown, unread, online, isConnected, fairy, onSelectFairy, onBack, onWriteTo }: Props) => {
    const { messages, hasOlder, isCurrent } = useLive(room.feed);
    const [dialog, setDialog] = useState<OpenDialog | null>(null);
    const [endId, setEndId] = useState<string | null>(null);
    const [sceneRef, size] = useElementSize();

    const inputRef = useRef<HTMLTextAreaElement>(null);

    const listRef = useRef<HTMLDivElement>(null);

    const bell = useBell(session, room, chat);

    const isIdeas = room === Chat.ideasRoom;

    const close = () => setDialog(null);

    const newest = messages?.at(-1);
    const lockReason = chat && PrivateChat.lockReason(chat);
    const canWrite = Session.canWrite(session) && !lockReason;
    const emptyText = partner ? `Say hello to ${partner.name}!` : isIdeas ? 'No ideas yet. What would you like to see here?' : 'Nobody has written yet. Yours could be the first message!';
    const isEmpty = isKnown && messages?.length === 0;

    const selectMessage = (message: Message) => setDialog({ kind: 'message', message });

    /** Whoever picks a fairy wants to write next. */
    const selectFairy = (selected: Fairy) => {
        onSelectFairy(selected);
        inputRef.current?.focus();
    };

    const showNewest = () => {
        setEndId(null);
        listRef.current?.scrollTo({ top: 0 });
    };

    return (
        <>
            <ChatHeader
                title={partner?.name ?? (isIdeas ? 'Ideas & news' : 'Public chat')}
                partnerUid={partner?.uid}
                avatar={partner ? (chat?.partner.fairy ?? partner.fairy) : isIdeas ? 'ideas' : 'everyone'}
                online={online}
                unread={unread}
                isConnected={isConnected}
                bell={bell}
                session={session}
                onBack={onBack}
                onBlock={chat && !chat.isBlocked ? () => setDialog({ kind: 'block' }) : undefined}
            />
            <div className={styles['scene']} ref={sceneRef}>
                {isIdeas && <MessageList messages={messages ?? []} listRef={listRef} onSelectMessage={selectMessage} onReachOldest={room.loadOlder} />}
                {!isIdeas && size && (
                    <Suspense>
                        <Scene
                            size={size}
                            messages={messages ?? []}
                            ownUid={session.kind === 'member' ? session.uid : null}
                            isCurrent={isCurrent}
                            endId={endId}
                            onScrollTo={setEndId}
                            onSelectMessage={selectMessage}
                            onOpenHistory={() => setDialog({ kind: 'history' })}
                            onReachOldest={room.loadOlder}
                            onSelectFairy={canWrite ? selectFairy : undefined}
                        />
                    </Suspense>
                )}
                {isEmpty && !lockReason && <p className={`note ${styles['empty']}`}>{emptyText}</p>}
            </div>
            <Composer
                session={session}
                room={room}
                placeholder={partner ? `Write to ${partner.name}` : 'Write a message'}
                lockReason={lockReason}
                onUnlock={chat?.isBlocked ? () => Chat.blockUser({ uid: chat.partner.uid, isBlocked: false }) : undefined}
                fairy={fairy}
                inputRef={inputRef}
                onSelectFairy={selectFairy}
                onSent={showNewest}
                onLogin={() => setDialog({ kind: 'login' })}
            />
            <p className="visually-hidden" aria-live="polite">{newest && `${newest.name}: ${newest.text}`}</p>

            {/* Whoever logs in with an account that has a name is done right away. */}
            {dialog?.kind === 'login' && !Session.isComplete(session) && <LoginDialog session={session} onClose={close} />}
            {dialog?.kind === 'block' && chat && <BlockDialog chat={chat} onClose={close} />}
            {dialog?.kind === 'history' && (
                <HistoryDialog messages={messages ?? []} hasOlder={hasOlder} room={room} session={session} onWriteTo={onWriteTo} onClose={close} />
            )}
            {dialog?.kind === 'message' && (
                <MessageDialog message={messages?.find(({ id }) => id === dialog.message.id) ?? dialog.message} room={room} session={session} onWriteTo={onWriteTo} onClose={close} />
            )}
        </>
    );
};
