import '@fontsource/kiwi-maru/500.css';
import { Suspense, useRef, useState } from 'react';
import { Fairy } from '@domain/fairy';
import type { Message } from '@domain/message';
import { AccountDialog } from '@presentation/components/dialogs/AccountDialog';
import { HistoryDialog } from '@presentation/components/dialogs/HistoryDialog';
import { LoginDialog } from '@presentation/components/dialogs/LoginDialog';
import { MessageDialog } from '@presentation/components/dialogs/MessageDialog';
import { useLive } from '@presentation/useLive';
import { Account, Chat } from '@services/firebase';
import { Composer } from './Composer';
import styles from './Messenger.module.css';
import { Scene } from './Scene';
import { useElementSize } from './useElementSize';
import { useKeyboardInset } from './useKeyboardInset';

type OpenDialog = { kind: 'account' } | { kind: 'history' } | { kind: 'message'; message: Message };

const FAIRY_KEY = 'fairy';

const rememberedFairy = (): Fairy => {
    const saved = localStorage.getItem(FAIRY_KEY);

    return Fairy.isFairy(saved) ? saved : (Fairy.ALL[Math.floor(Math.random() * Fairy.ALL.length)] ?? 'gyuki');
};

export const Messenger = () => {
    const session = useLive(Account.session);
    const { messages, hasOlder } = useLive(Chat.feed);
    const online = useLive(Chat.onlineCount);
    const [fairy, setFairy] = useState(rememberedFairy);
    const [dialog, setDialog] = useState<OpenDialog | null>(null);
    const [sceneRef, size] = useElementSize();
    const inputRef = useRef<HTMLInputElement>(null);
    const keyboardInset = useKeyboardInset();

    const close = () => setDialog(null);

    const newest = messages?.at(-1);

    const selectFairy = (selected: Fairy) => {
        setFairy(selected);
        localStorage.setItem(FAIRY_KEY, selected);
        inputRef.current?.focus();
    };

    return (
        <main className={styles['messenger']} style={keyboardInset}>
            <h1 className="visually-hidden">Yuuki Yuuna Messenger</h1>
            <div className={styles['scene']} ref={sceneRef}>
                {size && (
                    <Suspense>
                        <Scene
                            size={size}
                            messages={messages ?? []}
                            selected={fairy}
                            onSelectFairy={selectFairy}
                            onSelectMessage={message => setDialog({ kind: 'message', message })}
                            onOpenHistory={() => setDialog({ kind: 'history' })}
                            onReachOldest={Chat.loadOlder}
                        />
                    </Suspense>
                )}
                <button type="button" className={styles['status']} onClick={() => setDialog({ kind: 'account' })}>
                    <span className={styles['online']}>{online} online</span>
                    <span>{session.kind === 'member' ? (session.name ?? 'Choose a name') : 'Log in'}</span>
                </button>
            </div>
            <Composer session={session} fairy={fairy} inputRef={inputRef} onLogin={() => setDialog({ kind: 'account' })} />
            <p className="visually-hidden" aria-live="polite">{newest && `${newest.name}: ${newest.text}`}</p>

            {dialog?.kind === 'account' &&
                (session.kind === 'member' && session.name !== null ? (
                    <AccountDialog session={session} onClose={close} />
                ) : (
                    <LoginDialog session={session} onClose={close} />
                ))}
            {dialog?.kind === 'history' && <HistoryDialog messages={messages ?? []} hasOlder={hasOlder} session={session} onClose={close} />}
            {dialog?.kind === 'message' && <MessageDialog message={dialog.message} session={session} onClose={close} />}
        </main>
    );
};
