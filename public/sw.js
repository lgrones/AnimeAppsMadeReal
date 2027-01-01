// Shows notifications while the site is closed. It stores no pages, so nobody gets stuck on an old version.

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

const openWindows = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true });

/** Safari withdraws the permission if a push shows nothing, even while the site is in sight. */
const mustAlwaysShow = !/Chrome|Firefox/.test(navigator.userAgent);

const show = async ({ title, body, tag, url }) => {
    const isInSight = (await openWindows()).some(({ focused, visibilityState }) => focused && visibilityState === 'visible');
    if (isInSight && !mustAlwaysShow) return;

    await self.registration.showNotification(title, { body, tag, renotify: true, icon: '/assets/icons/icon-192.png', data: { url } });
};

const open = async url => {
    const [client] = [...(await openWindows())].sort((a, b) => Number(b.focused) - Number(a.focused));

    try {
        await client.focus();
        await client.navigate(url);
    } catch {
        // There is no window, or it can't be moved from here.
        await self.clients.openWindow(url);
    }
};

self.addEventListener('push', event => event.waitUntil(show(event.data.json())));

self.addEventListener('notificationclick', event => {
    event.notification.close();
    event.waitUntil(open(event.notification.data.url));
});
