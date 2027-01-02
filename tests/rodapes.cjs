const assert = require('node:assert/strict');
const { globSync, readFileSync } = require('node:fs');

const profiles = [
  ['Instagram', 'https://www.instagram.com/enginecore.app/'],
  ['Threads', 'https://www.threads.com/@enginecore.app'],
  ['TikTok', 'https://www.tiktok.com/@enginecore.app'],
  ['Facebook', 'https://www.facebook.com/1360476120484652'],
  ['YouTube', 'https://www.youtube.com/channel/UC2aS-F-GQy7kqOfLIVwY7RQ'],
  ['X', 'https://x.com/EngineCore_app'],
];

const visibleText = html => html.replace(/<[^>]+>/g, '').trim();
const copyright = '© 2027 EngineCore · Grupo MasterCore';
const socialPages = ['index.html', 'qualificacao/index.html'];
for (const file of globSync('**/*.html', { exclude: ['node_modules/**'] })) {
  const html = readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  if (!socialPages.includes(file) && !/<footer\b/i.test(html)) continue;
  const footer = html.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/i)?.[0];
  assert.ok(footer, file);
  const notices = [...footer.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
    .map(match => visibleText(match[1])).filter(text => text.includes('©'));
  assert.deepEqual(notices, [copyright], file);
  assert.doesNotMatch(visibleText(footer), /©\s*2026|Holding\s+Societária/i, file);
  console.log(file, 'OK · copyright');

  if (!socialPages.includes(file)) continue;
  assert.doesNotMatch(html, /luciobneto/i, file);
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
    const nav = footer.match(/<nav aria-label="Rodapé">([\s\S]*?)<\/nav>/)?.[1];
    assert.ok(nav, file);
    assert.ok(footer.includes('<a href="mailto:contato@enginecore.app">contato@enginecore.app</a>'), file);
    assert.doesNotMatch(visibleText(nav), /instagram/i);
  } else {
    assert.doesNotMatch(visibleText(footer).replace(copyright, ''), /enginecore\.app\/qualificacao|@enginecore\.app|·/i);
  }
  console.log(file, 'OK · logo e seis redes oficiais');
}
