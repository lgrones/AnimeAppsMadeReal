// Fills the local emulator with sample messages. Usage: node scripts/seed.mjs [count]
const count = Number(process.argv[2] ?? 12);

const TEXTS = [
    ['inugami', '風', 'あんたも登録しておいてね。今日みたいに連絡の行き違いが無いよ'],
    ['kodama', '樹', 'これから仲良くしてくださいね。よろしくお願いします。'],
    ['aobozu', '東郷', '次こそはぼた餅食べてくださいね。有無は言わせない。'],
    ['gyuki', '友奈', 'ハッピーバースデー夏凛ちゃん！学校のことや部活のことでわからないことがあったらなんでも聞いてね。'],
    ['yoshiteru', 'Karin', 'Roger that.'],
    ['kodama', 'Guest', "I pray that this'll get better and actually get more accurate because I really love the anime and the design is really cool! ヾ(≧▽≦*)o I BELIEVE IN YOU!"],
];

const messages = Object.fromEntries(
    Array.from({ length: count }, (_, i) => {
        const [fairy, name, text] = TEXTS[i % TEXTS.length];

        return [`-A${String(i).padStart(6, '0')}`, { uid: 'before-2027', fairy, name, text, ts: Date.now() - (count - i) * 3_600_000 }];
    }),
);

await fetch('http://127.0.0.1:9000/messages.json?ns=demo-aniapps-default-rtdb', {
    method: 'PUT',
    headers: { Authorization: 'Bearer owner' },
    body: JSON.stringify(messages),
});

console.log(`Seeded ${count} messages.`);
