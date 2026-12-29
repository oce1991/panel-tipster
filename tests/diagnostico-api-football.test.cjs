const test=require('node:test');
const assert=require('node:assert/strict');
const {seasonNow,coverage,makeClient,inspectStatistics,run}=require('../scripts/diagnostico-api-football.cjs');
const response=(body,status=200,remaining='90')=>({ok:status===200,status,headers:new Map([['x-ratelimit-requests-remaining',remaining]]),json:async()=>body});
test('temporada europea y cobertura declarada',()=>{
 assert.equal(seasonNow(new Date('2027-01-10')),2026);
 assert.equal(seasonNow(new Date('2026-07-10')),2026);
 const rows=coverage([{league:{id:140},seasons:[{year:2026,coverage:{fixtures:{lineups:true},injuries:false}}]}],2026);
 assert.equal(rows[0].season,'Sí');assert.equal(rows[0].lineups,'Sí');assert.equal(rows[0].injuries,'No');assert.equal(rows[1].season,'No / sin confirmar');
});
test('xG ausente no equivale a cero',()=>{
 const r=inspectStatistics([{statistics:[{type:'Expected Goals',value:'0.00'},{type:'Shots on Goal',value:0}]},{statistics:[{type:'Expected Goals',value:null}]}]);
 assert.deepEqual(r,{teams:2,metricTypes:2,xgTeams:1});
});
test('detener por cuota/401, no imprimir cuerpo de error',async()=>{
 let n=0;const api=makeClient('secreto',async()=>{n++;return response({errors:{token:'secreto'}},401)});
 assert.equal((await api('status')).reason,'HTTP 401');assert.equal((await api('leagues')).ok,false);assert.equal(n,1);
});
test('no cuenta ni consulta sin clave; evita datos personales en logs',async()=>{
 const log=[];let n=0;assert.equal(await run('',()=>{n++},v=>log.push(v)),false);assert.equal(n,0);
 const fake=async(url)=>{n++;return url.pathname==='/status'?response({response:{account:{email:'personal@example.com'},subscription:{active:true},requests:{limit_day:100,current:0}},errors:[]}):response({errors:{plan:'VALOR_PRIVADO_12345'}},200)};
 assert.equal(await run('abc',fake,v=>log.push(v)),false);assert.equal(n,2);assert(!log.join(' ').includes('personal@example.com'));assert(!log.join(' ').includes('VALOR_PRIVADO_12345'));
});
