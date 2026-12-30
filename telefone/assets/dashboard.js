'use strict';

const byId = (id) => document.getElementById(id);
const integer = new Intl.NumberFormat('pt-BR');
const percent = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const collator = new Intl.Collator('pt-BR', { sensitivity: 'base' });
const agentStates = { available: 'Disponível', in_call: 'Em chamada' };
const metrics = ['callsWaiting', 'agentsInCall', 'agentsAvailable', 'callsTotal', 'callsAnswered', 'callsLost'];
const refreshButton = byId('refresh');
const fullscreenButton = byId('fullscreen');
const progress = byId('progress');
const chartHost = byId('chart');
const chartCountdown = byId('chart-countdown');
const hourglass = byId('chart-hourglass');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const chartModeButtons = document.querySelectorAll('[data-chart-mode]');
// Limites de exemplo. Os valores da operação ficam fora do repositório.
const LIMITS = { waitSeconds: 45, lostRate: 8, averageWaitSeconds: 45 };
const RETRY_SECONDS = 15;
const CHART_ROTATION_MS = 30_000;
let loading = false;
let timer;
let hasData = false;
let chartData;
let chartMode = 'cumulative';
let chartRotationTimer;
let chartRotationAt;
let hourglassFlip;

function duration(seconds) {
  if (seconds == null) return '—';
  const minutes = String(Math.floor(seconds / 60)).padStart(2, '0');
  return minutes + ':' + String(seconds % 60).padStart(2, '0');
}

function renderSource(id, source) {
  const element = byId(id);
  element.dataset.stale = String(source.stale);
  if (!source.updatedAt) {
    element.removeAttribute('datetime');
    element.textContent = source.stale ? 'Coleta indisponível' : 'Aguardando coleta';
    return;
  }
  element.dateTime = source.updatedAt;
  element.textContent = (source.stale ? 'Última coleta válida ' : 'Coleta às ') + source.updatedAt.slice(11, 19);
}

function renderAgents(data) {
  const online = data.agents.filter((agent) => Object.hasOwn(agentStates, agent.state));
  online.sort((a, b) => a.state.localeCompare(b.state) || collator.compare(a.name, b.name));
  const list = byId('online-list');
  const items = online.map((agent) => {
    const item = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = agent.name;
    const state = document.createElement('span');
    state.className = 'agent-status';
    state.dataset.state = agent.state;
    state.textContent = agentStates[agent.state];
    item.append(name, state);
    return item;
  });
  list.replaceChildren(...items);
  byId('online-count').textContent = data.sources.live.updatedAt ? integer.format(online.length) : '—';
  byId('online-empty').hidden = online.length > 0;
  byId('online-empty').textContent = data.sources.live.updatedAt
    ? 'Nenhum agente disponível ou em chamada.'
    : 'Presença indisponível no momento.';

  const ranked = data.sources.daily.updatedAt ? data.agents.filter((agent) => agent.answered > 0) : [];
  ranked.sort((a, b) => b.answered - a.answered || collator.compare(a.name, b.name));
  const rows = ranked.map((agent) => {
    const row = document.createElement('tr');
    const name = document.createElement('th');
    name.scope = 'row';
    name.textContent = agent.name;
    const answered = document.createElement('td');
    answered.textContent = integer.format(agent.answered);
    row.append(name, answered);
    return row;
  });
  byId('ranking-body').replaceChildren(...rows);
  byId('ranking').hidden = rows.length === 0;
  byId('ranking-empty').hidden = rows.length > 0;
  byId('ranking-empty').textContent = data.sources.daily.updatedAt
    ? 'Ainda não há atendimentos por agente hoje.'
    : 'Relatório de chamadas indisponível no momento.';
  const note = byId('unattributed');
  const count = data.unattributedAnswered;
  note.hidden = !count;
  note.textContent = count === 1
    ? '1 chamada atendida sem agente identificado.'
    : integer.format(count) + ' chamadas atendidas sem agente identificado.';
}

function renderQueues(data) {
  const rows = (data.queues || []).map((queue) => {
    const row = document.createElement('tr');
    const name = document.createElement('th');
    name.scope = 'row';
    name.textContent = queue.name;
    row.append(name);
    for (const key of ['offered', 'answered', 'unanswered']) {
      const cell = document.createElement('td');
      cell.textContent = queue[key] == null ? '—' : integer.format(queue[key]);
      row.append(cell);
    }
    return row;
  });
  byId('queues-body').replaceChildren(...rows);
  byId('queues').hidden = rows.length === 0;
  const empty = byId('queues-empty');
  empty.hidden = rows.length > 0;
  empty.textContent = data.sources.daily.updatedAt
    ? 'O relatório ainda não trouxe dados por fila.'
    : 'Dados das filas indisponíveis no momento.';
}

function svgNode(tag, attributes = {}, label = '') {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) {
    node.setAttribute(name, value);
  }
  if (label) node.textContent = label;
  return node;
}

function hourLabel(hour) {
  return String(hour).padStart(2, '0') + 'h';
}

function plotHourly(svg, values, x, y, bottom, slot) {
  const barWidth = Math.min(58, slot * .66);
  const lastHour = values.length - 1;
  let lastLabelX = -Infinity;
  for (const [hour, value] of values.entries()) {
    const latest = hour === lastHour;
    if (!value && !latest) continue;
    const center = x(hour);
    const top = y(value);
    const bar = svgNode('rect', {
      x: center - barWidth / 2, y: value ? top : bottom - 2,
      width: barWidth, height: value ? bottom - top : 2, rx: 2,
      class: 'chart-bar' + (latest ? ' partial' : ''),
    });
    bar.append(svgNode('title', {}, hourLabel(hour) + '–' + hourLabel(hour + 1) +
      ' · ' + integer.format(value) + (value === 1 ? ' chamada' : ' chamadas') + (latest ? ' · parcial' : '')));
    svg.append(bar);
    if (latest || (center - lastLabelX >= 30 && x(lastHour) - center >= 30)) {
      svg.append(svgNode('text', {
        x: center, y: top - 8, 'text-anchor': 'middle', class: 'chart-value',
      }, integer.format(value)));
      lastLabelX = center;
    }
  }
}

function renderChart(data) {
  const cumulative = chartMode === 'cumulative';
  const caption = byId('chart-caption');
  if (!Array.isArray(data.answeredByHour) || !Number.isInteger(data.hourlyThrough)) {
    const message = document.createElement('p');
    message.className = 'chart-empty';
    message.textContent = 'Horários de atendimento indisponíveis no momento.';
    chartHost.replaceChildren(message);
    chartHost.setAttribute('aria-label', message.textContent);
    caption.textContent = '';
    return;
  }

  const lastHour = data.hourlyThrough;
  const hourly = data.answeredByHour.slice(0, lastHour + 1);
  const firstActiveHour = hourly.findIndex((count) => count > 0);
  const startHour = cumulative || firstActiveHour < 0 ? 0 : Math.max(0, firstActiveHour - 1);
  const endHour = cumulative ? 23 : Math.min(23, Math.max(startHour + 5, lastHour + 2));
  let total = 0;
  const totals = hourly.map((count) => total += count);
  const peak = Math.max(0, ...hourly);
  const missing = Math.max(0, data.callsAnswered - total);
  const clock = data.sources.daily.updatedAt?.slice(11, 16);
  caption.textContent = (cumulative ? '00h–' + hourLabel(lastHour) + ' · acumulado'
    : hourLabel(startHour) + '–' + hourLabel(endHour) + ' · ' + hourLabel(lastHour) + ' parcial') +
    ' até a coleta' +
    (clock ? ' das ' + clock : '') +
    (missing ? ' · Sem horário ' + integer.format(missing) : '');
  chartHost.setAttribute('aria-label', cumulative
    ? integer.format(total) + ' chamadas acumuladas até ' + hourLabel(lastHour)
    : 'Chamadas atendidas por hora, com pico de ' + integer.format(peak) + ' chamadas. ' +
      hourLabel(lastHour) + ' parcial.');

  const width = chartHost.clientWidth;
  const height = chartHost.clientHeight;
  if (!width || !height) return;
  const right = width - 18;
  const top = Math.max(32, height * .17);
  const bottom = height - Math.max(31, height * .13);
  const highest = cumulative ? total : peak;
  const roughStep = Math.max(1, highest / 5);
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const step = magnitude * [1, 2, 5, 10].find((factor) => factor * magnitude >= roughStep);
  const maximum = Math.max(step, Math.ceil(highest / step) * step);
  const left = Math.max(41, integer.format(maximum).length * 9 + 14);
  const slot = (right - left) / (endHour - startHour + 1);
  const x = cumulative ? (hour) => left + (right - left) * hour / 23
    : (hour) => left + (hour - startHour + .5) * slot;
  const y = (value) => bottom - (bottom - top) * value / maximum;
  const svg = svgNode('svg', { viewBox: '0 0 ' + width + ' ' + height, class: 'chart-svg', 'aria-hidden': 'true' });
  for (let value = 0; value <= maximum; value += step) {
    const level = y(value);
    svg.append(
      svgNode('line', { x1: left, x2: right, y1: level, y2: level, class: 'chart-grid' }),
      svgNode('text', { x: left - 9, y: level + 4, 'text-anchor': 'end', class: 'chart-axis' }, integer.format(value)),
    );
  }
  const tickStep = Math.max(1, Math.ceil((endHour - startHour) / (width < 480 ? 5 : 8)));
  const ticks = [];
  for (let hour = startHour; hour <= endHour - tickStep; hour += tickStep) ticks.push(hour);
  ticks.push(endHour);
  for (const hour of ticks) {
    svg.append(svgNode('text', {
      x: x(hour), y: bottom + 25, 'text-anchor': 'middle',
      class: 'chart-axis' + (hour > lastHour ? ' future' : ''),
    }, hourLabel(hour)));
  }
  if (!cumulative && (total || !missing)) {
    plotHourly(svg, hourly, x, y, bottom, slot);
  }
  if (cumulative && (total || !missing)) {
    const points = totals.map((value, hour) => x(hour) + ',' + y(value)).join(' ');
    svg.append(
      svgNode('polygon', { points: left + ',' + bottom + ' ' + points + ' ' + x(lastHour) + ',' + bottom, class: 'chart-area' }),
      svgNode('polyline', { points, class: 'chart-line' }),
    );
    let lastLabel;
    const latestLabel = { x: x(lastHour), y: y(total) };
    const separated = (a, b) => !b || Math.abs(a.x - b.x) > 44 || Math.abs(a.y - b.y) > 21;
    for (const [hour, value] of totals.entries()) {
      if (hour !== lastHour && value <= (totals[hour - 1] || 0)) continue;
      const latest = hour === lastHour;
      const position = { x: x(hour), y: y(value) };
      const marker = svgNode('circle', {
        cx: position.x, cy: position.y, r: latest ? 5.5 : 3.5, class: 'chart-marker' + (latest ? ' latest' : ''),
      });
      marker.append(svgNode('title', {}, hourLabel(hour) + ' · ' + integer.format(value) + ' acumuladas'));
      svg.append(marker);
      if (latest || (separated(position, lastLabel) && separated(position, latestLabel))) {
        svg.append(svgNode('text', {
          x: position.x, y: position.y - 12, 'text-anchor': 'middle', class: 'chart-value',
        }, integer.format(value)));
        lastLabel = position;
      }
    }
  }
  chartHost.replaceChildren(svg);
}

function setConnection(message, level) {
  const element = byId('connection');
  element.textContent = message;
  element.dataset.level = level;
}

function setFeedback(message = '') {
  const element = byId('feedback');
  element.textContent = message;
  element.hidden = !message;
}

function renderWaiting(data) {
  const hasQueue = data.callsWaiting > 0;
  const critical = hasQueue && data.longestWaitSeconds > LIMITS.waitSeconds;
  const warning = hasQueue && data.agentsAvailable === 0;
  byId('waiting').dataset.level = critical ? 'critical' : warning ? 'warning' : '';
  const longest = 'Maior espera ' + duration(data.longestWaitSeconds);
  let label = data.callsWaiting == null ? 'Aguardando dados da fila' : hasQueue ? longest : 'Fila sem espera';
  if (critical) {
    label = longest + ' · Acima do limite';
  } else if (warning) {
    label = 'Sem agentes disponíveis · ' + longest;
  }
  byId('longestWait').textContent = label;
}

function startSand() {
  hourglass.classList.remove('sand-running');
  hourglass.style.setProperty('--sand-duration', Math.max(1, chartRotationAt - performance.now()) + 'ms');
  void hourglass.getBoundingClientRect();
  hourglass.classList.add('sand-running');
}

function animateHourglass(flip) {
  hourglassFlip?.cancel();
  hourglassFlip = null;
  if (!flip || reducedMotion.matches) {
    startSand();
    return;
  }
  const animation = hourglass.animate(
    [{ transform: 'rotate(0deg)' }, { transform: 'rotate(180deg)' }],
    { duration: 460, easing: 'ease-in-out', fill: 'forwards' },
  );
  hourglassFlip = animation;
  animation.onfinish = () => {
    if (hourglassFlip === animation) {
      hourglassFlip = null;
      startSand();
      animation.cancel();
    }
  };
}

function scheduleChartRotation(flip = false) {
  window.clearTimeout(chartRotationTimer);
  chartRotationAt = performance.now() + CHART_ROTATION_MS;
  animateHourglass(flip);
  updateChartCountdown();
}

function updateChartCountdown() {
  const remaining = chartRotationAt - performance.now();
  if (remaining <= 0) {
    selectChartMode(chartMode === 'cumulative' ? 'hourly' : 'cumulative');
    return;
  }
  const seconds = Math.ceil(remaining / 1000);
  chartCountdown.textContent = seconds + ' s';
  chartRotationTimer = window.setTimeout(updateChartCountdown, Math.ceil(remaining - (seconds - 1) * 1000));
}

function selectChartMode(mode) {
  const changed = chartMode !== mode;
  chartMode = mode;
  for (const button of chartModeButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.chartMode === mode));
  }
  if (chartData) renderChart(chartData);
  if (chartRotationTimer) scheduleChartRotation(changed);
}

function render(data) {
  for (const key of metrics) {
    byId(key).textContent = data[key] == null ? '—' : integer.format(data[key]);
  }
  renderWaiting(data);
  byId('lostRate').textContent = data.lostRate == null
    ? 'Taxa de abandono —'
    : percent.format(data.lostRate) + '% das ofertadas';
  byId('lost').dataset.level = data.lostRate == null ? '' : data.lostRate > LIMITS.lostRate ? 'critical' : 'good';
  const average = data.averageWaitingTimeSeconds;
  byId('averageWaitingTimeSeconds').textContent = duration(average);
  byId('average').dataset.level = average == null ? '' : average > LIMITS.averageWaitSeconds ? 'critical' : 'good';

  renderSource('live-time', data.sources.live);
  renderSource('daily-time', data.sources.daily);
  byId('updated').textContent = data.updatedAt || 'Aguardando coleta';
  renderAgents(data);
  renderQueues(data);
  chartData = data;
  renderChart(data);
  if (!chartRotationTimer && Array.isArray(data.answeredByHour)) scheduleChartRotation();
  hasData = Boolean(data.sources.live.updatedAt || data.sources.daily.updatedAt);
  const stale = data.sources.live.stale || data.sources.daily.stale;
  if (stale) {
    setConnection(hasData ? 'Dados parciais' : 'Coleta indisponível', hasData ? 'warning' : 'error');
    setFeedback(hasData
      ? 'Parte da coleta falhou. Os horários mostram a última leitura disponível de cada grupo.'
      : 'Dados indisponíveis no momento. Nova tentativa automática em ' + data.nextRefreshSeconds + ' s.');
  } else {
    setConnection('Atualização automática', 'good');
    setFeedback();
  }
}

function schedule(seconds) {
  progress.style.setProperty('--interval', seconds + 's');
  progress.classList.remove('running');
  void progress.offsetWidth;
  progress.classList.add('running');
  timer = window.setTimeout(load, seconds * 1000);
}

async function load(force = false) {
  if (loading) return;
  loading = true;
  window.clearTimeout(timer);
  progress.classList.remove('running');
  refreshButton.disabled = true;
  let next = RETRY_SECONDS;
  if (force) {
    refreshButton.textContent = 'Atualizando…';
    setConnection('Atualizando', 'loading');
  }
  try {
    const response = await fetch(force ? 'api/metrics?refresh=1' : 'api/metrics', { cache: 'no-store' });
    if (!response.ok) throw new Error('Falha na leitura');
    const data = await response.json();
    render(data);
    next = data.nextRefreshSeconds;
  } catch {
    setConnection(hasData ? 'Dados anteriores' : 'Sem conexão', 'error');
    setFeedback(hasData
      ? 'Falha na conexão com o painel. A última leitura permanece na tela.'
      : 'Não foi possível carregar o painel. Nova tentativa automática em ' + RETRY_SECONDS + ' s.');
  } finally {
    loading = false;
    refreshButton.disabled = false;
    refreshButton.textContent = 'Atualizar agora';
    schedule(next);
  }
}

refreshButton.addEventListener('click', () => load(true));
if (!document.fullscreenEnabled) fullscreenButton.hidden = true;
fullscreenButton.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    setFeedback('O navegador bloqueou o modo de tela cheia.');
  }
});
document.addEventListener('fullscreenchange', () => {
  fullscreenButton.textContent = document.fullscreenElement ? 'Sair da tela cheia' : 'Tela cheia';
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
for (const button of chartModeButtons) {
  button.addEventListener('click', () => selectChartMode(button.dataset.chartMode));
}
new ResizeObserver(() => { if (chartData) renderChart(chartData); }).observe(chartHost);
load();
