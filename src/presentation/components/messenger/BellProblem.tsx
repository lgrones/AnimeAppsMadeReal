import type { ReactNode } from 'react';
import type { Session } from '@domain/session';
import { Dialog } from '@presentation/components/dialogs/Dialog';
import { LoginOptions } from '@presentation/components/dialogs/LoginOptions';
import { InstallSteps } from '@presentation/components/screens/InstallSteps';
import { Device, type Surroundings } from '@services/device';

/** Why a bell can't ring. */
export type Problem = 'banned' | 'not-installed' | 'unsupported' | 'login' | 'connecting' | 'blocked' | 'undecided' | 'no-chat';

const UNBLOCK: Record<Surroundings, ReactNode> = {
    ios: (
        <ol>
            <li>Open the settings of your device and choose “Notifications”.</li>
            <li>Choose “AniApps” and allow them.</li>
            <li>Come back and tap the bell again.</li>
        </ol>
    ),
    'android-app': (
        <ol>
            <li>Hold the icon of the messenger on your home screen and choose “App info”.</li>
            <li>Choose “Notifications” and allow them.</li>
            <li>Come back and tap the bell again.</li>
        </ol>
    ),
    android: (
        <ol>
            <li>Tap the icon next to the address of this page.</li>
            <li>Choose “Permissions”, then “Notifications”, and allow them.</li>
            <li>Reload the page and tap the bell again.</li>
        </ol>
    ),
    desktop: (
        <ol>
            <li>Click the icon next to the address of this page.</li>
            <li>Allow notifications there. In Safari, that is in its settings, under “Websites”.</li>
            <li>Reload the page and click the bell again.</li>
        </ol>
    ),
};

const EXPLANATIONS: Record<Exclude<Problem, 'login'>, () => ReactNode> = {
    banned: () => <p>This account can no longer write here, so it gets no notifications either.</p>,
    'not-installed': () => (
        <>
            <p>iPhones and iPads only allow notifications from apps on the home screen. So put the messenger there first:</p>
            <InstallSteps way="ios-menu" />
            <p>Then open it from there, log in and tap the bell again.</p>
        </>
    ),
    unsupported: () => (
        <>
            <p>This browser can't show notifications.</p>
            <p>If you came here from another app, open the page in your usual browser. Private windows often can't do it either.</p>
        </>
    ),
    connecting: () => <p>The messenger is still connecting. Try again in a moment.</p>,
    blocked: () => (
        <>
            <p>Your browser does not allow notifications from this site. You can change that:</p>
            {UNBLOCK[Device.surroundings()]}
        </>
    ),
    undecided: () => <p>Your browser needs your permission first. Tap the bell again and choose “Allow” when it asks. If it doesn't ask, look for a small bell next to the address.</p>,
    'no-chat': () => <p>You can mute this chat once one of you has written something.</p>,
};

/** Says why there are no notifications, and what to do about it. */
export const BellProblem = ({ problem, session, onClose }: { problem: Problem; session: Session; onClose: () => void }) => {
    if (problem === 'login') {
        return (
            <Dialog title="Notifications" onClose={onClose}>
                <p>Notifications belong to an account. {session.kind === 'member' ? 'Yours only needs a name.' : 'Log in, then tap the bell again.'}</p>
                <LoginOptions session={session} onDone={onClose} />
            </Dialog>
        );
    }

    return (
        <Dialog title="Notifications" onClose={onClose}>
            {EXPLANATIONS[problem]()}
            <button type="button" className="primary" onClick={onClose}>Got it</button>
        </Dialog>
    );
};
