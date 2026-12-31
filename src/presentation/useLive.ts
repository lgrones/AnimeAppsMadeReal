import { useSyncExternalStore } from 'react';
import type { Live } from '@services/firebase';

export const useLive = <T,>(live: Live<T>): T => useSyncExternalStore(live.subscribe, live.get, live.get);
