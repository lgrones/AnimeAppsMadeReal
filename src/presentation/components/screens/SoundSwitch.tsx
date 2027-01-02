import { useLive } from '@presentation/useLive';
import { Sound } from '@services/sound';

/** Whether this device plays a sound for messages that arrive in an open chat. */
export const SoundSwitch = () => {
    const isOn = useLive(Sound.isOn);

    return (
        <label className="switch">
            Sound for new messages
            <input type="checkbox" role="switch" checked={isOn} onChange={event => Sound.setIsOn(event.target.checked)} />
        </label>
    );
};
