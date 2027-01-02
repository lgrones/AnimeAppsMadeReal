// Fills the local emulator with sample messages, in the public chat and among the ideas. Usage: node scripts/seed.mjs [count]
const count = Number(process.argv[2] ?? 12);

const TEXTS = [
    ['inugami', '風', 'あんたも登録しておいてね。今日みたいに連絡の行き違いが無いよ'],
    ['kodama', '樹', 'これから仲良くしてくださいね。よろしくお願いします。'],
    ['aobozu', '東郷', '次こそはぼた餅食べてくださいね。有無は言わせない。'],
    ['gyuki', '友奈', 'ハッピーバースデー夏凛ちゃん！学校のことや部活のことでわからないことがあったらなんでも聞いてね。'],
    ['yoshiteru', 'Karin', 'Roger that.'],
    ['kodama', 'Guest', "I pray that this'll get better and actually get more accurate because I really love the anime and the design is really cool! ヾ(≧▽≦*)o I BELIEVE IN YOU!"],
];

const IDEAS = [
    ['gyuki', '友奈', 'The stars could twinkle!'],
    ['inugami', '風', 'うどんのスタンプが欲しい'],
    ['yoshiteru', 'Karin', 'On my phone, the longest messages are hard to read while I walk. Maybe they could also be shown as a plain text somewhere?'],
];

const samplesOf = texts =>
    Object.fromEntries(
        Array.from({ length: count }, (_, i) => {
            const [fairy, name, text] = texts[i % texts.length];

            return [`-A${String(i).padStart(6, '0')}`, { uid: 'before-2027', fairy, name, text, ts: Date.now() - (count - i) * 3_600_000 }];
        }),
    );

const put = async (path, value) => {
    const response = await fetch(`http://127.0.0.1:9000/${path}.json?ns=demo-aniapps-default-rtdb`, {
        method: 'PUT',
        headers: { Authorization: 'Bearer owner' },
        body: JSON.stringify(value),
    });

    if (!response.ok) throw new Error(`Could not write ${path}: ${response.status} ${await response.text()}`);
};

const switchTriggers = async action => {
    const response = await fetch(`http://127.0.0.1:4400/functions/${action}BackgroundTriggers`, { method: 'PUT' });
    if (!response.ok) throw new Error(`Could not ${action} the triggers: ${response.status} ${await response.text()}`);
};

// Otherwise every message starts a function that sends notifications. Dozens at once take many gigabytes of memory.
await switchTriggers('disable');

try {
    await put('messages', samplesOf(TEXTS));
    await put('ideas', samplesOf(IDEAS));
} finally {
    await switchTriggers('enable');
}

console.log(`Seeded ${count} messages and ${count} ideas.`);
