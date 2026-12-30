'use strict';

const byId = (id) => document.getElementById(id);
const integer = new Intl.NumberFormat('pt-BR');
const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const form = byId('period-form');
const start = byId('start');
const end = byId('end');
const result = byId('history-result');
const feedback = byId('history-feedback');
let today;
let loading = false;

const count = (value) => value == null ? '—' : integer.format(value);
const rate = (value) => value == null ? '—' : decimal.format(value) + '%';
const readableDate = (iso) => iso.split('-').reverse().join('/');

function duration(seconds) {
  if (seconds == null) return '—';
  const minutes = Math.floor(seconds / 60);
  return String(minutes).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
}

function fillTable(id, data, fields, emptyText) {
  const rows = data.map((item) => {
    const row = document.createElement('tr');
    const name = document.createElement('th');
    name.scope = 'row';
    name.textContent = item.name;
    row.append(name);
    for (const field of fields) {
      const cell = document.createElement('td');
      cell.textContent = count(item[field]);
      row.append(cell);
    }
    return row;
  });
  if (!rows.length) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = fields.length + 1;
    cell.className = 'empty-row';
    cell.textContent = emptyText;
    row.append(cell);
    rows.push(row);
  }
  byId(id).replaceChildren(...rows);
}

function showNote(id, message) {
  const note = byId(id);
  note.textContent = message;
  note.hidden = !message;
}

function renderTrend(data) {
  byId('trend-heading').textContent = 'Chamadas atendidas por ' + (data.trendUnit === 'hour' ? 'hora' : 'dia');
  const peak = Math.max(1, ...data.trend.map(({ answered }) => answered));
  byId('trend').replaceChildren(...data.trend.map(({ label, answered }) => {
    const item = document.createElement('li');
    const bar = document.createElement('span');
    const value = document.createElement('b');
    const date = document.createElement('span');
    bar.className = 'trend-bar';
    bar.style.setProperty('--bar-height', (answered / peak * 82) + '%');
    value.textContent = count(answered);
    date.className = 'trend-label';
    date.textContent = label;
    bar.append(value);
    item.append(bar, date);
    return item;
  }));
  showNote('trend-note', data.withoutTimestamp ?
    count(data.withoutTimestamp) + ' chamada(s) atendida(s) sem horário identificável neste período.' : '');
}

function render(data) {
  today = data.today;
  start.max = end.max = today;
  start.value = data.start;
  end.value = data.end;
  byId('result-scope').textContent = readableDate(data.start) + ' a ' + readableDate(data.end) +
    (data.partial ? ' · Hoje parcial até ' + data.through.slice(11, 16) : '');
  for (const id of ['finalized', 'answered', 'unanswered']) byId(id).textContent = count(data[id]);
  byId('answer-rate').textContent = data.answerRate == null ? '' : rate(data.answerRate) + ' das chamadas com desfecho';
  byId('lost-limit').textContent = count(data.lostAboveLimit) + ' após o limite de espera';
  byId('within-limit').textContent = rate(data.withinLimitRate);
  byId('wait-samples').textContent = data.waitSamples ?
    'Entre ' + count(data.waitSamples) + ' atendidas com espera registrada' : 'Sem espera registrada no período';
  byId('average-wait').textContent = duration(data.averageWait);
  byId('average-talk').textContent = duration(data.averageTalk);
  renderTrend(data);
  fillTable('history-queues', data.queues, ['offered', 'answered', 'unanswered'], 'Sem dados por fila no período.');
  fillTable('history-agents', data.agents, ['answered'], 'Sem atendimentos atribuídos no período.');
  showNote('agent-note', data.unattributed ?
    count(data.unattributed) + ' chamada(s) atendida(s) sem agente identificado.' : '');
  result.hidden = false;
}

async function query(parameters = '') {
  if (loading) return;
  loading = true;
  for (const button of form.querySelectorAll('button')) button.disabled = true;
  feedback.dataset.error = 'false';
  feedback.textContent = 'Consultando…';
  try {
    const response = await fetch('api/history' + (parameters ? '?' + parameters : ''), { cache: 'no-store' });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Falha na consulta.');
    render(data);
    feedback.textContent = '';
  } catch (error) {
    feedback.dataset.error = 'true';
    const message = error instanceof TypeError || error instanceof SyntaxError ?
      'Não foi possível carregar o histórico.' : error.message;
    feedback.textContent = message + (result.hidden ? '' : ' Exibindo a última consulta concluída.');
  } finally {
    for (const button of form.querySelectorAll('button')) button.disabled = false;
    loading = false;
  }
}

function submit() {
  query(new URLSearchParams({ inicio: start.value, fim: end.value }).toString());
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  submit();
});

for (const button of form.querySelectorAll('[data-days]')) {
  button.addEventListener('click', () => {
    const anchor = new Date((today || new Date().toISOString().slice(0, 10)) + 'T00:00:00Z');
    anchor.setUTCDate(anchor.getUTCDate() - 1);
    end.value = anchor.toISOString().slice(0, 10);
    anchor.setUTCDate(anchor.getUTCDate() - (Number(button.dataset.days) - 1));
    start.value = anchor.toISOString().slice(0, 10);
    submit();
  });
}

query();
