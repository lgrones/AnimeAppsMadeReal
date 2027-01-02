import { useState } from 'react';
import { Dialog } from '@presentation/components/dialogs/Dialog';
import { useLive } from '@presentation/useLive';
import { Device } from '@services/device';
import { InstallSteps } from './InstallSteps';

/** Puts the messenger on the home screen, or explains how. Only there in the browsers of phones and tablets. */
export const InstallButton = () => {
    const way = useLive(Device.installWay);
    const [isExplaining, setIsExplaining] = useState(false);

    if (!way) return null;

    return (
        <>
            <button type="button" onClick={() => (way === 'prompt' ? void Device.install() : setIsExplaining(true))}>Add to home screen</button>
            {isExplaining && (
                <Dialog title="Add to home screen" onClose={() => setIsExplaining(false)}>
                    <p>Then the messenger opens like any other app, without the bars of the browser.</p>
                    <InstallSteps way={way} />
                </Dialog>
            )}
        </>
    );
};
