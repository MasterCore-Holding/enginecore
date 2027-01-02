// Executar na raiz com Playwright e axe-core disponíveis. Todo o tráfego é interceptado.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const read = file => fs.readFileSync(file, 'utf8');
const site = 'https://enginecore.app';
const worker = 'https://mastercore-qualificacao-webhook.mastercore-group.workers.dev';
const confirmed = {ok: true, state: 'confirmed', receipt_id: '12345'};
const routes = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => new URL(m[1]));
const oldIds = ['hero', 'capacidades', 'processo', 'dashboard', 'modelos', 'diferenciais', 'primeiro-cliente', 'ecossistema'];
const types = {txt: 'text/plain; charset=utf-8', html:'text/html; charset=utf-8', css:'text/css', js:'text/javascript', woff2:'font/woff2',
  webp:'image/webp', svg:'image/svg+xml', jpg:'image/jpeg', png:'image/png', vtt:'text/vtt', mp4:'video/mp4'};

async function local(browser, options) {
  const context = await browser.newContext({locale: 'pt-BR', serviceWorkers: 'block', ...options});
  const posts = [], errors = [], media = [];
  await context.route('**/*', route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.href === worker + '/' && ['OPTIONS', 'POST'].includes(req.method())) {
      if (req.method() === 'POST') posts.push(req.postDataJSON());
      return route.fulfill({json: confirmed, headers: {
        'access-control-allow-origin': site,
        'access-control-allow-headers': 'content-type',
        'access-control-allow-methods': 'POST, OPTIONS'
      }});
    }
    if (req.method() !== 'GET') errors.push('Envio inesperado para ' + url.origin);
    if (url.origin !== site || req.method() !== 'GET') return route.abort();
    const file = url.pathname.slice(1) + (url.pathname.endsWith('/') ? 'index.html' : '');
    const ext = path.extname(file).slice(1);
    if (!types[ext] || !fs.existsSync(file)) {
      errors.push('Recurso ausente ' + file);
      return route.abort();
    }
    const body = fs.readFileSync(file);
    if (ext === 'mp4') media.push(file);
    return route.fulfill({contentType: types[ext], body});
  });
  const page = await context.newPage();
  page.setDefaultTimeout(7500);
  page.on('pageerror', e => errors.push(e.message));
  return {page, posts, media, async close() {
    await context.close();
    assert.deepEqual(errors, []);
  }};
}

async function audit(page) {
  if (!await page.evaluate(() => !!window.axe)) {
    await page.addScriptTag({path: require.resolve('axe-core/axe.min.js')});
  }
  const issues = await page.evaluate(async () => {
    const results = await window.axe.run(document, {runOnly: {
      type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']
    }});
    return results.violations.map(v => [v.id, ...v.nodes.map(n => n.target.join(' '))]);
  });
  assert.deepEqual(issues, []);
}

async function home(browser, width, height) {
  const mobile = width <= 768;
  const run = await local(browser, {viewport: {width, height}, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce'});
  const {page} = run;
  const get = selector => page.locator(selector);
  await page.goto(site);
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await get('h1').count(), 1);
  assert.match(await get('h1').textContent(), /Você escolhe o que delegar\.\s*A EngineCore executa\./);
  assert.match(await get('#piloto-interno').innerText(), /PeptiCore faz parte do Grupo MasterCore/);
  assert.doesNotMatch(await get('main').textContent(), /Metricool|retenção|medição|próximo teste|engajamento|o que foi medido/i);
  assert.equal(await get('.services a').count(), 8);
  assert.equal(await get('#modelos dt a').count(), 3);
  assert.ok(await get('#campanha').isHidden());
  assert.match(await get('.position').innerText(), /autônoma.*operada por IA/);
  assert.ok((await get('.cta').first().boundingBox()).y < height);
  assert.ok((await get('.fan').boundingBox()).y < height);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
  assert.deepEqual(run.media, []);
  await audit(page);
  await page.keyboard.press('Tab');
  assert.equal(await get('.skip:focus-visible').count(), 1);
  await page.keyboard.press('Enter');
  assert.equal(new URL(page.url()).hash, '#hero');
  if (mobile) {
    await get('.menu').tap();
    assert.ok(await get('#navegacao').isVisible());
    await page.keyboard.press('Escape');
    assert.ok(await get('#navegacao').isHidden());
    assert.ok(await get('.menu:focus').count());
  }
  await get('.fan').focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('video').currentTime > 0);
  assert.ok(run.media.length);
  assert.ok(await get('dialog[open] button:focus').count());
  assert.ok(await get('video').evaluate(v => v.controls && !v.autoplay && Math.abs(v.duration - 11.7) < .1));
  await get('video').evaluate(v => { v.textTracks[0].mode = 'showing'; });
  await page.waitForFunction(() => document.querySelector('video').textTracks[0].cues?.length === 5);
  await audit(page);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.querySelector('video').paused);
  assert.ok(await get('.fan:focus').count());
  await get('.see').click();
  assert.equal(await get('#explorar').getAttribute('aria-expanded'), 'true');
  assert.ok(await get('#campanha').isVisible());
  assert.equal(new URL(page.url()).hash, '#campanha');
  const choose = get('[aria-controls="carrossel"]');
  if (mobile) await choose.tap();
  else {
    await choose.focus();
    await page.keyboard.press('Space');
  }
  assert.equal(await get('#video:visible').count(), 0);
  assert.equal(await get('#carrossel a:visible').count(), 1);
  assert.equal(await choose.getAttribute('aria-pressed'), 'true');
  const next = get('.pager button').last();
  await next.focus();
  for (let i = 0; i < 4; i++) {
    const visible = get('.slides img:visible');
    assert.equal(await visible.count(), 1);
    assert.equal(await visible.getAttribute('src'), '/assets/caixa-' + (i+1) + '.webp');
    await visible.evaluate(img => img.decode());
    if (mobile) await next.tap();
    else await page.keyboard.press('ArrowRight');
  }
  assert.match(await get('.pager').innerText(), /1 de 4/);
  await next.press('ArrowLeft');
  assert.match(await get('.pager').innerText(), /4 de 4/);
  await get('.footnote summary').click();
  await get('#modelos summary').click();
  await audit(page);
  await get('[aria-controls="video"]').click();
  assert.equal(await get('#video .destinations a:visible').count(), 4);
  await get('.voltar-pecas').click();
  assert.ok(await get('#campanha').isHidden());
  assert.equal(await get('#explorar:focus').count(), 1);
  await get('footer a[href="#campanha"]').click();
  await get('#campanha').waitFor({state: 'visible'});
  await page.goto(site + '/#carrossel');
  await get('#carrossel').waitFor({state: 'visible'});
  assert.deepEqual(run.posts, []);
  await run.close();
  console.log(width, 'OK · layout, movimento reduzido, foco, diálogo, mídia, 4 telas, navegação e axe');
}

async function journey(browser) {
  const run = await local(browser, {viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
  const {page, posts} = run;
  await page.goto(site + '/?utm_source=origem_teste&utm_medium=canal_teste&utm_campaign=campanha_teste&ref=simulado&ignorar=x');
  const links = await page.locator('a[href*="/qualificacao/"]').evaluateAll(els => els.map(a => a.href));
  for (const href of links) {
    const u = new URL(href);
    assert.equal(u.origin, site);
    assert.equal(u.searchParams.get('utm_source'), 'origem_teste');
    assert.equal(u.searchParams.get('utm_medium'), 'canal_teste');
    assert.equal(u.searchParams.get('utm_campaign'), 'campanha_teste');
    assert.equal(u.searchParams.get('ref'), 'simulado');
    assert.equal(u.searchParams.has('ignorar'), false);
  }
  await page.locator('.cta').first().tap();
  await page.waitForURL(site + '/qualificacao/**');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  await page.fill('#inputNome', 'Pessoa Fictícia');
  await page.fill('#inputEmpresa', 'Empresa de Teste');
  await page.fill('#inputEmail', 'jornada@example.invalid');
  await page.tap('#btnNext1');
  assert.ok(await page.locator('#inputLgpd:invalid').count());
  assert.equal(posts.length, 0);
  const popup = page.waitForEvent('popup');
  await page.tap('#lgpdInfo a[href="/privacidade/"]');
  const policy = await popup;
  await policy.waitForLoadState();
  assert.equal(policy.url(), site + '/privacidade/');
  assert.equal(await policy.locator('h1').innerText(), 'Política de Privacidade');
  await audit(policy);
  await policy.close();
  assert.equal(await page.isChecked('#inputLgpd'), false);
  const leads = () => page.evaluate(() => window.dataLayer
    .filter(entry => entry[1] === 'generate_lead').map(entry => [...entry]));
  await page.check('#inputLgpd');
  await page.tap('#btnNext1');
  for (let i = 2; i <= 4; i++) {
    await page.locator('#step' + i + ' .option-pill').first().tap();
    await page.tap('#btnNext' + i);
  }
  for (const id of ['Timeline', 'Budget']) await page.locator('#container' + id + ' .option-pill').first().tap();
  assert.deepEqual(await leads(), []);
  for (const [status, json] of [
    [200, {ok: true}],
    [200, {ok: true, state: 'confirmed'}],
    [200, {...confirmed, receipt_id: '  '}],
    [200, {...confirmed, state: 'unverified'}],
    [200, {...confirmed, ok: false}],
    [202, confirmed],
    [500, {ok: false}],
    [502, {ok: false, state: 'unverified'}],
    [503, {ok: false, state: 'unverified'}],
    ['rede'],
    ['timeout']
  ]) {
    await page.route(worker + '/', route => {
      if (route.request().method() !== 'POST') return route.fallback();
      if (status === 'rede') return route.abort();
      if (status === 'timeout') return; // Sem resposta até o AbortSignal cancelar o envio.
      return route.fulfill({status, json, headers: {'access-control-allow-origin': site}});
    });
    await page.tap('#btnFinish');
    await page.locator('#step5 .send-error:visible, #stepResult:visible').first().waitFor({timeout: 20000});
    assert.deepEqual(await leads(), [], JSON.stringify([status, json]));
    assert.ok(await page.isVisible('#step5 .send-error'));
    assert.ok(await page.isEnabled('#btnFinish'));
    assert.equal(await page.locator('#btnFinish span').textContent(), 'Tentar novamente');
    await page.unroute(worker + '/');
  }
  await page.evaluate(() => {
    document.querySelector('#btnFinish').click();
    document.querySelector('#btnFinish').click();
  });
  await page.locator('#stepResult').waitFor();
  assert.deepEqual(await leads(), [['event', 'generate_lead', {origem: 'enginecore-qualificacao'}]]);
  assert.deepEqual(posts.map(p => p.status), ['parcial', 'completo']);
  for (const p of posts) {
    assert.equal(p.email, 'jornada@example.invalid');
    assert.equal(p.origem, 'EngineCore');
    assert.equal(p.lgpd, true);
    assert.equal(p.ref_code, 'simulado');
    assert.equal(p.utm_source, 'origem_teste');
    assert.equal(p.utm_medium, 'canal_teste');
    assert.equal(p.utm_campaign, 'campanha_teste');
  }
  await page.goto(site + '/lander/?utm_source=teste&ref_code=simulado#etapa');
  await page.waitForURL(site + '/qualificacao/?utm_source=teste&ref_code=simulado#etapa');
  assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'), 'noindex, follow');
  await run.close();
  console.log('OK · 5 etapas, política, consentimento, recusas, GA4 único, origem, referência, parcial e completo simulados, /lander/');
}

async function analytics(browser) {
  const id = 'G-Z3WTEG0YVK';
  const paths = [...routes.map(url => url.pathname), '/qualificacao/'];
  assert.equal(new Set(paths).size, 16);
  const {page, close} = await local(browser);
  const requests = [];
  await page.route('https://www.googletagmanager.com/gtag/js**', route => {
    requests.push(route.request().url());
    return route.fulfill({contentType: 'application/javascript', body: ''});
  });
  for (const pathname of paths) {
    requests.length = 0;
    await page.goto(site + pathname);
    assert.deepEqual(requests, ['https://www.googletagmanager.com/gtag/js?id=' + id], pathname);
    assert.equal(await page.locator('head script[async][src*="googletagmanager.com/gtag/js"]').count(), 1, pathname);
    const configs = await page.evaluate(() => window.dataLayer
      .filter(entry => entry[0] === 'config').map(entry => entry[1]));
    assert.deepEqual(configs, [id], pathname);
  }
  await close();
  console.log('OK · GA4', id, 'em 16 páginas, uma carga e uma configuração por página');
}

async function pages(browser) {
  const run = await local(browser, {javaScriptEnabled: false});
  const {page} = run;
  assert.equal(routes.length, 15);
  assert.ok(routes.every(u => u.origin === site && !u.pathname.includes('qualificacao')));
  await page.goto(site);
  for (const id of oldIds) assert.equal(await page.locator('#' + id).count(), 1);
  assert.equal(await page.locator('.piece:visible').count(), 2);
  assert.equal(await page.locator('.slides img:visible').count(), 4);
  assert.equal(await page.locator('.destinations a:visible').count(), 5);
  const graph = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent())['@graph'];
  const catalog = graph[0].hasOfferCatalog.itemListElement;
  for (const u of routes) {
    if (u.pathname !== '/' && !u.pathname.startsWith('/guias/')) {
      assert.equal(await page.locator('a[href="' + u.pathname + '"]').count(), 1);
      assert.ok(catalog.some(s => s.url === u.href));
    }
  }
  for (const u of routes) {
    await page.goto(u.href);
    assert.equal(await page.locator('footer p').innerText(), '© 2027 EngineCore · Grupo MasterCore', u.pathname);
    assert.equal(await page.locator('footer a[href="/guias/"]').count(), 1, u.pathname);
    assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), u.href);
    assert.doesNotMatch(await page.locator('meta[name=robots]').getAttribute('content'), /noindex/);
    assert.ok(await page.locator('a[href*="/qualificacao/"]').count());
    if (u.pathname.startsWith('/guias/')) {
      assert.equal(await page.locator('h1').count(), 1);
      assert.equal(await page.locator('meta[name="twitter:card"]').getAttribute('content'), 'summary_large_image');
      const schemas = await page.locator('script[type="application/ld+json"]').allTextContents();
      assert.ok(schemas.length);
      for (const schema of schemas) JSON.parse(schema);
      if (u.pathname !== '/guias/') assert.ok(await page.locator('a[href="/guias/"]').count());
    }
  }
  await run.close();
  console.log('OK · oito serviços e seis rotas de guias, mapa, canônicos, âncoras, catálogo, mídia e navegação sem JS');
}

(async () => {
  const browser = await chromium.launch({channel: process.env.BROWSER_CHANNEL || 'msedge'});
  try {
    console.log('Navegador', browser.version());
    await analytics(browser);
    await pages(browser);
    await journey(browser);
    for (const [w, h] of [[390, 844], [768, 1024], [1440, 900]]) await home(browser, w, h);
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
