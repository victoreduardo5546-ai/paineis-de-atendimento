// Tela do painel de chat. Os números vêm de demo/chat.js.
(function () {
'use strict';
// Limites de exemplo.
const CHAT_LIMITES = Object.freeze({
  primeiraRespostaSegundos: 240,
  entreRespostasSegundos: 90,
  atendimentosNormal: 6,
  atendimentosAtencao: 12
});
const parseChatTime = value => typeof value === 'string' && value ? new Date(value).getTime() : NaN;
const view = document.getElementById('painel-chat').attachShadow({ mode: 'open' });
view.append(document.getElementById('painel-chat-conteudo').content.cloneNode(true));

const $=id=>view.getElementById(id);
const nf=new Intl.NumberFormat('pt-BR');
let loading=false,refreshTimer=null,hasData=false,manualPendente=null,lastData=null;
function count(v){return Number.isSafeInteger(v)&&v>=0?nf.format(v):'—'}
function duration(v){if(typeof v!=='number'||!Number.isFinite(v)||v<0)return '—';if(v<60&&v>=1&&!Number.isInteger(v))return nf.format(Math.round(v*10)/10)+'s';const s=Math.round(v);if(v>0&&s===0)return '<1s';if(s<60)return s+'s';if(s<3600)return Math.floor(s/60)+'m '+String(s%60).padStart(2,'0')+'s';return Math.floor(s/3600)+'h '+String(Math.floor((s%3600)/60)).padStart(2,'0')+'m'}
function time(v,tz,full){if(!v||!Number.isFinite(parseChatTime(v)))return '—';try{return new Intl.DateTimeFormat('pt-BR',{timeZone:tz||'America/Sao_Paulo',...(full?{day:'2-digit',month:'2-digit'}:{}),hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(v))}catch(e){return '—'}}
function statusColor(v,target){if(typeof v!=='number'||!Number.isFinite(v)||v<0)return 'neutral';if(v<=target)return 'good';return v<=target/.8?'warning':'critical'}
function metric(key,card,output,target,d){const m=d.metricas&&d.metricas[key];const v=(m&&m.estado==='ok'&&m.amostras>0)?m.segundos:null;$(output).textContent=duration(key==='primeiraResposta'&&typeof v==='number'&&v>=1?Math.round(v):v);$(card).title=m&&m.atualizadoEm?'Coleta '+time(m.atualizadoEm,d.fusoHorario,true)+' · '+count(m.amostras)+' sessões':'';$(card).dataset.retido=String((d.blocosRetidos||[]).includes(key)||key==='resolucao'&&(d.blocosRetidos||[]).includes('encerradas'));$(card).dataset.level=typeof v==='number'&&target?statusColor(v,target):'neutral'}
function svgNode(name,attrs,text){const e=document.createElementNS('http://www.w3.org/2000/svg',name);Object.entries(attrs||{}).forEach(([k,v])=>e.setAttribute(k,String(v)));if(text!=null)e.textContent=String(text);return e}
// A API continua entregando volumes por hora; o acumulado e calculado apenas na tela.
function acumuladoHorarios(encerramentos){
  if(!encerramentos||!encerramentos.validado||!Array.isArray(encerramentos.porHora)||encerramentos.porHora.length!==24)return null;
  const horas=Array(24).fill(null);
  for(const r of encerramentos.porHora){
    if(!r||!Number.isInteger(r.hora)||r.hora<0||r.hora>23||horas[r.hora]!==null||!Number.isSafeInteger(r.ia)||r.ia<0||!Number.isSafeInteger(r.humanos)||r.humanos<0)return null;
    horas[r.hora]=r;
  }
  let ia=0,humanos=0,ultimaHoraComDados=0;
  const acumulado=horas.map((r,hora)=>{ia+=r.ia;humanos+=r.humanos;if(r.ia||r.humanos)ultimaHoraComDados=hora;return {hora,ia,humanos,deltaIA:r.ia,deltaHumano:r.humanos};});
  if(ia!==encerramentos.ia||humanos!==encerramentos.humanos)return null;
  return {acumulado,ultimaHoraComDados};
}
function chart(data,iso,tz){const host=$('chart');host.replaceChildren();const period=data.periodo;
  const title=period?'Encerramentos acumulados por dia':'Encerramentos acumulados por hora';
  $('chartTitle').textContent=title;
  host.setAttribute('aria-label',title+' · Assistente IA e humanos');
  const resultado=period?null:acumuladoHorarios(data.encerramentos);
  if(!period&&!resultado){const msg=document.createElement('p');msg.className='chart-empty';msg.textContent='Aguardando encerramentos classificados e conciliados';host.appendChild(msg);$('chartCaption').textContent='Acumulado desde 00h · hoje';return;}
  let ia=0,humanos=0;
  const rows=period?period.linhas.map(row=>({ia:ia+=row.ia,humanos:humanos+=row.humanos,deltaIA:row.ia,deltaHumano:row.humanos})):resultado.acumulado;
  let hour=period?rows.length-1:resultado.ultimaHoraComDados;
  if(!period){
    if(iso&&Number.isFinite(parseChatTime(iso)))try{hour=Number(new Intl.DateTimeFormat('en-US',{timeZone:tz||'America/Sao_Paulo',hour:'2-digit',hourCycle:'h23'}).format(new Date(iso)))}catch(e){}
    hour=Math.min(23,Math.max(resultado.ultimaHoraComDados,Number.isInteger(hour)?hour:0));
  }
  const axisLabel=i=>period?period.linhas[i].dia.slice(5).split('-').reverse().join('/'):String(i).padStart(2,'0')+'h';
  const w=860,h=270,L=48,R=22,T=25,B=38,plotW=w-L-R,plotH=h-T-B;
  const n=hour+1,upper=Math.max(1,...rows.slice(0,n).flatMap(r=>[r.ia,r.humanos]));
  const yMax=Math.max(4,Math.ceil(upper/4)*4),scaleX=i=>L+plotW*(rows.length===1?.5:i/(rows.length-1)),scaleY=v=>T+plotH*(1-v/yMax);
  const svg=svgNode('svg',{viewBox:'0 0 '+w+' '+h,class:'chart-svg','aria-hidden':'true'});
  const grid=svgNode('g');for(let j=0;j<=4;j++){const v=Math.round(yMax*j/4),y=scaleY(v);grid.appendChild(svgNode('line',{x1:L,x2:w-R,y1:y,y2:y,stroke:'#e4eae6','stroke-width':1}));grid.appendChild(svgNode('text',{x:L-11,y:y+4,'text-anchor':'end',fill:'#8b9798','font-size':12,'font-weight':700},nf.format(v)))}
  const axisStep=period?Math.max(1,Math.ceil((rows.length-1)/7)):3;
  for(let i=0;i<rows.length;i++){if(i%axisStep!==0&&i!==rows.length-1)continue;grid.appendChild(svgNode('text',{x:scaleX(i),y:h-12,'text-anchor':'middle',fill:i>hour?'#c0c8c9':'#7b898b','font-size':12,'font-weight':700},axisLabel(i)))}
  svg.appendChild(grid);
  const pts=key=>rows.slice(0,n).map((r,i)=>[scaleX(i),scaleY(r[key])]);
  const line=arr=>arr.map((xy,i)=>(i?'L':'M')+xy[0].toFixed(2)+' '+xy[1].toFixed(2)).join(' ');
  const series=[['ia','#3c80c7','Assistente IA','deltaIA'],['humanos','#2f7d5b','Humanos','deltaHumano']];
  // Areas primeiro, para que nenhum preenchimento cubra os pontos ou rotulos.
  const areas=svgNode('g',{'pointer-events':'none'});
  series.slice().sort((a,b)=>rows[hour][b[0]]-rows[hour][a[0]]).forEach(([k,color])=>{
    const values=pts(k);if(!values.length)return;
    const base=scaleY(0),last=values[values.length-1];
    areas.appendChild(svgNode('path',{d:line(values)+' L'+last[0]+' '+base+' L'+values[0][0]+' '+base+' Z',fill:color,'fill-opacity':0.13,stroke:'none'}));
  });
  svg.appendChild(areas);
  const markers=[];
  series.forEach(([k,color,label,delta])=>{
    const values=pts(k);if(!values.length)return;
    svg.appendChild(svgNode('path',{d:line(values),fill:'none',stroke:color,'stroke-width':3.6,'stroke-linecap':'round','stroke-linejoin':'round'}));
    values.forEach(([x,y],i)=>{const val=rows[i][k];if(rows[i][delta]>0||i===hour){
      const ponto=svgNode('circle',{cx:x,cy:y,r:i===hour?5:3.5,fill:i===hour?color:'#fff',stroke:color,'stroke-width':2});
      ponto.appendChild(svgNode('title',{},label+' · '+axisLabel(i)+': '+nf.format(val)+' acumuladas (+'+nf.format(rows[i][delta])+(period?' no dia)':' na hora)')));
      markers.push({x,y,i,val,color,k,ponto});
    }});
  });
  markers.forEach(m=>svg.appendChild(m.ponto));
  // Rotulos de todos os marcos existentes; horas sem novos encerramentos continuam sem marcadores.
  // Busca posicoes livres, mantendo os valores junto aos respectivos pontos.
  const ocupados=[];
  const sobrepoe=(a,b)=>a.x1<b.x2&&a.x2>b.x1&&a.y1<b.y2&&a.y2>b.y1;
  markers.sort((a,b)=>a.i-b.i||a.y-b.y).forEach(m=>{
    const label=nf.format(m.val),font=13,half=Math.max(7,label.length*4.0)+3;
    const preferirAcima=m.k==='humanos'||m.y+23>scaleY(0);
    const offsets=preferirAcima?[-10,19,-24,32,-38]:[19,-10,32,-24,-38];
    const candidatos=[];
    offsets.forEach(dy=>[0,-13,13,-24,24].forEach(dx=>{
      const x=Math.min(w-2-half,Math.max(L-half+2,m.x+dx)),y=m.y+dy;
      const box={x1:x-half,x2:x+half,y1:y-font,y2:y+3};
      if(box.y1<1||box.y2>scaleY(0)+15)return;
      const colisao=ocupados.filter(b=>sobrepoe(box,b)).length;
      const pontos=markers.filter(q=>q!==m&&sobrepoe(box,{x1:q.x-5,x2:q.x+5,y1:q.y-5,y2:q.y+5})).length;
      candidatos.push({x,y,box,score:colisao*10000+pontos*100+Math.abs(dx)*1.2+Math.abs(dy)+(dy===offsets[0]?0:8)});
    }));
    candidatos.sort((a,b)=>a.score-b.score);
    const c=candidatos[0]||{x:m.x,y:Math.max(14,m.y-10),box:{x1:m.x-half,x2:m.x+half,y1:m.y-23,y2:m.y-7}};
    ocupados.push(c.box);
    svg.appendChild(svgNode('text',{x:c.x,y:c.y,'text-anchor':'middle',fill:m.color,'font-size':font,'font-weight':800,stroke:'#fff','stroke-width':3.5,'stroke-linejoin':'round','paint-order':'stroke fill','pointer-events':'none',class:'chart-value-label'},label));
  });
  host.appendChild(svg);
  $('chartCaption').textContent=period?'Acumulado de '+axisLabel(0)+' a '+axisLabel(hour):'00h–'+axisLabel(hour)+' · acumulado até a coleta'+(iso&&Number.isFinite(parseChatTime(iso))?' das '+time(iso,tz,false):'');
}
function agentLive(data){const list=$('liveAgents');list.replaceChildren();const a=data.operacao&&data.operacao.agentes;
  $('onlineTotal').textContent=Array.isArray(a)?count(a.filter(x=>x.online).length)+' humanos online':'— humanos online';
  const assistente=data.operacao&&data.operacao.assistente;
  const ia=document.createElement('li');ia.className='mini-item assistente-agent-row';
  const iaNome=document.createElement('span');iaNome.className='agent-name-row';
  const nome=document.createElement('span');nome.className='agent-name';nome.textContent='Assistente';
  const tipo=document.createElement('span');tipo.className='assistente-agent-tag';tipo.textContent='IA';iaNome.append(nome,tipo);
  const iaMeta=document.createElement('span');iaMeta.className='mini-meta';
  iaMeta.textContent=assistente&&assistente.estado==='ok'&&Number.isSafeInteger(assistente.chats)?count(assistente.chats)+(assistente.chats===1?' chat ativo':' chats ativos'):'Sem leitura';
  iaMeta.title=assistente&&assistente.atualizadoEm?'Coleta '+time(assistente.atualizadoEm,data.fusoHorario||'America/Sao_Paulo',false):'Não foi possível confirmar o volume atual da Assistente IA';
  ia.append(iaNome,iaMeta);list.appendChild(ia);
  if(!Array.isArray(a)||!a.length){const li=document.createElement('li');li.className='empty';li.textContent=Array.isArray(a)?'Nenhum humano online':'Presença humana indisponível';list.appendChild(li);return}
  a.forEach(x=>{const li=document.createElement('li');li.className='mini-item';const row=document.createElement('span');row.className='agent-name-row';const dot=document.createElement('i');dot.className='dot'+(x.online?'':' off');const name=document.createElement('span');name.className='agent-name';name.textContent=x.nome||'Agente';row.append(dot,name);const meta=document.createElement('span');meta.className='mini-meta';meta.textContent=count(x.chats)+(Number(x.chats)===1?' chat':' chats')+' · '+(x.cargaUsada!=null&&x.capacidade>0?count(x.cargaUsada)+'/'+count(x.capacidade):'carga —');meta.title=x.status||'';li.append(row,meta);list.appendChild(li)})
}
function ranking(data){const list=$('humanRanking');list.replaceChildren();const r=data.rankings||{},e=data.encerramentos||{};
  $('closedHumanTotal').textContent=Number.isInteger(e.humanos)?count(e.humanos)+' encerradas':'—';
  if(!Array.isArray(r.agentes)||!e.validado){const li=document.createElement('li');li.className='empty';li.textContent='Aguardando classificação por proprietário';list.appendChild(li);return}
  if(!r.agentes.length){const li=document.createElement('li');li.className='empty';li.textContent='Nenhuma sessão encerrada por humano';list.appendChild(li);return}
  r.agentes.forEach(a=>{const li=document.createElement('li');li.className='mini-item';const n=document.createElement('span');n.className='agent-name';n.textContent=a.nome||'Agente';const v=document.createElement('strong');v.textContent=count(a.volume);li.append(n,v);list.appendChild(li)})
}
function departamentos(data){
  const list=$('deptRanking'),info=$('deptCoverage'),foot=$('deptFoot');list.replaceChildren();
  const d=data.departamentosDia;
  function vazio(msg){const li=document.createElement('li');li.className='empty';li.textContent=msg;list.appendChild(li);}
  if(!d||d.estado!=='ok'||!Number.isSafeInteger(d.classificadas)||d.total!==data.volumes.encerradasHoje){info.textContent='—';foot.textContent='Sem leitura do departamento';vazio('Classificação indisponível');return;}
  info.textContent=count(d.classificadas)+' de '+count(d.total)+' classificadas';
  foot.textContent='Genérico '+count(d.padrao)+' · Sem depto. '+count(d.semDepartamento)+(d.outros?' · Demais '+count(d.outros):'');
  foot.title='Percentual entre sessões com departamento informativo. Padrão e vazios não entram no ranking.';
  if(!d.ranking.length){vazio(d.total?'Nenhum departamento informativo':'Nenhuma sessão encerrada');return;}
  d.ranking.forEach(a=>{
    const li=document.createElement('li');li.className='dept-item';
    const line=document.createElement('div');line.className='dept-line';
    const name=document.createElement('span');name.className='dept-name';name.textContent=a.nome;name.title=a.nome;
    const val=document.createElement('strong');val.textContent=count(a.volume)+' · '+nf.format(a.percentual)+'%';
    const track=document.createElement('div');track.className='dept-track';track.setAttribute('aria-hidden','true');
    const fill=document.createElement('div');fill.className='dept-fill';fill.style.width=Math.max(0,Math.min(100,a.percentual))+'%';
    track.appendChild(fill);line.append(name,val);li.append(line,track);list.appendChild(li);
  });
}
function render(d){if(!d||typeof d!=='object')throw Error('Resposta do painel inválida');const tz=d.fusoHorario||'America/Sao_Paulo';if(!d.aguardandoPrimeiraColeta)hasData=true;
  lastData=d; $('updated').textContent=d.aguardandoPrimeiraColeta?'Carregando…':time(d.atualizadoEm,tz,true);
  metric('primeiraResposta','firstCard','first',CHAT_LIMITES.primeiraRespostaSegundos,d);metric('resposta','replyCard','reply',CHAT_LIMITES.entreRespostasSegundos,d);metric('resolucao','resolutionCard','resolution',null,d);
  const active=d.volumes&&d.volumes.atribuidasAgora;$('active').textContent=count(active);$('active').dataset.level=Number.isInteger(active)?(active<=CHAT_LIMITES.atendimentosNormal?'good':active<=CHAT_LIMITES.atendimentosAtencao?'info':'warning'):'neutral';
  const assistenteAtiva=d.operacao&&d.operacao.assistente;$('activeAssistente').textContent=count(assistenteAtiva&&assistenteAtiva.estado==='ok'?assistenteAtiva.chats:null);
  const e=d.encerramentos||{},valid=!!e.validado&&Number.isInteger(e.total)&&Number.isInteger(e.humanos)&&Number.isInteger(e.ia)&&Number.isInteger(e.outros)&&e.total===e.humanos+e.ia+e.outros&&e.total===d.volumes.encerradasHoje;
  const scope=d.periodo?'período':'hoje';
  $('closedAssistente').textContent=valid?count(e.ia):'—';$('closedHuman').textContent=valid?count(e.humanos):'—';$('assistenteShare').textContent=valid&&e.total?nf.format(Math.round(e.ia/e.total*1000)/10)+'% dos encerramentos':'IA · '+scope;$('humanShare').textContent=valid&&e.total?nf.format(Math.round(e.humanos/e.total*1000)/10)+'% dos encerramentos':'Equipe · '+scope;
  ranking(valid?d:Object.assign({},d,{encerramentos:{validado:false}}));departamentos(d);
  chart(valid?d:{encerramentos:{validado:false}},d.atualizadoEmHistorico,tz);
  if(d.periodo){renderPeriodStatus(d);return;}
  agentLive(d);
  let status='Atualizado',level='good',footer='Operação '+time(d.atualizadoEmOperacao,tz,false)+' · Encerradas '+time(d.atualizadoEmHistorico,tz,false)+' · 1ª resp. '+time(d.metricas&&d.metricas.primeiraResposta&&d.metricas.primeiraResposta.atualizadoEm,tz,false);
  if(d.aguardandoPrimeiraColeta){status=d.foraExpediente?'Pausa noturna':'Aguardando dados';level='warning';footer=d.avisoAtualizacao||'Aguardando primeira coleta automática'}
  else if(d.foraExpediente){status='Pausa noturna';level='warning';footer='Coleta pausada · retoma no início do expediente'}
  else if(d.status==='parcial'){status='Dados parciais';level='warning';footer+=' · '+(d.blocosRetidos||[]).length+' bloco(s) pendente(s)'}
  else if(d.dadosDesatualizados){status='Dados anteriores';level='warning';footer+=' · leitura anterior'}
  else if(d.status==='indisponivel'){status='Indisponível';level='error';footer='Coleta indisponível; preservando a última leitura'}
  else if(d.status==='parcial'||!valid){status='Dados parciais';level='warning';footer+=' · classificação pendente'}
  if(!assistenteAtiva||assistenteAtiva.estado!=='ok'){if(level==='good'){status='Dados parciais';level='warning';}footer+=' · Assistente IA sem leitura';}
  if(valid&&e.outros>0)footer+=' · Outros '+count(e.outros); if(d.recuperacaoAutomatica)footer+=' · Recuperação automática';
  $('statePill').textContent=status;$('statePill').dataset.level=level;$('footerText').textContent=footer;$('footerDot').className='dot'+(level==='good'?'':' off');
  $('statePill').title=[d.avisoAtualizacao,...(d.avisos||[])].filter(Boolean).slice(0,4).join(' | ');
  const btn=$('refreshButton');btn.disabled=!!d.foraExpediente;btn.textContent=d.foraExpediente?'Fora do expediente':'Atualizar agora';
  schedule(manualPendente?5:d.consultaSegundos||30)
}
function schedule(seconds){if(refreshTimer)clearTimeout(refreshTimer);refreshTimer=setTimeout(()=>load(false),Math.max(5,Number(seconds)||30)*1000)}
function fail(error){$('statePill').textContent='Sem atualização';$('statePill').dataset.level='error';$('footerText').textContent=hasData?'Última leitura preservada':'Falha ao carregar os dados';$('statePill').title=String(error&&error.message||error||'Erro de conexão').slice(0,250);schedule(30)}
let feedbackTimer=null;
function feedback(mensagem,nivel){
  const el=$('refreshFeedback');if(feedbackTimer)clearTimeout(feedbackTimer);
  el.textContent=String(mensagem||'Sem detalhes sobre a atualização.');
  el.dataset.level=nivel||'warning';el.hidden=false;
  feedbackTimer=setTimeout(()=>{el.hidden=true;},16000);
}
function retornoManual(d){
  const r=d.resultadoAtualizacao, tz=d.fusoHorario||'America/Sao_Paulo';
  if(!r){feedback('Resposta incompatível.','error');return;}
  if(r.estado==='ocupado'){manualPendente={inicio:Date.now(),anterior:d.atualizadoEm};feedback('Outra coleta está em andamento. Acompanhando o resultado automaticamente…','warning');schedule(5);return;}
  const detalhe=' Encerradas: '+time(r.historico,tz,true)+' · Operação: '+time(r.operacao,tz,false)+'.';
  feedback((r.mensagem||r.estado)+detalhe,r.estado==='atualizado'?'good':r.estado==='falha'||r.estado==='cota'?'error':'warning');
}
function conferirPendente(d){if(!manualPendente)return;if(d.atualizadoEm!==manualPendente.anterior&&!d.coletaEmAndamento){manualPendente=null;feedback('Coleta compartilhada concluída. '+(d.status==='ok'?'Dados renovados.':'Dados parcialmente renovados.'),d.status==='ok'?'good':'warning');}else if(!d.coletaEmAndamento||Date.now()-manualPendente.inicio>180000){manualPendente=null;feedback(d.avisoAtualizacao||'Coleta não trouxe novos dados.','warning');}schedule(manualPendente?5:d.consultaSegundos||30);}
async function load(force) {
  if (periodActive) return;
  if (loading) {
    if (force) feedback('Consulta em andamento. Aguarde o retorno.', 'warning');
    return;
  }
  clearTimeout(refreshTimer);
  loading = true;
  const button = $('refreshButton');
  button.disabled = true;
  if (force) {
    manualPendente = null;
    button.textContent = 'Atualizando…';
    feedback('Buscando novos dados…', 'warning');
  }
  try {
    const snapshot = await Demo.chat({ manual: force });
    lastLiveData = snapshot;
    if (periodActive) return;
    render(snapshot);
    if (force) retornoManual(snapshot);
    else conferirPendente(snapshot);
  } catch (error) {
    if (periodActive) return;
    button.textContent = 'Atualizar agora';
    button.disabled = !!lastData?.foraExpediente;
    const message = error.message || 'Erro ao carregar os dados.';
    fail(new Error(message));
    if (force) feedback(message, 'error');
  } finally {
    loading = false;
  }
}
$('refreshButton').addEventListener('click',()=>load(true));document.addEventListener('visibilitychange',()=>{if(!document.hidden)load(false)});

const periodChartDuration = 20000;
const hourglassFlipDuration = 350;
let periodChartTimeout;

function renderDailyChart(rows) {
  const chartHost = $('chart');
  const daySelect = $('periodChartDay');
  const width = 680, height = 270, left = 46, right = 16, top = 12, bottom = 228;
  const step = (width - left - right) / rows.length;
  const barWidth = Math.min(56, step * 0.68);
  const max = Math.max(1, ...rows.map(row => row.total));
  const unit = 10 ** Math.floor(Math.log10(Math.max(1, max / 4)));
  const tick = (max <= 4 * unit ? 1 : max <= 8 * unit ? 2 : max <= 20 * unit ? 5 : 10) * unit;
  const gridMax = tick * 4;
  const scaleY = value => bottom - (bottom - top) * value / gridMax;
  const svg = svgNode('svg', { viewBox: `0 0 ${width} ${height}`, class: 'chart-svg', 'aria-hidden': 'true' });
  const series = [['ia', '#3c80c7'], ['humanos', '#2f7d5b'], ['outros', '#89949f']];
  const tickCount = Math.min(6, rows.length);
  const labels = new Set(Array.from({ length: tickCount }, (_, i) => Math.round(i * (rows.length - 1) / Math.max(1, tickCount - 1))));

  for (let value = 0; value <= gridMax; value += tick) {
    const y = scaleY(value);
    svg.append(svgNode('line', { x1: left, x2: width - right, y1: y, y2: y, stroke: '#e4eae6' }),
      svgNode('text', { x: left - 8, y: y + 5, 'text-anchor': 'end', class: 'period-chart-label' }, count(value)));
  }

  rows.forEach((row, index) => {
    const x = left + step * (index + 0.5);
    const date = periodDateLabel(row.dia);
    const column = svgNode('g', { class: 'period-chart-column', 'data-day-index': index });
    if (index === daySelect.selectedIndex) column.setAttribute('data-selected', '');
    column.append(svgNode('rect', { x: x - step / 2, y: top, width: step, height: bottom - top, fill: 'transparent', class: 'period-chart-hit' }),
      svgNode('title', {}, `${date} · Total ${count(row.total)} · Assistente IA ${count(row.ia)} · Humanos ${count(row.humanos)} · Outros ${count(row.outros)}`));
    let sum = 0;
    for (const [key, color] of series) {
      const previous = sum;
      sum += row[key];
      if (sum > previous) column.append(svgNode('rect', { x: x - barWidth / 2, y: scaleY(sum), width: barWidth, height: scaleY(previous) - scaleY(sum), fill: color }));
    }
    column.addEventListener('click', () => {
      daySelect.selectedIndex = index;
      daySelect.dispatchEvent(new Event('change'));
    });
    svg.append(column);
    if (labels.has(index)) svg.append(svgNode('text', { x, y: 253, 'text-anchor': 'middle', class: 'period-chart-label' }, date.slice(0, 5)));
  });

  chartHost.replaceChildren(svg);
  chartHost.setAttribute('aria-label', 'Encerramentos por dia · Assistente IA, humanos e outros');
  $('chartTitle').textContent = 'Encerramentos por dia';
  $('chartCaption').textContent = 'Selecione uma coluna ou uma data para ver os números do dia.';
}

function stopPeriodChart() {
  clearTimeout(periodChartTimeout);
  const clock = $('periodChartClock');
  clock.hidden = true;
  delete clock.dataset.running;
  delete clock.dataset.flipping;
  $('periodOtherLegend').hidden = true;
}

function startPeriodChart(data) {
  stopPeriodChart();
  const clock = $('periodChartClock');
  const countdown = $('periodChartCountdown');
  let deadline = performance.now() + periodChartDuration;
  let daily = false;
  clock.hidden = false;
  // Commit the resting hourglass before restarting its animation for a new range.
  void clock.offsetWidth;

  function beginSand() {
    delete clock.dataset.flipping;
    clock.style.setProperty('--sand-time', `${Math.max(0, deadline - performance.now())}ms`);
    clock.dataset.running = '';
    tick();
  }

  function tick() {
    const remaining = deadline - performance.now();
    if (remaining > 0) {
      const seconds = Math.ceil(remaining / 1000);
      countdown.textContent = `${String(seconds).padStart(2, '0')}s`;
      periodChartTimeout = setTimeout(tick, remaining - (seconds - 1) * 1000 + 1);
      return;
    }

    countdown.textContent = '00s';
    delete clock.dataset.running;
    clock.dataset.flipping = '';
    const elapsedCycles = 1 + Math.floor(-remaining / periodChartDuration);
    deadline += elapsedCycles * periodChartDuration;
    if (elapsedCycles % 2) {
      daily = !daily;
      $('periodOtherLegend').hidden = !daily;
      if (daily) renderDailyChart(data.periodo.linhas);
      else chart(data, data.atualizadoEmHistorico, data.fusoHorario);
    }
    periodChartTimeout = setTimeout(beginSand, hourglassFlipDuration);
  }

  beginSand();
}

const periodOpen = $('chatPeriodOpen');
const periodDialog = $('chatPeriodDialog');
const periodForm = $('chatPeriod');
const periodStart = $('chatPeriodStart');
const periodEnd = $('chatPeriodEnd');
const periodSubmit = $('chatPeriodSubmit');
const periodLive = $('chatPeriodLive');
const periodNote = $('chatPeriodNote');
const dashboardRoot = periodOpen.closest('.dash');
const headerLabel = $('updated').previousElementSibling;
let periodActive = false;
let periodRequest = 0;
let lastLiveData = null;

function periodToday() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

function periodDateLabel(value) {
  return value.split('-').reverse().join('/');
}

function renderPeriodDetails(rows) {
  const daySelect = $('periodChartDay');
  function selectDay(index) {
    const row = rows[index];
    $('periodDayTotal').textContent = count(row.total);
    $('periodDayAssistente').textContent = count(row.ia);
    $('periodDayHuman').textContent = count(row.humanos);
    $('periodDayOther').textContent = count(row.outros);
    const plot = $('chart');
    plot.querySelector('.period-chart-column[data-selected]')?.removeAttribute('data-selected');
    plot.querySelector(`.period-chart-column[data-day-index="${index}"]`)?.setAttribute('data-selected', '');
  }

  daySelect.replaceChildren(...rows.map((row, index) => new Option(periodDateLabel(row.dia), String(index))));
  daySelect.selectedIndex = Math.max(0, rows.findLastIndex(row => row.total > 0));
  daySelect.onchange = () => selectDay(Number(daySelect.value));
  selectDay(daySelect.selectedIndex);
}

function renderPeriodStatus(data) {
  dashboardRoot.dataset.periodo = '';
  const period = data.periodo;
  $('periodTotalCard').hidden = $('periodDetails').hidden = false;
  $('periodTotal').textContent = count(data.encerramentos.total);
  renderPeriodDetails(period.linhas);
  startPeriodChart(data);
  headerLabel.textContent = 'Período';
  $('updated').textContent = period.inicio === period.fim
    ? periodDateLabel(period.inicio)
    : `${periodDateLabel(period.inicio)} a ${periodDateLabel(period.fim)}`;

  const missing = [];
  const first = data.metricas.primeiraResposta;
  $('firstCoverage').textContent = first.amostras ? `${count(first.amostras)} sessões` : '\u00a0';
  if (first.fonte) $('firstCard').title = `${first.fonte} · ${count(first.amostras)} sessões`;
  if (first.diasCom < first.diasTotal) {
    missing.push(first.diasCom ? `1ª resposta: ${first.diasCom}/${first.diasTotal} dias com encerramentos`
      : first.estado === 'sem_dados' ? '1ª resposta sem registros válidos' : '1ª resposta sem leitura');
  }
  if (data.metricas.resposta.estado === 'pendente') missing.push('tempo entre respostas sem leitura');
  if (data.departamentosDia.estado !== 'ok') missing.push('departamentos sem leitura');
  const state = $('statePill');
  state.textContent = missing.length ? 'Dados parciais' : 'Por período';
  state.dataset.level = missing.length ? 'warning' : 'good';
  state.title = missing.join(' · ');
  $('footerDot').className = missing.length ? 'dot off' : 'dot';
  $('footerText').textContent = [`Consulta ${time(data.atualizadoEm, data.fusoHorario, true)}`, ...missing].join(' · ');
}

periodOpen.addEventListener('click', () => {
  const today = periodToday();
  periodStart.max = periodEnd.max = today;
  if (!periodStart.value) periodStart.value = today;
  if (!periodEnd.value) periodEnd.value = today;
  periodNote.textContent = '';
  periodDialog.showModal();
});

function dismissPeriodDialog() {
  periodRequest++;
  periodSubmit.disabled = false;
  periodDialog.close();
}

$('chatPeriodClose').addEventListener('click', dismissPeriodDialog);
periodDialog.addEventListener('cancel', event => {
  event.preventDefault();
  dismissPeriodDialog();
});

periodForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (periodSubmit.disabled) return;
  const inicio = periodStart.value;
  const fim = periodEnd.value;
  const days = (parseChatTime(fim) - parseChatTime(inicio)) / 86400000 + 1;
  if (!Number.isFinite(days) || days < 1 || days > 31 || fim > periodToday()) {
    periodNote.textContent = 'Selecione de 1 a 31 dias, até hoje.';
    return;
  }

  const request = ++periodRequest;
  periodSubmit.disabled = true;
  periodNote.textContent = 'Consultando período…';

  try {
    const data = await Demo.chat({ inicio, fim });
    if (request !== periodRequest) return;
    render(data);
    clearTimeout(refreshTimer);
    manualPendente = null;
    $('refreshFeedback').hidden = true;
    periodActive = true;
    periodLive.hidden = false;
    periodDialog.close();
  } catch (error) {
    if (request !== periodRequest) return;
    periodNote.textContent = 'Falha na consulta do período. Tente novamente.';
  } finally {
    if (request === periodRequest) periodSubmit.disabled = false;
  }
});

periodLive.addEventListener('click', () => {
  periodRequest++;
  periodActive = false;
  stopPeriodChart();
  delete dashboardRoot.dataset.periodo;
  periodLive.hidden = true;
  $('periodTotalCard').hidden = $('periodDetails').hidden = true;
  $('firstCoverage').textContent = '\u00a0';
  headerLabel.textContent = 'Última atualização';
  render(lastLiveData || { volumes: {}, aguardandoPrimeiraColeta: true });
  load(false);
  periodOpen.focus();
});

load(false);
}());
