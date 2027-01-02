const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

const profiles = [
  ['Instagram', 'https://www.instagram.com/enginecore.app/'],
  ['Threads', 'https://www.threads.com/@enginecore.app'],
  ['TikTok', 'https://www.tiktok.com/@enginecore.app'],
  ['Facebook', 'https://www.facebook.com/1360476120484652'],
  ['YouTube', 'https://www.youtube.com/channel/UC2aS-F-GQy7kqOfLIVwY7RQ'],
  ['X', 'https://x.com/EngineCore_app'],
];

const visibleText = html => html.replace(/<[^>]+>/g, '').trim();
for (const file of ['index.html', 'qualificacao/index.html']) {
  const html = readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  assert.doesNotMatch(html, /luciobneto/i, file);
  const footer = html.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/i)?.[0];
  assert.ok(footer, file);
  assert.match(footer, /<img [^>]*src="\/assets\/enginecore-logo\.svg"[^>]*>\s*(?:<\/a>|<\/div>)\s*<div class="footer-social"/);
  const strip = footer.match(/<div class="footer-social"[^>]*>([\s\S]*?)<\/div>/)[1];
  const links = [...strip.matchAll(/<a\s+([^>]+)>([\s\S]*?)<\/a>/g)];
  assert.equal(links.length, profiles.length, file);
  profiles.forEach(([name, url], i) => {
    const [, attrs, icon] = links[i];
    const label = file + ' · ' + name;
    assert.equal(attrs.match(/\bhref="([^"]+)"/)?.[1], url, label);
    assert.equal(attrs.match(/\baria-label="([^"]+)"/)?.[1], name + ' da EngineCore', label);
    assert.match(attrs, /\btarget="_blank"/, label);
    const rel = attrs.match(/\brel="([^"]+)"/)?.[1].split(/\s+/);
    assert.ok(rel?.includes('noopener') && rel.includes('noreferrer'), label);
    assert.match(icon, /<svg\b[^>]*>[\s\S]*?<path\b[\s\S]*?<\/svg>/, label);
    assert.equal(visibleText(icon), '', label);
  });
  if (file === 'index.html') {
    assert.match(visibleText(footer), /©\s+2027\b/, file);
    const nav = footer.match(/<nav aria-label="Rodapé">([\s\S]*?)<\/nav>/)?.[1];
    assert.ok(nav, file);
    assert.doesNotMatch(visibleText(nav), /instagram/i);
  } else {
    assert.doesNotMatch(visibleText(footer), /enginecore\.app\/qualificacao|@enginecore\.app|·/i);
  }
  console.log(file, 'OK · logo e seis redes oficiais');
}
