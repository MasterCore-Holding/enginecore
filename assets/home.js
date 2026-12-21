// A qualificação existente lê estes parâmetros ao entrar na primeira etapa.
const origem = new URLSearchParams(location.search);
for (const link of document.querySelectorAll('a[href^="/qualificacao/"]')) {
  const url = new URL(link.href);
  for (const chave of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'ref', 'ref_code']) {
    if (origem.get(chave)) url.searchParams.set(chave, origem.get(chave));
  }
  link.href = url.href;
}
document.querySelector('#currentYear').textContent = new Date().getFullYear();

const menu = document.querySelector('.menu');
const nav = document.querySelector('#navegacao');
const compacto = matchMedia('(max-width: 58rem)');

function abrirMenu(aberto) {
  menu.hidden = !compacto.matches;
  menu.setAttribute('aria-expanded', String(aberto));
  nav.hidden = compacto.matches && !aberto;
}
abrirMenu(false);
compacto.addEventListener('change', () => abrirMenu(false));
menu.addEventListener('click', () => abrirMenu(nav.hidden));
nav.addEventListener('click', () => abrirMenu(false));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !menu.hidden && !nav.hidden) {
    abrirMenu(false);
    menu.focus();
  }
});

const modelos = document.querySelector('#modelos');
function mostrarModelos() {
  if (location.hash === '#modelos') modelos.open = true;
}
mostrarModelos();
window.addEventListener('hashchange', mostrarModelos);

const campanha = document.querySelector('#campanha');
const seletor = campanha.querySelector('.switch');
const formatos = [...seletor.querySelectorAll('button')];
const aviso = document.querySelector('#selecao');
function escolher(botao) {
  for (const opcao of formatos) {
    const ativo = opcao === botao;
    opcao.setAttribute('aria-pressed', String(ativo));
    document.getElementById(opcao.getAttribute('aria-controls')).hidden = !ativo;
  }
  campanha.dataset.formato = botao.getAttribute('aria-controls');
}

for (const botao of formatos) {
  botao.addEventListener('click', () => {
    escolher(botao);
    aviso.textContent = campanha.dataset.formato === 'video'
      ? 'Vídeo no Instagram, TikTok, Facebook e YouTube.'
      : 'Carrossel no Threads. Use os botões para ver as quatro telas.';
  });
}
escolher(formatos[0]);
seletor.hidden = false;

const slides = document.querySelector('.slides');
const telas = [...slides.querySelectorAll('img')];
const paginacao = slides.querySelector('.pager');
let atual = 0;

function exibir(indice) {
  atual = (indice + telas.length) % telas.length;
  telas.forEach((tela, i) => { tela.hidden = i !== atual; });
  paginacao.querySelector('[role="status"]').textContent = (atual + 1) + ' de ' + telas.length;
}
paginacao.querySelector('button:first-child').addEventListener('click', () => exibir(atual - 1));
paginacao.querySelector('button:last-child').addEventListener('click', () => exibir(atual + 1));
slides.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    exibir(atual + (event.key === 'ArrowLeft' ? -1 : 1));
  }
});
exibir(0);
paginacao.hidden = false;

const janela = document.querySelector('dialog');
const video = janela.querySelector('video');
if (janela.showModal) {
  for (const link of document.querySelectorAll('.play')) {
    link.addEventListener('click', event => {
      event.preventDefault();
      janela.showModal();
      // Os controles nativos permanecem disponíveis se o navegador bloquear a reprodução.
      video.play().catch(() => {});
    });
  }
  janela.addEventListener('click', event => {
    if (event.target === janela) janela.close();
  });
  janela.addEventListener('close', () => {
    video.pause();
    video.currentTime = 0;
  });
}

// A campanha e os links ficam disponíveis mesmo sem JavaScript.
const explorar = document.querySelector('#explorar');
const nomeDoControle = explorar.querySelector('span');
const voltar = document.createElement('button');
voltar.type = 'button';
voltar.textContent = 'Voltar ao piloto ↑';
voltar.className = 'voltar-pecas';
campanha.querySelector('.footnote').append(voltar);
campanha.tabIndex = -1;

function mostrarPecas(aberto) {
  campanha.hidden = !aberto;
  explorar.setAttribute('aria-expanded', String(aberto));
  nomeDoControle.textContent = aberto ? 'Recolher as peças' : 'Ver as duas peças';
}

function abrirPelaAncora() {
  const alvo = document.getElementById(location.hash.slice(1));
  if (!alvo || !campanha.contains(alvo)) return;
  mostrarPecas(true);
  const peca = alvo.closest('.piece');
  if (peca) escolher(formatos.find(botao => botao.getAttribute('aria-controls') === peca.id));
  requestAnimationFrame(() => alvo.scrollIntoView());
}

function recolherPecas() {
  mostrarPecas(false);
  history.replaceState(null, '', '#piloto-interno');
  explorar.focus();
  document.getElementById('piloto-interno').scrollIntoView();
}

mostrarPecas(false);
abrirPelaAncora();
window.addEventListener('hashchange', abrirPelaAncora);
voltar.addEventListener('click', recolherPecas);
explorar.addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (!campanha.hidden) return recolherPecas();
  mostrarPecas(true);
  history.replaceState(null, '', '#campanha');
  campanha.focus({preventScroll: true});
  campanha.scrollIntoView();
});


// O link direto para o MP4 e a transcrição funcionam sem o player.
(() => {
  const link = document.querySelector('.cidade-play');
  const modelo = document.getElementById('modelo-cidade');
  if (!link || !modelo || !window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal) return;
  link.setAttribute('aria-haspopup', 'dialog');
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const player = modelo.content.firstElementChild.cloneNode(true);
    const media = player.querySelector('video');
    const erro = player.querySelector('[role=status]');
    const texto = document.getElementById('transcricao-cidade');
    erro.querySelector('a').href = link.href;
    media.addEventListener('error', () => { erro.hidden = false; }, {once: true});
    player.querySelector('button').addEventListener('click', () => player.close());
    erro.querySelector('button').addEventListener('click', () => player.close('texto'));
    player.addEventListener('click', e => {
      if (e.target === player) player.close();
    });
    player.addEventListener('close', () => {
      media.pause();
      media.removeAttribute('src');
      media.load();
      player.remove();
      if (player.returnValue === 'texto') {
        texto.open = true;
        texto.querySelector('summary').focus();
      } else link.focus({preventScroll: true});
    }, {once: true});
    document.body.append(player);
    try {
      player.showModal();
    } catch {
      player.remove();
      return;
    }
    event.preventDefault();
    media.src = link.href;
    if (media.textTracks && media.textTracks[0]) media.textTracks[0].mode = 'showing';
    // play() é chamado no mesmo gesto. Os controles nativos também ficam disponíveis.
    media.play().catch(() => { if (media.error) erro.hidden = false; });
  });
})();
