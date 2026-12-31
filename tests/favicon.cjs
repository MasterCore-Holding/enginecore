const assert = require('node:assert/strict');
const fs = require('node:fs');

const antigos = [
  'logo-enginecore.png', 'logo-enginecore-112.png', 'logo-enginecore-112.webp',
  'og-enginecore.png', 'og/agencia-de-growth-marketing.png',
  'og/agencia-de-trafego-pago.png', 'og/automacao-de-marketing.png',
  'og/automacao-whatsapp-crm.png', 'og/criacao-de-landing-page.png',
];
for (const arquivo of antigos) assert.ok(!fs.existsSync(arquivo), arquivo);

const ico = fs.readFileSync('favicon.ico');
assert.equal(ico.readUInt32LE(0), 65536); // reservado = 0, tipo = 1
const tamanhos = [];
for (let i = 0; i < ico.readUInt16LE(4); i++) {
  const pos = 6 + 16 * i;
  assert.equal(ico[pos], ico[pos + 1]);
  assert.ok(ico.readUInt32LE(pos + 8) > 0);
  assert.ok(ico.readUInt32LE(pos + 12) + ico.readUInt32LE(pos + 8) <= ico.length);
  tamanhos.push(ico[pos]);
}
assert.deepEqual(tamanhos.sort((a, b) => a - b), [16, 32, 48]);

const pngs = [16, 32, 48, 512];
for (const n of pngs) {
  const png = fs.readFileSync(`favicon-${n}.png`);
  assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a');
  assert.equal(png.readUInt32BE(16), n);
  assert.equal(png.readUInt32BE(20), n);
}

const paginas = fs.globSync('**/*.html', {exclude: ['node_modules/**']});
assert.ok(paginas.includes('index.html') && paginas.includes('qualificacao/index.html'));
for (const pagina of paginas) {
  const html = fs.readFileSync(pagina, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  for (const antigo of antigos) assert.ok(!html.includes(antigo), pagina + ' ' + antigo);
  const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1];
  assert.ok(head, pagina);
  const icones = (head.match(/<link\b[^>]*>/gi) || []).filter(tag => tag.includes('rel="icon"'));
  function verificar(href, ...atributos) {
    const tags = icones.filter(tag => tag.includes(`href="${href}"`));
    assert.equal(tags.length, 1, pagina + ' ' + href);
    for (const atributo of atributos) assert.ok(tags[0].includes(atributo), pagina + ' ' + href);
  }
  verificar('/assets/enginecore-simbolo.svg');
  verificar('/favicon.ico', 'sizes="48x48"');
  for (const n of pngs) verificar(`/favicon-${n}.png`, 'type="image/png"', `sizes="${n}x${n}"`);
  if (pagina === 'qualificacao/index.html') {
    assert.match(head, /<meta property="og:image" content="https:\/\/enginecore\.app\/assets\/enginecore-campanha\.jpg"/);
  }
}
console.log(paginas.length, 'páginas OK · ícones, imagem social e remoção dos ativos antigos');
