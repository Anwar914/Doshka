// Fetches the sources of the other platforms (public repositories) at the commits pinned in platforms.json.
// `npm run platforms` moves the pins to the newest version of each platform.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = fileURLToPath(new URL('..', import.meta.url));
const PINS = join(APP, 'platforms.json'), DIR = join(APP, '.platforms');
const git = (dir, ...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();

export function fetchPlatforms(update = false) {
  const pins = JSON.parse(readFileSync(PINS, 'utf8'));
  for (const [id, p] of Object.entries(pins)) {
    const dir = join(DIR, id), url = `https://github.com/${p.repo}`;
    if (update) p.commit = git(APP, 'ls-remote', url, 'HEAD').split(/\s/)[0];
    if (!existsSync(join(dir, '.git'))) { mkdirSync(dir, { recursive: true }); git(dir, 'init', '-q'); }
    let have = ''; try { have = execFileSync('git', ['-C', dir, 'rev-parse', '-q', '--verify', 'HEAD'], { encoding: 'utf8', stdio: 'pipe' }).trim(); } catch { /* first run */ }
    if (have !== p.commit) { git(dir, 'fetch', '-q', '--depth', '1', url, p.commit); git(dir, 'checkout', '-q', '-f', p.commit); console.log(`${id} ${p.commit.slice(0, 7)}`); }
  }
  if (update) writeFileSync(PINS, JSON.stringify(pins, null, 2) + '\n');
  return DIR;
}
if (process.argv.includes('--update')) fetchPlatforms(true);
