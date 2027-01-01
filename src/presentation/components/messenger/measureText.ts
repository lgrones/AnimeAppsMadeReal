import { Arc } from '@domain/arc';

const FONT = `500 ${Arc.TEXT_SIZE}px "Kiwi Maru"`;

/** Text can only be measured once the font is there. If it never arrives, the fallback font has to do. */
export const fontReady: Promise<unknown> = document.fonts.load(FONT, 'aあ').catch(() => null);

const context = document.createElement('canvas').getContext('2d');

export const measureText = (text: string): number => {
    if (!context) return text.length * Arc.TEXT_SIZE;

    context.font = FONT;

    return context.measureText(text).width;
};
