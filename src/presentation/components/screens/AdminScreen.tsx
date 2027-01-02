import { useState } from 'react';
import { Message } from '@domain/message';
import type { Session } from '@domain/session';
import { Unread } from '@domain/unread';
import { ActionButton } from '@presentation/components/dialogs/ActionButton';
import { BanButton } from '@presentation/components/dialogs/BanButton';
import { ConfirmButton } from '@presentation/components/dialogs/ConfirmButton';
import { MessageCard } from '@presentation/components/dialogs/MessageCard';
import { useAction } from '@presentation/components/dialogs/useAction';
import { useLive } from '@presentation/useLive';
import { Chat, Moderation, type ReportedMessage, type Room } from '@services/firebase';
import styles from './AdminScreen.module.css';
import { Card, Screen } from './Screen';

const GUEST: Session = { kind: 'guest' };

const PLACES: Record<ReportedMessage['place'], string> = {
    public: 'still visible',
    hidden: 'hidden from the chat',
    private: 'from a private chat',
};

const PARTS = ['Reports', 'Messages', 'Ideas', 'Banned'] as const;

type Part = (typeof PARTS)[number];

const PauseSwitch = () => {
    const isPaused = useLive(Moderation.isPaused);
    const { run, isBusy, error } = useAction();

    return (
        <Card>
            <label className="switch">
                Pause all chats
                <input type="checkbox" role="switch" checked={isPaused} disabled={isBusy} onChange={() => run(() => Moderation.run({ action: isPaused ? 'resume' : 'pause' }))} />
            </label>
            {isPaused && <p className="hint">Only admins can write right now.</p>}
            {error && <p className="error" role="alert">{error}</p>}
        </Card>
    );
};

const Report = ({ report: { message, reports, original, place, isIdea } }: { report: ReportedMessage }) => {
    const { run, isBusy, error } = useAction();

    return (
        <div className={`panel stack ${styles['report']}`}>
            {/* The card's own buttons are for the chat. Here the buttons below apply. */}
            <MessageCard message={message} room={Chat.publicRoom} session={GUEST} />
            <p className="hint">{reports} {reports === 1 ? 'report' : 'reports'}, {PLACES[place]}{isIdea && ', from Ideas & news'}</p>
            {original && <p>Before it was edited: “{original}”</p>}
            <div className={styles['actions']}>
                <ActionButton disabled={isBusy} onClick={() => run(() => Moderation.run({ action: 'keep', id: message.id, text: message.text }))}>Keep</ActionButton>
                <ConfirmButton label="Remove" title="Remove message?" action="Remove" disabled={isBusy} onConfirm={() => Moderation.run({ action: 'remove', id: message.id })}>
                    <p>It disappears for everyone.</p>
                </ConfirmButton>
                {Message.hasAccount(message) && <BanButton author={message} disabled={isBusy} />}
            </div>
            {error && <p className="error" role="alert">{error}</p>}
        </div>
    );
};

const Reports = () => {
    const reported = useLive(Moderation.reportedMessages(true));

    return reported.length === 0 ? <p className="note">Nothing to review.</p> : reported.map(report => <Report key={report.message.id} report={report} />);
};

/** Every message of a public room, for what nobody has reported. */
const Messages = ({ room, session }: { room: Room; session: Session }) => {
    const { messages, hasOlder } = useLive(room.feed);

    return (
        <div className={styles['messages']}>
            {messages?.length === 0 && <p className="note">No messages yet.</p>}
            {messages?.toReversed().map(message => <MessageCard key={message.id} message={message} room={room} session={session} />)}
            {hasOlder && <ActionButton onClick={room.loadOlder}>Show older messages</ActionButton>}
        </div>
    );
};

const Banned = () => {
    const bans = useLive(Moderation.bans);
    const { run, isBusy, error } = useAction();

    if (bans.length === 0) return <p className="note">Nobody is banned.</p>;

    return (
        <Card>
            {bans.map(({ uid, name }) => (
                <div key={uid} className={`${styles['actions']} ${styles['banned']}`}>
                    <span>{name}</span>
                    <ActionButton disabled={isBusy} onClick={() => run(() => Moderation.run({ action: 'unban', id: uid }))}>Unban</ActionButton>
                </div>
            ))}
            {error && <p className="error" role="alert">{error}</p>}
        </Card>
    );
};

/** Everything only admins can do. */
export const AdminScreen = ({ session, openReports }: { session: Session; openReports: number }) => {
    const [part, setPart] = useState<Part>('Reports');

    // Still loading after a reload.
    if (session.kind !== 'member') return <Screen title="Admin">{null}</Screen>;

    return (
        <Screen title="Admin">
            <PauseSwitch />
            <div className={styles['parts']} role="group" aria-label="Parts of this screen">
                {PARTS.map(name => (
                    <button key={name} type="button" aria-pressed={name === part} onClick={() => setPart(name)}>
                        {name}
                        {name === 'Reports' && openReports > 0 && <span className="badge">{Unread.label(openReports)}</span>}
                    </button>
                ))}
            </div>
            {part === 'Reports' && <Reports />}
            {part === 'Messages' && <Messages room={Chat.publicRoom} session={session} />}
            {part === 'Ideas' && <Messages room={Chat.ideasRoom} session={session} />}
            {part === 'Banned' && <Banned />}
        </Screen>
    );
};
