import { useState } from 'react';
import { useAction } from '@presentation/components/dialogs/useAction';
import { useLive } from '@presentation/useLive';
import { Device } from '@services/device';
import { Notifications, type Topics } from '@services/firebase';

const TOPICS: { topic: keyof Topics; label: string }[] = [
    { topic: 'private', label: 'Private messages' },
    { topic: 'public', label: 'Public chat' },
    { topic: 'ideas', label: 'Ideas & news' },
    { topic: 'reports', label: 'Reported messages' },
];

/** What this device tells its user about while the messenger is closed. */
export const NotificationSettings = ({ uid, isAdmin }: { uid: string; isAdmin: boolean }) => {
    const topics = useLive(Notifications.topics(uid));
    const [isBlocked, setIsBlocked] = useState(Notifications.isBlocked);
    const isMissingFromHomeScreen = useLive(Device.installWay) === 'ios-menu';
    const { run, error } = useAction();

    const change = (next: Topics) =>
        run(async () => {
            await Notifications.save(next);
            setIsBlocked(Notifications.isBlocked());
        });

    if (!Notifications.isSupported) {
        return (
            <>
                <h3>Notifications</h3>
                <p className="hint">
                    {isMissingFromHomeScreen
                        ? 'Add the messenger to your home screen first.'
                        : 'This browser can not show any.'}
                </p>
            </>
        );
    }

    return (
        <>
            <h3>Notifications on this device</h3>
            {TOPICS.filter(({ topic }) => topic !== 'reports' || isAdmin).map(({ topic, label }) => (
                <label key={topic} className="switch">
                    {label}
                    <input
                        type="checkbox"
                        role="switch"
                        checked={topics?.[topic] ?? false}
                        disabled={!topics || isBlocked}
                        onChange={event => topics && change({ ...topics, [topic]: event.target.checked })}
                    />
                </label>
            ))}
            {isBlocked && <p className="hint">Blocked in the settings of your browser.</p>}
            {error && <p className="error" role="alert">{error}</p>}
        </>
    );
};
