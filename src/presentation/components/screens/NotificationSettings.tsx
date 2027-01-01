import { useEffect, useState } from 'react';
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
    const [topics, setTopics] = useState<Topics | null>(null);
    const [isBlocked, setIsBlocked] = useState(Notifications.isBlocked);
    const isMissingFromHomeScreen = useLive(Device.installWay) === 'ios-menu';
    const { run, isBusy, error } = useAction();

    useEffect(() => {
        let isCurrent = true;

        Notifications.load(uid).then(
            saved => isCurrent && setTopics(saved),
            (reason: unknown) => console.error('Could not load the notification settings', reason),
        );

        return () => { isCurrent = false; };
    }, [uid]);

    const change = (next: Topics) =>
        run(async () => {
            setTopics(await Notifications.save(next));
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
                    : 'Only for this device, while the messenger is closed or in the background.'}
            </p>
            {error && <p className="error" role="alert">{error}</p>}
        </>
    );
};
