import { useEffect, useState } from 'react';
import { Invite } from '@domain/invite';
import { CodeCells } from '@presentation/components/dialogs/CodeCells';
import { ConfirmButton } from '@presentation/components/dialogs/ConfirmButton';
import { useAction } from '@presentation/components/dialogs/useAction';
import { Invites } from '@services/firebase';
import styles from './InviteLink.module.css';
import { Card } from './Screen';

const TITLE = 'Write to me in the Yuuki Yuuna Messenger';

/** The own invitation, to be sent to anybody, and below it the way to get a new one. */
export const InviteLink = () => {
    const [code, setCode] = useState<string | null>(null);
    const [isCopied, setIsCopied] = useState(false);
    const sharing = useAction();
    const link = code ? Invite.link(location.origin, code) : '';
    const canShare = 'share' in navigator;

    const load = async (renew: boolean) => {
        setCode((await Invites.create({ renew })).code);
        setIsCopied(false);
    };

    // Only the first time: afterwards it is up to the user to ask for a new link.
    // oxlint-disable-next-line react/exhaustive-deps
    useEffect(() => { void sharing.run(() => load(false)); }, []);

    const copy = () => sharing.run(() => navigator.clipboard.writeText(link), () => setIsCopied(true));

    // Closing the share sheet without choosing anything is reported as an error, but isn't one.
    const share = () => navigator.share({ title: TITLE, url: link }).catch(() => {});

    return (
        <>
            <Card>
                <h3>Invite a friend</h3>
                <p>Send them your link. Once they accept, you can write to each other privately.</p>
                <div>
                    <label htmlFor="invite-link">Your link</label>
                    <div className={styles['link']}>
                        <input id="invite-link" value={link} placeholder="One moment…" readOnly onFocus={event => event.target.select()} />
                        <button type="button" className={canShare ? undefined : 'primary'} disabled={!code || sharing.isBusy} onClick={copy}>{isCopied ? 'Copied' : 'Copy'}</button>
                    </div>
                </div>
                {canShare && <button type="button" className="primary" disabled={!code} onClick={share}>Share link…</button>}
                {sharing.error && <p className="error" role="alert">{sharing.error}</p>}
            </Card>
            <Card>
                <h3>Or tell them your code</h3>
                <p className={styles['code']}><CodeCells code={code ?? ''} /></p>
                <p className="hint">They enter it on their Chats screen, under “Add a friend”.</p>
            </Card>
            <Card>
                <h3>Sent it to the wrong person?</h3>
                <p className="hint">Get a new link and code. The old ones then stop working.</p>
                <ConfirmButton label="Replace link and code" title="Replace link and code?" action="Replace both" disabled={!code} onConfirm={() => load(true)}>
                    <p>The old ones stop working right away.</p>
                </ConfirmButton>
            </Card>
        </>
    );
};
