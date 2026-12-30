// Gera os números fictícios do painel de chat, já prontos para a tela.
(function () {
  'use strict';
  const { nomes, inteiro, semear, diaMais, diaDaSemana } = Demo;
  const DEPARTAMENTOS = ['Vendas', 'Suporte', 'Financeiro'];
  const soma = (lista) => lista.reduce((a, b) => a + b, 0);
  function dividir(total, pesos) {
    const partes = pesos.map((p) => Math.floor(total * p / soma(pesos)));
    partes[0] += total - soma(partes);
    return partes;
  }
  const metrica = (segundos, amostras, atualizadoEm) => ({ segundos, amostras, estado: 'ok', atualizadoEm, diasCom: 1, diasTotal: 1 });
  function resumo(total, [padrao, semDepartamento, outros], volumes, atualizadoEm) {
    const classificadas = total - padrao - semDepartamento;
    return { estado: 'ok', total, classificadas, padrao, semDepartamento, outros, atualizadoEm,
      ranking: DEPARTAMENTOS.map((nome, i) => ({ nome, volume: volumes[i], percentual: Math.round(volumes[i] / classificadas * 1000) / 10 })) };
  }

  function tv(manual) {
    const agora = new Date().toISOString();
    const ia = [2, 1, 0, 1, 0, 2, 4, 7, 15, 19, 22, 18, 14, 17, 20, 6], humanos = [0, 0, 0, 0, 0, 0, 0, 0, 7, 10, 12, 11, 6, 9, 11, 3];
    const total = soma(ia) + soma(humanos);
    return {
      status: 'ok', atualizadoEm: agora, atualizadoEmHistorico: agora, atualizadoEmOperacao: agora, fusoHorario: 'America/Sao_Paulo', consultaSegundos: 60,
      metricas: { primeiraResposta: metrica(98, 69, agora), resposta: metrica(47, 69, agora), resolucao: metrica(600, total, agora) },
      volumes: { encerradasHoje: total, atribuidasAgora: 5 },
      encerramentos: { total, ia: soma(ia), humanos: soma(humanos), outros: 0, validado: true,
        porHora: Array.from({ length: 24 }, (_, hora) => ({ hora, ia: ia[hora] || 0, humanos: humanos[hora] || 0, outros: 0 })) },
      rankings: { agentes: [['Caio', 22], ['Ana', 19], ['Carla', 14], ['Diego', 9], ['Elisa', 5]].map(([nome, volume]) => ({ nome, volume })) },
      departamentosDia: resumo(total, [18, 5, 13], [80, 59, 42], agora),
      operacao: {
        agentes: [['Ana', 3], ['Caio', 2]].map(([nome, chats]) => ({ nome, chats, online: true, status: 'Disponível', cargaUsada: chats, capacidade: 4 })),
        assistente: { chats: 3, estado: 'ok', atualizadoEm: agora }
      },
      resultadoAtualizacao: manual ? { estado: 'atualizado', mensagem: 'Dados fictícios renovados.', historico: agora, operacao: agora } : null
    };
  }

  function periodo(inicio, fim) {
    const linhas = [];
    for (let dia = inicio; dia <= fim; dia = diaMais(dia, 1)) {
      semear('chat' + dia);
      const util = ![0, 6].includes(diaDaSemana(dia));
      const ia = util ? inteiro(150, 215) : inteiro(20, 60), humanos = util ? inteiro(55, 90) : 2;
      linhas.push({ dia, ia, humanos, outros: 0, total: ia + humanos });
    }
    const agora = new Date().toISOString(), ia = soma(linhas.map((l) => l.ia)), humanos = soma(linhas.map((l) => l.humanos)), total = ia + humanos;
    const fora = [Math.round(total * .08), Math.round(total * .04)], classificadas = total - fora[0] - fora[1];
    const [vendas, suporte, financeiro, outros] = dividir(classificadas, [40, 30, 16, 14]);
    const dias = { diasCom: linhas.length, diasTotal: linhas.length };
    return {
      status: 'ok', atualizadoEm: agora, atualizadoEmHistorico: agora, fusoHorario: 'America/Sao_Paulo', periodo: { inicio, fim, linhas },
      metricas: { primeiraResposta: { ...metrica(104, humanos, agora), ...dias }, resposta: metrica(53, humanos, agora), resolucao: { ...metrica(540, total, agora), ...dias } },
      volumes: { encerradasHoje: total }, encerramentos: { total, ia, humanos, outros: 0, validado: true },
      rankings: { agentes: dividir(humanos, [6, 5, 4, 3, 2]).map((volume, i) => ({ nome: nomes[i], volume })) },
      departamentosDia: resumo(total, [...fora, outros], [vendas, suporte, financeiro], agora)
    };
  }

  Demo.chat = async ({ inicio, fim, manual } = {}) => {
    await new Promise((pronto) => setTimeout(pronto, 300));
    return inicio ? periodo(inicio, fim) : tv(manual);
  };
})();
