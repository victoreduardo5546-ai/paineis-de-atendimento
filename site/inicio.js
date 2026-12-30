(function () {
  const $ = (id) => document.getElementById(id);
  const tvs = $('tvs');
  const botoes = [...document.querySelectorAll('[data-ver]')];
  const frases = {
    antes: 'Três sistemas, cada painel com seu visual. Números e nomes estão ocultos.',
    agora: 'Três painéis no mesmo padrão, com dados fictícios.',
  };

  // Carrega as telas antigas antes do clique, para a troca não piscar.
  const telas = [...tvs.querySelectorAll('img')];
  telas.forEach((img) => { new Image().src = `docs/imagens/antes-${img.dataset.nome}.png`; });

  function mostrar(modo) {
    botoes.forEach((b) => b.setAttribute('aria-pressed', b.dataset.ver === modo));
    $('situacao').textContent = frases[modo];
    for (const img of telas) {
      img.src = `docs/imagens/${modo === 'antes' ? 'antes-' : ''}${img.dataset.nome}.png`;
    }
    tvs.querySelectorAll('[data-antes]').forEach((e) => { e.textContent = e.dataset[modo]; });
    tvs.classList.remove('trocando');
    void tvs.offsetWidth;
    tvs.classList.add('trocando');
  }
  botoes.forEach((b) => b.addEventListener('click', () => mostrar(b.dataset.ver)));
})();
