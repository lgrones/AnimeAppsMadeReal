/** A value that changes over time, in the shape React's useSyncExternalStore expects. */
export interface Live<T> {
    get: () => T;
    subscribe: (onChange: () => void) => () => void;
}

/** Runs `start` while anybody is listening. `start` receives a setter and returns how to stop. */
export const live = <T>(initial: T, start: (set: (value: T) => void) => () => void): Live<T> => {
    const listeners = new Set<() => void>();
    let value = initial;
    let stop: (() => void) | null = null;

    const set = (next: T) => {
        value = next;

        for (const listener of listeners) listener();
    };

    return {
        get: () => value,
        subscribe: listener => {
            listeners.add(listener);
            stop ??= start(set);

            return () => {
                listeners.delete(listener);

                if (listeners.size > 0) return;

                stop?.();
                stop = null;
            };
        },
    };
};
