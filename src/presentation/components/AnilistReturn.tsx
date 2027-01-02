import { Suspense, use } from 'react';
import { explain } from '@presentation/explain';
import { Account } from '@services/firebase';

// The code works only once, so this runs once per page load and not once per render.
const login = Account.finishAnilistLogin(new URLSearchParams(location.search)).then(
    () => {
        location.replace(Account.anilistLoginStart());

        return null;
    },
    (error: unknown) => explain(error),
);

// The same as in anilist.astro, where it stands until this has loaded.
const waiting = <p>Logging you in…</p>;

const Outcome = () => {
    const problem = use(login);

    // Without a problem, the messenger is already loading.
    return problem ? <p role="alert">{problem} <a href={Account.anilistLoginStart()}>Back to the messenger</a></p> : waiting;
};

/** Where AniList sends people back to after they agreed to the login. */
export const AnilistReturn = () => <Suspense fallback={waiting}><Outcome /></Suspense>;
