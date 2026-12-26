import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('../qualificacao/index.html', import.meta.url), 'utf8');
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
const capture = scripts.find(s => s.includes("localStorage.setItem('ec_discovery_utm'"));
const fullSender = scripts.find(s => s.includes('async function sendLeadToBackend'));
assert.ok(capture && fullSender);
const sender = fullSender.slice(fullSender.indexOf('async function sendLeadToBackend'));

async function simulate(query, status, previous = {}) {
  const data = new Map(Object.entries(previous));
  const localStorage = {getItem: k => data.get(k) ?? null, setItem: (k,v) => data.set(k,v)};
  const error = {hidden: true}, label = {dataset:{},textContent:'Enviar'};
  const step = {querySelector: () => error}, button = {closest: () => step, querySelector: () => label};
  let body;
  const context = {
    window: {location:{search: query, pathname:'/qualificacao/'}}, URLSearchParams, localStorage,
    state: {contact:{nome:'TESTE LOCAL',email:'test@example.invalid',empresa:'TESTE',lgpd:true}},
    WORKER_URL:'https://example.invalid/', AbortSignal,
    fetch: async (_url, options) => {body = JSON.parse(options.body); return {ok:true,headers:{get: () => 'application/json'},json: async () => ({ok:true})};},
    button, status
  };
  runInNewContext(capture, context);
  const result = await runInNewContext(sender + '\nsendLeadToBackend(status, button, {modelTitle:"TESTE",readinessLevel:"TESTE"})', context);
  assert.equal(result, true);
  assert.equal(button.disabled, false);
  return body;
}

for (const status of ['parcial','completo']) {
  test('all five UTM fields reach the '+status+' payload', async () => {
    const p = await simulate('?utm_source=linkedin&utm_medium=social&utm_campaign=teste&utm_content=criativo-a&utm_term=operacao&ref=TESTE', status);
    assert.equal(p.origem,'EngineCore');
    assert.equal(p.status,status);
    assert.equal(p.utm_source,'linkedin');
    assert.equal(p.utm_medium,'social');
    assert.equal(p.utm_campaign,'teste');
    assert.equal(p.utm_content,'criativo-a');
    assert.equal(p.utm_term,'operacao');
    assert.equal(p.ref_code,'TESTE');
    assert.equal(p.lgpd,true);
  });
}
test('an isolated content tag is retained', async () => {
  const p = await simulate('?utm_content=teste','parcial');
  assert.equal(p.utm_content,'teste');
});
test('unattributed traffic preserves existing defaults without invented content or term', async () => {
  const p = await simulate('','parcial');
  assert.equal(p.utm_source,'enginecore');
  assert.equal(p.utm_medium,'social');
  assert.equal(p.utm_campaign,'lancamento_enginecore');
  assert.equal(p.utm_content,undefined);
  assert.equal(p.utm_term,undefined);
});
test('returning to the form without tags retains earlier campaign', async () => {
  const p = await simulate('','parcial',{'ec_discovery_utm':JSON.stringify({utm_source:'search',utm_content:'test-return'})});
  assert.equal(p.utm_source,'search');
  assert.equal(p.utm_content,'test-return');
});

for (const [query, key, value] of [
  ['?utm_content=novo-criativo','utm_content','novo-criativo'],
  ['?utm_medium=email','utm_medium','email'],
  ['?utm_term=novo-termo','utm_term','novo-termo']
]) {
  test('isolated '+key+' preserves previous source and campaign on return', async () => {
    const p = await simulate(query,'parcial',{'ec_discovery_utm':JSON.stringify({
      utm_source:'linkedin',utm_medium:'social',utm_campaign:'campanha-a',utm_content:'criativo-a',utm_term:'termo-a'
    })});
    assert.equal(p.utm_source,'linkedin');
    assert.equal(p.utm_campaign,'campanha-a');
    assert.equal(p[key],value);
  });
}
test('invalid saved attribution does not discard fresh valid tags', async () => {
  const p = await simulate('?utm_source=search&utm_campaign=novo','parcial',{'ec_discovery_utm':'{invalid'});
  assert.equal(p.utm_source,'search');
  assert.equal(p.utm_campaign,'novo');
});
