const ALL = ['inugami', 'aobozu', 'kodama', 'gyuki', 'yoshiteru'] as const;

export type Fairy = (typeof ALL)[number];

export interface FairyLook {
    /** The hero this fairy belongs to. */
    hero: string;
    romaji: string;
    icon: string;
    badge: string;
    label: string;
    /** Message arc from its start to its end. */
    arc: readonly [string, string];
    /** Where it floats inside the fairy zone, in scene units. */
    x: number;
    y: number;
}

const LOOKS: Record<Fairy, FairyLook> = {
    inugami: { hero: '風', romaji: 'Fuu', icon: '/assets/fairies/Inugami.webp', badge: '#E8F4AB', label: '#F3F9D4', arc: ['#F9F0BF', '#ECD22F'], x: 42, y: 90 },
    aobozu: { hero: '東郷', romaji: 'Togo', icon: '/assets/fairies/Aobozu.webp', badge: '#56D6E7', label: '#AAEAF2', arc: ['#C1EEFA', '#3485F0'], x: 121, y: 65 },
    kodama: { hero: '樹', romaji: 'Itsuki', icon: '/assets/fairies/Kodama.webp', badge: '#BDE77A', label: '#DEF3BC', arc: ['#CCFCC5', '#71EA36'], x: 200, y: 125 },
    gyuki: { hero: '友奈', romaji: 'Yuna', icon: '/assets/fairies/Gyuki.webp', badge: '#EBA3A4', label: '#F4D1D1', arc: ['#FCCAF0', '#EF7ABB'], x: 279, y: 35 },
    yoshiteru: { hero: '夏凛', romaji: 'Karin', icon: '/assets/fairies/Yoshiteru.webp', badge: '#C84E4D', label: '#F3BDBC', arc: ['#FEC8C2', '#F03B2C'], x: 358, y: 85 },
};

const look = (fairy: Fairy): FairyLook => LOOKS[fairy];

const isFairy = (value: unknown): value is Fairy => ALL.includes(value as Fairy);

export const Fairy = { ALL, look, isFairy };
