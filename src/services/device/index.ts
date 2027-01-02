import { live } from '../live';

/** Chromium's offer to install the site. Other browsers don't have it, and neither does TypeScript. */
interface InstallOffer extends Event {
    prompt: () => Promise<unknown>;
}

/** How this site gets onto the home screen: the browser asks, or the user has to find it in a menu. null if there is nothing to do. */
export type InstallWay = 'prompt' | 'ios-menu' | 'android-menu' | null;

const { userAgent, maxTouchPoints } = navigator;

// iPads pretend to be Macs, but no Mac has a touch screen.
const isIos = /iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes('Macintosh') && maxTouchPoints > 1);
const isAndroid = userAgent.includes('Android');

const isInstalled = () => matchMedia('(display-mode: standalone)').matches || ('standalone' in navigator && navigator.standalone === true);

let offer: InstallOffer | null = null;
let onOfferChange = () => {};

const setOffer = (next: InstallOffer | null) => {
    offer = next;
    onOfferChange();
};

// Comes only once and early, so somebody has to be listening before any screen is open.
if (isAndroid) {
    addEventListener('beforeinstallprompt', event => {
        event.preventDefault();
        setOffer(event as InstallOffer);
    });
}

const currentWay = (): InstallWay => {
    if (isInstalled()) return null;
    if (isIos) return 'ios-menu';
    if (isAndroid) return offer ? 'prompt' : 'android-menu';

    return null;
};

const installWay = live<InstallWay>(currentWay(), set => {
    onOfferChange = () => set(currentWay());
    onOfferChange();

    return () => { onOfferChange = () => {}; };
});

/** Lets the browser ask. It answers each offer only once, and makes a new one if the user declined. */
const install = async () => {
    const current = offer;

    setOffer(null);
    await current?.prompt();
};

/** Where somebody finds the settings for notifications: in the system for apps, in the browser for pages. */
export type Surroundings = 'ios' | 'android-app' | 'android' | 'desktop';

const surroundings = (): Surroundings => {
    if (isIos) return 'ios';
    if (isAndroid) return isInstalled() ? 'android-app' : 'android';

    return 'desktop';
};

export const Device = { installWay, install, surroundings };
