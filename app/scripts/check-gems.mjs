// O6b: re-check the gem data against the rule registry. No network: reads data/game/gems.json (and gems.prev.json if there),
// data/gems/gem-rules.json and data/gems/verified.json, prints a report and writes data/game/gems-report.json.
// Exit 1 only when gems.json is missing, the rules file is broken or a rule stat id vanished. Run from app: node scripts/check-gems.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { diffGems, parseGemData } from '../src/gemDataLib.ts';
import { checkGemRules, coverage, ledgerState, parseVerified, rulesFor, vanishedStats } from '../src/gemRulesLib.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const game = join(root, 'data', 'game');
const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');
const gems = parseGemData(read(join(game, 'gems.json')));
if (!gems) {
  console.error('check-gems: data/game/gems.json is missing or broken; run node scripts/fetch-game-data.mjs first');
  process.exit(1);
}
const rulesRaw = JSON.parse(read(join(root, 'data', 'gems', 'gem-rules.json')) || 'null');
const errors = checkGemRules(rulesRaw);
for (const e of errors) console.error('check-gems: gem-rules.json: ' + e);
const rules = errors.length ? [] : rulesFor(rulesRaw, gems.dataPatch);
const cov = coverage(gems, rules);
const skillRaw = JSON.parse(read(join(game, 'gem-skills.json')) || '{"skills":[]}');
const skillStats = (skillRaw.skills ?? []).flatMap((s) => s.sets.flatMap((x) => [...x.stats.map((y) => y.stat), ...x.flags]));
const partStats = (gems.partSupports ?? []).flatMap((p) => p.stats.map((y) => y.stat));
const vanished = errors.length ? [] : vanishedStats(gems, rules, [...skillStats, ...partStats]);
const verified = parseVerified(JSON.parse(read(join(root, 'data', 'gems', 'verified.json')) || 'null')) ?? [];
const ledger = verified.map((e) => ({ gem: e.gem, state: ledgerState(e, gems) }));
const prev = parseGemData(read(join(game, 'gems.prev.json')));
const diff = prev ? diffGems(prev, gems) : null;
const n = (s) => ledger.filter((l) => l.state === s).length;
console.log('check-gems: data patch ' + (gems.dataPatch ?? 'unknown') + ', ' + gems.counts.supports + ' supports, ' + rules.length + ' rules for this patch');
console.log('check-gems: supports counted ' + cov.counted.length + ', partly ' + cov.partial.length + ', not counted ' + cov.none.length + ', no damage stats ' + cov.noDamage.length);
console.log('check-gems: top stats not counted yet: ' + cov.unknown.slice(0, 8).map((u) => u.stat + ' (' + u.supports + ')').join(', '));
console.log('check-gems: gem check ledger: ' + n('checked') + ' checked, ' + n('changed') + ' changed since checked, ' + n('gone') + ' gone');
console.log(diff ? 'check-gems: since gems.prev.json: ' + diff.added.length + ' added, ' + diff.removed.length + ' removed, ' + diff.changed.length + ' changed' + (diff.changed.length ? ' (' + diff.changed.slice(0, 10).join(', ') + ')' : '') : 'check-gems: no gems.prev.json, nothing to compare');
if (vanished.length) console.error('check-gems: rule stat ids no support uses any more: ' + vanished.join(', '));
writeFileSync(join(game, 'gems-report.json'), JSON.stringify({ schema: 1, dataPatch: gems.dataPatch, fingerprint: gems.fingerprint, ruleErrors: errors, vanished, coverage: cov, ledger, diff }));
if (errors.length || vanished.length) process.exit(1);
console.log('check-gems: OK');
