import { useEffect, useState } from 'react';
import { Invite } from '@domain/invite';
import { CodeCells } from '@presentation/components/dialogs/CodeCells';
import { ConfirmButton } from '@presentation/components/dialogs/ConfirmButton';
import { useAction } from '@presentation/components/dialogs/useAction';
import { Invites } from '@services/firebase';
import styles from './InviteLink.module.css';
import { Card } from './Screen';
import { useCopy } from './useCopy';

const TITLE = 'Write to me in the Yuuki Yuuna Messenger';

/** The own invitation, to be sent to anybody, and below it the way to get a new one. */
export const InviteLink = () => {
    const [code, setCode] = useState<string | null>(null);
    const creating = useAction();
    const [link, letters] = [useCopy(), useCopy()];
    const address = code ? Invite.link(location.origin, code) : '';
    const canShare = 'share' in navigator;

    const load = async (renew: boolean) => setCode((await Invites.create({ renew })).code);

    // Only the first time: afterwards it is up to the user to ask for a new link.
    // oxlint-disable-next-line react/exhaustive-deps
    useEffect(() => { void creating.run(() => load(false)); }, []);

    // Closing the share sheet without choosing anything is reported as an error, but isn't one.
    const share = () => navigator.share({ title: TITLE, url: address }).catch(() => {});

    return (
        <>
            <Card>
                <h3>Invite a friend</h3>
                <p>Send them your link. Once they accept, you can write to each other privately.</p>
                <div>
                    <label htmlFor="invite-link">Your link</label>
                    <div className={styles['link']}>
                        <input id="invite-link" value={address} placeholder="One moment…" readOnly onFocus={event => event.target.select()} />
                        <button type="button" className={canShare ? undefined : 'primary'} disabled={!code} onClick={() => link.copy(address)}>{link.isCopied ? 'Copied' : 'Copy'}</button>
                    </div>
                </div>
                {canShare && <button type="button" className="primary" disabled={!code} onClick={share}>Share link…</button>}
                {(creating.error ?? link.error) && <p className="error" role="alert">{creating.error ?? link.error}</p>}
            </Card>
            <Card>
                <h3>Or tell them your code</h3>
                <p className={styles['code']}><CodeCells code={code ?? ''} /></p>
                <button type="button" disabled={!code} onClick={() => code && letters.copy(code)}>{letters.isCopied ? 'Copied' : 'Copy code'}</button>
                {letters.error && <p className="error" role="alert">{letters.error}</p>}
                <p className="hint">They enter it on their Chats screen, under “Add a friend”.</p>
            </Card>
            <Card>
                <h3>Sent it to the wrong person?</h3>
                <p className="hint">Get a new link and code. The old ones then stop working.</p>
                <ConfirmButton label="Replace link and code" title="Replace link and code?" action="Replace" disabled={!code} onConfirm={() => load(true)}>
                    <p>The old ones stop working right away.</p>
                </ConfirmButton>
            </Card>
        </>
    );
};
