import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

test('production output includes frontend bundles, SEO and referral image assets', () => {
  const html = readFileSync('dist/index.html', 'utf8');
  assert.match(html, /<title>NHRS – National Health Referral System<\/title>/);
  const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"\s]+\.(?:js|css|png))"/g)].map(match => match[1]);
  assert.ok(assets.some(asset => asset.endsWith('.js')));
  assert.ok(assets.some(asset => asset.endsWith('.css')));
  for (const asset of assets) assert.ok(existsSync(join('dist', asset)), `missing ${asset}`);
  for (const file of ['robots.txt', 'sitemap.xml', 'src/assets/images/hero_clinical_hub_1797575047514.jpg']) {
    assert.ok(existsSync(join('dist', file)), `missing ${file}`);
  }
  assert.match(readFileSync('dist/robots.txt', 'utf8'), /Disallow: \/api\//);
  assert.match(readFileSync('dist/sitemap.xml', 'utf8'), /https:\/\/nhfr\.vercel\.app\/workflow/);
});

test('Vercel deployment keeps API routing, bundled migrations and SPA refreshes', () => {
  const config = JSON.parse(readFileSync('vercel.json', 'utf8'));
  assert.equal(config.outputDirectory, 'dist');
  assert.equal(config.buildCommand, 'npm run build');
  assert.equal(config.rewrites[0].source, '/api/(.*)');
  assert.equal(config.rewrites[0].destination, '/api/index');
  assert.equal(config.rewrites[1].destination, '/index.html');
  assert.match(config.rewrites[1].source, /robots/);
  assert.match(config.rewrites[1].source, /sitemap/);
  assert.match(config.functions['api/index.ts'].includeFiles, /supabase\/migrations/);
  assert.match(config.functions['api/index.ts'].includeFiles, /supabase-ca\.crt/);
  assert.ok(existsSync('api/index.ts'));
});
