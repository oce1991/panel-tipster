const test=require('node:test');
const assert=require('node:assert/strict');
const {parseCsv,parseJson,matchRecord,xgTrend,statsBombSummary,isoDate,sameTeam}=require('../fuentes-avanzadas.js');
test('CSV conserva campos, ceros, decimales y comillas',()=>{
 const rows=parseCsv('Club;xG;Nota\r\n"Real, Madrid";0,5;"Texto ""citado"""\r\n');
 assert.equal(rows[0].Club,'Real, Madrid');assert.equal(rows[0].xG,'0,5');assert.equal(rows[0].Nota,'Texto "citado"');
 assert.throws(()=>parseCsv('a;a\n1;2'));
});
test('JSON Understat anidado se convierte en registros por partido',()=>{
 const rows=parseJson([{datetime:'2026-10-10 15:00:00',h:{title:'Real Madrid'},a:{title:'Barcelona'},xG:{h:'0',a:'2.1'},isResult:true}]);
 assert.deepEqual(matchRecord(rows[0]),{home:'Real Madrid',away:'Barcelona',date:'2026-10-10',hxg:0,axg:2.1});
 assert.equal(matchRecord({...rows[0],isResult:false}),null);
 assert.equal(matchRecord({...rows[0],'xG.h':''}),null);
 assert.equal(parseJson({h:[{X:.8}],a:[{X:.9}]}).length,2);
});
test('Tendencias separan local y visitante, eliminan duplicados, conflictos y futuro',()=>{
 const rows=parseJson([
 {date:'2026-10-01',home:'Real Madrid CF',away:'Barcelona',home_xg:'1.2',away_xg:'0.4'},
 {date:'2026-10-01',home:'Real Madrid',away:'Barcelona',home_xg:'1.2',away_xg:'0.4'},
 {date:'2026-10-02',home:'Barcelona',away:'Real Madrid',home_xg:'2',away_xg:'0.8'},
 {date:'2026-10-03',home:'Real Madrid',away:'Getafe',home_xg:'1',away_xg:'2'},
 {date:'2026-10-03',home:'Real Madrid',away:'Getafe',home_xg:'3',away_xg:'2'},
 {date:'2026-10-04',home:'Real Madrid',away:'Girona',home_xg:'9',away_xg:'9'},
 {date:'2026-10-02',home:'Real Madrid',away:'Girona',home_xg:'',away_xg:'1'}
 ]);
 assert.deepEqual(xgTrend(rows,'Real Madrid','2026-10-04',10,'home'),{n:1,xg:1.2,xga:.4,first:'2026-10-01',last:'2026-10-01'});
 assert.equal(xgTrend(rows,'Real Madrid','2026-10-04',10,'away').xg,.8);
 assert.equal(xgTrend(rows,'Real Madrid',null).xg,null);
 assert(!sameTeam('Real Madrid','Real Madrid Castilla'));assert.equal(isoDate('31/02/2026'),null);
});
test('StatsBomb por equipo y jugador, sin penaltis de tanda y sin asumir xG perdido',()=>{
 const match={home_team:{home_team_id:1,home_team_name:'Local'},away_team:{away_team_id:2,away_team_name:'Visitante'}};
 const ev=(type,extra={})=>({team:{id:1},type:{name:type},player:{id:10,name:'A'},period:1,location:[100,40],...extra});
 const r=statsBombSummary([ev('Pass',{pass:{cross:true,type:{name:'Corner'}}}),ev('Pass',{pass:{outcome:{name:'Incomplete'}}}),ev('Shot',{shot:{statsbomb_xg:.3,outcome:{name:'Goal'}}}),ev('Shot',{shot:{outcome:{name:'Saved'}}}),ev('Shot',{period:5,shot:{statsbomb_xg:.8,outcome:{name:'Goal'}}}),ev('Pressure'),ev('Foul Committed',{team:{id:2},player:{id:20,name:'B'},foul_committed:{card:{name:'Yellow Card'}}})],match);
 assert.equal(r.teams[0].shots,2);assert.equal(r.teams[0].xgCount,1);assert.equal(r.teams[0].goals,1);assert.equal(r.teams[0].passes,2);assert.equal(r.teams[0].completed,1);assert.equal(r.teams[0].corners,1);assert.equal(r.teams[0].pressures,1);assert.equal(r.teams[1].yellow,1);assert.equal(r.shots.length,2);assert.equal(r.players.length,2);
});
