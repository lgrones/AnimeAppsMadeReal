import { use } from 'react';
import { explain } from '@presentation/explain';
import { Account } from '@services/firebase';

// The code works only once, so this runs once per page load and not once per render.
const login = Account.finishAnilistLogin(new URLSearchParams(location.search)).then(
    () => {
        location.replace('/');

        return null;
    },
    (error: unknown) => explain(error),
);

/** Where AniList sends people back to after they agreed to the login. */
export const AnilistReturn = () => {
    const problem = use(login);

    return problem ? <p role="alert">{problem} <a href="/">Back to the messenger</a></p> : <p>Logging you in…</p>;
};
