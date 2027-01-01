// Draws the app icon, a sakura in front of the messenger's sky, into public.
// Only needed after changing the drawing. Needs rsvg-convert (librsvg).
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const PETAL = 'M 0 -14 C -26 -48 -80 -96 -72 -146 C -66 -172 -41 -190 -21 -187 L 0 -160 L 21 -187 C 41 -190 66 -172 72 -146 C 80 -96 26 -48 0 -14 Z';

const STARS = [[66, 120, 4], [440, 84, 5], [462, 250, 3], [52, 330, 3], [96, 436, 5], [410, 440, 4], [250, 34, 3], [300, 484, 3]];

const petals = [0, 72, 144, 216, 288].map(angle => `<use href="#petal" transform="rotate(${angle})" />`).join('');

const stars = STARS.map(([x, y, radius]) => `<circle cx="${x}" cy="${y}" r="${radius}" />`).join('');

const stamens = Array.from({ length: 10 }, (_, index) => {
    const length = index % 2 === 0 ? 62 : 44;

    return `
        <g transform="rotate(${index * 36})">
            <path d="M 0 0 V ${-length}" stroke="#d6508f" stroke-width="5" />
            <circle cy="${-length}" r="7.5" fill="#ffe45c" />
        </g>`;
}).join('');

const drawing = ({ corner, scale, isTiny = false }) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
    <defs>
        <linearGradient id="sky" x2="0" y2="1">
            <stop stop-color="#3bcb6a" />
            <stop offset="0.5" stop-color="#36ad77" />
            <stop offset="1" stop-color="#30808d" />
        </linearGradient>
        <linearGradient id="pink" gradientUnits="userSpaceOnUse" x1="0" y1="-14" x2="0" y2="-187">
            <stop stop-color="#ef7abb" />
            <stop offset="0.55" stop-color="#fbb4de" />
            <stop offset="1" stop-color="#fee3f5" />
        </linearGradient>
        <path id="petal" d="${PETAL}" />
    </defs>
    <rect width="512" height="512" rx="${corner}" fill="url(#sky)" />
    ${isTiny ? '' : `<g fill="#d9fff2" opacity="0.75">${stars}</g>`}
    <g transform="translate(256 ${256 + 12 * scale}) scale(${scale})" stroke-linejoin="round">
        <g transform="translate(7 10)" fill="#1d3b46" stroke="#1d3b46" stroke-width="12" opacity="0.28">${petals}</g>
        <g fill="url(#pink)" stroke="#fff" stroke-width="12">${petals}</g>
        ${isTiny ? '' : stamens}
        <circle r="${isTiny ? 34 : 13}" fill="#d6508f" />
    </g>
</svg>`;

const rounded = drawing({ corner: 112, scale: 1.08 });

// iOS rounds the corners itself and shows transparent ones in black.
const square = drawing({ corner: 0, scale: 1.02 });

// Android cuts its own shape out and only promises to keep the middle 80%.
const maskable = drawing({ corner: 0, scale: 0.92 });

// Browser tabs show it at 16 pixels, where stars and stamens turn to mush.
const tab = drawing({ corner: 112, scale: 1.2, isTiny: true });

const render = (file, size, svg) =>
    execFileSync('rsvg-convert', ['--width', String(size), '--output', `public/${file}`], { input: svg });

mkdirSync('public/assets/icons', { recursive: true });

render('assets/icons/icon-192.png', 192, rounded);
render('assets/icons/icon-512.png', 512, rounded);
render('assets/icons/maskable-512.png', 512, maskable);
render('assets/icons/favicon.png', 64, tab);

// iOS also looks for exactly this address by itself, without reading the page.
render('apple-touch-icon.png', 180, square);
