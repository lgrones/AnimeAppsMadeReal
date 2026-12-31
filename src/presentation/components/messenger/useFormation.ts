import { useState } from 'react';
import type { Fairy } from '@domain/fairy';
import { Formation } from '@domain/formation';

/** The formation before and after the latest arrival. `arrival` has to change with every message that arrives. */
export const useFormation = (speaker: Fairy | null, arrival: string) => {
    const [state, setState] = useState({ arrival: '', speaker: null as Fairy | null, before: Formation.START, after: Formation.START });

    if (speaker && state.arrival !== arrival) {
        setState({ arrival, speaker, before: state.after, after: Formation.bringToFront(state.after, speaker, state.speaker) });
    }

    return state;
};
