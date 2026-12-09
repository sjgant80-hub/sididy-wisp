// ripple-run.mjs — run a ripple across real GitHub repos: the impure half of ripple.mjs. Not pure.
//
//   node ripple-run.mjs --plan plan.json --change change.mjs [--dry] [--ledger out.jsonl]
//
// plan.json   { "owner": "...", "work": "<empty folder for clones>", "message": "<commit message>",
//               "identity": { "name": "...", "email": "..." },
//               "targets": [{ "name": "...", "test": "<the repo's own CI commands, with its arguments, or ''>",
//                             "local": "<a local working copy to fast-forward afterwards, or ''>",
//                             "skip": [paths never touched], "siblings": [repos its CI clones next to it],
//                             "full": <true when a check reads git history> }] }
// Build each target's gate FROM its CI workflow (siblings, arguments, history). A generated file is a source edit plus
// the repo's own build, never a hand edit: the first run's eight holds were all one of these.
// change.mjs  exports apply(dir) → { files: [changed paths], skipped: [...] }, present(text) → boolean, and
//             MARK (the phrase the wisp's checker looks for in README.md after the push).
//
// At each repo (in the ripple's golden order, one at a time): clone → apply the change → the repo's own
// tests on the edited tree → commit the changed files by name → push → check on GitHub that NOTICE exists
// and README.md carries the phrase (kar-wisp's checker, read through `gh api`) → fast-forward the local
// copy if it is clean. A repo that fails any step is held, named, and not pushed; the walk goes on.
// --dry stops before the commit: it clones, applies and tests, and pushes nothing.
import { readFileSync, writeFileSync, existsSync, appendFileSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, resolve, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Ripple } from './ripple.mjs';

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const dry = process.argv.includes('--dry');
const plan = JSON.parse(readFileSync(arg('--plan'), 'utf8'));
const change = await import(pathToFileURL(resolve(arg('--change'))).href);
const ledger = arg('--ledger') || null;
const { verifyWisp } = await import(pathToFileURL(resolve(plan.verifier)).href);
const work = resolve(plan.work);
mkdirSync(work, { recursive: true });
const say = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const run = (cmd, args, cwd, timeout = 120000) => spawnSync(cmd, args, { cwd, encoding: 'utf8', timeout, shell: false });
const git = (cwd, ...a) => run('git', a, cwd);

// GitHub's API through gh, so private repos read the same way public ones do; the key never leaves gh
const ghFetch = async (url) => {
  const path = String(url).replace('https://api.github.com/', '');
  const r = spawnSync('gh', ['api', decodeURIComponent(path)], { encoding: 'utf8', timeout: 60000 });
  return { ok: r.status === 0, status: r.status === 0 ? 200 : 404, json: async () => JSON.parse(r.stdout || 'null') };
};

const byName = Object.fromEntries((plan.targets || []).map((t) => [t.name, t]));
const fold = async (name) => {
  const t = byName[name] || {}, dir = join(work, name), applies = [], lit = [];
  say('▸', name);
  // the estate's own order before any build: a plan stamp for this in-place update, or no fold at all
  if (plan.preflight) {
    const pf = spawnSync(process.execPath, [plan.preflight, '--plan', '--estate-checked', '--update', name], { encoding: 'utf8', timeout: 180000 });
    if (!/ORDERS: GO/.test(pf.stdout || '')) return { applies, lit, why: 'preflight did not say GO: ' + ((pf.stdout || '') + (pf.stderr || '')).trim().split('\n').slice(-2).join(' | ').slice(0, 240) };
  }
  if (!existsSync(join(dir, '.git'))) {
    // the clone must hold exactly the bytes GitHub's runner sees: no line-end rewriting (byte-pinned files), and full
    // history when a check reads it (t.full); the siblings its CI clones next to it come along (t.siblings)
    const depth = t.full ? [] : ['--depth', '1'];
    const c = git(work, '-c', 'core.autocrlf=false', 'clone', '-q', ...depth, `https://github.com/${plan.owner}/${name}.git`, name);
    if (c.status !== 0) return { applies, lit, why: 'clone failed: ' + (c.stderr || '').trim().slice(0, 200) };
    git(dir, 'config', 'core.autocrlf', 'false');
    for (const s of Array.isArray(t.siblings) ? t.siblings : []) if (!existsSync(join(work, s))) git(work, '-c', 'core.autocrlf=false', 'clone', '-q', '--depth', '1', `https://github.com/${plan.owner}/${s}.git`, s);
  }
  const { files, skipped } = change.apply(dir, t);
  // staged before the gate, so a gate that rebuilds a page and runs `git diff --exit-code` sees any drift
  if (files.length) git(dir, 'add', '--', ...files);
  const has = (f) => existsSync(join(dir, f));
  const holds = (f) => has(f) && change.present(readFileSync(join(dir, f), 'utf8'));
  if (has('llms.txt')) applies.push('llms');
  const pages = files.filter((f) => /\.html?$/i.test(f)).concat(skipped.filter((s) => /\.html?: already credited$/.test(s)).map((s) => s.split(':')[0]));
  if (pages.length) applies.push('page');
  if (holds('README.md')) lit.push('readme');
  if (holds('NOTICE')) lit.push('notice');
  if (holds('llms.txt')) lit.push('llms');
  if (pages.length && pages.every((p) => holds(p))) lit.push('page');
  // the gate at the seam: the repo's own tests, on the edited tree
  if (t.test) {
    const g = spawnSync(t.test, { cwd: dir, encoding: 'utf8', timeout: 900000, shell: true });
    if (g.status !== 0) return { applies, lit, why: `its own tests failed (${t.test}): ` + ((g.stdout || '') + (g.stderr || '')).trim().split('\n').slice(-3).join(' | ').slice(0, 300) };
  }
  lit.push('gate');
  if (dry) return { applies, lit, why: `dry run: ${files.length} file(s) would change: ${files.join(', ')}` };
  if (files.length) {
    const id = plan.identity || {};
    const m = git(dir, '-c', `user.name=${id.name}`, '-c', `user.email=${id.email}`, 'commit', '-q', '-m', plan.message);
    if (m.status !== 0) return { applies, lit, why: 'commit failed: ' + (m.stderr || m.stdout || '').trim().slice(0, 200) };
    let p = git(dir, 'push', '-q', 'origin', 'HEAD');
    if (p.status !== 0) {
      const u = git(dir, 'pull', '-q', '--rebase', '--depth', '50', 'origin', 'HEAD');
      p = u.status === 0 ? git(dir, 'push', '-q', 'origin', 'HEAD') : u;
    }
    if (p.status !== 0) return { applies, lit, why: 'push failed: ' + (p.stderr || '').trim().slice(0, 200) };
  }
  lit.push('landed');
  const commit = git(dir, 'rev-parse', 'HEAD').stdout.trim();
  // the wisp's checker, against GitHub itself: NOTICE exists, README.md exists and carries the phrase
  const v = await verifyWisp({ owner: plan.owner, repo: name, claimedFile: 'NOTICE', claimedGateCompanion: 'README.md', claimedCrossRefFile: 'README.md', claimedCrossRefPhrase: change.MARK }, ghFetch);
  if (v.ok && v.decision === 'PASS') lit.push('verified');
  // a local working copy is fast-forwarded only when git can do it without touching anything uncommitted
  let local = '';
  if (t.local && existsSync(join(t.local, '.git'))) { const f = git(t.local, 'pull', '-q', '--ff-only'); local = f.status === 0 ? ' · local copy fast-forwarded' : ' · local copy NOT fast-forwarded: ' + (f.stderr || '').trim().slice(0, 120); }
  return { applies, lit, commit, why: (files.length ? `${files.length} file(s): ${files.join(', ')}` : 'already credited, nothing to push') + (v.ok ? ` · checker ${v.score}` : ` · checker: ${v.why}`) + local };
};

// the REMEMBER organ: a real fall-remember when the plan names one, saved to one file at the end
let memory = null;
if (plan.remember && plan.rememberOut) { const { FallRemember } = await import(pathToFileURL(resolve(plan.remember)).href); memory = new FallRemember(); }
const r = new Ripple({ nodes: (plan.targets || []).map((t) => t.name), change: plan.change || 'ripple', memory });
say(`ripple "${r.change}" over ${r.order.length} repos · golden order · alive: ${r.walk.alive}${dry ? ' · DRY RUN' : ''}`);
for (const name of r.order) {
  const rec = await r.visit(name, fold);
  say(rec.valid ? '  ✓ landed' : '  ✗ held', name, rec.missing.length ? 'missing ' + rec.missing.join(',') : '', '·', rec.why);
  if (ledger) { mkdirSync(dirname(resolve(ledger)), { recursive: true }); appendFileSync(ledger, JSON.stringify({ at: new Date().toISOString(), ...rec }) + '\n'); }
}
const rep = r.report();
// every ripple leaves one exact fold stamp in LIGHT, in the stamp file the night's builder also writes (plan.stamps, plan.lightStore = path to light-store.mjs;
// the vault kernel is beside it). Never blocks the ripple: a stamp that cannot be made is one line.
if (plan.stamps && plan.lightStore && !dry) {
  try {
    const { stampRipple } = await import('./ripple-stamp.mjs');
    const store = await import(pathToFileURL(resolve(plan.lightStore)).href);
    const light = await import(pathToFileURL(resolve(dirname(resolve(plan.lightStore)), 'vault.mjs')).href);
    const st = stampRipple({ change: r.change, records: r.records, light, append: store.appendLines, file: resolve(plan.stamps) });
    say(st.ok ? `fold stamp: ${st.n} fold(s), ${st.exact ? 'exact through LIGHT' : 'NOT EXACT through LIGHT'}` : 'fold stamp not made: ' + st.why);
  } catch (e) { say('fold stamp skipped: ' + String(e && e.message || e).slice(0, 80)); }
}
if (memory) { mkdirSync(dirname(resolve(plan.rememberOut)), { recursive: true }); writeFileSync(plan.rememberOut, JSON.stringify(memory.toJSON())); say(`remembered ${memory.size} landing(s) in fall-remember → ${plan.rememberOut}`); }
say(`done: ${rep.landed.length} landed · ${rep.held.length} held · one live edge at a time (max ${rep.maxActiveEdge}, resting ${rep.restingActive})`);
if (rep.held.length) say('held:', rep.held.join(', '));
