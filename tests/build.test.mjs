import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

execSync('node build.js', { cwd: process.cwd() });

const slugs = ['index', 'records', 'holders', 'countries', 'categories', 'search', 'archive', 'about', 'admin'];
for (const slug of slugs) {
  assert.ok(existsSync(`${slug}.html`), `${slug}.html was not generated`);
  const html = readFileSync(`${slug}.html`, 'utf8');
  assert.ok(!html.includes('{{'), `${slug}.html has an unfilled {{...}} placeholder`);
  assert.ok(html.includes('<header id="siteHeader">'), `${slug}.html is missing the shared header`);
  assert.ok(html.includes('<footer>'), `${slug}.html is missing the shared footer`);
}

// The hero line on the home page must state the real number of countries, not a hand-typed one
// (it used to say 55 while the registry had 69).
{
  const sandbox = { window: {}, console };
  vm.createContext(sandbox);
  vm.runInContext(readFileSync('js/data.js', 'utf8'), sandbox);
  const countries = new Set(sandbox.window.IRWR_RECORDS.map((r) => r.country).filter(Boolean)).size;
  const home = readFileSync('index.html', 'utf8');
  assert.ok(home.includes(`record holders across ${countries} countries`),
    `index.html hero must say "across ${countries} countries"`);
}

console.log('build.test.mjs: all checks passed');
