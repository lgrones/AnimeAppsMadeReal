import { useState } from 'react';
import { Dialog } from '@presentation/components/dialogs/Dialog';
import { useLive } from '@presentation/useLive';
import { Device } from '@services/device';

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
                    {way === 'ios-menu' ? (
                        <ol>
                            <li>Tap the share button of your browser, the square with an arrow pointing up. It may be behind three dots.</li>
                            <li>Scroll down and choose “Add to Home Screen”.</li>
                            <li>Tap “Add”.</li>
                        </ol>
                    ) : (
                        <ol>
                            <li>Open the menu of your browser, usually the three dots.</li>
                            <li>Choose “Add to home screen” or “Install app”.</li>
                        </ol>
                    )}
                </Dialog>
            )}
        </>
    );
};
