import { use } from 'react';
import { Refusal } from '@domain/refusal';
import { Account } from '@services/firebase';

// The code works only once, so this runs once per page load and not once per render.
const login = Account.finishAnilistLogin(new URLSearchParams(location.search)).then(
    () => {
        location.replace('/');

        return null;
    },
    Refusal.explain,
);

/** Where AniList sends people back to after they agreed to the login. */
export const AnilistReturn = () => {
    const problem = use(login);

    return problem ? <p role="alert">{problem} <a href="/">Back to the messenger</a></p> : <p>Logging you in…</p>;
};
