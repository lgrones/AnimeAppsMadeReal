import { Bell as BellIcon, BellOff } from 'lucide-react';
import { useState } from 'react';
import { Dialog } from '@presentation/components/dialogs/Dialog';
import { useAction } from '@presentation/components/dialogs/useAction';

/** Whether a chat sends notifications, and how to change that. */
export interface Bell {
    isOn: boolean;
    /** Shows right away, before it is saved. Returns false if the browser doesn't allow notifications. */
    ring: (isOn: boolean) => Promise<boolean>;
}

/** Turns the notifications of the open chat on and off. */
export const BellButton = ({ bell: { isOn, ring }, chat }: { bell: Bell; chat: string }) => {
    const { run, error, clearError } = useAction();
    const [isBlocked, setIsBlocked] = useState(false);

    const toggle = () => run(async () => setIsBlocked(!(await ring(!isOn))));

    const close = () => {
        setIsBlocked(false);
        clearError();
    };

    return (
        <>
            <button type="button" aria-label={`Notifications from ${chat}`} aria-pressed={isOn} title={isOn ? 'Turn notifications off' : 'Turn notifications on'} onClick={toggle}>
                {isOn ? <BellIcon size={20} aria-hidden="true" /> : <BellOff size={20} aria-hidden="true" />}
            </button>
            {(isBlocked || error) && (
                <Dialog title="Notifications" onClose={close}>
                    <p role="alert">{error ?? 'Your browser does not allow notifications from this site. Change that in its settings, then reload.'}</p>
                    <button type="button" className="primary" onClick={close}>Got it</button>
                </Dialog>
            )}
        </>
    );
};
