import { useSyncExternalStore } from 'react';
import type { Room } from '@services/firebase';
import { useAction } from './useAction';

const CHANGED = 'reports-changed';

/** What this user has reported since the page was opened. */
const reported = new Set<string>();

/** One call after the other, so that an undo never overtakes its report. Never fails itself. */
let sending: Promise<unknown> = Promise.resolve();

const subscribe = (onChange: () => void) => {
    addEventListener(CHANGED, onChange);

    return () => removeEventListener(CHANGED, onChange);
};

const show = (id: string, isReported: boolean) => {
    if (isReported) reported.add(id);
    else reported.delete(id);

    dispatchEvent(new Event(CHANGED));
};

/** Reports a message or takes that back. Shown right away, and reverted if it fails. */
export const useReport = (room: Room, id: string) => {
    const isReported = useSyncExternalStore(subscribe, () => reported.has(id));
    const { run, error } = useAction();

    const report = (next: boolean) =>
        run(async () => {
            show(id, next);

            const call = sending.then(() => room.reportMessage(id, next));

            sending = call.catch(() => {});

            try {
                await call;
            } catch (reason) {
                show(id, !next);

                throw reason;
            }
        });

    return { isReported, report, error };
};
