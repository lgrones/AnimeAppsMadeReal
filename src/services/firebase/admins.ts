import { onValue, ref } from 'firebase/database';
import { db } from './client';
import { live } from '../live';

/** The uids of everyone who runs this place. Public, so that nobody else can pass for one of them. */
export const admins = live<ReadonlySet<string>>(new Set(), set =>
    onValue(ref(db, 'admins'), snapshot => {
        const uids = Object.entries(snapshot.val() ?? {}).filter(([, isAdmin]) => isAdmin === true).map(([uid]) => uid);

        set(new Set(uids));
    }),
);
