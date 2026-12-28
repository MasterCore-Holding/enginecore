// Executar na raiz com Playwright. Todas as requisições são interceptadas.
const assert = require('node:assert/strict');
const { existsSync } = require('node:fs');
const { chromium } = require('playwright');

const site = 'https://teste.invalid';
const ctas = ['projeto_pontual', 'projeto_pontual', 'pacote_simples', 'pacote_medio',
  'pacote_top', 'avaliar_opcoes', 'projeto_pontual', 'parceria'];
const externa = {
  utm_source: 'teste', utm_medium: 'cpc', utm_campaign: 'campanha A&B',
  utm_content: 'peça 1', utm_term: 'a+b', gclid: 'g-teste', fbclid: 'f-teste'
};

async function testar() {
  const browser = await chromium.launch({
    executablePath: existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined
  });
  try {
    const page = await browser.newPage();
    const arquivos = new Map([['/', 'index.html'], ['/assets/home.js', 'assets/home.js'],
      ['/qualificacao/', 'qualificacao/index.html']]);
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      const path = url.origin === site && arquivos.get(url.pathname);
      return path ? route.fulfill({ path }) : route.abort();
    });

    async function verificarLinks(origem) {
      const links = await page.locator('a[href*="/qualificacao/"]').evaluateAll(as => as.map(a => a.href));
      assert.equal(links.length, 8);
      links.forEach((href, i) => {
        const cta = ctas[i];
        const esperado = origem ? { ...origem, cta } :
          { utm_source: 'site', utm_medium: 'landing', utm_campaign: cta };
        if (origem && cta.startsWith('pacote_')) esperado.modelo = cta;
        assert.deepEqual(Object.fromEntries(new URL(href).searchParams), esperado);
      });
      return links;
    }

    async function verificarModelo(href, modelo) {
      await page.goto(href);
      assert.equal(await page.locator('#containerModel .selected').getAttribute('data-key', { timeout: 2000 }), modelo);
      return page.evaluate(() => JSON.parse(localStorage.getItem('ec_discovery_utm')));
    }

    await page.goto(site);
    const limpos = await verificarLinks();
    await verificarModelo(limpos[2], 'pacote_simples');

    await page.goto(site + '/?' + new URLSearchParams(externa) + '&ignorar=x');
    const links = await verificarLinks(externa);
    for (const i of [2, 3, 4, 5]) {
      assert.deepEqual(await verificarModelo(links[i], ctas[i]), externa);
    }
    await page.goto(site);
    await page.reload();
    await verificarLinks(externa);

    await page.goto(site + '/?gclid=novo');
    const parciais = await verificarLinks({ gclid: 'novo' });
    const salvo = await verificarModelo(parciais[4], 'pacote_top');
    assert.equal(salvo.gclid, 'novo');
    assert.equal(salvo.utm_campaign, '');
    console.log('PASS: fallback, 8 CTAs, modelos, sessão e gclid isolado');
  } finally {
    await browser.close();
  }
}

testar().catch(error => { console.error(error); process.exitCode = 1; });
