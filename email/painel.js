// Tela do painel de e-mail. Os números vêm de demo/email.js.
(function () {
  'use strict';

  const MILISSEGUNDOS_POR_DIA = 86400000;
  // Prazos e metas de exemplo, em horas.
  const PAINEL_CONFIG = Object.freeze({
    inicioRiscoSlaHoras: 16,
    limiteSlaHoras: 20,
    metaResolucaoHoras: 6,
    metaNoPrazoPercentual: 75,
    fusoHorarioPadrao: 'America/Sao_Paulo',
    intervaloAtualizacaoMinutos: 10
  });

  const formatarData_ = (data, fuso) => new Intl.DateTimeFormat('sv-SE', { timeZone: fuso }).format(data);
function exibirData_(data) {
  return data.split('-').reverse().join('/');
}
function instanteDataCivil_(dia) {
  const instante = new Date(dia + 'T00:00:00.000Z').getTime();
  if (!Number.isFinite(instante) || new Date(instante).toISOString().slice(0, 10) !== dia) {
    throw new Error('Informe datas válidas para consultar o período.');
  }
  return instante;
}
function numeroSeguro_(valor) {
  const numero = Number(valor);
  return isFinite(numero) ? numero : 0;
}
function formatarHorasComerciais_(horas) {
  const valor = Math.max(0, numeroSeguro_(horas));
  const horasInteiras = Math.floor(valor);
  const minutos = Math.round((valor - horasInteiras) * 60);

  if (minutos >= 60) {
    return (horasInteiras + 1) + 'h';
  }

  if (minutos > 0) {
    return horasInteiras + 'h ' + minutos + 'min';
  }

  return horasInteiras + 'h';
}

  function iniciarPainel() {
    const host = document.getElementById('painel-email');
    const root = host.attachShadow({ mode: 'open' });
    root.appendChild(document.getElementById('painel-email-conteudo').content.cloneNode(true));

    (function () {
      'use strict';

      const CLIENT_REFRESH_MS = PAINEL_CONFIG.intervaloAtualizacaoMinutos * 60 * 1000;
      const SLIDE_ROTATION_MS = 60 * 1000;
      const SLIDE_LABELS = ['Visão geral', 'Casos críticos e carga'];
      const numberFormatter = new Intl.NumberFormat('pt-BR');
      let dashboardData = null;
      let consultaAtual = null;
      let consultandoNoDialogo = false;
      let currentSlide = 0;
      let slideTimer = null;

      function escapeHtml(value) {
        return String(value == null ? '' : value)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#039;');
      }

      function formatNumber(value) {
        return numberFormatter.format(Number(value || 0));
      }

      function formatPercent(value) {
        return Number(value || 0).toLocaleString('pt-BR', {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1
        }) + '%';
      }

      function renderKpis(data) {
        const kpis = data.kpis || {};
        const balance = Number(kpis.dailyBalance || 0);

        const items = [
          {
            label: 'Casos abertos agora',
            value: formatNumber(kpis.openNow),
            sub: 'Backlog atual de e-mail',
            status: 'neutral'
          },
          {
            label: 'Abertos há mais tempo',
            value: formatNumber(kpis.antigosTotal),
            sub: formatPercent(kpis.antigosPercentual) + ' do backlog',
            status: Number(kpis.antigosTotal || 0) > 0 ? 'critical' : 'good'
          },
          {
            label: 'Em risco de SLA',
            value: formatNumber(kpis.atRisk),
            sub: 'Perto do prazo',
            status: Number(kpis.atRisk || 0) > 0 ? 'warning' : 'good'
          },
          {
            label: data.periodo ? 'Novos no período' : 'Novos hoje',
            value: formatNumber(kpis.incomingToday),
            sub: data.periodo ? 'Casos recebidos no período' : 'Casos recebidos hoje',
            status: 'info'
          },
          {
            label: data.periodo ? 'Fechados no período' : 'Fechados hoje',
            value: formatNumber(kpis.closedToday),
            sub:
              '<strong>' +
              (balance > 0 ? '+' : '') +
              formatNumber(balance) +
              '</strong> em relação às entradas',
            status: balance >= 0 ? 'good' : 'warning'
          }
        ];

        function buildKpiCards(kpiItems) {
          return kpiItems.map(function (item) {
            return (
              '<article class="kpi ' + item.status + '"' + (item.detalhe ? ' title="' + escapeHtml(item.detalhe) + '"' : '') + '>' +
                '<div class="kpi-label">' + escapeHtml(item.label) + '</div>' +
                '<div class="kpi-value">' + escapeHtml(item.value) + '</div>' +
                (item.sub ? '<div class="kpi-sub">' + item.sub + '</div>' : '') +
                (item.meta ? '<div class="kpi-meta">' + escapeHtml(item.meta) + '</div>' : '') +
              '</article>'
            );
          }).join('');
        }

        if (data.periodo) {
          const { quantidade, somaNoPrazo, faixas } = data.resolucao;
          const fechadosNoPrazo = faixas[0] + faixas[1];
          const media = fechadosNoPrazo ? somaNoPrazo / fechadosNoPrazo : null;
          const noPrazo = quantidade ? fechadosNoPrazo / quantidade * 100 : null;
          const statusMedia = media !== null && media <= PAINEL_CONFIG.metaResolucaoHoras;
          const statusPrazo = noPrazo !== null && noPrazo >= PAINEL_CONFIG.metaNoPrazoPercentual;
          root.getElementById('operationalKpis').innerHTML = buildKpiCards([
            { ...items[3], label: 'Recebidos no período', sub: '' },
            { ...items[4], sub: '', status: 'good' },
            { label: 'Tempo médio de resolução', value: media === null ? '—' : formatarHorasComerciais_(media),
              sub: '', status: media === null ? 'neutral' : statusMedia ? 'good' : 'warning',
              detalhe: media === null ? 'Nenhum caso fechado dentro do prazo.' :
                'Média dos casos fechados dentro do prazo.' },
            { label: 'Fechados no prazo', value: noPrazo === null ? '—' : formatPercent(noPrazo),
              sub: '', status: noPrazo === null ? 'neutral' : statusPrazo ? 'good' : 'warning',
              detalhe: noPrazo === null ? 'Sem duração registrada.' : formatNumber(fechadosNoPrazo) + ' de ' +
                formatNumber(quantidade) + ' casos com duração foram fechados dentro do prazo.' }
          ]);
          return;
        }

        root.getElementById('operationalKpis').innerHTML = buildKpiCards(items);
        const attentionItems = items.slice(0, 3).concat([
          {
            label: 'Casos em aberto no POOL',
            value: formatNumber(kpis.openPool),
            sub: 'Proprietário: E-mail',
            status: Number(kpis.openPool || 0) > 0 ? 'warning' : 'good'
          },
          {
            label: 'Casos em aberto e atribuídos',
            value: formatNumber(kpis.openAssigned),
            sub: 'Proprietário diferente de E-mail',
            status: 'info'
          },
          {
            label: 'Caso em aberto mais antigo no POOL',
            value: kpis.oldestPoolAge || '—',
            sub: kpis.oldestPoolCaseNumber
              ? 'Caso ' + escapeHtml(kpis.oldestPoolCaseNumber)
              : 'Nenhum caso no POOL',
            status:
              Number(kpis.oldestPoolAgeHours || 0) >= PAINEL_CONFIG.limiteSlaHoras
                ? 'critical'
                : (
                  Number(kpis.oldestPoolAgeHours || 0) >= PAINEL_CONFIG.inicioRiscoSlaHoras
                    ? 'warning'
                    : 'good'
                )
          }
        ]);
        root.getElementById('attentionKpis').innerHTML =
          buildKpiCards(attentionItems);
      }

      function agruparMovimentoPorPeriodo(dias) {
        if (dias.length <= 14) {
          return { unidade: 'dia', pontos: dias.map(({ date, incoming, closed }) =>
            ({ inicio: date, fim: date, legenda: exibirData_(date).slice(0, 5), incoming, closed })) };
        }
        const unidade = dias.length <= 84 ? 'semana' : dias.length <= 365 ? 'mês' :
          dias.length <= 1095 ? 'trimestre' : 'ano';
        const periodos = new Map();
        for (const { date, incoming, closed } of dias) {
          const [ano, mes] = date.split('-');
          const trimestre = Math.ceil(Number(mes) / 3);
          let chave = ano;
          let legenda = ano;
          let inicioCompleto = Date.UTC(Number(ano), 0, 1);
          let fimExclusivo = Date.UTC(Number(ano) + 1, 0, 1);
          if (unidade === 'semana') {
            const instante = instanteDataCivil_(date);
            const diasDesdeSegunda = (new Date(instante).getUTCDay() + 6) % 7;
            inicioCompleto = instante - diasDesdeSegunda * MILISSEGUNDOS_POR_DIA;
            fimExclusivo = inicioCompleto + 7 * MILISSEGUNDOS_POR_DIA;
            chave = new Date(inicioCompleto).toISOString().slice(0, 10);
            legenda = exibirData_(date).slice(0, 5);
          } else if (unidade === 'mês') {
            chave = date.slice(0, 7);
            legenda = mes + '/' + ano.slice(2);
            inicioCompleto = Date.UTC(Number(ano), Number(mes) - 1, 1);
            fimExclusivo = Date.UTC(Number(ano), Number(mes), 1);
          } else if (unidade === 'trimestre') {
            chave = ano + '-T' + trimestre;
            legenda = 'T' + trimestre + '/' + ano.slice(2);
            inicioCompleto = Date.UTC(Number(ano), (trimestre - 1) * 3, 1);
            fimExclusivo = Date.UTC(Number(ano), trimestre * 3, 1);
          }
          if (!periodos.has(chave)) periodos.set(chave, { inicio: date, legenda, inicioCompleto, fimExclusivo, incoming: 0, closed: 0 });
          const ponto = periodos.get(chave);
          ponto.fim = date;
          ponto.incoming += incoming;
          ponto.closed += closed;
        }
        const pontos = [...periodos.values()].map(({ inicioCompleto, fimExclusivo, ...ponto }) => ({
          ...ponto, parcial: instanteDataCivil_(ponto.inicio) !== inicioCompleto ||
            instanteDataCivil_(ponto.fim) + MILISSEGUNDOS_POR_DIA !== fimExclusivo
        }));
        return { unidade, pontos };
      }

      function renderPeriodChart(chart, dias) {
        const detail = root.getElementById('periodChartDetail');
        const { unidade, pontos } = agruparMovimentoPorPeriodo(dias);
        const descricao = 'Recebidos e fechados por ' + unidade;
        root.getElementById('movementNote').textContent = exibirData_(dias[0].date) + ' a ' +
          exibirData_(dias[dias.length - 1].date) + ' · Totais por ' + unidade +
          (pontos.some(ponto => ponto.parcial) ? ' · * intervalo parcial' : '');
        chart.setAttribute('role', 'group');
        chart.setAttribute('aria-label', descricao);
        if (pontos.every(({ incoming, closed }) => !incoming && !closed)) {
          chart.innerHTML = '<div class="empty-state">Nenhum movimento encontrado.</div>';
          detail.textContent = '';
          return;
        }

        function detalhes({ inicio, fim, incoming, closed, parcial }) {
          const intervalo = exibirData_(inicio) + (inicio === fim ? '' : ' a ' + exibirData_(fim));
          return intervalo + (parcial ? ' (parcial)' : '') + ' · ' + formatNumber(incoming) + ' recebidos · ' + formatNumber(closed) + ' fechados';
        }
        detail.textContent = '';

        const width = chart.clientWidth;
        const height = chart.clientHeight;
        if (width < 100 || height < 72) return;
        const maximo = pontos.reduce((max, ponto) => Math.max(max, ponto.incoming, ponto.closed), 1);
        const passoBase = maximo / 4;
        const ordem = Math.max(1, Math.pow(10, Math.floor(Math.log10(passoBase))));
        const escala = Math.ceil(passoBase / ordem) * ordem * 4;
        const top = 14;
        const base = height - 24;
        const left = Math.max(37, formatNumber(escala).length * 7 + 12);
        const right = width - 12;
        const passo = (right - left) / pontos.length;
        const x = indice => left + (indice + .5) * passo;
        const y = valor => base - valor / escala * (base - top);
        const grid = [0, 1, 2, 3, 4].map(indice => {
          const valor = indice * escala / 4;
          const altura = y(valor).toFixed(1);
          return '<line class="chart-grid-line" x1="' + left + '" x2="' + right + '" y1="' + altura +
            '" y2="' + altura + '"/><text class="chart-axis-label chart-period-label" x="' + (left - 7) +
            '" y="' + (y(valor) + 4).toFixed(1) + '" text-anchor="end">' + formatNumber(valor) + '</text>';
        }).join('');
        const intervaloRotulo = Math.max(1, Math.ceil(50 / passo));
        const eixo = pontos.map(({ legenda, parcial }, indice) => {
          const ultimo = pontos.length - 1;
          if (indice !== ultimo && (indice % intervaloRotulo || ultimo - indice < intervaloRotulo)) return '';
          return '<text class="chart-axis-label chart-period-label" x="' + x(indice).toFixed(1) + '" y="' +
            (height - 6) + '" text-anchor="middle">' + legenda + (parcial ? '*' : '') + '</text>';
        }).join('');
        const series = ['incoming', 'closed'].map(chave => {
          const pontosDaSerie = pontos.map((ponto, indice) => [x(indice).toFixed(1), y(ponto[chave]).toFixed(1)]);
          return '<polyline class="chart-line-' + chave + '" points="' + pontosDaSerie.map(ponto => ponto.join(',')).join(' ') +
            '"/>' + pontosDaSerie.map(([cx, cy]) => '<circle class="chart-point-' + chave + '" cx="' + cx +
              '" cy="' + cy + '" r="' + (passo < 26 ? 3 : 4.5) + '"/>').join('');
        }).join('');
        const alvos = pontos.map((ponto, indice) => {
          const rotulo = escapeHtml(detalhes(ponto));
          return '<g class="period-chart-focus" role="img" tabindex="0" aria-label="' + rotulo +
            '"><rect x="' + (left + passo * indice).toFixed(1) + '" y="' + top + '" width="' +
            passo.toFixed(1) + '" height="' + (base - top) + '"/></g>';
        }).join('');
        chart.innerHTML = '<svg class="hourly-area-chart" viewBox="0 0 ' + width + ' ' + height + '">' +
          '<g aria-hidden="true">' + grid + eixo + series + '</g>' + alvos + '</svg>';
        chart.querySelectorAll('.period-chart-focus').forEach((alvo, indice) => {
          function atualizarDetalhe() { detail.textContent = detalhes(pontos[indice]); }
          alvo.addEventListener('pointermove', atualizarDetalhe);
          alvo.addEventListener('pointerleave', () => { if (root.activeElement !== alvo) detail.textContent = ''; });
          alvo.addEventListener('focus', atualizarDetalhe);
          alvo.addEventListener('blur', () => { detail.textContent = ''; });
          alvo.addEventListener('click', atualizarDetalhe);
        });
      }

      function renderHourlyChart(items) {
        const chart = root.getElementById('hourlyChart');
        const data = (Array.isArray(items) ? items : []).filter(function (item) {
          return item.incoming != null || item.closed != null;
        });

        if (data[0]?.date) return renderPeriodChart(chart, data);
        root.getElementById('periodChartDetail').textContent = '';
        chart.setAttribute('role', 'img');
        if (data.length === 0) {
          chart.innerHTML = '<div class="empty-state">Nenhum movimento encontrado.</div>';
          return;
        }

        const width = chart.clientWidth;
        const height = chart.clientHeight;
        if (width < 100 || height < 100) return;

        const eixo = [0, 3, 6, 9, 12, 15, 18, 21, 23].map((hour) => ({
          position: hour,
          label: String(hour).padStart(2, '0') + 'h'
        }));
        const padding = {
          top: 24,
          right: 24,
          bottom: 50,
          left: 42
        };
        const plotWidth = width - padding.left - padding.right;
        const plotHeight = height - padding.top - padding.bottom;
        const baseline = padding.top + plotHeight;
        const maxValue = data.reduce((max, item) => Math.max(max, item.incoming || 0, item.closed || 0), 1);
        const scaleMax = Math.max(4, Math.ceil(maxValue * 1.08 / 4) * 4);

        function xPosition(position) {
          return padding.left + position / 23 * plotWidth;
        }

        function yPosition(value) {
          return (
            padding.top +
            (1 - Number(value || 0) / scaleMax) * plotHeight
          );
        }

        function createPoints(field) {
          return data.flatMap(function (item) {
            if (item[field] == null) return [];
            return [{
              x: xPosition(Number(item.hour)),
              y: yPosition(item[field]),
              value: Number(item[field]),
              label: item.hour + 'h'
            }];
          });
        }

        function createLinePath(points) {
          return points.map(function (point, index) {
            return (
              (index === 0 ? 'M ' : 'L ') +
              point.x.toFixed(1) +
              ' ' +
              point.y.toFixed(1)
            );
          }).join(' ');
        }

        function createAreaPath(points) {
          if (points.length === 0) {
            return '';
          }

          return (
            'M ' +
            points[0].x.toFixed(1) +
            ' ' +
            baseline.toFixed(1) +
            ' ' +
            points.map(function (point) {
              return (
                'L ' +
                point.x.toFixed(1) +
                ' ' +
                point.y.toFixed(1)
              );
            }).join(' ') +
            ' L ' +
            points[points.length - 1].x.toFixed(1) +
            ' ' +
            baseline.toFixed(1) +
            ' Z'
          );
        }

        function createPointCircles(points, className, seriesName) {
          return points.map(function (point) {
            return (
              '<circle class="' +
              className +
              '" cx="' +
              point.x.toFixed(1) +
              '" cy="' +
              point.y.toFixed(1) +
              '" r="4.5">' +
                '<title>' +
                  escapeHtml(
                    point.label +
                    ' · ' +
                    seriesName +
                    ': ' +
                    point.value
                  ) +
                '</title>' +
              '</circle>'
            );
          }).join('');
        }

        function createValueLabels(points, otherPoints, series) {
          return points.map(function (point, index) {
            const other = otherPoints[index];
            const above = !other || point.y < other.y ||
              (point.y === other.y && series === 'incoming');
            const y = point.y + (above ? -11 : 21);
            return '<text class="chart-point-value chart-value-' + series +
              '" x="' + point.x.toFixed(1) + '" y="' + y.toFixed(1) +
              '" text-anchor="middle">' + formatNumber(point.value) + '</text>';
          }).join('');
        }

        let grid = '';

        for (let lineIndex = 0; lineIndex <= 4; lineIndex += 1) {
          const y =
            padding.top +
            lineIndex / 4 * plotHeight;
          const labelValue = Math.round(
            scaleMax * (1 - lineIndex / 4)
          );

          grid +=
            '<line class="chart-grid-line" x1="' +
            padding.left +
            '" y1="' +
            y.toFixed(1) +
            '" x2="' +
            (width - padding.right) +
            '" y2="' +
            y.toFixed(1) +
            '"></line>' +
            '<text class="chart-axis-label" x="' +
            (padding.left - 8) +
            '" y="' +
            (y + 4).toFixed(1) +
            '" text-anchor="end">' +
            labelValue +
            '</text>';
        }

        const axisLabels = eixo.map(function ({ position, label }) {
          return (
            '<text class="chart-axis-label" x="' +
            xPosition(position).toFixed(1) +
            '" y="' +
            (height - 10) +
            '" text-anchor="middle">' +
            label +
            '</text>'
          );
        }).join('');

        const incomingPoints = createPoints('incoming');
        const closedPoints = createPoints('closed');
        chart.innerHTML =
          '<svg class="hourly-area-chart" viewBox="0 0 ' +
          width +
          ' ' +
          height +
          '" aria-hidden="true">' +
            grid +
            '<path class="chart-area-incoming" d="' +
              createAreaPath(incomingPoints) +
            '"></path>' +
            '<path class="chart-area-closed" d="' +
              createAreaPath(closedPoints) +
            '"></path>' +
            '<path class="chart-line-incoming" d="' +
              createLinePath(incomingPoints) +
            '"></path>' +
            '<path class="chart-line-closed" d="' +
              createLinePath(closedPoints) +
            '"></path>' +
            createPointCircles(
              incomingPoints,
              'chart-point-incoming',
              'Recebidos'
            ) +
            createPointCircles(
              closedPoints,
              'chart-point-closed',
              'Fechados'
            ) +
            createValueLabels(incomingPoints, closedPoints, 'incoming') +
            createValueLabels(closedPoints, incomingPoints, 'closed') +
            axisLabels +
          '</svg>';
      }

      function renderAging(items, total) {
        const data = Array.isArray(items) ? items : [];
        const safeTotal = Number(total || 0);

        root.getElementById('agingNote').textContent =
          'Distribuição dos ' + formatNumber(safeTotal) + ' casos por horas comerciais';

        root.getElementById('agingStack').innerHTML = data.map(function (item) {
          const width = safeTotal > 0
            ? Number(item.count || 0) / safeTotal * 100
            : 0;
          return (
            '<span class="aging-segment" style="width:' +
            width +
            '%;background:' +
            escapeHtml(item.color) +
            '" title="' +
            escapeHtml(item.label + ': ' + item.count) +
            '"></span>'
          );
        }).join('');

        root.getElementById('agingList').innerHTML = data.map(function (item) {
          return (
            '<div class="aging-item">' +
              '<span class="aging-color" style="background:' +
                escapeHtml(item.color) +
              '"></span>' +
              '<span>' + escapeHtml(item.label) + '</span>' +
              '<strong class="aging-count">' +
                formatNumber(item.count) +
              '</strong>' +
            '</div>'
          );
        }).join('');
      }

      function renderDepartments(items) {
        const data = Array.isArray(items) ? items : [];
        const container = root.getElementById('departmentBars');

        if (!data.length) {
          container.innerHTML =
            '<div class="empty-state">Nenhum departamento encontrado.</div>';
          return;
        }

        const max = Math.max.apply(
          null,
          data.map(function (item) {
            return Number(item.value || 0);
          }).concat([1])
        );

        container.innerHTML = data.map(function (item) {
          const value = Number(item.value || 0);
          const label = item.label || 'Sem departamento';
          const segments = Array.isArray(item.segments) ? item.segments : [];
          const segmentHtml = segments
            .filter(function (segment) {
              return Number(segment.count || 0) > 0;
            })
            .map(function (segment) {
              const count = Number(segment.count || 0);
              const tooltip =
                label + ' · ' + segment.label + ': ' +
                formatNumber(count) +
                (count === 1 ? ' caso' : ' casos');
              return (
                '<span class="department-segment" tabindex="0" style="width:' +
                  (value > 0 ? count / value * 100 : 0) +
                  '%;background:' + escapeHtml(segment.color) +
                '" title="' + escapeHtml(tooltip) +
                '" aria-label="' + escapeHtml(tooltip) + '"></span>'
              );
            });

          const unclassified = Number(item.unclassified || 0);
          if (unclassified > 0) {
            const tooltip =
              label + ' · Sem duração válida: ' +
              formatNumber(unclassified) +
              (unclassified === 1 ? ' caso' : ' casos');
            segmentHtml.push(
              '<span class="department-segment" tabindex="0" style="width:' +
                (value > 0 ? unclassified / value * 100 : 0) +
                '%;background:#b9beb7" title="' + escapeHtml(tooltip) +
                '" aria-label="' + escapeHtml(tooltip) + '"></span>'
            );
          }

          const totalTooltip =
            label + ': ' + formatNumber(value) +
            (value === 1 ? ' caso aberto' : ' casos abertos');
          return (
            '<div class="department-row">' +
              '<span class="department-label" title="' +
                escapeHtml(label) +
              '">' + escapeHtml(label) + '</span>' +
              '<span class="department-track" title="' + escapeHtml(totalTooltip) + '">' +
                '<span class="department-stack" style="width:' +
                  (value / max * 100) +
                '%">' + segmentHtml.join('') + '</span>' +
              '</span>' +
              '<strong class="department-value" title="' + escapeHtml(totalTooltip) + '">' +
                formatNumber(value) +
              '</strong>' +
            '</div>'
          );
        }).join('');
      }

      function renderCriticalCases(items) {
        const data = Array.isArray(items) ? items : [];

        if (!data.length) {
          root.getElementById('criticalCases').innerHTML =
            '<tr><td class="empty-state" colspan="5">Nenhum caso crítico encontrado.</td></tr>';
          return;
        }

        root.getElementById('criticalCases').innerHTML = data.map(function (item) {
          return (
            '<tr>' +
              '<td title="' + escapeHtml(item.number) + '">' +
                escapeHtml(item.number) +
              '</td>' +
              '<td class="case-age">' + escapeHtml(item.age) + '</td>' +
              '<td title="' + escapeHtml(item.department || 'Sem departamento') + '">' +
                escapeHtml(item.department || 'Sem departamento') +
              '</td>' +
              '<td title="' + escapeHtml(item.owner) + '">' +
                escapeHtml(item.owner) +
              '</td>' +
              '<td title="' + escapeHtml(item.status) + '">' +
                escapeHtml(item.status) +
              '</td>' +
            '</tr>'
          );
        }).join('');
      }

      function renderOwners(items) {
        const data = Array.isArray(items) ? items : [];
        const max = Math.max.apply(
          null,
          data.map(function (item) {
            return Number(item.value || 0);
          }).concat([1])
        );

        root.getElementById('ownerBars').innerHTML = data.map(function (item) {
          const value = Number(item.value || 0);
          return (
            '<div class="hbar-row">' +
              '<span class="hbar-label" title="' +
                escapeHtml(item.label) +
              '">' +
                escapeHtml(item.label) +
              '</span>' +
              '<span class="hbar-track"><span class="hbar-fill" style="width:' +
                (value / max * 100) +
              '%"></span></span>' +
              '<strong class="hbar-value">' + formatNumber(value) + '</strong>' +
            '</div>'
          );
        }).join('');
      }

      function renderClosures(data) {
        const summary = data.closedByAnalyst || {};
        const list = root.getElementById('closureList');
        const message = root.getElementById('closureMessage');
        const today = new Intl.DateTimeFormat('pt-BR', {
          timeZone: data.timeZone || 'America/Sao_Paulo',
          dateStyle: 'short'
        });
        const currentDay = data.updatedAt && today.format(new Date(data.updatedAt)) === today.format(new Date());
        const valid = data.periodo || currentDay;
        const items = valid && Array.isArray(summary.items) ? summary.items : [];
        root.getElementById('closureTitle').textContent = data.periodo
          ? 'Fechamentos por analista' : 'Fechados hoje por analista';

        const maximo = Math.max(1, ...items.map(({ value }) => value));
        list.innerHTML = items.map(function (item) {
          const escala = data.periodo ? ' style="--analyst-volume:' + item.value / maximo * 100 + '%"' : '';
          return '<li class="closure-item"' + escala + '><span>' + escapeHtml(item.label) +
            '</span><strong class="closure-count">' + formatNumber(item.value) + '</strong></li>';
        }).join('');
        const note = root.getElementById('closureNote');
        note.hidden = Boolean(data.periodo);
        note.textContent = '2 ou mais casos' +
          (valid && summary.usesCaseOwner ? ' · por proprietário do caso' : '');
        message.hidden = items.length > 0;
        message.textContent = valid
          ? summary.message || (data.periodo
            ? 'Nenhum analista com 2 ou mais fechamentos no período.'
            : 'Nenhum analista com 2 ou mais fechamentos hoje.')
          : 'Aguardando os dados de fechamento de hoje.';
      }

      function renderWarnings(warnings) {
        const banner = root.getElementById('warningBanner');
        const data = Array.isArray(warnings) ? warnings : [];

        if (!data.length) {
          banner.classList.remove('visible');
          banner.textContent = '';
          return;
        }

        banner.textContent = 'Atenção: ' + data.join(' · ');
        banner.classList.add('visible');
      }

      function updateConnectionState(data) {
        const badge = root.getElementById('liveBadge');
        const dot = root.getElementById('connectionDot');
        const connectionText = root.getElementById('connectionText');

        badge.className = 'live-badge';
        dot.className = 'connection-dot';

        if (data.stale) {
          badge.classList.add('stale');
          dot.classList.add('stale');
          badge.textContent = 'Últimos dados válidos';
          connectionText.textContent =
            'Dados indisponíveis · exibindo a última leitura';
        } else {
          badge.textContent = data.periodo ? 'Consulta por período' : 'Atualizado';
          connectionText.textContent = data.periodo
            ? 'Período de ' + exibirData_(data.periodo.dataInicio) + ' a ' + exibirData_(data.periodo.dataFim) :
            'Demonstração com dados fictícios';
        }
      }

      function renderHistoryBreakdown(data) {
        const { quantidade, faixas } = data.resolucao;
        const closed = data.kpis.closedToday;
        const faixasRotulos = ['Rápidos', 'Dentro do prazo', 'Acima do prazo', 'Críticos'];
        const cores = ['var(--green-dark)', 'var(--green)', 'var(--yellow)', 'var(--red)'];
        root.getElementById('historyAge').innerHTML = quantidade
          ? '<div class="history-age-stack history-segments" aria-hidden="true">' +
            faixas.map((valor, indice) => '<span style="width:' + valor / quantidade * 100 +
              '%;background:' + cores[indice] + '"></span>').join('') + '</div>' + faixas.map((valor, indice) => {
            const percentual = valor / quantidade * 100;
            return '<div class="history-age-row"><span>' + faixasRotulos[indice] + '</span>' +
              '<div class="history-age-track" aria-hidden="true"><span style="width:' + percentual +
              '%;background:' + cores[indice] + '"></span></div><strong>' + formatNumber(valor) +
              ' · ' + formatPercent(percentual) + '</strong></div>';
          }).join('') + (quantidade < closed ? '<p class="panel-note">' +
            formatNumber(closed - quantidade) + ' casos sem duração registrada</p>' : '')
          : '<p class="empty-state">Nenhum fechamento com duração registrada.</p>';

        const departamentos = data.departamentos.slice(0, 5);
        const maiorVolume = departamentos[0]?.closed || 1;
        const lista = root.getElementById('historyDepartmentRows');
        lista.hidden = !departamentos.length;
        root.getElementById('historyDepartmentEmpty').hidden = Boolean(departamentos.length);
        root.getElementById('historyDepartmentLegend').hidden = !departamentos.length;
        lista.innerHTML = departamentos.map(({ label, closed: total, comDuracao, rapidos, noPrazo }) => {
          const segmentos = [
            ['within', rapidos], ['sla', noPrazo - rapidos], ['late', comDuracao - noPrazo], ['unknown', total - comDuracao]
          ].filter(([, valor]) => valor > 0).map(([classe, valor]) =>
            '<span class="history-' + classe + '" style="width:' + valor / total * 100 + '%"></span>'
          ).join('');
          const descricao = formatNumber(total) + ' fechados · ' + formatPercent(total / closed * 100) + ' do total' +
            (comDuracao ? ' · Rápidos ' + formatPercent(rapidos / comDuracao * 100) +
              ' · No prazo ' + formatPercent(noPrazo / comDuracao * 100) : '') +
            (comDuracao < total ? ' · ' + formatNumber(total - comDuracao) + ' sem duração' : '');
          return '<li class="history-department" title="' + escapeHtml(descricao) + '"><div class="history-department-heading">' +
            '<h3 class="history-department-name">' + escapeHtml(label) + '</h3>' +
            '<span class="history-department-volume"><strong>' + formatNumber(total) + '</strong></span></div>' +
            '<div class="history-department-track" aria-hidden="true"><div class="history-segments" style="width:' +
            total / maiorVolume * 100 + '%">' + segmentos + '</div></div></li>';
        }).join('');
      }

      function renderDashboard(data) {
        const modoAlterado = Boolean(dashboardData?.periodo) !== Boolean(data.periodo);
        dashboardData = data;
        const periodo = data.periodo;
        root.getElementById('slideControls').hidden = Boolean(periodo);
        root.getElementById('slideProgress').hidden = Boolean(periodo);
        root.getElementById('backlogOverview').hidden = Boolean(periodo);
        root.getElementById('historyDepartments').hidden = !periodo;
        root.getElementById('historyAge').hidden = !periodo;
        root.getElementById('overviewSlide').classList.toggle('historico', Boolean(periodo));
        root.querySelector('.dashboard').classList.toggle('period-mode', Boolean(periodo));
        root.getElementById('periodMovement').hidden = !periodo;
        root.getElementById('movementTitle').textContent = periodo ? 'Movimento de casos no período' : 'Casos recebidos x fechados';
        root.getElementById('departmentTitle').textContent = periodo ? 'Prazo de resolução' : 'Envelhecimento do backlog';
        root.getElementById('agingNote').textContent = 'Distribuição dos casos por horas comerciais';
        if (modoAlterado) {
          showSlide(0);
          restartSlideRotation();
        }
        root.getElementById('periodButton').textContent = periodo ? 'Editar período' : 'Período';
        if (!periodo) {
          root.getElementById('movementNote').textContent = 'Total acumulado no dia · atualizado até a última consulta';
          root.getElementById('hourlyChart').setAttribute('aria-label', 'Total acumulado de casos recebidos e fechados por hora');
        }
        root.getElementById('updated').textContent =
          data.updatedLabel || 'Horário indisponível';
        renderKpis(data);
        renderHourlyChart(data.hourly);
        if (periodo) {
          const saldo = data.kpis.closedToday - data.kpis.incomingToday;
          root.getElementById('periodBalance').textContent = (saldo > 0 ? '+' : '') + formatNumber(saldo) + ' casos';
          renderHistoryBreakdown(data);
        } else {
          renderAging(data.aging, data.kpis && data.kpis.openNow);
          renderDepartments(data.departments);
          renderCriticalCases(data.criticalCases);
          renderOwners(data.owners);
        }
        renderClosures(data);
        renderWarnings(data.warnings);
        updateConnectionState(data);
      }

      function setLoading(loading, noDialogo = false) {
        consultandoNoDialogo = loading && noDialogo;
        const button = root.getElementById('refreshButton');
        button.disabled = loading;
        for (const id of ['periodButton', 'periodApply', 'periodToday', 'periodClose', 'periodStart', 'periodEnd']) {
          root.getElementById(id).disabled = consultandoNoDialogo;
        }
        button.textContent = loading ? 'Atualizando...' : 'Atualizar agora';
      }

      function handleLoadSuccess(data) {
        setLoading(false);
        renderDashboard(data);
      }

      function handleLoadFailure(error) {
        setLoading(false);
        const fallback = dashboardData ? { ...dashboardData } : null;
        const message =
          error && error.message
            ? error.message
            : 'Falha desconhecida ao carregar o painel.';

        if (fallback) {
          fallback.stale = true;
          fallback.error = message;
          renderDashboard(fallback);
          return;
        }

        const badge = root.getElementById('liveBadge');
        const dot = root.getElementById('connectionDot');
        badge.className = 'live-badge error';
        badge.textContent = 'Sem dados';
        dot.className = 'connection-dot error';
        root.getElementById('updated').textContent = 'Falha na atualização';
        root.getElementById('closureMessage').textContent = 'Dados de fechamento indisponíveis.';
        root.getElementById('connectionText').textContent = message;
        root.getElementById('warningBanner').textContent =
          'Não foi possível carregar os dados.';
        root.getElementById('warningBanner').classList.add('visible');
      }

      async function loadDashboard(periodo = dashboardData?.periodo || null, aplicarPeriodo = false) {
        if (consultandoNoDialogo || (!aplicarPeriodo && consultaAtual)) return;
        const anterior = consultaAtual;
        const consulta = new AbortController();
        consultaAtual = consulta;
        anterior?.abort();
        setLoading(true, aplicarPeriodo);
        try {
          const dados = await Demo.email(periodo);
          if (consultaAtual !== consulta) return false;
          handleLoadSuccess(dados);
          return true;
        } catch (error) {
          if (consultaAtual !== consulta) return false;
          if (aplicarPeriodo) {
            setLoading(false);
            root.getElementById('periodMessage').textContent = error.message;
            return false;
          }
          handleLoadFailure(error);
          if (periodo) {
            root.getElementById('warningBanner').textContent = error.message;
            root.getElementById('warningBanner').classList.add('visible');
          }
          return false;
        } finally {
          if (consultaAtual === consulta) consultaAtual = null;
        }
      }

      function restartSlideProgress() {
        const progress = root.getElementById('slideProgress');
        progress.classList.remove('running');
        void progress.offsetWidth;
        progress.classList.add('running');
      }

      function showSlide(index) {
        const slides = root.querySelectorAll('.slide');
        const dots = root.querySelectorAll('.slide-dot');
        currentSlide = (index + slides.length) % slides.length;

        slides.forEach(function (slide, slideIndex) {
          const active = slideIndex === currentSlide;
          slide.classList.toggle('active', active);
          slide.setAttribute('aria-hidden', active ? 'false' : 'true');
        });

        dots.forEach(function (dot, dotIndex) {
          dot.classList.toggle('active', dotIndex === currentSlide);
        });

        root.getElementById('slideStatus').textContent =
          'Tela ' +
          (currentSlide + 1) +
          ' de ' +
          slides.length +
          ' · ' +
          SLIDE_LABELS[currentSlide];

        restartSlideProgress();
      }

      function restartSlideRotation() {
        if (slideTimer) {
          window.clearInterval(slideTimer);
          slideTimer = null;
        }
        if (dashboardData?.periodo) return;

        slideTimer = window.setInterval(function () {
          showSlide(currentSlide + 1);
        }, SLIDE_ROTATION_MS);
      }

      function moveSlide(step) {
        showSlide(currentSlide + step);
        restartSlideRotation();
      }

      function initialize() {

        const dialog = root.getElementById('periodDialog');
        const inicio = root.getElementById('periodStart');
        const fim = root.getElementById('periodEnd');
        const message = root.getElementById('periodMessage');

        root.getElementById('periodButton').addEventListener('click', function () {
          const hoje = formatarData_(new Date(), PAINEL_CONFIG.fusoHorarioPadrao);
          inicio.max = fim.max = hoje;
          inicio.value = dashboardData?.periodo?.dataInicio || hoje;
          fim.value = dashboardData?.periodo?.dataFim || hoje;
          root.getElementById('periodToday').hidden = !dashboardData?.periodo;
          message.textContent = '';
          dialog.showModal();
        });
        root.getElementById('periodClose').addEventListener('click', () => dialog.close());
        dialog.addEventListener('cancel', (event) => {
          if (consultandoNoDialogo) event.preventDefault();
        });

        async function aplicar(periodo) {
          message.textContent = 'Consultando…';
          if (await loadDashboard(periodo, true)) dialog.close();
        }

        root.getElementById('periodForm').addEventListener('submit', (event) => {
          event.preventDefault();
          if (inicio.value > fim.value) {
            message.textContent = 'A data De deve ser igual ou anterior à data Até.';
            return;
          }
          aplicar({ dataInicio: inicio.value, dataFim: fim.value });
        });
        root.getElementById('periodToday').addEventListener('click', () => aplicar(null));

        root.getElementById('refreshButton').addEventListener('click', function () {
          loadDashboard();
        });

        root.getElementById('fullscreenButton').addEventListener('click', function () {
          const action = document.fullscreenElement
            ? document.exitFullscreen()
            : host.requestFullscreen();

          if (action && action.catch) {
            action.catch(function (error) {
              console.warn('O navegador bloqueou a tela cheia.', error);
            });
          }
        });

        root.getElementById('previousSlide').addEventListener('click', function () {
          moveSlide(-1);
        });

        root.getElementById('nextSlide').addEventListener('click', function () {
          moveSlide(1);
        });

        document.addEventListener('keydown', function (event) {
          if (dialog.open || dashboardData?.periodo) return;
          if (event.key === 'ArrowLeft') {
            moveSlide(-1);
          } else if (event.key === 'ArrowRight') {
            moveSlide(1);
          }
        });

        const resizeChart = function () {
          if (dashboardData) renderHourlyChart(dashboardData.hourly);
        };
        if (typeof ResizeObserver === 'function') {
          new ResizeObserver(resizeChart).observe(root.getElementById('hourlyChart'));
        } else {
          window.addEventListener('resize', resizeChart);
        }

        showSlide(0);
        restartSlideRotation();
        loadDashboard();
        window.setInterval(function () {
          if (!dialog.open) loadDashboard();
        }, CLIENT_REFRESH_MS);

        window.setInterval(function () {
          if (!dialog.open && !dashboardData?.periodo) window.location.reload();
        }, 6 * 60 * 60 * 1000);
      }

      initialize();
    }());
  }

  iniciarPainel();
}());
