// Gera os números fictícios do painel de e-mail, já prontos para a tela.
(function () {
  'use strict';
  const { hoje, nomes, sorteio, inteiro, escolher, semear, diaMais, diaDaSemana } = Demo;
  const DEPARTAMENTOS = ['Vendas', 'Suporte', 'Financeiro', 'Operação'];
  const FAIXAS = [['recentes', 'Recentes', '#b9e35a'], ['atencao', 'Em atenção', '#e0c24c'], ['antigos', 'Antigos', '#d9363e']];
  const faixas = (contagens) => FAIXAS.map(([key, label, color], i) => ({ key, label, color, count: contagens[i] }));
  const ordenar = (mapa) => [...mapa].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  const base = () => ({ updatedAt: new Date().toISOString(), updatedLabel: hoje.split('-').reverse().join('/') + ' às 15:20', timeZone: 'America/Sao_Paulo', warnings: [] });

  function doDia() {
    const recebidos = [1, 0, 0, 0, 0, 1, 3, 8, 17, 21, 19, 16, 9, 14, 18, 6];
    const fechados = [0, 0, 0, 0, 0, 0, 0, 0, 9, 18, 22, 17, 8, 15, 19, 5];
    let entrou = 0, saiu = 0;
    const hourly = Array.from({ length: 24 }, (_, h) => ({
      hour: String(h).padStart(2, '0'),
      incoming: h < 16 ? (entrou += recebidos[h]) : null, closed: h < 16 ? (saiu += fechados[h]) : null
    }));
    const porDepartamento = [[7, 8, 3], [5, 6, 3], [2, 6, 0], [0, 4, 2]];
    return {
      ...base(), periodo: null, hourly,
      kpis: { openNow: 46, openPool: 30, openAssigned: 16, oldestPoolAgeHours: 18, oldestPoolAge: '18h', oldestPoolCaseNumber: 'T0032',
        antigosTotal: 6, antigosPercentual: 13, atRisk: 4, incomingToday: entrou, closedToday: saiu, dailyBalance: saiu - entrou },
      aging: faixas([14, 24, 8]),
      departments: DEPARTAMENTOS.map((label, i) => ({ label, unclassified: 0, segments: faixas(porDepartamento[i]), value: porDepartamento[i].reduce((a, b) => a + b, 0) })),
      criticalCases: [['T0004', '1d 19h', 'Ana', 'Vendas'], ['T0019', '1d 14h', 'Fábio', 'Operação'], ['T0025', '1d 12h', 'Caio', 'Suporte'], ['T0010', '1d 10h', 'Carla', 'Suporte'], ['T0037', '1d 8h', 'Diego', 'Vendas']]
        .map(([number, age, owner, department]) => ({ number, age, owner, department, status: 'Aberto' })),
      owners: [5, 4, 3, 2, 1, 1].map((value, i) => ({ label: nomes[i], value })),
      closedByAnalyst: { items: [['Caio', 35], ['Ana', 32], ['Carla', 19], ['Diego', 16], ['Elisa', 7], ['Fábio', 4]].map(([label, value]) => ({ label, value })) }
    };
  }

  function doPeriodo({ dataInicio, dataFim }) {
    if (dataFim > hoje) throw new Error('Informe um período sem datas futuras.');
    const hourly = [], analistas = new Map(), faixasTotais = [0, 0, 0, 0];
    const departamentos = new Map(DEPARTAMENTOS.map((label) => [label, { label, closed: 0, comDuracao: 0, rapidos: 0, noPrazo: 0 }]));
    let somaNoPrazo = 0;
    for (let dia = dataInicio; dia <= dataFim; dia = diaMais(dia, 1)) {
      semear('e-mail' + dia);
      const folga = [0, 6].includes(diaDaSemana(dia));
      const incoming = folga ? inteiro(3, 12) : inteiro(90, 150), closed = folga ? 0 : inteiro(95, 155);
      hourly.push({ date: dia, incoming, closed });
      for (let i = closed; i; i--) {
        const horas = 40 * sorteio() ** 2.4, faixa = horas <= 6 ? 0 : horas <= 20 ? 1 : horas <= 30 ? 2 : 3;
        const d = departamentos.get(escolher(DEPARTAMENTOS, [5, 4, 2, 1])), nome = escolher(nomes, [6, 5, 4, 3, 2, 2]);
        faixasTotais[faixa]++; d.closed++; d.comDuracao++;
        if (faixa === 0) d.rapidos++;
        if (faixa < 2) { d.noPrazo++; somaNoPrazo += horas; }
        analistas.set(nome, (analistas.get(nome) || 0) + 1);
      }
    }
    const soma = (chave) => hourly.reduce((total, d) => total + d[chave], 0);
    const incomingToday = soma('incoming'), closedToday = soma('closed');
    return {
      ...base(), periodo: { dataInicio, dataFim }, hourly,
      kpis: { incomingToday, closedToday, dailyBalance: closedToday - incomingToday },
      departamentos: [...departamentos.values()].sort((a, b) => b.closed - a.closed),
      resolucao: { quantidade: closedToday, somaNoPrazo, faixas: faixasTotais },
      closedByAnalyst: { items: ordenar(analistas) }
    };
  }

  Demo.email = async (periodo) => {
    await new Promise((pronto) => setTimeout(pronto, 300));
    return periodo ? doPeriodo(periodo) : doDia();
  };
})();
