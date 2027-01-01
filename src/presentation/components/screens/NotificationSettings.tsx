import { useState } from 'react';
import { useAction } from '@presentation/components/dialogs/useAction';
import { useLive } from '@presentation/useLive';
import { Device } from '@services/device';
import { Notifications, type Topics } from '@services/firebase';

const TOPICS: { topic: keyof Topics; label: string }[] = [
    { topic: 'private', label: 'Private messages' },
    { topic: 'public', label: 'Public chat' },
];

/** What this device tells its user about while the messenger is closed. */
export const NotificationSettings = ({ uid }: { uid: string }) => {
    const topics = useLive(Notifications.topics(uid));
    const [isBlocked, setIsBlocked] = useState(Notifications.isBlocked);
    const isMissingFromHomeScreen = useLive(Device.installWay) === 'ios-menu';
    const { run, isBusy, error } = useAction();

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
                        ? 'On iPhone and iPad, these only work once the messenger is on your home screen.'
                        : 'This browser can not show notifications.'}
                </p>
            </>
        );
    }

    return (
        <>
            <h3>Notifications</h3>
            {TOPICS.map(({ topic, label }) => (
                <label key={topic} className="switch">
                    {label}
                    <input
                        type="checkbox"
                        role="switch"
                        checked={topics?.[topic] ?? false}
                        disabled={!topics || isBusy || isBlocked}
                        onChange={event => topics && change({ ...topics, [topic]: event.target.checked })}
                    />
                </label>
            ))}
            <p className="hint">
                {isBlocked
                    ? 'Your browser blocks notifications from this site. You can allow them in its settings, then reload.'
                    : 'Only for this device, while the messenger is closed or in the background. You might have to allow notifications in your browser first.'}
            </p>
            {topics?.private && <p className="hint">The bell at the top of a private chat mutes only that one.</p>}
            {error && <p className="error" role="alert">{error}</p>}
        </>
    );
};
