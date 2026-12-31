import { Suspense, useState } from 'react';
import type { Fairy } from '@domain/fairy';
import type { Message } from '@domain/message';
import { type Partner, PrivateChat } from '@domain/privateChat';
import type { Session } from '@domain/session';
import { AccountDialog } from '@presentation/components/dialogs/AccountDialog';
import { BlockDialog } from '@presentation/components/dialogs/BlockDialog';
import { HistoryDialog } from '@presentation/components/dialogs/HistoryDialog';
import { LoginDialog } from '@presentation/components/dialogs/LoginDialog';
import { MessageDialog } from '@presentation/components/dialogs/MessageDialog';
import { useLive } from '@presentation/useLive';
import type { Room } from '@services/firebase';
import { Composer } from './Composer';
import styles from './Messenger.module.css';
import { PrivateHeader } from './PrivateHeader';
import { Scene } from './Scene';
import { useElementSize } from './useElementSize';

type OpenDialog = { kind: 'account' } | { kind: 'block' } | { kind: 'history' } | { kind: 'message'; message: Message };

interface Props {
    session: Session;
    room: Room;
    /** The other person in a private chat, null in the public one. */
    partner: Partner | null;
    /** The private chat, null as long as nobody has written in it. */
    chat: PrivateChat | null;
    /** In all private chats together. */
    unread: number;
    /** Who is here right now, null if nobody is. */
    online: string | null;
    fairy: Fairy;
    onSelectFairy: (fairy: Fairy) => void;
    onOpenChats: () => void;
    onOpenPublic: () => void;
    onWriteTo: (partner: Partner) => void;
}

/** One chat with everything that belongs to it. Has to be keyed by room, so that nothing moves on to another chat. */
export const Conversation = ({ session, room, partner, chat, unread, online, fairy, onSelectFairy, onOpenChats, onOpenPublic, onWriteTo }: Props) => {
    const { messages, hasOlder } = useLive(room.feed);
    const [dialog, setDialog] = useState<OpenDialog | null>(null);
    const [endId, setEndId] = useState<string | null>(null);
    const [sceneRef, size] = useElementSize();

    const close = () => setDialog(null);

    const newest = messages?.at(-1);

    return (
        <>
            {partner && (
                <PrivateHeader
                    partner={chat?.partner.fairy ? chat.partner : partner}
                    onBack={onOpenPublic}
                    onBlock={chat ? () => setDialog({ kind: 'block' }) : undefined}
                />
            )}
            <div className={styles['scene']} ref={sceneRef}>
                {size && (
                    <Suspense>
                        <Scene
                            size={size}
                            messages={messages ?? []}
                            endId={endId}
                            onScrollTo={setEndId}
                            onSelectMessage={message => setDialog({ kind: 'message', message })}
                            onOpenHistory={() => setDialog({ kind: 'history' })}
                            onReachOldest={room.loadOlder}
                        />
                    </Suspense>
                )}
            </div>
            <Composer
                session={session}
                room={room}
                placeholder={partner ? `Write to ${partner.name}` : 'Write a message'}
                lockReason={chat && PrivateChat.lockReason(chat)}
                fairy={fairy}
                onSelectFairy={onSelectFairy}
                onSent={() => setEndId(null)}
                online={online}
                unread={unread}
                onOpenAccount={() => setDialog({ kind: 'account' })}
                onOpenChats={onOpenChats}
            />
            <p className="visually-hidden" aria-live="polite">{newest && `${newest.name}: ${newest.text}`}</p>

            {dialog?.kind === 'account' &&
                (session.kind === 'member' && session.name !== null ? (
                    <AccountDialog session={session} onClose={close} />
                ) : (
                    <LoginDialog session={session} onClose={close} />
                ))}
            {dialog?.kind === 'block' && chat && <BlockDialog chat={chat} onClose={close} />}
            {dialog?.kind === 'history' && (
                <HistoryDialog messages={messages ?? []} hasOlder={hasOlder} room={room} session={session} onWriteTo={onWriteTo} onClose={close} />
            )}
            {dialog?.kind === 'message' && (
                <MessageDialog message={dialog.message} room={room} session={session} onWriteTo={onWriteTo} onClose={close} />
            )}
        </>
    );
};
