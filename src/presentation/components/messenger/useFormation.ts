import { useState } from 'react';
import type { Fairy } from '@domain/fairy';
import { Formation } from '@domain/formation';

/** The formation before and after the current step of the chat. `isInstant` if nobody should see them change places. */
export const useFormation = (speaker: Fairy | null, step: number, isInstant: boolean) => {
    const [state, setState] = useState({ step: 0, speaker: null as Fairy | null, before: Formation.START, after: Formation.START });

    if (speaker && state.step !== step) {
        const after = Formation.bringToFront(state.after, speaker, state.speaker);

        setState({ step, speaker, before: isInstant ? after : state.after, after });
    }

    return state;
};
