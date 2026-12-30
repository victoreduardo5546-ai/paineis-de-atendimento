// Barra da demonstração, acima dos painéis: volta ao início e mostra como era antes.
(function () {
  'use strict';
  const nome = location.pathname.match(/\/(telefone|email|chat)\//)?.[1] || 'telefone';
  const PAINEIS = { telefone: ['Telefone', 'QueueMetrics'], email: ['E-mail', 'Salesforce'], chat: ['Chat', 'Freshdesk'] };
  const [rotulo, sistema] = PAINEIS[nome];
  const ALTURA = 48;

  const estilo = document.createElement('style');
  estilo.textContent = `
    body { padding-top: ${ALTURA}px !important; }
    .progress { top: ${ALTURA}px !important; }
    #painel-email, #painel-chat { top: ${ALTURA}px !important; transform: translateZ(0); }
    .barra-demo { position: fixed; inset: 0 0 auto; z-index: 2000; height: ${ALTURA}px; box-sizing: border-box; padding: 0 20px;
      display: flex; align-items: center; gap: 22px; background: #12362c; color: #f3f8ef; font: 600 15px/1.2 Arial, Helvetica, sans-serif; }
    .barra-demo a { color: inherit; text-underline-offset: 3px; white-space: nowrap; }
    .barra-demo a[aria-current] { text-decoration: none; font-weight: 800; }
    .barra-demo .inicio { font-weight: 800; }
    .barra-demo .selo { margin-left: auto; font-weight: 400; white-space: nowrap; }
    .barra-demo button { font: inherit; font-weight: 800; color: #10291f; background: #b9e35a; border: 0; padding: 0 18px; height: 36px; cursor: pointer; white-space: nowrap; }
    .barra-demo button:hover { background: #d3f08c; }
    .barra-demo :focus-visible { outline: 3px solid #b9e35a; outline-offset: 3px; }
    .tela-antiga { position: fixed; inset: ${ALTURA}px 0 0; z-index: 1999; margin: 0; box-sizing: border-box; padding: 18px 20px 20px; background: #10291f; color: #fff;
      display: flex; flex-direction: column; gap: 14px; font: 400 16px/1.4 Arial, Helvetica, sans-serif; }
    .tela-antiga[hidden] { display: none; }
    .tela-antiga img { flex: 1; min-height: 0; width: 100%; object-fit: contain; object-position: top; }
    html:fullscreen body { padding-top: 0 !important; }
    html:fullscreen .barra-demo, html:fullscreen .tela-antiga { display: none; }
    html:fullscreen .progress { top: 0 !important; }
    @media (max-width: 760px) {
      .barra-demo { padding: 0 12px; gap: 12px; font-size: 14px; }
      .barra-demo .outro { display: none; }
      .barra-demo .selo { font-size: 12px; }
      .barra-demo button { padding: 0 12px; }
    }`;
  document.head.append(estilo);

  function link(texto, href, classe) {
    const a = document.createElement('a');
    a.textContent = texto; a.href = href; a.className = classe;
    return a;
  }

  addEventListener('DOMContentLoaded', () => {
    const barra = document.createElement('nav');
    barra.className = 'barra-demo';
    barra.setAttribute('aria-label', 'Demonstração');
    barra.append(link('← Início', '../index.html', 'inicio'));
    for (const [pasta, [texto]] of Object.entries(PAINEIS)) {
      const a = link(texto, `../${pasta}/index.html`, 'outro');
      if (pasta === nome) a.setAttribute('aria-current', 'page');
      barra.append(a);
    }
    const selo = document.createElement('span');
    selo.className = 'selo';
    selo.textContent = 'Dados fictícios';
    const botao = document.createElement('button');
    botao.type = 'button';
    barra.append(selo, botao);

    const antiga = document.createElement('figure');
    antiga.className = 'tela-antiga';
    const legenda = document.createElement('figcaption');
    legenda.textContent = `Antes: ${rotulo.toLowerCase()} no ${sistema}. Tela real, com números e nomes ocultos.`;
    const imagem = new Image();
    imagem.src = `../docs/imagens/antes-${nome}.png`;
    imagem.alt = `Painel antigo de ${rotulo.toLowerCase()}, no ${sistema}`;
    antiga.append(legenda, imagem);

    function mostrar(antes) {
      antiga.hidden = !antes;
      botao.textContent = antes ? 'Ver como ficou' : 'Ver como era antes';
    }
    mostrar(false);
    botao.addEventListener('click', () => mostrar(antiga.hidden));
    addEventListener('keydown', (e) => { if (e.key === 'Escape') mostrar(false); });
    document.body.prepend(barra);
    document.body.append(antiga);
  });

  // O chat ocupa a altura da janela. Aqui ele ocupa o que sobra abaixo da barra.
  addEventListener('load', () => setTimeout(() => {
    const raiz = document.getElementById('painel-chat')?.shadowRoot;
    if (!raiz) return;
    const ajuste = document.createElement('style');
    ajuste.textContent = '@media(min-width:851px){.dash{height:100%!important}}';
    raiz.append(ajuste);
  }));
})();
