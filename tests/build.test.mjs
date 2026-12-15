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

// Every page carries the Cloudflare Web Analytics beacon, and the CSP lets it load and report.
{
  for (const slug of slugs) {
    const html = readFileSync(`${slug}.html`, 'utf8');
    assert.ok(html.includes('https://static.cloudflareinsights.com/beacon.min.js'),
      `${slug}.html is missing the Cloudflare Web Analytics beacon`);
  }
  const csp = readFileSync('_headers', 'utf8').split('\n').find((l) => l.includes('Content-Security-Policy'));
  assert.match(csp, /script-src[^;]*https:\/\/static\.cloudflareinsights\.com/, 'CSP script-src must allow the beacon');
  assert.match(csp, /connect-src[^;]*https:\/\/cloudflareinsights\.com/, 'CSP connect-src must allow beacon reports');
}

console.log('build.test.mjs: all checks passed');

// iOS Safari killed holders.html ("A problem repeatedly occurred"): ~400 holder cards, each with
// two backface-visibility:hidden faces inside a perspective/preserve-3d context, forced hundreds of
// GPU layers. The 3D flip and tilt must exist only on devices with a real hover pointer.
{
  const strip = (css) => css.replace(/@media[^{]*\(hover:\s*hover\)[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
  const pages = strip(readFileSync('css/pages.css', 'utf8'));
  const base = strip(readFileSync('css/base.css', 'utf8'));
  for (const prop of ['backface-visibility', 'perspective:', 'preserve-3d']) {
    assert.ok(![...pages.matchAll(/\.hcard[^{}]*\{([^}]*)\}/g)].some((m) => m[1].includes(prop)),
      `.hcard rules use ${prop} outside a (hover:hover) media query`);
  }
  assert.ok(![...base.matchAll(/\.tilt[^{}]*\{([^}]*)\}/g)].some((m) => m[1].includes('preserve-3d')),
    '.tilt uses preserve-3d outside a (hover:hover) media query');
  assert.ok(/\.hcard\{[^}]*content-visibility:\s*auto/.test(pages), '.hcard should skip rendering off-screen cards');
  assert.ok(readFileSync('js/main.js', 'utf8').includes("matchMedia('(hover: hover)"), 'initTilt must be skipped on touch devices');
}
