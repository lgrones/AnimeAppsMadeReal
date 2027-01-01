import type { Session } from '@domain/session';
import { ConfirmButton } from '@presentation/components/dialogs/ConfirmButton';
import { MessageCard } from '@presentation/components/dialogs/MessageCard';
import { useAction } from '@presentation/components/dialogs/useAction';
import { Card } from '@presentation/components/screens/Screen';
import { useLive } from '@presentation/useLive';
import { Account, Chat, Moderation, type ModerationAction, type ReportedMessage } from '@services/firebase';
import styles from './AdminPage.module.css';

const GUEST: Session = { kind: 'guest' };

const PLACES: Record<ReportedMessage['place'], string> = {
    public: 'still visible',
    hidden: 'hidden from the chat',
    private: 'from a private chat',
};

/** Every public message, for what nobody has reported. The cards offer to remove them. */
const PublicMessages = ({ session }: { session: Session }) => {
    const { messages, hasOlder } = useLive(Chat.publicRoom.feed);

    return (
        <section className="panel stack">
            <h2>Public chat</h2>
            {messages?.length === 0 && <p>No messages yet.</p>}
            {messages?.toReversed().map(message => <MessageCard key={message.id} message={message} room={Chat.publicRoom} session={session} />)}
            {hasOlder && <button type="button" onClick={Chat.publicRoom.loadOlder}>Show older messages</button>}
        </section>
    );
};

const Queue = ({ session }: { session: Session }) => {
    const reported = useLive(Moderation.reportedMessages);
    const bans = useLive(Moderation.bans);
    const isPaused = useLive(Moderation.isPaused);
    const { run, isBusy, error } = useAction();

    const act = (action: ModerationAction) => run(() => Moderation.run(action));

    return (
        <>
            {error && <Card><p className="error" role="alert">{error}</p></Card>}
            <section className="panel stack">
                <h2>Writing</h2>
                <p>{isPaused ? 'Paused. Only you can write.' : 'Open. Everyone who is logged in can write.'}</p>
                <button type="button" disabled={isBusy} onClick={() => act({ action: isPaused ? 'resume' : 'pause' })}>
                    {isPaused ? 'Open the chat again' : 'Pause the chat'}
                </button>
            </section>
            <section className="panel stack">
                <h2>Reported messages</h2>
                {reported.length === 0 && <p>Nothing to review.</p>}
                {reported.map(({ message, reports, place }) => (
                    <div key={message.id} className={styles['entry']}>
                        {/* The card's own buttons are for the chat. Here the buttons below apply. */}
                        <MessageCard message={message} room={Chat.publicRoom} session={GUEST} />
                        <p>{reports} {reports === 1 ? 'report' : 'reports'}, {PLACES[place]}</p>
                        <div className={styles['actions']}>
                            <button type="button" disabled={isBusy} onClick={() => act({ action: 'keep', id: message.id })}>Keep</button>
                            <ConfirmButton label="Remove" question="Really remove?" disabled={isBusy} onConfirm={() => act({ action: 'remove', id: message.id })} />
                            <ConfirmButton label={<>Ban<span className="visually-hidden"> {message.name}</span></>} question="Ban and remove all their messages?" disabled={isBusy} onConfirm={() => act({ action: 'ban', id: message.uid })} />
                        </div>
                    </div>
                ))}
            </section>
            <section className="panel stack">
                <h2>Banned</h2>
                {bans.length === 0 && <p>Nobody.</p>}
                {bans.map(({ uid, name }) => (
                    <div key={uid} className={styles['actions']}>
                        <span>{name}</span>
                        <button type="button" disabled={isBusy} onClick={() => act({ action: 'unban', id: uid })}>Unban</button>
                    </div>
                ))}
            </section>
            <PublicMessages session={session} />
        </>
    );
};

export const AdminPage = () => {
    const session = useLive(Account.session);
    if (session.kind === 'loading') return <Card><p>Loading…</p></Card>;
    if (session.kind === 'guest' || !session.isAdmin) return <Card><p>This page is only for the admin. <a href="/">Back to the messenger</a></p></Card>;

    return <Queue session={session} />;
};
