/** Whoever is calling. Guests have an anonymous Firebase account, so they have a uid too. */
export interface Caller {
    uid: string;
    isGuest: boolean;
}
