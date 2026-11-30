(function(root){
'use strict';
const markets={corners:{title:'Córneres',keys:['hc','ac'],line:4.5},goals:{title:'Goles',keys:['hg','ag'],line:1.5},shots:{title:'Tiros',keys:['hs','as'],line:9.5},target:{title:'Tiros a puerta',keys:['hst','ast'],line:3.5},fouls:{title:'Faltas',keys:['hf','af'],line:9.5},cards:{title:'Tarjetas registradas',keys:['hCards','aCards'],line:1.5}};
const valid=x=>x!==null&&x!==undefined&&x!==''&&Number.isFinite(Number(x))&&Number(x)>=0;
function calculate(rows,team,venue,market,line,limit,cutoff,side='for'){
 const spec=markets[market==='btts'?'goals':market];if(!spec||!['home','away','all'].includes(venue)||!['for','against','total'].includes(side)||(market!=='btts'&&(!Number.isFinite(line)||line<0||line>100))||![5,10,20,50].includes(limit))throw Error('Filtros inválidos');
 const byMatch=new Map(),conflicts=new Set();
 for(const x of rows||[]){
  if(!x||typeof x.d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x.d)||x.d>=cutoff||!(venue==='all'?(x.h===team||x.a===team):venue==='home'?x.h===team:x.a===team))continue;
  const key=[x.d,x.h,x.a].join('|'),prev=byMatch.get(key);
  if(!prev){byMatch.set(key,x);continue}
  const [h,a]=spec.keys;
  if((valid(prev[h])&&valid(x[h])&&Number(prev[h])!==Number(x[h]))||(valid(prev[a])&&valid(x[a])&&Number(prev[a])!==Number(x[a])))conflicts.add(key);
  else if((!valid(prev[h])||!valid(prev[a]))&&valid(x[h])&&valid(x[a]))byMatch.set(key,x);
 }
 const selected=[...byMatch.entries()].sort((a,b)=>b[1].d.localeCompare(a[1].d)).slice(0,limit).filter(([key])=>!conflicts.has(key)).map(([,row])=>row);
 let missing=0;const games=[];for(const x of selected){let h=x[spec.keys[0]],a=x[spec.keys[1]];if(!valid(h)||!valid(a)){missing++;continue}let isHome=x.h===team,own=Number(isHome?h:a),against=Number(isHome?a:h),value=side==='total'?own+against:side==='against'?against:own;games.push({date:x.d,home:x.h,away:x.a,own,against,value,hit:market==='btts'?own>0&&against>0:value>line})}const n=games.length;return{reviewed:selected.length,missing,conflicts:conflicts.size,count:n,avg:n?games.reduce((sum,g)=>sum+g.value,0)/n:null,against:n?games.reduce((sum,g)=>sum+g.against,0)/n:null,hits:games.filter(g=>g.hit).length,games};
}
function previewData(rows,team,cutoff){
 const goals=calculate(rows,team,'all','goals',0,10,cutoff,'for');
 const corners=calculate(rows,team,'all','corners',0,10,cutoff,'for');
 const form=calculate(rows,team,'all','goals',0,5,cutoff,'for');
 return {goals,corners,form:form.games.map(g=>g.own>g.against?'V':g.own===g.against?'E':'D'),formReviewed:form.reviewed};
}
if(typeof module!=='undefined'&&module.exports)module.exports={calculate,previewData};if(!root.document)return;
const d=root.document,$=id=>d.getElementById(id),view=$('view-stats');if(!view)return;
const style=d.createElement('style');style.textContent=`
.sj-hero{padding:18px;border:1px solid #445348;border-radius:16px;background:linear-gradient(135deg,#222a28,#313837);text-align:center;margin-bottom:18px}.sj-hero-meta{margin:0;color:#cbd5cc;font-size:12px;letter-spacing:.03em}.sj-matchup{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:15px;margin-top:14px}.sj-club{display:flex;align-items:center;flex-direction:column;gap:5px;min-width:0}.sj-club strong{color:#f7faf5;font-size:17px;text-align:center;overflow-wrap:anywhere}.sj-club span{color:#c1cfc3;font-size:12px}.sj-crest{height:64px;display:flex;align-items:center;justify-content:center}.sj-crest img{width:58px!important;height:58px!important;object-fit:contain!important;max-width:58px}.sj-versus{color:#c8ff37;font-weight:800;font-size:15px}.sj-trends{margin:0 0 24px}.sj-trends h3{margin:0 0 5px;color:#f3f7f1}.sj-trend-note{color:#c2cec4;font-size:12px;line-height:1.5}.sj-trend-scroll{overflow-x:auto;border:1px solid #465349;border-radius:12px}.sj-trend-table{width:100%;min-width:560px;border-collapse:collapse}.sj-trend-table th,.sj-trend-table td{padding:10px;border-bottom:1px solid #414d45;text-align:center}.sj-trend-table thead th{font-size:11px;color:#cbd5cc;background:#252d29;white-space:normal}.sj-trend-table tbody th{text-align:left;color:#edf3ec;font-size:12px}.sj-trend-table td strong,.sj-trend-table td span{display:block}.sj-trend-table td strong{font-size:18px;color:#d2ff4e}.sj-trend-table td span{font-size:11px;color:#c2cec4}.sj-trend-table tbody tr:last-child th,.sj-trend-table tbody tr:last-child td{border-bottom:0}.sj-match-title{margin:20px 0 14px;color:#f4f6f2;font-size:19px}.sj-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.sj-team-card{background:#2c3234;border:1px solid #46504c;border-radius:14px;padding:18px;min-width:0}.sj-team-card h4{color:#f6f8f4;font-size:17px;margin:0}.sj-subtitle{color:#c1c9c3;font-size:13px;margin:5px 0 15px}.sj-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(105px,1fr));gap:8px}.sj-metric{background:#222829;border:1px solid #3c4742;border-radius:10px;padding:12px;min-width:0}.sj-metric span{display:block;color:#c9d2c9;font-size:12px;line-height:1.3}.sj-metric strong{display:block;color:#c8ff37;font-size:25px;line-height:1.2;margin-top:6px}.sj-coverage{font-size:12px;color:#c3cdc4;margin:12px 0}.sj-details{border-top:1px solid #46504c;margin-top:12px;padding-top:12px}.sj-details summary{cursor:pointer;color:#e8f2e7;font-weight:700}.sj-game{display:flex;justify-content:space-between;align-items:center;gap:10px;border-bottom:1px solid #45504b;padding:10px 0}.sj-game-info{min-width:0}.sj-game-info span,.sj-game-info strong{display:block}.sj-game-info span{font-size:11px;color:#bac7bc}.sj-game-info strong{font-size:12px;color:#f0f4ef;line-height:1.4}.sj-game-result{text-align:right;flex-shrink:0}.sj-game-result strong,.sj-game-result span{display:block}.sj-game-result strong{font-size:19px;color:#f5f8f2}.sj-game-result span{font-size:11px}.sj-hit{color:#c8ff37}.sj-miss{color:#c6cdca}@media(max-width:700px){.sj-grid{grid-template-columns:1fr}.sj-team-card{padding:14px}.sj-metric strong{font-size:22px}}

.sj-hero{padding:24px!important;background:radial-gradient(ellipse at 12% 15%,#334024 0,transparent 45%),radial-gradient(ellipse at 90% 25%,#263b39 0,transparent 48%),#171c1d!important;border-color:#53634b!important;overflow:hidden}
.sj-hero-meta{font-weight:700;text-transform:uppercase;letter-spacing:.11em;color:#cfddcd!important}
.sj-matchup{margin:20px 0!important;gap:12px!important}.sj-club strong{font-size:clamp(16px,2.2vw,24px)!important}.sj-crest{height:82px!important}.sj-crest img{width:76px!important;height:76px!important;max-width:76px!important}.sj-versus{font-size:22px!important;color:#d3ff42!important}
.sj-preview-heading{display:inline-block;background:#c7fa3b;color:#17200c;font-size:11px;font-weight:900;letter-spacing:.15em;padding:7px 14px;border-radius:4px;text-transform:uppercase}
.sj-preview-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-top:19px;text-align:left}
.sj-preview-card{background:rgba(13,18,18,.82);border:1px solid #465247;border-radius:11px;padding:13px;min-width:0}
.sj-preview-card h4{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#c7d1c5;margin:0 0 13px}
.sj-preview-card small{display:block;color:#bdc9bc;font-size:11px;line-height:1.4;margin-top:8px}
.sj-preview-values{display:flex;align-items:center;justify-content:space-between;gap:10px}.sj-preview-values strong{font-size:clamp(23px,2.5vw,34px);line-height:1;font-weight:800;color:#f7faf6}.sj-preview-values strong:last-child{color:#cbff40}
.sj-form-row{display:flex;gap:4px;align-items:center;margin:6px 0}.sj-form-row span{display:inline-flex;align-items:center;justify-content:center;width:23px;height:23px;border-radius:5px;font-size:12px;font-weight:800;color:#fff}.sj-form-row .win{background:#23835a}.sj-form-row .draw{background:#626b66}.sj-form-row .loss{background:#9a4246}.sj-form-row .empty{background:#343b38;color:#c5cdc5}
.sj-model{display:flex;gap:3px}.sj-model span{flex:1;text-align:center;padding:8px 2px;background:#344333;color:#e8f3df;font-size:14px;font-weight:800;border-radius:4px}.sj-model span:first-child{background:#7dac24;color:#10170b}.sj-model span:last-child{background:#406856;color:#fff}
@media(max-width:760px){.sj-preview-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.sj-hero{padding:16px!important}.sj-preview-card{padding:11px}.sj-crest{height:66px!important}.sj-crest img{width:60px!important;height:60px!important;max-width:60px!important}}
@media(max-width:350px){.sj-preview-grid{grid-template-columns:1fr}}

.sj-pred-value{font-size:26px;font-weight:800;color:#d2ff4e}.sj-comparison{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.sj-comparison>h3,.sj-comparison>p{grid-column:1/-1}
.sj-compare-card{background:#252d2c;border:1px solid #465349;border-radius:12px;padding:14px;min-width:0}
.sj-compare-card h4{font-size:14px;color:#f3f7f1;margin:0 0 12px}
.sj-compare-line{margin:9px 0}.sj-compare-label{display:flex;align-items:baseline;justify-content:space-between;gap:8px;font-size:12px;color:#edf3ec}
.sj-compare-label span{overflow-wrap:anywhere}.sj-compare-label strong{white-space:nowrap;color:#d2ff4e}.sj-bar-track{height:7px;border-radius:5px;background:#46504c;overflow:hidden;margin-top:5px}.sj-bar-fill{height:100%;background:#c8ff37;border-radius:5px}
@media(max-width:650px){.sj-comparison{grid-template-columns:1fr}}
`;d.head.append(style);
const area=d.createElement('div');area.className='card';area.innerHTML='<div id="sj-hero"></div><div id="sj-trends"></div><h2>Analiza un partido de la jornada</h2><p class="hint">Selecciona una liga y una jornada para abrir la ficha con sus datos disponibles. Los partidos proceden de tus calendarios cargados.</p><div class="grid2"><div><label for="sj-league">Liga</label><select id="sj-league"></select></div><div><label for="sj-round">Jornada</label><select id="sj-round"></select></div><div><label for="sj-match">Partido</label><select id="sj-match"></select></div><div><label for="sj-window">Últimos partidos por condición</label><select id="sj-window"><option>5</option><option selected>10</option><option>20</option><option value="50">Hasta 50</option></select></div><div><label for="sj-venue">Condición de los partidos</label><select id="sj-venue"><option value="match">Local en casa y visitante fuera</option><option value="all">Todos los partidos</option><option value="home">Ambos equipos en casa</option><option value="away">Ambos equipos fuera</option></select></div><div><label for="sj-market">Mercado</label><select id="sj-market"><option value="corners">Córneres</option><option value="goals">Goles</option><option value="btts">Ambos marcan</option><option value="shots">Tiros</option><option value="target">Tiros a puerta</option><option value="fouls">Faltas</option><option value="cards">Tarjetas registradas</option></select></div><div id="sj-side-wrap"><label for="sj-side">Qué quieres analizar</label><select id="sj-side"><option value="total">Total del partido</option><option value="for">A favor del equipo</option><option value="against">En contra del equipo</option></select></div><div id="sj-line-wrap"><label for="sj-line">Línea: más de</label><input id="sj-line" type="number" min="0" max="100" step="0.5" value="9.5"></div></div><p class="hint" id="sj-status" aria-live="polite"></p><div id="sj-result"></div><p class="hint">Son frecuencias históricas, no probabilidades pronosticadas. Las tarjetas corresponden a las registradas en la fuente, no a puntos de una casa. Los datos ausentes no cuentan como cero.</p>';view.insertBefore(area,view.firstChild);
const show=n=>root.displayTeamName?.(n)||n;function add(sel,value,text){let o=d.createElement('option');o.value=value;o.textContent=text;sel.append(o)}
function fixtureId(f){return String(f.id)}
function selectLeague(value,defer=false){const s=$('sj-league'),old=value||s.value;s.replaceChildren();let ligas=[...new Set(FIXTURES.map(f=>f.liga).filter(Boolean))].sort((a,b)=>a.localeCompare(b));ligas.forEach(l=>add(s,l,l));if(ligas.includes(old))s.value=old;if(!defer)selectRound()}
function selectRound(value,defer=false){const league=$('sj-league').value,s=$('sj-round'),old=value||s.value;s.replaceChildren();let rounds=[...new Set(FIXTURES.filter(f=>f.liga===league).map(f=>String(f.jornada)))].sort((a,b)=>(Number(a)||0)-(Number(b)||0)||a.localeCompare(b));rounds.forEach(j=>add(s,j,'Jornada '+j));if(rounds.includes(old))s.value=old;else{const recent=typeof suggestCurrentJornada==='function'?suggestCurrentJornada(FIXTURES.filter(f=>f.liga===league),rounds):null;if(recent&&rounds.includes(String(recent)))s.value=String(recent)}if(!defer)selectMatch()}
function selectMatch(value,defer=false){const l=$('sj-league').value,j=$('sj-round').value,s=$('sj-match'),old=value||s.value;s.replaceChildren();let list=FIXTURES.filter(f=>f.liga===l&&String(f.jornada)===j);list.forEach(f=>{const sc=fixtureSchedule(f);add(s,fixtureId(f),show(f.local)+' — '+show(f.visitante)+(sc.date?' · '+sc.date.split('-').reverse().join('/'): '')+' · '+(sc.time?sc.time+' h':'Hora pendiente'))});if(list.some(f=>fixtureId(f)===String(old)))s.value=String(old);if(!defer)render()}
function resolve(name,league){let found=findTeamInLiga(name,league);return found&&typeof found.name==='string'?found.name:null}
function makeNode(tag,text,cls){let x=d.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x}
function render(){
 const out=$('sj-result'),status=$('sj-status'),hero=$('sj-hero'),trends=$('sj-trends');out.replaceChildren();hero.replaceChildren();trends.replaceChildren();
 const fixture=FIXTURES.find(f=>fixtureId(f)===$('sj-match').value&&f.liga===$('sj-league').value),raw=$('sj-line').value,line=Number(raw),market=$('sj-market').value,side=$('sj-side').value,n=Number($('sj-window').value),isBtts=market==='btts';
 $('sj-side-wrap').style.display=isBtts?'none':'';$('sj-line-wrap').style.display=isBtts?'none':'';
 if(!fixture){status.textContent='No hay partidos en esta jornada. Importa un calendario para consultarlos.';return}
 if(!isBtts&&(raw===''||!Number.isFinite(line)||line<0||line>100)){status.textContent='Introduce una línea entre 0 y 100.';return}
 const schedule=fixtureSchedule(fixture),date=schedule.date;
 let top=makeNode('section',undefined,'sj-hero'),meta=makeNode('p',fixture.liga+' · Jornada '+fixture.jornada+(date?' · '+date.split('-').reverse().join('/'):'')+' · '+(schedule.time?schedule.time+' h':'Hora pendiente'),'sj-hero-meta');
 let matchup=makeNode('div',undefined,'sj-matchup');
 function club(name,label){let c=makeNode('div',undefined,'sj-club'),crest=makeNode('div',undefined,'sj-crest');crest.innerHTML=teamCrest(name,fixture.liga);c.append(crest,makeNode('strong',show(name)),makeNode('span',label));return c}
 matchup.append(club(fixture.local,'Local'),makeNode('span','VS','sj-versus'),club(fixture.visitante,'Visitante'));top.append(meta,matchup);hero.append(top);
 let home=resolve(fixture.local,fixture.liga),away=resolve(fixture.visitante,fixture.liga);
 if(!home||!away||home===away){status.textContent='Partido seleccionado, pero faltan datos o equivalencias para uno o ambos equipos. Revisa los datos cargados de esta liga.';return}
 let today=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 let cutoff=date&&date<today?date:today,rows=buildCombinedMatchLogs()[fixture.liga]||[];
 // Resumen visual: todos los encuentros anteriores, con cobertura explícita.
 const hp=previewData(rows,home,cutoff),ap=previewData(rows,away,cutoff);
 const dashboard=makeNode('div',undefined,'sj-preview-grid');
 function card(title){const el=makeNode('section',undefined,'sj-preview-card');el.append(makeNode('h4',title));dashboard.append(el);return el}
 const formCard=card('Forma · últimos 5');
 function formRow(data,name){const row=makeNode('div',undefined,'sj-form-row');row.setAttribute('aria-label',show(name)+': '+(data.form.length?data.form.join(', '):'sin datos'));for(const r of data.form)row.append(makeNode('span',r,r==='V'?'win':r==='E'?'draw':'loss'));if(!data.form.length)row.append(makeNode('span','—','empty'));formCard.append(row)}
 formRow(hp,fixture.local);formRow(ap,fixture.visitante);formCard.append(makeNode('small','Local arriba · visitante abajo · más reciente primero'));
 function averageCard(title,key){const el=card(title),values=makeNode('div',undefined,'sj-preview-values');for(const p of [hp,ap])values.append(makeNode('strong',p[key].count?p[key].avg.toFixed(1).replace('.',','):'—'));el.append(values,makeNode('small','A favor · últimos 10: '+hp[key].count+' / '+ap[key].count+' con datos'))}
 averageCard('Goles por partido','goals');averageCard('Córneres por partido','corners');
 const modelCard=card('Modelo · resultado 1X2');
 let model=null;const ht=findTeamInLiga(fixture.local,fixture.liga),at=findTeamInLiga(fixture.visitante,fixture.liga);
 if(date&&date>=today&&calculate(rows,home,'home','goals',0,10,cutoff,'for').count>=5&&calculate(rows,away,'away','goals',0,10,cutoff,'for').count>=5&&ht&&at&&[ht.gfh,ht.gah,at.gfa,at.gaa].every(v=>Number.isFinite(v)&&v>=0)){
  try{const m=predictGoals(ht,at,fixture.liga,2.5);if([m.p1,m.pX,m.p2].every(v=>Number.isFinite(v)&&v>=0&&v<=1))model=m}catch(e){console.warn('Modelo no disponible',e)}
 }
 if(model){const bar=makeNode('div',undefined,'sj-model');for(const v of [model.p1,model.pX,model.p2])bar.append(makeNode('span',Math.round(v*100)+' %'));modelCard.append(bar,makeNode('small','1 local · X empate · 2 visitante. Estimación del modelo, no garantía.'))}else modelCard.append(makeNode('small',date&&date<today?'Modelo no mostrado para partidos pasados.':'Modelo no disponible: faltan datos suficientes o fecha confirmada.'));
 
 let projected=null;
 if(model){
  projected=makeNode('div',undefined,'sj-preview-grid');
  let p15=null;try{p15=predictGoals(ht,at,fixture.liga,1.5).pOver}catch(e){console.warn('Estimación de goles no disponible',e)}
  for(const [name,value] of [['Más de 1,5 goles',p15],['Más de 2,5 goles',model.pOver],['Ambos marcan',model.pBTTS]]){
   const el=makeNode('section',undefined,'sj-preview-card');el.append(makeNode('h4',name+' · modelo'));
   const val=Number.isFinite(value)&&value>=0&&value<=1?Math.round(value*100)+' %':'—';
   el.append(makeNode('div',val,'sj-pred-value'),makeNode('small','Estimación del modelo; no es frecuencia histórica.'));projected.append(el);
  }
 }
 const trendsQuick=makeNode('div',undefined,'sj-preview-grid');
 for(const [marketName,lineValue,title] of [['goals',1.5,'Más de 1,5 goles'],['goals',2.5,'Más de 2,5 goles'],['btts',0,'Ambos marcan'],['corners',9.5,'Más de 9,5 córneres']]){
  const el=makeNode('section',undefined,'sj-preview-card'),values=makeNode('div',undefined,'sj-preview-values');
  el.append(makeNode('h4',title));
  const h=calculate(rows,home,'home',marketName,lineValue,10,cutoff,'total'),a=calculate(rows,away,'away',marketName,lineValue,10,cutoff,'total');
  for(const v of [h,a])values.append(makeNode('strong',v.count?v.hits+'/'+v.count:'—'));
  el.append(values,makeNode('small','Local en casa · visitante fuera'+(h.missing||a.missing?' · '+(h.missing+a.missing)+' sin datos':'')));
  trendsQuick.append(el);
 }
 top.append(makeNode('span','Previa en datos','sj-preview-heading'),dashboard);if(projected)top.append(projected);top.append(trendsQuick);

 let label=isBtts?'Ambos marcan':markets[market].title+' · '+({total:'total del partido',for:'a favor',against:'en contra'})[side]+' · más de '+line;
 status.textContent=(date?'Partido: '+date.split('-').reverse().join('/')+' · '+(schedule.time?schedule.time+' h':'hora pendiente')+' · ':'')+'Histórico anterior al '+cutoff+' · '+label+'.';
 const selectedVenue=$('sj-venue').value,homeVenue=selectedVenue==='match'?'home':selectedVenue,awayVenue=selectedVenue==='match'?'away':selectedVenue;

 let chart=makeNode('section',undefined,'sj-trends sj-comparison');chart.append(makeNode('h3','Comparativa de tendencias'),makeNode('p','Últimos 10 partidos según la condición seleccionada. Las barras son frecuencias históricas, no probabilidades del modelo.','sj-trend-note'));
 for(const [m,ln,title] of [['goals',1.5,'Más de 1,5 goles'],['goals',2.5,'Más de 2,5 goles'],['btts',0,'Ambos marcan'],['corners',9.5,'Más de 9,5 córneres']]){
  const panel=makeNode('div',undefined,'sj-compare-card');panel.append(makeNode('h4',title));
  for(const [team,place] of [[home,homeVenue],[away,awayVenue]]){
   const x=calculate(rows,team,place,m,ln,10,cutoff,'total'),line=makeNode('div',undefined,'sj-compare-line'),header=makeNode('div',undefined,'sj-compare-label');
   header.append(makeNode('span',show(team)),makeNode('strong',x.count?x.hits+'/'+x.count+' · '+Math.round(100*x.hits/x.count)+' %':'Sin datos'));
   const track=makeNode('div',undefined,'sj-bar-track'),fill=makeNode('div',undefined,'sj-bar-fill');fill.style.width=(x.count?100*x.hits/x.count:0)+'%';track.append(fill);line.append(header,track);
   if(x.count<5)line.append(makeNode('small',x.count?'Muestra pequeña':'Sin registros suficientes','sj-trend-note'));panel.append(line)
  }
  chart.append(panel)
 }
 trends.append(chart);
 let quality=makeNode('section',undefined,'sj-trends');quality.append(makeNode('h3','Calidad de los datos'),makeNode('p','Cobertura de los últimos 10 partidos según la condición seleccionada. La antigüedad se mide desde la fecha de referencia.','sj-trend-note'));
 let qw=makeNode('div',undefined,'sj-trend-scroll'),qt=makeNode('table',undefined,'sj-trend-table'),qh=makeNode('thead'),qr=makeNode('tr');
 for(const h of ['Equipo','Goles','Córneres','Tarjetas'])qr.append(makeNode('th',h));qh.append(qr);qt.append(qh);let qb=makeNode('tbody');
 for(const [team,venue] of [[home,homeVenue],[away,awayVenue]]){
  const row=makeNode('tr');row.append(makeNode('th',show(team)));
  for(const m of ['goals','corners','cards']){
   const st=calculate(rows,team,venue,m,0,10,cutoff,'total'),cell=makeNode('td');
   cell.append(makeNode('strong',st.count+'/10'));
   const latest=st.games[0]?.date,age=latest?Math.floor((Date.parse(cutoff+'T00:00:00Z')-Date.parse(latest+'T00:00:00Z'))/86400000):null;
   let msg=st.count<5?'Muestra pequeña':st.count<10?'Cobertura parcial':'Cobertura completa';
   if(st.missing)msg+=' · '+st.missing+' sin dato';
   if(st.conflicts)msg+=' · '+st.conflicts+' conflicto(s) excluidos';
   if(age!==null&&age>90)msg+=' · último dato hace '+age+' días';
   cell.append(makeNode('span',msg));row.append(cell)
  }
  qb.append(row)
 }
 qt.append(qb);qw.append(qt);quality.append(qw,makeNode('p','La cobertura y la antigüedad describen los datos disponibles; no garantizan la exactitud de una predicción.','sj-trend-note'));trends.append(quality);
 let block=makeNode('section',undefined,'sj-trends');block.append(makeNode('h3','Tendencias del partido'),makeNode('p',selectedVenue==='match'?'Últimos partidos del local en casa y del visitante fuera.':'Últimos partidos según la condición elegida.','sj-trend-note'));
 let tableWrap=makeNode('div',undefined,'sj-trend-scroll'),table=makeNode('table',undefined,'sj-trend-table'),thead=makeNode('thead'),tr=makeNode('tr');
 for(const head of ['Mercado',show(fixture.local)+' · 5',show(fixture.local)+' · 10',show(fixture.visitante)+' · 5',show(fixture.visitante)+' · 10'])tr.append(makeNode('th',head));thead.append(tr);table.append(thead);
 let tbody=makeNode('tbody');
 for(const [m,ln,labelText] of [['goals',1.5,'Más de 1,5 goles'],['goals',2.5,'Más de 2,5 goles'],['btts',0,'Ambos marcan'],['corners',8.5,'Más de 8,5 córneres'],['corners',9.5,'Más de 9,5 córneres'],['shots',19.5,'Más de 19,5 tiros'],['cards',4.5,'Más de 4,5 tarjetas']]){
  let row=makeNode('tr');row.append(makeNode('th',labelText));
  for(const [team,place,limit] of [[home,homeVenue,5],[home,homeVenue,10],[away,awayVenue,5],[away,awayVenue,10]]){
   const stat=calculate(rows,team,place,m,ln,limit,cutoff,'total'),cell=makeNode('td');
   if(stat.count){cell.append(makeNode('strong',stat.hits+'/'+stat.count),makeNode('span',Math.round(stat.hits/stat.count*100)+' %'+(stat.missing?' · '+stat.missing+' sin dato':'')))}else cell.append(makeNode('span','Sin datos'));
   row.append(cell);
  }
  tbody.append(row);
 }
 table.append(tbody);tableWrap.append(table);block.append(tableWrap,makeNode('p','Cada columna usa hasta 5 o 10 partidos anteriores al encuentro. Los números son frecuencias históricas, no predicciones; los datos ausentes no cuentan como cero.','sj-trend-note'));trends.append(block);

 let overview=makeNode('div',undefined,'sj-grid');
 let grid=makeNode('div',undefined,'sj-grid');
 for(let [name,venue,venueLabel] of [[home,'home','Local en casa'],[away,'away','Visitante fuera']]){
  const chosenVenue=$('sj-venue').value==='match'?venue:$('sj-venue').value;
  venueLabel=chosenVenue==='all'?'Todos los partidos':chosenVenue==='home'?'Partidos en casa':'Partidos fuera';
  let v=calculate(rows,name,chosenVenue,market,line,n,cutoff,side),box=makeNode('section',undefined,'sj-team-card');
  box.append(makeNode('h4',show(name)),makeNode('p',venueLabel,'sj-subtitle'));
  let metrics=makeNode('div',undefined,'sj-metrics');
  function metric(caption,value){let item=makeNode('div',undefined,'sj-metric');item.append(makeNode('span',caption),makeNode('strong',value));metrics.append(item)}
  if(!isBtts)metric(side==='total'?'Media total':side==='for'?'Media a favor':'Media en contra',v.count?v.avg.toFixed(2):'—');
  metric(isBtts?'Ambos marcan':'Supera la línea',v.count?Math.round(v.hits/v.count*100)+' %':'—');
  metric('Partidos cumplidos',v.count?v.hits+' / '+v.count:'—');
  box.append(metrics,makeNode('p',v.count+' con datos de '+v.reviewed+' revisados · '+v.missing+' sin datos'+(v.count<5?' · Muestra pequeña':''),'sj-coverage'));
  let quick=makeNode('div',undefined,'sj-coverage');
  for(const [m,ln,label] of [['corners',9.5,'Córneres +9,5'],['goals',1.5,'Goles +1,5'],['goals',2.5,'Goles +2,5'],['btts',0,'Ambos marcan'],['shots',19.5,'Tiros +19,5'],['cards',4.5,'Tarjetas +4,5']]){let q=calculate(rows,name,chosenVenue,m,ln,n,cutoff,'total');quick.append(makeNode('p',label+': '+(q.count?q.hits+'/'+q.count+' · '+Math.round(q.hits/q.count*100)+' %':'Sin datos')+(q.missing?' · '+q.missing+' sin datos':'')))}
  box.append(makeNode('strong','Resumen de mercados'),quick);
  let details=makeNode('details',undefined,'sj-details');details.append(makeNode('summary','Ver partidos'));
  for(const g of v.games){let row=makeNode('div',undefined,'sj-game');let info=makeNode('div',undefined,'sj-game-info');info.append(makeNode('span',g.date),makeNode('strong',show(g.home)+' — '+show(g.away)));let score=makeNode('div',undefined,'sj-game-result');score.append(makeNode('strong',g.own+' / '+g.against),makeNode('span',isBtts?(g.hit?'Ambos marcan':'No marcan ambos'):(g.hit?'Supera':'No supera'),g.hit?'sj-hit':'sj-miss'));row.append(info,score);details.append(row)}
  if(v.games.length)details.append(makeNode('p','Valores: a favor / en contra del equipo analizado.','sj-coverage'));
  box.append(details);grid.append(box)
 }
 out.append(grid)
}
$('sj-league').addEventListener('change',()=>selectRound());$('sj-round').addEventListener('change',()=>selectMatch());$('sj-match').addEventListener('change',render);$('sj-window').addEventListener('change',render);$('sj-venue').addEventListener('change',render);$('sj-market').addEventListener('change',()=>{let market=$('sj-market').value;if(market!=='btts')$('sj-line').value=$('sj-side').value==='total'?({corners:9.5,goals:2.5,shots:19.5,target:7.5,fouls:24.5,cards:4.5})[market]:markets[market].line;render()});$('sj-side').addEventListener('change',()=>{let market=$('sj-market').value;if(market!=='btts')$('sj-line').value=$('sj-side').value==='total'?({corners:9.5,goals:2.5,shots:19.5,target:7.5,fouls:24.5,cards:4.5})[market]:markets[market].line;render()});$('sj-line').addEventListener('input',render);d.querySelector('nav.tabs').addEventListener('click',e=>{if(e.target.closest('button')?.dataset.view==='stats')selectLeague()});
root.openFixtureStats=function(id){
 const f=FIXTURES.find(x=>fixtureId(x)===String(id));if(!f)return;
 switchToView('stats');
 selectLeague(f.liga,true);selectRound(String(f.jornada),true);selectMatch(fixtureId(f),true);
 if($('sj-league').value!==f.liga || $('sj-round').value!==String(f.jornada) || $('sj-match').value!==fixtureId(f)){
  $('sj-result').replaceChildren();$('sj-result').append(makeNode('h3',show(f.local)+' vs '+show(f.visitante),'sj-match-title'));
  $('sj-status').textContent='No se ha podido abrir este encuentro. Revisa el calendario cargado.';
 }else render();
 area.scrollIntoView({behavior:'smooth',block:'start'});
};
})(typeof window!=='undefined'?window:globalThis);





