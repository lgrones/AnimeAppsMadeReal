import type { InstallWay } from '@services/device';

/** How to put the messenger on the home screen where the browser doesn't offer it by itself. */
export const InstallSteps = ({ way }: { way: InstallWay }) =>
    way === 'ios-menu' ? (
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
    );
