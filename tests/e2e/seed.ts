import { execFileSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';

/** The emulator accepts connections before it has loaded the functions, and answers 404 until then. */
const waitForFunctions = async () => {
    for (let attempt = 0; attempt < 60; attempt += 1) {
        const response = await fetch('http://127.0.0.1:5001/demo-aniapps/europe-west1/saveProfile', { method: 'POST' });
        if (response.status !== 404) return;

        await sleep(500);
    }

    throw new Error('The functions emulator did not load the functions. Is `pnpm emulators` running?');
};

export default async () => {
    execFileSync('node', ['scripts/seed.mjs', '70'], { stdio: 'inherit' });
    await waitForFunctions();
};
