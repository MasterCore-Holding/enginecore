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

    async function visitar(params) {
      await page.goto(site + '/qualificacao/?' + new URLSearchParams(params));
      return page.evaluate(() => JSON.parse(localStorage.getItem('ec_discovery_utm')));
    }

    async function conferirEnvios(esperado, ref) {
      for (const status of ['parcial', 'completo']) {
        const payload = await page.evaluate(async status => {
          let corpo;
          window.fetch = async (_, options) => {
            corpo = JSON.parse(options.body);
            return Response.json({ ok: true, state: 'confirmed', receipt_id: 'teste' });
          };
          state.contact.lgpd = true;
          const botao = document.querySelector(status === 'parcial' ? '#btnNext1' : '#btnFinish');
          await sendLeadToBackend(status, botao, { modelTitle: 'Teste', readinessLevel: 'A' });
          return corpo;
        }, status);
        assert.equal(payload.status, status);
        assert.equal(payload.origem, 'EngineCore');
        assert.equal(payload.lgpd, true);
        assert.equal(payload.ref_code, ref);
        assert.equal(payload.utm_source, esperado.utm_source || 'enginecore');
        assert.equal(payload.utm_medium, esperado.utm_medium || 'social');
        assert.equal(payload.utm_campaign, esperado.utm_campaign || 'lancamento_enginecore');
        for (const campo of ['utm_content', 'utm_term']) {
          assert.equal(Object.hasOwn(payload, campo), Boolean(esperado[campo]), campo);
          if (esperado[campo]) assert.equal(payload[campo], esperado[campo]);
        }
      }
    }

    await page.evaluate(() => localStorage.clear());
    assert.equal(await visitar({}), null);
    await conferirEnvios({});
    await visitar({ utm_content: 'arte', ref: 'teste1' });
    await conferirEnvios({ utm_content: 'arte' }, 'teste1');
    await visitar({ ...externa, ref_code: 'teste2' });
    await conferirEnvios(externa, 'teste2');

    const retorno = { ...externa };
    for (const campo of ['utm_content', 'utm_medium', 'utm_term']) {
      retorno[campo] = 'novo-' + campo;
      assert.deepEqual(await visitar({ [campo]: retorno[campo] }), retorno);
    }
    assert.deepEqual(await visitar({ utm_source: externa.utm_source, utm_term: '' }), retorno);
    await conferirEnvios(retorno, 'teste2');

    const vazia = Object.fromEntries(Object.keys(externa).map(campo => [campo, '']));
    const completa = { utm_source: externa.utm_source, utm_medium: 'email', utm_campaign: externa.utm_campaign };
    assert.deepEqual(await visitar(completa), { ...vazia, ...completa });
    for (const campo of ['gclid', 'fbclid', 'utm_source', 'utm_campaign']) {
      await visitar(externa);
      assert.deepEqual(await visitar({ [campo]: 'novo' }), { ...vazia, [campo]: 'novo' });
    }
    await page.evaluate(() => localStorage.setItem('ec_discovery_utm', '{'));
    assert.deepEqual(await visitar({ utm_term: 'teste' }), { ...vazia, utm_term: 'teste' });
    await conferirEnvios({ utm_term: 'teste' }, 'teste2');
    console.log('PASS: parcial e completo, defaults, referências, retorno, nova origem e JSON inválido');
  } finally {
    await browser.close();
  }
}

testar().catch(error => { console.error(error); process.exitCode = 1; });
