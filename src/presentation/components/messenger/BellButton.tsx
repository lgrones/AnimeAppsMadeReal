import { Bell as BellIcon, BellOff } from 'lucide-react';
import { useState } from 'react';
import { Session } from '@domain/session';
import { Dialog } from '@presentation/components/dialogs/Dialog';
import { useAction } from '@presentation/components/dialogs/useAction';
import { BellProblem, type Problem } from './BellProblem';

/** Whether a chat sends notifications, and how to change that. */
export interface Bell {
    isOn: boolean;
    /** Shows right away, before it is saved. Returns what is in the way, or null if it worked. */
    ring: (isOn: boolean) => Promise<Problem | null>;
}

const OWN_SENTENCES = {
    'push-unavailable': 'Your browser could not reach its service for notifications. In Brave, turn on “Use Google services for push messaging” in the privacy settings. Private windows often can\'t do it at all.',
};

/** Turns the notifications of the open chat on and off. Always there, and if that isn't possible, it says why. */
export const BellButton = ({ bell: { isOn, ring }, chat, session }: { bell: Bell; chat: string; session: Session }) => {
    const { run, error, clearError } = useAction(OWN_SENTENCES);
    const [problem, setProblem] = useState<Problem | null>(null);

    // Whoever logs in with an account that has a name is done right away.
    const isSolved = problem === 'login' && Session.isComplete(session);

    const toggle = () => run(async () => setProblem(await ring(!isOn)));

    return (
        <>
            <button type="button" aria-label={`Notifications from ${chat}`} aria-pressed={isOn} title={isOn ? 'Turn notifications off' : 'Turn notifications on'} onClick={toggle}>
                {isOn ? <BellIcon size={20} aria-hidden="true" /> : <BellOff size={20} aria-hidden="true" />}
            </button>
            {problem && !isSolved && <BellProblem problem={problem} session={session} onClose={() => setProblem(null)} />}
            {error && (
                <Dialog title="Notifications" onClose={clearError}>
                    <p role="alert">{error}</p>
                    <button type="button" className="primary" onClick={clearError}>Got it</button>
                </Dialog>
            )}
        </>
    );
};
