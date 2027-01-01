/**
 * The database emulator tells the browser to reconnect to 127.0.0.1:9000, where https pages can't
 * reach it. This sends those connections through the dev server too, like the first one.
 *
 * Has to be imported before firebase/database, which picks up WebSocket as soon as it loads.
 */
if (import.meta.env.DEV) {
    window.WebSocket = class extends WebSocket {
        constructor(url: string | URL, protocols?: string | string[]) {
            super(String(url).replace('//127.0.0.1:9000/', `//${location.host}/`), protocols);
        }
    };
}
