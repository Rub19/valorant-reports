// node test.mjs [chemin/vers/un.zip]
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
const src = readFileSync(new URL('site/index.html', import.meta.url), 'utf8').match(/<script>([\s\S]*)<\/script>/)[1];
const { parseRiot, label, TEXT } = new Function(src + ';return { parseRiot, label, TEXT }')();
const ab = b => new Uint8Array(b).buffer;

function zip(files) {
  const locals = [], central = []; let at = 0;
  Object.entries(files).forEach(([name, data], i) => {
    const method = i % 2 ? 0 : 8, raw = Buffer.from(JSON.stringify(data)), body = method ? deflateRawSync(raw) : raw;
    const l = Buffer.alloc(30); l.writeUInt32LE(0x04034b50); l.writeUInt16LE(name.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50); c.writeUInt16LE(method, 10); c.writeUInt16LE((46 << 9) | (12 << 5) | 27, 14);
    c.writeUInt32LE(body.length, 20); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(at, 42);
    locals.push(l, Buffer.from(name), body); central.push(c, Buffer.from(name)); at += 30 + name.length + body.length;
  });
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50); end.writeUInt16LE(Object.keys(files).length, 10); end.writeUInt32LE(at, 16);
  return ab(Buffer.concat([...locals, ...central, end]));
}

const r = await parseRiot(zip({
  'riotAccount/account_info.json': { game_name: 'Test', tagline: 'EUW', email: 'secret@example.com', username: 'secret' },
  'valorant/valorant_grouped_reports.json': { reports_received: { AFK: 2, CHEATING: 5 }, reports_made: {} },
  'penalties/penalty_history.json': [{ scope: 'VALORANT' }, { scope: 'LEAGUE_OF_LEGENDS' }, { scope: 'ACCOUNT' }],
}));
assert.deepEqual(r.received, [['CHEATING', 5], ['AFK', 2]]);
assert.deepEqual(r.made, []);
assert.equal(r.id, 'Test#EUW');
assert.equal(r.date, '2026-12-27');
assert(!JSON.stringify(r).includes('secret'));
assert.deepEqual(r.penalties.map(p => p.scope), ['VALORANT', 'ACCOUNT']);
assert.equal(label('NEW_THING', 'en'), 'New thing');
await assert.rejects(parseRiot(zip({ 'a.json': {} })), /errNoData/);
await assert.rejects(parseRiot(ab(Buffer.from('pas un zip du tout, vraiment pas'))), /errNotZip/);
assert.deepEqual(Object.keys(TEXT.fr).sort(), Object.keys(TEXT.en).sort());
if (process.argv[2]) console.log(await parseRiot(ab(readFileSync(process.argv[2]))));
console.log('ok');
