'use strict';
// Manual, read-only capability probe. No raw provider data or credentials are logged.
const BASE='https://v3.football.api-sports.io/';
const TARGETS=[
 ['España · Primera',140],['España · Segunda',141],
 ['España · Primera Federación G1',null],['España · Primera Federación G2',null],
 ['Inglaterra · Premier',39],['Inglaterra · Championship',40],
 ['Turquía · Süper Lig',203],['Portugal · Primeira Liga',94],
 ['Países Bajos · Eredivisie',88],['Francia · Ligue 1',61],['Francia · Ligue 2',62],
 ['Italia · Serie A',135],['Italia · Serie B',136],
 ['Alemania · Bundesliga',78],['Alemania · 2. Bundesliga',79]
];
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const flag=v=>v===true?'Sí':v===false?'No':'?';
function seasonNow(now=new Date()){
 const y=now.getUTCFullYear();return now.getUTCMonth()<6?y-1:y;
}
function hasErrors(v){return Array.isArray(v)?v.length>0:!!(v&&typeof v==='object'&&Object.keys(v).length)}
function coverage(rows,season){
 const byId=new Map((Array.isArray(rows)?rows:[]).filter(r=>r?.league?.id).map(r=>[r.league.id,r]));
 return TARGETS.map(([label,id])=>{
  const group=label.endsWith('G1')?1:label.endsWith('G2')?2:null;
  let r=byId.get(id);
  if(group){const matches=[...byId.values()].filter(x=>{const n=norm(x.league?.name);return norm(x.country?.name)==='spain'&&/primera|first/.test(n)&&/rfef|federacion|federation/.test(n)&&new RegExp('(?:group|grupo) '+group+'$').test(n)});if(matches.length===1)r=matches[0]}
  const s=r?.seasons?.find(x=>x.year===season),c=s?.coverage,found=!!s;
  return {label:' '+label,providerId:r?.league?.id??id,season:found?'Sí':'No / sin confirmar',stats:found?flag(c?.fixtures?.statistics_fixtures):'?',playerStats:found?flag(c?.fixtures?.statistics_players):'?',lineups:found?flag(c?.fixtures?.lineups):'?',injuries:found?flag(c?.injuries):'?'};
 });
}
function makeClient(key,fetcher=globalThis.fetch,{maxCalls=7}={}){
 let count=0,stopped=false;
 return async function request(path,params={}){
  if(stopped||count>=maxCalls)return {ok:false,reason:'Límite interno alcanzado'};
  const url=new URL(path,BASE);if(url.origin!==new URL(BASE).origin||!['status','leagues','fixtures','fixtures/statistics','fixtures/lineups','injuries'].includes(path))throw Error('Ruta no permitida.');
  Object.entries(params).forEach(([k,v])=>url.searchParams.set(k,String(v)));
  count++;
  // Only safe aggregate statuses leave this function on error; never print body, key, or identity.
  try{
   const res=await fetcher(url,{headers:{'x-apisports-key':key},redirect:'error',signal:AbortSignal.timeout(15000)});
   const remaining=res.headers.get('x-ratelimit-requests-remaining');if(remaining!==null&&Number(remaining)<=0)stopped=true;
   if([401,403,429].includes(res.status)){stopped=true;return {ok:false,reason:'HTTP '+res.status}}
   if(!res.ok)return {ok:false,reason:'HTTP '+res.status};
   const body=await res.json();
   if(hasErrors(body.errors))return {ok:false,reason:'El proveedor rechazó la consulta (plan, parámetros o cuota).'};
   if(body.response===undefined)return {ok:false,reason:'Respuesta sin datos verificables.'};
   return {ok:true,response:body.response};
  }catch{return {ok:false,reason:'Error de conexión o respuesta no válida.'}}
 };
}
function inspectStatistics(rows){
 const teams=Array.isArray(rows)?rows:[],types=new Set();
 let xg=0;
 for(const t of teams){for(const s of t.statistics||[]){const n=norm(s.type);if(s.value===null||s.value===undefined||s.value==='')continue;types.add(n);if(['expected goals','xg','expected goals xg'].includes(n))xg++;}}
 return {teams:teams.length,metricTypes:types.size,xgTeams:xg};
}
async function run(key,fetcher=globalThis.fetch,log=console.log){
 if(!key?.trim()){log('Falta el secreto API_FOOTBALL_KEY. No se realizó ninguna consulta.');return false}
 const request=makeClient(key,fetcher),season=seasonNow();
 const s=await request('status');
 if(!s.ok){log('Acceso no confirmado: '+s.reason);return false}
 // Never output account profile, subscription metadata, raw response, or secret.
 const account=s.response;
 const requestLimit=Number(account?.requests?.limit_day),used=Number(account?.requests?.current);
 if(Number.isFinite(requestLimit)&&Number.isFinite(used)&&requestLimit-used<7){log('Cuota restante insuficiente para el diagnóstico completo. No se consume más cuota.');return false}
 if(account?.subscription?.active!==true){log('La API no confirma una suscripción activa, incluida la gratuita.');return false}
 log('Autenticación confirmada. Comprobando temporada '+season+'/'+(season+1)+'.');
 const c=await request('leagues',{season});if(!c.ok){log('Catálogo no disponible para esta temporada: '+c.reason);return false}
 const rows=coverage(c.response,season);log('Cobertura declarada por el proveedor (no prueba de acceso del plan):');
 for(const r of rows)log([r.label,r.season,'Estadísticas '+r.stats,'Jugadores '+r.playerStats,'XI '+r.lineups,'Bajas '+r.injuries].join(' · '));
 const f=await request('fixtures',{league:140,season,last:1});
 if(!f.ok){log('Temporada actual de LaLiga no accesible en la muestra: '+f.reason);return false}
 const fixture=Array.isArray(f.response)?f.response.find(r=>Number.isSafeInteger(r?.fixture?.id)&&['FT','AET','PEN'].includes(r.fixture.status?.short)):null;
 if(!fixture){log('No se obtuvo una muestra de partido finalizado de LaLiga. No se supone ausencia de cobertura.');return false}
 const fixtureId=fixture.fixture.id;
 const stats=await request('fixtures/statistics',{fixture:fixtureId});
 if(stats.ok){const m=inspectStatistics(stats.response);log('Muestra finalizada: '+m.teams+' equipos, '+m.metricTypes+' métricas no nulas, xG presente en '+m.xgTeams+' equipos.')}
 else log('Estadísticas: '+stats.reason);
 const lineups=await request('fixtures/lineups',{fixture:fixtureId});
 log(lineups.ok?'Alineaciones: '+(Array.isArray(lineups.response)?lineups.response.length:0)+' equipos devueltos en la muestra.':'Alineaciones: '+lineups.reason);
 const next=await request('fixtures',{league:140,season,next:1});
 if(!next.ok){log('Próximo partido no accesible: '+next.reason);return true}
 const upcoming=Array.isArray(next.response)?next.response.find(r=>Number.isSafeInteger(r?.fixture?.id)&&['NS','TBD'].includes(r.fixture.status?.short)):null;
 if(!upcoming){log('No hay muestra de partido próximo. No se interpreta como ausencia de lesiones.');return true}
 const injuries=await request('injuries',{fixture:upcoming.fixture.id});
 log(injuries.ok?'Bajas en muestra próxima: '+(Array.isArray(injuries.response)?injuries.response.length:0)+' registros. Cero registros no garantiza plantilla completa.':'Bajas: '+injuries.reason);
 log('Fin del diagnóstico. No se guardaron estadísticas ni se realizaron cambios en Panel Tipster.');
 return true;
}
if(require.main===module)run(process.env.API_FOOTBALL_KEY).then(ok=>{if(!ok)process.exitCode=1}).catch(()=>{console.error('Diagnóstico interrumpido sin revelar datos de acceso.');process.exitCode=1});
module.exports={seasonNow,coverage,makeClient,inspectStatistics,run};
