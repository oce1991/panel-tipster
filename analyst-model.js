/* Panel Tipster — statistical analysis, independent of stored picks. */
(function(root){
'use strict';
const fields=[['hc','ac'],['hg','ag'],['hs','as'],['hst','ast'],['hf','af'],['hCards','aCards']];
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function keyer(aliases={}){const map=new Map(Object.entries(aliases).map(([k,v])=>[norm(k),norm(v)]));return s=>{let k=norm(s);return map.get(k)||k}}
function dateOK(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s}
const valid=v=>(typeof v==='number'||typeof v==='string'&&v.trim()!=='')&&Number.isInteger(Number(v))&&Number(v)>=0;
function prepareRows(raw,aliases={}){
 const key=keyer(aliases),map=new Map();
 for(const x of raw||[]){if(!x||!dateOK(x.d))continue;const h=key(x.h),a=key(x.a);if(!h||!a||h===a)continue;const k=[x.d,h,a].join('|');if(!map.has(k))map.set(k,{d:x.d,h,a,conflicts:new Set()});const r=map.get(k);
 for(const [u,v] of fields){if(r.conflicts.has(u)||!valid(x[u])||!valid(x[v]))continue;const n=Number(x[u]),m=Number(x[v]);if(r[u]!=null&&(r[u]!==n||r[v]!==m)){r[u]=r[v]=null;r.conflicts.add(u)}else{r[u]=n;r[v]=m}}}
 return [...map.values()].map(({conflicts,...r})=>r).sort((a,b)=>a.d.localeCompare(b.d)||a.h.localeCompare(b.h)||a.a.localeCompare(b.a));
}
const pair=(r,a,b)=>Number.isFinite(r[a])&&Number.isFinite(r[b]);
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const yearStart=d=>new Date(Date.parse(d)-365*86400000).toISOString().slice(0,10);
function recent(rows,team,venue,n,metric){return rows.filter(r=>(venue==='home'?r.h===team:venue==='away'?r.a===team:r.h===team||r.a===team)&&(!metric||pair(r,...metric))).slice(-n).reverse()}
function shrink(rows,field,prior){let w=5,s=5*prior;rows.forEach((r,i)=>{const a=Math.pow(.88,i);w+=a;s+=a*r[field]});return s/w}
function baseForecast(rows,h,a){
 const league=rows.filter(r=>pair(r,'hc','ac'));if(league.length<30)return null;
 const hh=recent(league,h,'home',20),aa=recent(league,a,'away',20);if(hh.length<4||aa.length<4)return null;
 const lh=mean(league.map(r=>r.hc)),la=mean(league.map(r=>r.ac));if(!(lh>0&&la>0))return null;
 const blend=(x,y,p)=>clamp(.65*(x+y)/2+.35*x*y/p,.05,20);
 const home=blend(shrink(hh,'hc',lh),shrink(aa,'hc',lh),lh),away=blend(shrink(aa,'ac',la),shrink(hh,'ac',la),la);
 const baseline=(mean(hh.map(r=>r.hc))+mean(aa.map(r=>r.hc))+mean(hh.map(r=>r.ac))+mean(aa.map(r=>r.ac)))/2;
 const shots=rows.filter(r=>pair(r,'hs','as')),sh=recent(shots,h,'home',20),sa=recent(shots,a,'away',20);
 let shot=null;
 if(shots.length>=30&&sh.length>=4&&sa.length>=4){const p=mean(shots.map(r=>r.hs+r.as));shot={expected:(mean(sh.map(r=>r.hs+r.as))+mean(sa.map(r=>r.hs+r.as)))/2,league:p,nHome:sh.length,nAway:sa.length};shot.x=shot.expected-p}
 return {home,away,mu:home+away,baseline,nHome:hh.length,nAway:aa.length,nLeague:league.length,shot};
}
function distribution(mu,alpha=0){
 mu=Math.max(.001,mu);const nb=alpha>.0001,r=nb?1/alpha:0,p=nb?r/(r+mu):0,probs=[nb?Math.pow(p,r):Math.exp(-mu)];let sum=probs[0];
 for(let k=1;k<500;k++){const next=probs[k-1]*(nb?(k-1+r)/k*(1-p):mu/k);probs.push(next);sum+=next;if(k>mu+20&&1-sum<1e-12&&next<1e-12)break}
 return probs.map(x=>x/sum);
}
function lineProb(probs,line){let over=0,under=0,push=0;probs.forEach((p,k)=>{if(k>line)over+=p;else if(k<line)under+=p;else push+=p});return {over,under,push}}
function quantile(probs,p){let s=0;for(let i=0;i<probs.length;i++){s+=probs[i];if(s>=p)return i}return probs.length-1}
function fit(history,day){
 const past=history.filter(x=>x.d>=yearStart(day));
 const error=past.filter(x=>Number.isFinite(x.mu));let alpha=0;
 if(error.length>=40){const num=error.reduce((s,x)=>s+(x.y-x.mu)**2-x.mu,0),den=error.reduce((s,x)=>s+x.mu*x.mu,0);alpha=clamp(num/den,0,.35)}
 const shot=past.filter(x=>Number.isFinite(x.x));let beta=0,center=0;
 if(shot.length>=40){center=mean(shot.map(x=>x.x));const e=mean(shot.map(x=>x.y-x.base));const cov=shot.reduce((s,x)=>s+(x.x-center)*(x.y-x.base-e),0),varx=shot.reduce((s,x)=>s+(x.x-center)**2,0);beta=clamp(cov/(varx+100),-.2,.2)}
 return {alpha,beta,center,nResidual:error.length,nShot:shot.length};
}
function prediction(base,fit){
 if(!base)return null;
 const adjustment=base.shot?clamp(fit.beta*(base.shot.x-fit.center),-1.2,1.2):0;
 const mu=Math.max(.1,base.mu+adjustment),probs=distribution(mu,fit.alpha);
 return {...base,...fit,home:base.home*mu/base.mu,away:base.away*mu/base.mu,mu,adjustment,probs,interval:[quantile(probs,.1),quantile(probs,.9)]};
}
const lines=[7.5,8.5,9.5,10.5,11.5];
function analyze(rows,home,away,cutoff,aliases={}){
 if(!dateOK(cutoff))return {forecast:null,records:[],rows:[]};const key=keyer(aliases);
 const sorted=rows.filter(r=>r.d<cutoff),prior=[],records=[];
 for(let i=0;i<sorted.length;){const day=sorted[i].d;let j=i+1;while(j<sorted.length&&sorted[j].d===day)j++;
 const train=prior.filter(r=>r.d>=yearStart(day)),params=fit(records,day),batch=[];
 for(let k=i;k<j;k++){const r=sorted[k];if(!pair(r,'hc','ac'))continue;const base=baseForecast(train,r.h,r.a),p=prediction(base,params);if(!p)continue;
 const bp=distribution(p.baseline);batch.push({d:day,y:r.hc+r.ac,base:base.mu,x:base.shot?.x??null,mu:p.mu,baseline:p.baseline,lo:p.interval[0],hi:p.interval[1],p:lines.map(l=>lineProb(p.probs,l).over),b:lines.map(l=>lineProb(bp,l).over)})}
 records.push(...batch);prior.push(...sorted.slice(i,j));i=j;
 }
 const current=prior.filter(r=>r.d>=yearStart(cutoff)),base=baseForecast(current,key(home),key(away));
 return {forecast:prediction(base,fit(records,cutoff)),records,rows:current};
}
function evaluate(records,line=9.5){
 const n=records.length;if(!n)return null;const idx=lines.indexOf(line),selected=idx<0?2:idx;
 let ma=0,mb=0,ba=0,bb=0,la=0,lb=0,cover=0;const bins=Array.from({length:5},()=>({n:0,p:0,y:0}));
 for(const r of records){ma+=Math.abs(r.y-r.mu);mb+=Math.abs(r.y-r.baseline);cover+=Number(r.y>=r.lo&&r.y<=r.hi);
 lines.forEach((l,i)=>{const y=Number(r.y>l),p=clamp(r.p[i],1e-8,1-1e-8),b=clamp(r.b[i],1e-8,1-1e-8);ba+=(p-y)**2;bb+=(b-y)**2;la-=y*Math.log(p)+(1-y)*Math.log(1-p);lb-=y*Math.log(b)+(1-y)*Math.log(1-b)});
 const p=r.p[selected],bin=bins[Math.min(4,Math.floor(p*5))];bin.n++;bin.p+=p;bin.y+=Number(r.y>lines[selected]);}
 return {n,first:records[0].d,last:records.at(-1).d,mae:ma/n,baselineMae:mb/n,brier:ba/(n*lines.length),baselineBrier:bb/(n*lines.length),logLoss:la/(n*lines.length),baselineLogLoss:lb/(n*lines.length),coverage:cover/n,line:lines[selected],bins:bins.map((b,i)=>({range:(i*20)+'–'+((i+1)*20)+'%',n:b.n,forecast:b.n?b.p/b.n:null,actual:b.n?b.y/b.n:null}))}
}
const metrics=[
 ['gf','Goles a favor','hg','ag','for'],['ga','Goles en contra','hg','ag','against'],
 ['cf','Córners a favor','hc','ac','for'],['ca','Córners en contra','hc','ac','against'],['ct','Córners totales','hc','ac','total'],
 ['sf','Tiros a favor','hs','as','for'],['sa','Tiros en contra','hs','as','against'],['st','Tiros a puerta','hst','ast','for'],
 ['f','Faltas cometidas','hf','af','for'],['c','Tarjetas registradas','hCards','aCards','for']
];
function profile(rows,team,venue,n){
 const games=recent(rows,team,venue,n),out={n:games.length,first:games.at(-1)?.d??null,last:games[0]?.d??null,metrics:{}};
 for(const [id,label,h,a,side] of metrics){const vals=games.filter(r=>pair(r,h,a)).map(r=>side==='total'?r[h]+r[a]:r.h===team?(side==='for'?r[h]:r[a]):(side==='for'?r[a]:r[h]));out.metrics[id]={label,n:vals.length,value:mean(vals)}}
 const corners=games.filter(r=>pair(r,'hc','ac')),cf=corners.reduce((s,r)=>s+(r.h===team?r.hc:r.ac),0),ct=corners.reduce((s,r)=>s+r.hc+r.ac,0);
 out.metrics.share={label:'Cuota de córners',n:corners.length,value:ct?100*cf/ct:null,percent:true};
 const shots=games.filter(r=>pair(r,'hs','as')&&pair(r,'hst','ast')&&r.hst<=r.hs&&r.ast<=r.as),sf=shots.reduce((s,r)=>s+(r.h===team?r.hs:r.as),0),st=shots.reduce((s,r)=>s+(r.h===team?r.hst:r.ast),0);
 out.metrics.accuracy={label:'Precisión de tiro',n:shots.length,value:sf?100*st/sf:null,percent:true};
 return out;
}
const axes=[['cf','Generación de córners'],['sf','Volumen de tiro'],['st','Tiros a puerta'],['gf','Goles a favor'],['ga','Solidez por goles',true],['ca','Control de córners',true]];
function compareProfiles(rows,home,away,venue='match',n=10,aliases={}){
 const key=keyer(aliases),teams=[...new Set(rows.flatMap(r=>[r.h,r.a]))],venues=venue==='match'?['home','away']:[venue,venue],names=[key(home),key(away)];
 return names.map((team,i)=>{const p=profile(rows,team,venues[i],n),peers=teams.map(t=>profile(rows,t,venues[i],n));return {...p,venue:venues[i],axes:axes.map(([id,label,invert])=>{const own=p.metrics[id],sample=peers.map(x=>x.metrics[id]).filter(x=>x.n>=5&&x.value!==null);if(own.n<5||own.value===null||sample.length<6)return {id,label,value:null,peers:sample.length};const lower=sample.filter(x=>x.value<own.value).length,tied=sample.filter(x=>x.value===own.value).length;let rank=100*(lower+.5*tied)/sample.length;return {id,label,value:invert?100-rank:rank,peers:sample.length}})}});
}
const api={prepareRows,analyze,evaluate,lineProb,distribution,compareProfiles,profile,keyer,dateOK,lines};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PanelAnalyst=api;
})(typeof globalThis!=='undefined'?globalThis:this);
