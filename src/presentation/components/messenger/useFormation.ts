import { useState } from 'react';
import type { Fairy } from '@domain/fairy';
import { Formation } from '@domain/formation';

/** The formation before and after the current step of the chat. */
export const useFormation = (speaker: Fairy | null, step: number) => {
    const [state, setState] = useState({ step: 0, speaker: null as Fairy | null, before: Formation.START, after: Formation.START });

    if (speaker && state.step !== step) {
        setState({ step, speaker, before: state.after, after: Formation.bringToFront(state.after, speaker, state.speaker) });
    }

    return state;
};
