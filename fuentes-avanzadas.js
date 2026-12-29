(function(root){
'use strict';
const SB='https://raw.githubusercontent.com/hudl/open-data/master/';
const SOURCES={understat:'Understat',transfermarkt:'Transfermarkt'};
const numeric=v=>v!==null&&v!==undefined&&String(v).trim()!==''&&Number.isFinite(Number(String(v).replace(',','.')))?Number(String(v).replace(',','.')):null;
const normalize=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const aliases=[
 ['atletico madrid','atletico de madrid','atletico'],
 ['athletic club','athletic bilbao','athletic de bilbao','athletic'],
 ['deportivo alaves','alaves'],['real betis','betis'],['celta vigo','celta de vigo','celta'],
 ['rcd espanyol','espanyol'],['fc barcelona','barcelona'],['real madrid','real madrid cf'],
 ['real sociedad','real sociedad de futbol'],['sevilla','sevilla fc'],['villarreal','villarreal cf'],
 ['valencia','valencia cf'],['getafe','getafe cf'],['osasuna','ca osasuna'],
 ['mallorca','rcd mallorca'],['girona','girona fc'],['rayo vallecano','rayo'],
 ['man city','manchester city'],['man utd','man united','manchester united'],['spurs','tottenham','tottenham hotspur'],
 ['wolves','wolverhampton','wolverhampton wanderers'],['newcastle','newcastle united'],
 ['nottingham forest','nott m forest'],['west ham','west ham united'],['brighton','brighton and hove albion'],
 ['bayern munich','bayern munchen','bayern'],['borussia dortmund','dortmund'],['bayer leverkusen','leverkusen'],
 ['psg','paris saint germain','paris sg'],['inter','inter milan','internazionale'],['ac milan','milan']
];
const aliasMap=new Map();for(const group of aliases)for(const a of group)aliasMap.set(normalize(a),normalize(group[0]));
const teamKey=v=>aliasMap.get(normalize(v))||normalize(v);
const sameTeam=(a,b)=>!!teamKey(a)&&teamKey(a)===teamKey(b);
function isoDate(v){
 const s=String(v??'').trim();let m=s.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|[ T])/),out;
 if(m)out=m[1]+'-'+m[2]+'-'+m[3];else if((m=s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/)))out=m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
 return out&&Number.isFinite(Date.parse(out))&&new Date(out).toISOString().slice(0,10)===out?out:null;
}
function flatten(row,pre='',out=Object.create(null),depth=0){
 if(!row||typeof row!=='object'||Array.isArray(row)||depth>5)return out;
 for(const [k,v] of Object.entries(row)){
  const key=pre?pre+'.'+k:k;
  if(v&&typeof v==='object'&&!Array.isArray(v))flatten(v,key,out,depth+1);
  else out[key]=Array.isArray(v)?JSON.stringify(v):v===null?'':v;
 }
 return out;
}
function parseJson(value){
 if(Array.isArray(value))return value.filter(x=>x&&typeof x==='object'&&!Array.isArray(x)).map(x=>flatten(x));
 if(value&&typeof value==='object'){
  for(const key of ['data','matches','results','players','teams','shots','injuries','transfers','rows'])if(Array.isArray(value[key]))return parseJson(value[key]);
  if(Array.isArray(value.h)&&Array.isArray(value.a))return parseJson([...value.h,...value.a]); // Understat shot JSON
  const values=Object.values(value);
  if(values.length&&values.every(x=>x&&typeof x==='object'&&!Array.isArray(x)))return parseJson(values);
  return [flatten(value)];
 }
 throw Error('Se esperaba una tabla JSON de objetos.');
}
function parseCsv(s){
 s=s.replace(/^\uFEFF/,'');const first=s.split(/\r?\n/,1)[0];const sep=first.includes('\t')?'\t':(first.split(';').length>first.split(',').length?';':',');
 const data=[];let row=[],field='',quoted=false;
 function pushField(){row.push(field);field=''}
 function pushRow(){pushField();if(row.some(x=>x.trim()!==''))data.push(row);row=[]}
 for(let i=0;i<s.length;i++){const c=s[i];if(c==='"'){if(quoted&&s[i+1]==='"'){field+='"';i++}else if(quoted||field==='')quoted=!quoted;else field+=c}else if(!quoted&&c===sep)pushField();else if(!quoted&&(c==='\n'||c==='\r')){if(c==='\r'&&s[i+1]==='\n')i++;pushRow()}else field+=c}
 if(quoted)throw Error('CSV con comillas sin cerrar.');if(field||row.length)pushRow();
 const headers=data.shift()||[];if(!headers.length||headers.some(x=>!x.trim())||new Set(headers.map(x=>x.trim())).size!==headers.length)throw Error('Cabeceras CSV vacías o duplicadas.');
 return data.map(r=>Object.assign(Object.create(null),Object.fromEntries(headers.map((h,i)=>[h.trim(),r[i]??'']))));
}
function value(row,keys){
 const idx=new Map(Object.keys(row).map(k=>[normalize(k).replace(/ /g,''),k]));
 for(const k of keys){let x=idx.get(normalize(k).replace(/ /g,''));if(x!==undefined&&row[x]!==null&&row[x]!==undefined&&String(row[x]).trim()!=='')return row[x]}
 return null;
}
const homeKeys=['h.title','home_team','homeTeam','home','h_team','local','equipo local'];
const awayKeys=['a.title','away_team','awayTeam','away','a_team','visitante','equipo visitante'];
const clubKeys=['team','team_name','team.title','club','club_name','squad','equipo','current_club','club actual','team_title','against'];
function matchRecord(row){
 const home=value(row,homeKeys),away=value(row,awayKeys),date=isoDate(value(row,['datetime','date','match_date','fecha']));
 if(!home||!away||!date||sameTeam(home,away))return null;
 const played=value(row,['isResult','played','finished','status']);
 if(played!==null&&/^(false|0|scheduled|upcoming|fixture|not started)$/i.test(String(played)))return null;
 const hxg=numeric(value(row,['xG.h','home_xg','h_xg','xg_home','xgh','xg local']));
 const axg=numeric(value(row,['xG.a','away_xg','a_xg','xg_away','xga away','xga visitante','xg visitante']));
 if(hxg===null||axg===null||hxg<0||axg<0)return null;
 return {home:String(home),away:String(away),date,hxg,axg};
}
function xgTrend(rows,team,cutoff,limit=10,venue='all'){
 if(!cutoff)return {n:0,xg:null,xga:null,first:null,last:null};
 const byKey=new Map(),conflicts=new Set();
 for(const r of rows){const m=matchRecord(r);if(!m||m.date>=cutoff)continue;
  const h=sameTeam(m.home,team),a=sameTeam(m.away,team);if(!(venue==='home'?h:venue==='away'?a:h||a))continue;
  const k=[m.date,teamKey(m.home),teamKey(m.away)].join('|'),old=byKey.get(k);
  if(old&&(old.hxg!==m.hxg||old.axg!==m.axg))conflicts.add(k);else if(!old)byKey.set(k,m);
 }
 const games=[...byKey.entries()].filter(([k])=>!conflicts.has(k)).map(([,m])=>m).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,limit);
 let xg=0,xga=0;for(const m of games){const h=sameTeam(m.home,team);xg+=h?m.hxg:m.axg;xga+=h?m.axg:m.hxg}
 return {n:games.length,xg:games.length?xg/games.length:null,xga:games.length?xga/games.length:null,first:games.at(-1)?.date||null,last:games[0]?.date||null};
}
function statsBombSummary(events,match){
 if(!Array.isArray(events)||!events.length)throw Error('El archivo no contiene eventos.');
 const teamIds=[match.home_team?.home_team_id,match.away_team?.away_team_id],names=[match.home_team?.home_team_name,match.away_team?.away_team_name];
 if(!teamIds.every(x=>Number.isInteger(x))||teamIds[0]===teamIds[1])throw Error('Partido sin identificadores válidos.');
 const init=name=>({name,shots:0,xg:0,xgCount:0,goals:0,onTarget:0,passes:0,completed:0,crosses:0,corners:0,pressures:0,tackles:0,interceptions:0,recoveries:0,dribbles:0,dribblesWon:0,keyPasses:0,assists:0,boxPasses:0,progressivePasses:0,fouls:0,yellow:0,red:0,touches:0});
 const teams=names.map(init),players=new Map(),shots=[],types=new Map();
 function apply(s,e){
  const type=e.type?.name;
  if(Array.isArray(e.location))s.touches++;
  if(type==='Pass'){s.passes++;if(!e.pass?.outcome)s.completed++;if(e.pass?.cross===true)s.crosses++;if(e.pass?.type?.name==='Corner')s.corners++;if(e.pass?.shot_assist===true)s.keyPasses++;if(e.pass?.goal_assist===true)s.assists++;const from=e.location,to=e.pass?.end_location;if(!e.pass?.outcome&&Array.isArray(from)&&Array.isArray(to)){if(!(from[0]>=102&&from[1]>=18&&from[1]<=62)&&to[0]>=102&&to[1]>=18&&to[1]<=62)s.boxPasses++;if(to[0]-from[0]>=15)s.progressivePasses++}}
  if(type==='Shot'){s.shots++;let x=numeric(e.shot?.statsbomb_xg);if(x!==null&&x>=0&&x<=1){s.xg+=x;s.xgCount++}if(e.shot?.outcome?.name==='Goal')s.goals++;if(['Goal','Saved','Saved To Post'].includes(e.shot?.outcome?.name))s.onTarget++}
  if(type==='Pressure')s.pressures++;
  if(type==='Duel'&&e.duel?.type?.name==='Tackle')s.tackles++;
  if(type==='Interception')s.interceptions++;
  if(type==='Ball Recovery')s.recoveries++;
  if(type==='Dribble'){s.dribbles++;if(e.dribble?.outcome?.name==='Complete')s.dribblesWon++}
  if(type==='Foul Committed')s.fouls++;
  const card=e.foul_committed?.card?.name||e.bad_behaviour?.card?.name;
  if(card==='Yellow Card')s.yellow++;if(card==='Red Card'||card==='Second Yellow')s.red++;
 }
 for(const e of events){if(e.period===5)continue;const i=teamIds.indexOf(e.team?.id);if(i<0)continue;apply(teams[i],e);const type=e.type?.name;if(type)types.set(type,(types.get(type)||0)+1);
  if(e.player?.id){const key=i+':'+e.player.id;if(!players.has(key))players.set(key,{...init(e.player.name||String(e.player.id)),team:names[i],id:e.player.id});apply(players.get(key),e)}
  if(type==='Shot'&&Array.isArray(e.location)&&e.location.length>=2){const [x,y]=e.location;if(Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&x<=120&&y>=0&&y<=80)shots.push({side:i,x,y,xg:numeric(e.shot?.statsbomb_xg),outcome:e.shot?.outcome?.name||'',player:e.player?.name||'',minute:e.minute})}
 }
 return {teams,players:[...players.values()].sort((a,b)=>b.xg-a.xg||b.passes-a.passes),shots,types:[...types.entries()].sort((a,b)=>b[1]-a[1])};
}
if(typeof module!=='undefined'&&module.exports)module.exports={parseCsv,parseJson,matchRecord,xgTrend,statsBombSummary,isoDate,sameTeam,numeric};
const d=root.document;if(!d)return;const view=d.getElementById('view-stats');if(!view)return;
const $=id=>d.getElementById(id);
function el(tag,txt,cls){const n=d.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n}
function opt(select,v,t){const o=el('option',t);o.value=v;select.append(o)}
function show(n){return root.displayTeamName?.(n)||n}
function link(text,url){const a=el('a',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}
function table(container,headers,rows,limit=100){const wrap=el('div',undefined,'fa-scroll'),t=el('table'),thead=el('thead'),tr=el('tr');headers.forEach(h=>tr.append(el('th',h)));thead.append(tr);t.append(thead);const body=el('tbody');for(const r of rows.slice(0,limit)){const line=el('tr');r.forEach(v=>line.append(el('td',v===null||v===undefined||v===''?'—':String(v))));body.append(line)}t.append(body);wrap.append(t);container.append(wrap);if(rows.length>limit)container.append(el('p','Se muestran '+limit+' de '+rows.length+' filas. Filtra para acotar.','hint'))}
const fmt=x=>x===null?'—':Number(x).toLocaleString('es-ES',{maximumFractionDigits:2});
const style=el('style');style.textContent=`
.fa-panel{background:#242b2c!important;border-color:#48564d!important;color:#f2f6f1;min-width:0}.fa-panel summary{font-weight:800;cursor:pointer;color:#c8ff37;font-size:15px}.fa-panel a{color:#c8ff37}.fa-panel h3{margin:18px 0 7px;font-size:15px}.fa-panel p{line-height:1.55}.fa-panel .hint{color:#c4cfc5}.fa-panel .btn{font-size:12px;white-space:normal}.fa-panel input[type=checkbox]{width:auto;margin:0 7px 0 0}.fa-panel label.fa-check{display:flex;align-items:flex-start;font-size:12px;text-transform:none;color:#edf2ed;margin:10px 0;letter-spacing:0}.fa-scroll{overflow:auto;max-height:440px;margin:9px 0;border:1px solid #49554d;border-radius:8px}.fa-scroll table{min-width:0;width:100%;font-size:12px}.fa-scroll td,.fa-scroll th{padding:9px;white-space:nowrap;text-align:left;border-bottom:1px solid #414a42}.fa-scroll th{position:sticky;top:0;background:#202927;color:#d9e3da;z-index:1}.fa-source{padding:14px 0;border-top:1px solid #49534b;margin-top:12px}.fa-source h4{margin:0 0 8px;color:#c8ff37}.fa-pitch{display:block;width:100%;max-width:640px;margin:auto;border:1px solid #78917b;border-radius:8px;background:#1f4637}.fa-panel .fa-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.fa-tile{background:#161f1d;padding:12px;border-radius:10px;border:1px solid #46554a}.fa-tile strong{display:block;color:#ceff49;font-size:21px}.fa-tile small{display:block;color:#cbd5cb;line-height:1.5}.fa-logo{max-width:130px;max-height:44px;background:white;padding:5px;border-radius:4px;vertical-align:middle}.fa-panel select,.fa-panel input:not([type=checkbox]){background:#151c1c;color:white;border:1px solid #4f6252}@media(max-width:600px){.fa-panel .fa-grid{grid-template-columns:1fr}}
`;d.head.append(style);
const panel=el('details',undefined,'card fa-panel');panel.id='fa-panel';panel.append(el('summary','Análisis avanzado · Fuentes externas'));
const body=el('div');panel.append(body);body.innerHTML='<p class="hint">Consulta históricos de StatsBomb y añade archivos autorizados de Understat y Transfermarkt. Los datos se mantienen separados; no se modifican tus estadísticas ni tus pronósticos.</p><div class="fa-source"><h4>Understat · xG y rendimiento</h4><p class="hint">Importa tablas CSV, JSON o XLSX que puedas utilizar. Se reconocen resultados con fecha, equipos y xG; los demás campos se muestran en la tabla original.</p><div id="fa-us-controls"></div><div id="fa-us-data"></div></div><div class="fa-source"><h4>Transfermarkt · plantillas y contexto</h4><p class="hint">Importa archivos autorizados de plantilla, lesiones, sanciones, minutos, fichajes o valoraciones. No se consulta automáticamente su web; verifica siempre la fecha del dato.</p><div id="fa-tm-controls"></div><div id="fa-tm-data"></div></div><div class="fa-source"><h4>StatsBomb · laboratorio histórico</h4><p class="hint">Catálogo oficial de temporadas y partidos seleccionados. Exclusivamente para investigación personal no comercial, independiente de las predicciones y de la temporada actual.</p><label class="fa-check"><input id="fa-sb-ok" type="checkbox">He leído la licencia y confirmo el uso personal de investigación. No compartiré ni explotaré comercialmente los datos.</label><button class="btn" id="fa-sb-load" type="button" disabled>Consultar catálogo abierto</button> <p class="hint" id="fa-sb-status" aria-live="polite"></p><div id="fa-sb-controls" hidden><label for="fa-sb-season">Competición y temporada</label><select id="fa-sb-season"></select><label for="fa-sb-match">Partido histórico</label><select id="fa-sb-match"></select><button class="btn" type="button" id="fa-sb-run" disabled>Analizar eventos del partido</button></div><div id="fa-sb-result"></div></div>';
const area=$('sj-result')?.parentElement;if(area)area.insertBefore(panel,$('sj-result'));else view.prepend(panel);
function currentFixture(){try{const f=FIXTURES.find(x=>String(x.id)===$('sj-match')?.value&&x.liga===$('sj-league')?.value);if(!f)return null;return {...f,date:fixtureSchedule(f).date}}catch{return null}}
const dataState={understat:[],transfermarkt:[]};
function controls(source,short){
 const c=$('fa-'+short+'-controls');const p=el('p');p.append(link('Web oficial',source==='understat'?'https://understat.com/':'https://www.transfermarkt.es/'));c.append(p);
 const permit=el('label',undefined,'fa-check'),check=el('input');check.type='checkbox';permit.append(check,d.createTextNode(' Tengo autorización para utilizar estos archivos. Solo se leerán en esta sesión, sin subirlos a Supabase.'));c.append(permit);
 const label=el('label','Liga del archivo (opcional, necesaria para comparar xG)');const liga=el('select');liga.setAttribute('aria-label','Liga del archivo');label.append(liga);c.append(label);
 function leagues(){let old=liga.value;liga.replaceChildren();opt(liga,'','Sin asociar');try{for(const l of [...new Set(FIXTURES.map(f=>f.liga))].sort())opt(liga,l,l)}catch{}if([...liga.options].some(o=>o.value===old))liga.value=old;else if(currentFixture())liga.value=currentFixture().liga}
 panel.addEventListener('toggle',()=>{if(panel.open)leagues()});leagues();
 const file=el('input');file.type='file';file.multiple=true;file.accept='.csv,.tsv,.json,.xlsx,.xls';file.disabled=true;file.setAttribute('aria-label','Archivos de '+SOURCES[source]);c.append(file);
 check.addEventListener('change',()=>file.disabled=!check.checked);
 const status=el('p',undefined,'hint');status.setAttribute('aria-live','polite');c.append(status);
 const selected=el('select');selected.setAttribute('aria-label','Archivo u hoja');c.append(selected);
 const q=el('input');q.type='search';q.placeholder='Buscar club, jugador o dato';q.setAttribute('aria-label','Buscar en archivos');c.append(q);
 const clear=el('button','Eliminar archivos de esta sesión','btn');clear.type='button';c.append(clear);
 function refresh(){let old=selected.value;selected.replaceChildren();opt(selected,'','Sin archivo');dataState[source].forEach((a,i)=>opt(selected,String(i),a.name+' · '+a.rows.length+' filas'));if([...selected.options].some(o=>o.value===old)&&old!=='')selected.value=old;else if(dataState[source].length)selected.value=String(dataState[source].length-1);render()}
 function render(){
  const out=$('fa-'+short+'-data');out.replaceChildren();const f=currentFixture();
  if(source==='understat'&&f){out.append(el('h3','xG por partido · '+show(f.local)+' / '+show(f.visitante)));const records=dataState[source].filter(s=>s.liga===f.liga).flatMap(s=>s.rows);const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Madrid'});const cutoff=f.date&&f.date<today?f.date:today;
   if(f.date){const grid=el('div',undefined,'fa-grid');for(const [team,venue] of [[f.local,'home'],[f.visitante,'away']]){const r=xgTrend(records,team,cutoff,10,venue),tile=el('div',undefined,'fa-tile');tile.append(el('small',show(team)+' · '+(venue==='home'?'casa':'fuera')),el('strong',r.n?fmt(r.xg)+' xG / '+fmt(r.xga)+' xGA':'Sin datos'),el('small',r.n?r.n+' partidos · '+r.first+' a '+r.last:'Importa partidos fechados de esta liga.'));grid.append(tile)}out.append(grid,el('p','Media descriptiva de hasta 10 partidos previos con xG de ambos equipos. No se incorporan tablas de temporada ni partidos de fecha posterior.','hint'))}else out.append(el('p','No hay fecha del partido; no se calculan tendencias.','hint'))
  }
  const dataset=selected.value===''?null:dataState[source][Number(selected.value)];if(!dataset){out.append(el('p','No hay archivos cargados.','hint'));return}
  out.append(el('p',dataset.name+' · '+(dataset.liga||'Liga no asociada')+' · '+dataset.rows.length+' filas · Importación local: '+dataset.loaded,'hint'));
  const term=normalize(q.value),rows=dataset.rows.filter(r=>!term||Object.values(r).some(v=>normalize(v).includes(term)));
  const headers=[...new Set(rows.length?rows.flatMap(r=>Object.keys(r)):dataset.rows.flatMap(r=>Object.keys(r)))];
  if(f&&dataset.liga===f.liga&&!term){const relevant=rows.filter(r=>[value(r,homeKeys),value(r,awayKeys),value(r,clubKeys)].some(v=>sameTeam(v,f.local)||sameTeam(v,f.visitante)));if(relevant.length){out.append(el('h3','Filas relacionadas con el partido'));table(out,headers,relevant.slice(0,50).map(r=>headers.map(k=>r[k])),50)}}
  out.append(el('p',rows.length+' filas encontradas. La tabla conserva los campos del archivo; las cifras de plantilla/temporada no equivalen a datos previos al partido.','hint'));
  if(source==='understat'){
   const points=[];for(const r of rows){const x=numeric(value(r,['X','shot_x'])),y=numeric(value(r,['Y','shot_y'])),xg=numeric(value(r,['xG','shot_xg'])),side=value(r,['h_a','side']),player=value(r,['player','player_name']),outcome=value(r,['result','outcome']);
    if(x===null||y===null||xg===null||x<0||x>1||y<0||y>1||xg<0||xg>1||!player||!outcome||!['h','a'].includes(String(side)))continue;points.push({x:x*120,y:y*80,xg,side:side==='h'?0:1,player:String(player),outcome:String(outcome).toLowerCase()==='goal'?'Goal':String(outcome),minute:value(r,['minute','min'])});
   }
   if(points.length){out.append(el('h3','Mapa de tiros del archivo'));if(points.length<=1500)pitch(out,points,['Local','Visitante']);else out.append(el('p','Hay '+points.length+' tiros. Filtra por partido o jugador para visualizar hasta 1.500.','hint'))}
  }
  table(out,headers,rows.slice(0,100).map(r=>headers.map(k=>r[k])),100);if(rows.length>100)out.append(el('p','Se muestran las primeras 100 filas. Usa el buscador para consultar las demás.','hint'));
 }
 selected.addEventListener('change',render);q.addEventListener('input',render);clear.addEventListener('click',()=>{dataState[source]=[];refresh();status.textContent='Archivos eliminados de la sesión.'});
 file.addEventListener('change',async()=>{if(!check.checked)return;const files=[...file.files],assoc=liga.value;file.value='';status.textContent='Leyendo archivos…';file.disabled=true;let ok=0,bad=[];
  try{for(const f of files){try{if(f.size>20*1024*1024)throw Error('Máximo 20 MB por archivo.');const ext=f.name.split('.').pop().toLowerCase();let parts=[];
   if(ext==='json')parts=[{name:f.name,rows:parseJson(JSON.parse(await f.text()))}];else if(ext==='xlsx'||ext==='xls'){if(!root.XLSX)throw Error('Lector Excel no disponible. Usa CSV.');const wb=root.XLSX.read(await f.arrayBuffer(),{type:'array',cellDates:false});parts=wb.SheetNames.map(n=>({name:f.name+' / '+n,rows:root.XLSX.utils.sheet_to_json(wb.Sheets[n],{raw:false,defval:''}).map(r=>flatten(r))}))}else if(ext==='csv'||ext==='tsv')parts=[{name:f.name,rows:parseCsv(await f.text())}];else throw Error('Formato no admitido.');
   if(!parts.some(p=>p.rows.length))throw Error('No contiene filas.');if(parts.reduce((n,p)=>n+p.rows.length,0)>50000)throw Error('Máximo 50.000 filas por archivo; divide la exportación.');
   for(const p of parts.filter(p=>p.rows.length)){if(!check.checked)break;dataState[source].push({...p,liga:assoc,loaded:new Date().toLocaleString('es-ES')});ok++}
  }catch(e){bad.push(f.name+': '+e.message)}}
  }finally{file.disabled=!check.checked;status.textContent=ok+' tablas cargadas.'+(bad.length?' '+bad.join(' · '):'');refresh()}
 });refresh();return render;
}
const renderUS=controls('understat','us'),renderTM=controls('transfermarkt','tm');
function sync(){if(panel.open){renderUS();renderTM()}}
panel.addEventListener('toggle',sync);for(const id of ['sj-league','sj-round','sj-match'])$(id)?.addEventListener('change',sync);
const original=root.openFixtureStats;if(typeof original==='function')root.openFixtureStats=function(...args){const result=original.apply(this,args);sync();return result};
const attribution=el('p',undefined,'hint');attribution.append(d.createTextNode('Fuente: '),link('StatsBomb Open Data','https://github.com/hudl/open-data'),d.createTextNode(' · '),link('Licencia','https://github.com/hudl/open-data/blob/master/LICENSE.pdf'),d.createTextNode(' · '),link('Registro de interés','https://statsbomb.com/resource-centre/'));$('fa-sb-ok').closest('label').before(attribution);
const ok=$('fa-sb-ok'),loadBtn=$('fa-sb-load'),runBtn=$('fa-sb-run'),status=$('fa-sb-status'),season=$('fa-sb-season'),matchSelect=$('fa-sb-match'),result=$('fa-sb-result'),sbControls=$('fa-sb-controls');
let catalog=[],matches=[],request=0,controller=null;
function newRequest(){controller?.abort();controller=new AbortController();return {id:++request,signal:controller.signal}}
async function json(path,signal){const r=await fetch(SB+path,{signal,credentials:'omit',cache:'default'});if(!r.ok)throw Error('StatsBomb respondió '+r.status);return r.json()}
function fail(e,id){if(id!==request||e.name==='AbortError')return;status.textContent='No se pudo consultar la fuente: '+e.message+'. Puedes reintentar.'}
ok.addEventListener('change',()=>{loadBtn.disabled=!ok.checked;runBtn.disabled=!ok.checked||!matches.length;if(!ok.checked){controller?.abort();request++;catalog=[];matches=[];season.replaceChildren();matchSelect.replaceChildren();result.replaceChildren();sbControls.hidden=true;status.textContent='Consulta cerrada.'}});
loadBtn.addEventListener('click',async()=>{if(!ok.checked)return;const {id,signal}=newRequest();loadBtn.disabled=true;runBtn.disabled=true;sbControls.hidden=true;result.replaceChildren();status.textContent='Consultando el catálogo oficial…';try{const c=await json('data/competitions.json',signal);if(id!==request)return;catalog=c.filter(x=>Number.isInteger(x.competition_id)&&Number.isInteger(x.season_id)).sort((a,b)=>a.competition_name.localeCompare(b.competition_name)||b.season_name.localeCompare(a.season_name));season.replaceChildren();opt(season,'','Selecciona competición y temporada');catalog.forEach((v,i)=>opt(season,String(i),v.competition_name+' · '+v.season_name+' · '+v.competition_gender));sbControls.hidden=false;matchSelect.replaceChildren();status.textContent=catalog.length+' combinaciones de competición y temporada. La cobertura puede ser parcial.'}catch(e){fail(e,id)}finally{if(id===request)loadBtn.disabled=!ok.checked}});
season.addEventListener('change',async()=>{const {id,signal}=newRequest();matches=[];matchSelect.replaceChildren();result.replaceChildren();runBtn.disabled=true;if(!ok.checked||season.value===''){status.textContent='Selecciona competición.';return}const c=catalog[Number(season.value)];status.textContent='Consultando los partidos…';try{const list=await json('data/matches/'+c.competition_id+'/'+c.season_id+'.json',signal);if(id!==request)return;matches=list.filter(m=>Number.isInteger(m.match_id)&&m.match_status==='available').sort((a,b)=>b.match_date.localeCompare(a.match_date));matches.forEach(m=>opt(matchSelect,String(m.match_id),m.match_date+' · '+m.home_team.home_team_name+' – '+m.away_team.away_team_name));status.textContent=matches.length+' partidos con eventos disponibles.';runBtn.disabled=!matches.length}catch(e){fail(e,id)}});
matchSelect.addEventListener('change',()=>{controller?.abort();request++;result.replaceChildren();runBtn.disabled=!ok.checked||!matches.length;status.textContent='Partido seleccionado.'});
function pitch(parent,shots,names){const ns='http://www.w3.org/2000/svg',svg=d.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 120 80');svg.setAttribute('class','fa-pitch');svg.setAttribute('role','img');svg.setAttribute('aria-label','Tiros por ubicación StatsBomb; coordenadas de ataque normalizadas');
 function shape(tag,attrs){const n=d.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);svg.append(n);return n}
 shape('rect',{x:1,y:1,width:118,height:78,fill:'none',stroke:'#c5d6c6','stroke-width':.45});shape('line',{x1:60,x2:60,y1:1,y2:79,stroke:'#c5d6c6','stroke-width':.45});shape('circle',{cx:60,cy:40,r:10,fill:'none',stroke:'#c5d6c6','stroke-width':.45});for(const x of [1,101])shape('rect',{x,y:18,width:18,height:44,fill:'none',stroke:'#c5d6c6','stroke-width':.45});
 for(const s of shots){const dot=shape('circle',{cx:s.x,cy:s.y,r:1.1+Math.sqrt(Math.max(0,s.xg??0))*2.2,fill:s.side===0?'#d2ff43':'#78c8ff','fill-opacity':.78,stroke:s.outcome==='Goal'?'#fff':'#10261d','stroke-width':s.outcome==='Goal'?.7:.3});const title=d.createElementNS(ns,'title');title.textContent=s.player+' · '+s.minute+' min · xG '+fmt(s.xg)+' · '+s.outcome;dot.append(title)}
 parent.append(svg,el('p',names[0]+' (verde) · '+names[1]+' (azul) · Tamaño según xG; contorno blanco = gol. Ambos atacan hacia la derecha.','hint'))
}
function renderSB(summary,m,lineups,frames){
 const img=el('img',undefined,'fa-logo');img.src=SB+'img/SB%20-%20Icon%20Lockup%20-%20Colour%20positive.png';img.alt='StatsBomb';result.append(img,el('h3',m.home_team.home_team_name+' '+m.home_score+' – '+m.away_score+' '+m.away_team.away_team_name),el('p',m.match_date+' · '+m.competition.competition_name+' · '+m.season.season_name+' · Datos históricos','hint'));
 const rows=[['xG (suma de tiros)',s=>s.xgCount===s.shots?fmt(s.xg):s.xgCount+' de '+s.shots+' tiros con xG'],['Tiros',s=>s.shots],['Tiros a puerta (eventos)',s=>s.onTarget],['Goles de tiros registrados',s=>s.goals],['Pases',s=>s.passes],['Pases completados',s=>s.completed],['Precisión pase',s=>s.passes?fmt(s.completed/s.passes*100)+' %':'—'],['Centros registrados',s=>s.crosses],['Pases que asisten un tiro',s=>s.keyPasses],['Asistencias de gol',s=>s.assists],['Pases completados que entran al área rival',s=>s.boxPasses],['Pases completados con avance ≥15 unidades',s=>s.progressivePasses],['Córners (pases tipo Corner)',s=>s.corners],['Presiones',s=>s.pressures],['Entradas (duelos tipo Tackle)',s=>s.tackles],['Intercepciones',s=>s.interceptions],['Recuperaciones',s=>s.recoveries],['Regates',s=>s.dribbles],['Regates completados',s=>s.dribblesWon],['Faltas cometidas',s=>s.fouls],['Amarillas registradas',s=>s.yellow],['Rojas/segunda amarilla',s=>s.red]];
 table(result,['Métrica',...summary.teams.map(t=>t.name)],rows.map(([n,fn])=>[n,...summary.teams.map(fn)]));
 result.append(el('h3','Mapa de tiros'));pitch(result,summary.shots,summary.teams.map(t=>t.name));result.append(el('h3','Rendimiento individual'));
 table(result,['Jugador','Club','Tiros','xG','Pases','Completados','Centros','Pases de tiro','Asist.','Presiones','Regates','Recup.','Faltas','TA','TR'],summary.players.map(p=>[p.name,p.team,p.shots,p.xgCount===p.shots?fmt(p.xg):'Parcial',p.passes,p.completed,p.crosses,p.keyPasses,p.assists,p.pressures,p.dribbles,p.recoveries,p.fouls,p.yellow,p.red]),100);
 if(Array.isArray(lineups)){result.append(el('h3','Alineaciones y posiciones registradas'));const lineupRows=[];for(const t of lineups)for(const p of t.lineup||[])lineupRows.push([t.team_name,p.player_name,p.jersey_number,(p.positions||[]).map(x=>x.position+' '+x.from+'–'+x.to).join(' / ')]);table(result,['Equipo','Jugador','Dorsal','Posición e intervalo'],lineupRows)}
 else result.append(el('p','Alineaciones no disponibles.','hint'));
 result.append(el('h3','Cobertura de eventos'));table(result,['Tipo de evento','Registros'],summary.types);result.append(el('p',Array.isArray(frames)?'StatsBomb 360: '+frames.length+' fotogramas de eventos disponibles. No se presentan como seguimiento continuo.':'StatsBomb 360: no disponible para este partido.','hint'));
 result.append(el('p','Recuento de eventos, excluida la tanda de penaltis. Los recuentos pueden diferir de otras fuentes por sus definiciones. No se incorporan al modelo de apuestas.','hint'));
}
runBtn.addEventListener('click',async()=>{if(!ok.checked)return;const m=matches.find(x=>String(x.match_id)===matchSelect.value);if(!m)return;const {id,signal}=newRequest();runBtn.disabled=true;result.replaceChildren();status.textContent='Descargando eventos y alineaciones para el análisis local…';try{const [events,lineups,frames]=await Promise.all([json('data/events/'+m.match_id+'.json',signal),json('data/lineups/'+m.match_id+'.json',signal).catch(()=>null),m.match_status_360==='available'?json('data/three-sixty/'+m.match_id+'.json',signal).catch(()=>null):Promise.resolve(null)]);if(id!==request)return;const summary=statsBombSummary(events,m);renderSB(summary,m,lineups,frames);status.textContent='Análisis histórico completado · '+events.length+' eventos recuperados.'}catch(e){fail(e,id)}finally{if(id===request)runBtn.disabled=!ok.checked||!matches.length}});
})(typeof window!=='undefined'?window:globalThis);
