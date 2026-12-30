// Gera os números fictícios do painel de telefone.
(function () {
  'use strict';
  const { hoje, hora, nomes, inteiro, semear, diaMais, diaDaSemana } = Demo;
  const FILAS = ['Vendas', 'Suporte', 'Financeiro', 'Outros assuntos'];
  const horario = (d = new Date()) => new Date(d - 10800000).toISOString().slice(0, 19) + '-03:00';
  const dividir = (total, pesos) => {
    const soma = pesos.reduce((a, b) => a + b, 0);
    const partes = pesos.map((p) => Math.floor(total * p / soma));
    partes[0] += total - partes.reduce((a, b) => a + b, 0);
    return partes;
  };
  const porFila = (atendidas, naoAtendidas) => {
    const a = dividir(atendidas, [8, 6, 4, 2]), n = dividir(naoAtendidas, [4, 3, 3, 1]);
    return FILAS.map((name, i) => ({ name, offered: a[i] + n[i], answered: a[i], unanswered: n[i] }));
  };

  const horas = [0, 0, 0, 0, 0, 0, 0, 0, 14, 22, 27, 25, 16, 19, 24, 8, 0, 0, 0, 0, 0, 0, 0, 0];
  const atendidas = horas.reduce((a, b) => a + b, 0);
  const porAgente = dividir(atendidas, [8, 7, 6]);
  let leitura = 0;

  function agora() {
    // A fila e a situação dos agentes mudam a cada coleta. O acumulado do dia, não.
    const cenas = [[2, 38, ['in_call', 'available', 'in_call']], [1, 12, ['in_call', 'available', 'in_call']],
      [0, null, ['available', 'available', 'in_call']], [1, 6, ['in_call', 'in_call', 'available']],
      [2, 27, ['in_call', 'in_call', 'in_call']], [3, 52, ['in_call', 'in_call', 'in_call']]];
    const [espera, maior, estados] = cenas[leitura++ % cenas.length];
    const coleta = { updatedAt: horario(), stale: false };
    return {
      callsWaiting: espera, longestWaitSeconds: maior,
      agentsInCall: estados.filter((e) => e === 'in_call').length,
      agentsAvailable: estados.filter((e) => e === 'available').length,
      callsTotal: atendidas + 13, callsAnswered: atendidas, callsLost: 6, lostRate: 600 / (atendidas + 13),
      averageWaitingTimeSeconds: 24, answeredByHour: horas, hourlyThrough: hora, unattributedAnswered: 0,
      queues: porFila(atendidas, 13),
      agents: estados.map((state, i) => ({ name: nomes[i], state, answered: porAgente[i] })),
      updatedAt: hoje.split('-').reverse().join('/') + ' ' + horario().slice(11, 19),
      sources: { live: coleta, daily: coleta }, nextRefreshSeconds: 10
    };
  }

  function historico(inicio, fim) {
    const ontem = diaMais(hoje, -1);
    inicio ||= ontem; fim ||= ontem;
    const dias = (Date.parse(fim) - Date.parse(inicio)) / 86400000 + 1;
    if (!(dias >= 1)) return [400, { error: 'A data inicial deve ser anterior ou igual à final.' }];
    if (fim > hoje) return [400, { error: 'A data final não pode estar no futuro.' }];
    if (dias > 31) return [400, { error: 'Selecione até 31 dias por consulta.' }];
    const volume = (dia) => {
      if (dia === hoje) return atendidas;
      semear(dia);
      return [0, 6].includes(diaDaSemana(dia)) ? inteiro(8, 25) : inteiro(150, 260);
    };
    let trend, total;
    if (dias === 1) {
      total = volume(inicio);
      const partes = inicio === hoje ? horas : [...Array(8).fill(0), ...dividir(total, [7, 11, 13, 12, 8, 9, 12, 11, 9, 6]), ...Array(6).fill(0)];
      trend = partes.slice(0, inicio === hoje ? hora + 1 : 24).map((answered, h) => ({ label: String(h).padStart(2, '0') + 'h', answered }));
    } else {
      trend = Array.from({ length: dias }, (_, i) => diaMais(inicio, i))
        .map((dia) => ({ label: dia.slice(8) + '/' + dia.slice(5, 7), answered: volume(dia) }));
      total = trend.reduce((a, d) => a + d.answered, 0);
    }
    const perdidas = Math.round(total * .075);
    return [200, {
      start: inicio, end: fim, today: hoje, partial: fim === hoje, through: fim === hoje ? horario() : fim + 'T23:59:59-03:00', maxDays: 31,
      finalized: total + perdidas, answered: total, unanswered: perdidas, lostAboveLimit: Math.round(perdidas * .45),
      answerRate: 100 * total / (total + perdidas), withinLimitRate: 88.4, waitSamples: total, averageWait: 23, averageTalk: 214,
      trend, trendUnit: dias === 1 ? 'hour' : 'day', withoutTimestamp: 0, unattributed: 0,
      agents: dividir(total, [8, 7, 6, 4]).map((answered, i) => ({ name: nomes[i], answered })), queues: porFila(total, perdidas)
    }];
  }

  const original = window.fetch;
  window.fetch = async (endereco, opcoes) => {
    const [caminho, busca] = String(endereco).split('?');
    if (!/^api\/(metrics|history)$/.test(caminho)) return original(endereco, opcoes);
    await new Promise((r) => setTimeout(r, 250));
    const q = new URLSearchParams(busca);
    const [status, corpo] = caminho === 'api/metrics' ? [200, agora()] : historico(q.get('inicio'), q.get('fim'));
    return new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });
  };
})();
