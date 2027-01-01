import { type RefObject, useLayoutEffect } from 'react';

const growsByItself = CSS.supports('field-sizing', 'content');

/** Makes a field as high as its text. For Chrome before 123, Firefox before 152 and Safari before 26.2, the others do that in CSS. */
export const useGrowingField = (ref: RefObject<HTMLTextAreaElement | null>, text: string) => {
    useLayoutEffect(() => {
        const field = ref.current;
        if (!field || growsByItself) return;

        // Fields never report less than their own height, so it has to go first.
        field.style.height = 'auto';
        field.style.height = `${field.scrollHeight}px`;
    }, [ref, text]);
};
