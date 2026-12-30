// Apoio da demonstração. Não faz parte dos painéis.
// Mantém o relógio perto das 15h20 para a tela nunca abrir vazia, de madrugada por exemplo.
(function () {
  'use strict';
  const Real = Date;
  const hoje = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Real());
  const diferenca = Real.parse(hoje + 'T15:20:00-03:00') - Real.now();
  window.Date = class Date extends Real {
    constructor(...partes) { if (partes.length) super(...partes); else super(Real.now() + diferenca); }
    static now() { return Real.now() + diferenca; }
  };

  let semente = 11;
  const sorteio = () => { semente = (semente * 1103515245 + 12345) % 2147483648; return semente / 2147483648; };
  window.Demo = {
    hoje,
    hora: 15,
    nomes: ['Ana', 'Caio', 'Carla', 'Diego', 'Elisa', 'Fábio'],
    sorteio,
    inteiro: (de, ate) => de + Math.floor(sorteio() * (ate - de + 1)),
    // Escolhe um item respeitando pesos.
    escolher(itens, pesos) {
      let r = sorteio() * pesos.reduce((a, b) => a + b, 0);
      return itens[pesos.findIndex((p) => (r -= p) < 0)] ?? itens[0];
    },
    semear(texto) { semente = [...texto].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483648, 7); },
    diaMais: (dia, n) => new Real(Real.parse(dia + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10),
    diaDaSemana: (dia) => new Real(dia + 'T12:00:00Z').getUTCDay(),
    instante: (dia, hora, minuto, segundo = 0) => new Real(Real.parse(dia + 'T03:00:00Z') + ((hora * 60 + minuto) * 60 + segundo) * 1000).toISOString()
  };
})();
