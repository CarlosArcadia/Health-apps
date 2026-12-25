/* Planner. This file holds the calculator only: names, amounts and budget lines come from the user's own encrypted data. */
window.startPlanner=function(DATA,store){
"use strict";
const escT=t=>String(t).replace(/[&<>"'`]/g,c=>"&#"+c.charCodeAt(0)+";"),N=Object.fromEntries(Object.entries(DATA.names).map(([k,v])=>[k,escT(v)]));
const MN=m=>["January","February","March","April","May","June","July","August","September","October","November","December"][m-1];
{const w=document.createTreeWalker(document.getElementById("app"),NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode())if(n.data.includes("{{"))n.data=n.data.replace(/\{\{(\w+)\}\}/g,(m,k)=>DATA.names[k]??"");}
document.getElementById("pArr").innerHTML=DATA.areas.map(([v,t])=>`<option value="${+v}">${escT(t)}</option>`).join("");
document.getElementById("srcText").textContent=DATA.sources.join("\n\n");
/* ===================== state ===================== */
const YEARS=[];for(let y=2027;y<=2059;y++)YEARS.push(y);
const fx={};YEARS.forEach(y=>fx[y]=1.14);
const inc=JSON.parse(JSON.stringify(DATA.inc));
const split={};
const SS_C=DATA.k.ssA,SS_I=DATA.k.ssB,PIA_C=DATA.k.piaA,PIA_I=DATA.k.piaB,BY=DATA.k.birth,MA=DATA.k.monthA,MB=DATA.k.monthB,MED=BY+65;
const ULT={75:24.6,76:23.7,77:22.9,78:22.0,79:21.1,80:20.2,81:19.4,82:18.5,83:17.7,84:16.8,85:16.0,86:15.2,87:14.4,88:13.7,89:12.9,90:12.2,91:11.5,92:10.8,93:10.1,94:9.5,95:8.9};
const $=id=>document.getElementById(id);
const usd=v=>(v<0?"−":"")+"$"+Math.round(Math.abs(v)).toLocaleString("en-US");
const eur=v=>"€"+Math.round(v).toLocaleString("en-US");
const pct=(v,d=1)=>(v*100).toFixed(d)+"%";
const num=id=>+$(id).value||0;
for(let a=62;a<=70;a++){$("ssC").insertAdjacentHTML("beforeend",`<option ${a===70?"selected":""}>${a}</option>`);$("ssI").insertAdjacentHTML("beforeend",`<option ${a===65?"selected":""}>${a}</option>`);}
function rawS(){return {r28:$("r28").checked,city28:$("city28").value,r29P:$("r29P").checked,r29B:$("r29B").checked,
 irmaaIn:$("irmaaIn").checked,hx:num("healthX")/100,payroll:num("payroll")/100,erC:num("erC")/100,erI:num("erI")/100,loan:num("loan"),loanYear:num("loanYear"),
 ssC:+$("ssC").value,ssI:+$("ssI").value,annOn:$("annOn").checked,annY:num("annY"),annM:Math.min(12,Math.max(1,num("annM"))),annAmt:num("annAmt"),
 mu:num("mu")/100,sigma:num("sigma")/100,infl:num("infl")/100,cashR:num("cashR")/100,multC:num("multC"),multI:num("multI"),surv:num("surv")/100,
 floor:num("floor"),flatIn:$("flatIn").checked,flatP:$("flatP").checked,L0:num("L0"),RC0:num("RC0"),RA0:num("RA0"),TI0:num("TI0"),S0:num("S0"),crRC:DATA.k.credit[0],crRA:DATA.k.credit[1],crTI:DATA.k.credit[2],
 eurCash:num("eurCash"),firstBuy:$("firstBuy").checked,firstY:num("firstY"),firstAllIn:num("firstAllIn"),firstFurn:num("firstFurn"),cushion:num("cushion"),
 hOn:$("hOn").checked,hSaleY:num("hSaleY"),hPrice:num("hPrice"),hSell:num("hSell")/100,hPA:num("hPA"),hRent:num("hRent"),
 secondOn:$("secondOn").checked,secondY:num("secondY"),pM2:num("pM2"),pEurM2:num("pEurM2"),pCost:num("pCost")/100,pFurn:num("pFurn"),
 limit:$("limit").value,fill:$("fill").checked,travel:num("travel"),medigapEnd:num("medigapEnd"),rentP:num("rentP"),rentB:num("rentB"),mkt:$("mkt").value,
 ones:[1,2,3].map(i=>({n:$("o"+i+"n").value||"One-off "+i,y:num("o"+i+"y"),a:num("o"+i+"a")}))};}
/* values worked out from the inputs; 9999 = never */
function derive(s){const yr=y=>Math.min(2059,Math.max(2027,Math.round(y)));s.firstY=yr(s.firstY);
 s.hY=s.hOn?yr(s.hSaleY):9999;s.secondBuy=s.secondOn?yr(s.secondY):9999;s.pPrice=s.pM2*s.pEurM2;s.pAll=s.pPrice*(1+s.pCost)+s.pFurn;
 s.flatEUR=s.firstAllIn/1.1175;s.lastEv=Math.max(s.firstBuy?s.firstY:0,s.secondOn?s.secondBuy:0,s.hOn?s.hY:0)||2030;return s;}
const S=()=>derive(rawS());
/* $500,000 exclusion for a couple, 15% above; gain measured in nominal dollars */
function houseTax(s){const f=Math.pow(1+s.infl,s.hY-2027);return 0.15*Math.max(0,s.hPrice*f*(1-s.hSell)-DATA.k.basis-500000)/f;}
const houseNet=s=>s.hPrice*(1-s.hSell)-houseTax(s)-s.hPA;

/* ===================== tax ===================== */
const BRM=[24800,100800,211400,403550,512450,768700],BRS=[12400,50400,105700,201775,256225,640600],RT=[.10,.12,.22,.24,.32,.35,.37];
function fedTax(ti,single){if(ti<=0)return 0;const br=single?BRS:BRM;let t=0,prev=0;for(let i=0;i<7;i++){const top=i<6?br[i]:Infinity;if(ti<=prev)break;t+=(Math.min(ti,top)-prev)*RT[i];prev=top;}return t;}
function margRate(ti,single){const br=single?BRS:BRM;for(let i=0;i<6;i++)if(ti<br[i])return RT[i];return .37;}
function brIdx(ti,single){const br=single?BRS:BRM;for(let i=0;i<6;i++)if(ti<br[i])return i;return 6;}
function headroom(ti,single){const br=single?BRS:BRM,i=brIdx(ti,single);return i<6?br[i]-ti:Infinity;}
const stdDed=(n65,single)=>single?16100+2050*Math.min(n65,1):32200+1650*n65;
const defl=(y,s)=>1/Math.pow(1+s.infl,y-2026);
function taxSS(ss,other,y,single,s){if(ss<=0)return 0;const b1=(single?25000:32000)*defl(y,s),b2=(single?34000:44000)*defl(y,s),prov=other+0.5*ss;
 if(prov<=b1)return 0;if(prov<=b2)return Math.min(0.5*ss,0.5*(prov-b1));return Math.min(0.85*ss,0.85*(prov-b2)+Math.min(0.5*ss,0.5*(b2-b1)));}
function tx(ord,ss,y,n65,single,s){const agi=ord+taxSS(ss,ord,y,single,s);const ti=agi-stdDed(n65,single);return {tax:fedTax(ti,single),agi,ti};}
const IRM=[218000,274000,342000,410000],IRS=[109000,137000,171000,205000],IRB=[0,81.20,202.90,324.60,446.30,487.00];
function irmTier(magi,y,single,s){const th=single?IRS:IRM;let t=0;for(let i=0;i<4;i++)if(magi>th[i])t=i+1;if(magi>=(single?500000:750000)*defl(y,s))t=5;return t;}
const pmonths=(y,aC,aI)=>(aC?(y===MED?13-MA:(y>MED?12:0)):0)+(aI?(y===MED?13-MB:(y>MED?12:0)):0);

/* ===================== budget (couple, 2027 $) ===================== */
function rentMonths(y,s){
 const own=(b,t)=>b&&y>=t,B=own(s.firstBuy,s.firstY),P=y>=s.secondBuy;
 if(y===2028)return s.r28?(s.city28==="B"?[P?0:6,0]:[0,B?0:6]):[0,0];
 if(y===2029)return [s.r29P&&!P?6:0,s.r29B&&!B?6:0];
 return y>=2030?[P?0:6,B?0:6]:[0,0];}
/* budget lines come from the private file: g group, c category, n name, u currency, v amount, r rule, h health inflation */
function budget(y,s,irm){
 const L=[],X=fx[y],hg=Math.pow(1+s.hx,y-2027),G={F:"Monthly Fixed",V:"Monthly Variable",A:"Fixed Seasonal (annual / quarterly)"},F=G.F,V=G.V,A=G.A;
 const pa=y<s.hY,ownB=s.firstBuy&&y>=s.firstY,ownP=y>=s.secondBuy,[mP,mB]=rentMonths(y,s),eu=y>=2030?12:y===2029?((s.r29P?6:0)+(s.r29B?6:0)):y===2028&&s.r28?6:0;
 const own=(ownB?1:0)+(ownP?1:0),med=pmonths(y,true,true),car=y===2027?12:(y<=2029?(y===2029&&eu>=12?0:12-eu):0);
 const rule={all:()=>1,house:()=>pa?1:0,until:l=>y<=l.to?1:0,in:l=>y===l.to?1:0,rentMonths:()=>mP+mB,own:()=>own,ownA:()=>ownB?1:0,ownB:()=>ownP?1:0,rentA:()=>s.rentB*mB,rentB:()=>s.rentP*mP,rentals:()=>(mP?1:0)+(mB?1:0),
  medicare:()=>med,medigap:()=>y<=s.medigapEnd?med:0,drugUS:()=>y===2029&&eu<12?med:0,abroad:()=>y>=2030?1:0,abroadMonths:()=>eu/12,car:()=>car,carYear:()=>y<=2028||(y===2029&&eu<12)?1:0,travel:()=>s.travel};
 const add=(g,cat,name,a)=>L.push({g,cat,name,eur:0,usd:a});
 DATA.budget.forEach(l=>{const a=(l.v*rule[l.r](l)+(l.r2?l.v2*rule[l.r2](l):0))*(l.h?hg:1);if(l.u==="e")L.push({g:G[l.g],cat:l.c,name:l.n,eur:a,usd:a*X});else add(G[l.g],l.c,l.n,a);});
 if(s.irmaaIn&&irm)add(F,"Health Care Premiums","Medicare income surcharge",irm);
 s.ones.forEach(o=>{if(o.y===y&&o.a)add(A,"One-off expenses",o.n,o.a);});
 const g={F:0,V:0,A:0,eur:0,tot:0};
 L.forEach(l=>{if(l.g===F)g.F+=l.usd;else if(l.g===V)g.V+=l.usd;else g.A+=l.usd;g.eur+=l.eur;g.tot+=l.usd;});
 return {lines:L,...g};
}

/* ===================== simulation (one life path) ===================== */
const nomf=(y,s)=>Math.pow(1+s.infl,y-2027);
function survAmt(deadY,aDead,ladder,pia,survAge){
 const claimed=deadY>=BY+aDead,ageD=deadY-BY;
 const un=ageD>=67?pia*(1+0.08*Math.min(Math.max(ageD-67,0),3)):pia;
 const b=claimed?Math.max(ladder[aDead],0.825*pia):un;
 const red=survAge>=67?1:Math.max(0.715,1-0.285*(67-survAge)/7);return b*red*12;}
function sim(s,o){
 // o: {dC,dI,ret:[], stop, firstW, record}
 const bw=o.firstW||split,rec=o.record?[]:null;
 const real=(r)=>(1+r)/(1+s.infl)-1;
 let Tx=0,L=s.L0,RC=s.RC0,RA=s.RA0,TI=s.TI0,Sv=s.S0,eurB=s.eurCash,annNom=0,survC=0,survI=0;
 const agi={},agiNoG={};let floorMin=Infinity,estate=0,depleted=false,depY=0,taxSum=0,irmSum=0,firstTax={},firstG={},firstIrmExtra={},tis={},lastY=2026;
 for(let y=2027;y<=o.stop;y++){
  const age=y-BY,aC=o.dC>=y,aI=o.dI>=y;if(!aC&&!aI)break;lastY=y;const Lst=L;let tpaIn=0;
  const both=aC&&aI,single=!both,n65=(aC&&age>=65?1:0)+(aI&&age>=65?1:0);
  const b=inc[y]||{sc:0,si:0,cc:0,ci:0,hc:0,hi:0,oi:0};
  const sc=aC?b.sc:0,si=aI?b.si:0,cc=aC?b.cc:0,ci=aI?b.ci:0,hc=aC?(b.hc||0):0,hi=aI?(b.hi||0):0,rentIn=y>=2030&&y<s.hY?s.hRent:0;
  const contrib=cc+ci+sc*s.erC+si*s.erI;L+=contrib;
  const ordW=sc+si-cc-ci-hc-hi+b.oi+rentIn,cashW=sc+si-cc-ci-hc-hi-s.payroll*(sc+si)+b.oi+rentIn;
  // guaranteed account
  if(s.annOn&&y===s.annY){annNom=s.annAmt;RC=RA=TI=0;}
  if(!s.annOn){
   if(y>=2029){let x=y<=2035?RC/(2035-y+1):RC;L+=x;RC-=x;tpaIn+=x;x=y<=2038?RA/(2038-y+1):RA;L+=x;RA-=x;tpaIn+=x;}
   if(y>=2030){const x=y<=2039?TI/(2039-y+1):TI;L+=x;TI-=x;tpaIn+=x;}
  }
  // Social Security
  const own=(a,ladder,m)=>{const cy=BY+a;return y<cy?0:ladder[a]*12*(y===cy?(12-m+1)/12:1);};
  const oC=own(s.ssC,SS_C,MA),oI=own(s.ssI,SS_I,MB);
  if(aC&&!aI&&o.dI===y-1)survC=survAmt(o.dI,s.ssI,SS_I,PIA_I,age);
  if(aI&&!aC&&o.dC===y-1)survI=survAmt(o.dC,s.ssC,SS_C,PIA_C,age);
  const ssC=aC?(aI?oC:Math.max(oC,survC)):0,ssI=aI?(aC?oI:Math.max(oI,survI)):0,ss=ssC+ssI;
  const annR=annNom>0?annNom*(y===s.annY?(13-s.annM)/12:1)/nomf(y,s):0;
  // spending
  const pm=pmonths(y,aC,aI);
  const irm=(y>=MED&&agi[y-2]!==undefined)?IRB[irmTier(agi[y-2],y,single,s)]*pm:0;
  let bud0=o.cache?o.cache[y]:null;if(!bud0){bud0=budget(y,s,0);if(o.cache)o.cache[y]=bud0;}
  let need=bud0.tot*(both?1:s.surv)+irm;
  const bud=rec?budget(y,s,s.irmaaIn?irm:0):null;
  irmSum+=irm;
  const ord0=ordW+annR,cashIn=cashW+ss+annR;
  // living withdrawal
  const t0=tx(ord0,ss,y,n65,single,s).tax;let W=0;
  if(cashIn-t0<need){let lo=0,hi=need*3+1e5;for(let i=0;i<40;i++){const m=(lo+hi)/2;if(cashIn+m-tx(ord0+m,ss,y,n65,single,s).tax<need)lo=m;else hi=m;}W=hi;}
  if(age>=75){const r=(L+RC+RA+TI)/ULT[Math.min(age,95)];if(W<r)W=r;}
  const tb=tx(ord0+W,ss,y,n65,single,s);agiNoG[y]=tb.agi;
  // purchases
  let G=0;const net=(bw[y]||0)*fx[y];
  if(net>0){let lo=net,hi=net*2;for(let i=0;i<40;i++){const m=(lo+hi)/2;if(m-(tx(ord0+W+m,ss,y,n65,single,s).tax-tb.tax)<net)lo=m;else hi=m;}G=hi;}
  let T=tx(ord0+W+G,ss,y,n65,single,s);const preT=T;let Fl=0,flTax=0;
  if(s.fill&&y>=2030&&age<75){const top=single?50400:100800;if(T.ti<top){let lo=0,hi=top+60000;for(let i=0;i<40;i++){const m=(lo+hi)/2;if(tx(ord0+W+G+m,ss,y,n65,single,s).ti<top)lo=m;else hi=m;}Fl=Math.min(lo,Math.max(0,L-W-G));T=tx(ord0+W+G+Fl,ss,y,n65,single,s);flTax=T.tax-preT.tax;}}
  agi[y]=T.agi;tis[y]=preT.ti;taxSum+=T.tax;
  firstTax[y]=preT.tax-tb.tax;firstG[y]=G;
  if(y+2>=MED){const p2=pmonths(y+2,aC,aI);firstIrmExtra[y]=(IRB[irmTier(preT.agi,y+2,single,s)]-IRB[irmTier(tb.agi,y+2,single,s)])*p2;}
  const surplus=cashIn+W-tb.tax-need;if(age>=75&&surplus>0)Tx+=surplus;else Sv+=surplus;
  if(y===s.loanYear)Sv-=s.loan;
  let take=W+G+Fl;const fromL=Math.min(take,L);L-=fromL;take-=fromL;
  for(const k of ["RC","RA","TI"]){const v=k==="RC"?RC:k==="RA"?RA:TI;const t=Math.min(take,v);take-=t;if(k==="RC")RC-=t;else if(k==="RA")RA-=t;else TI-=t;}
  const fT=Math.min(take,Tx);Tx-=fT;take-=fT;Sv-=take;Tx+=Fl-flTax;
  if(net>0)eurB+=(bw[y]||0);
  if(y===s.hY)eurB+=houseNet(s)/fx[y];
  if(s.firstBuy&&y===s.firstY)eurB-=s.firstAllIn+s.firstFurn;if(y===s.secondBuy)eurB-=s.pAll;
  if(y===s.lastEv){const c=Math.min(eurB,s.cushion);Sv+=c*fx[y];Tx+=(eurB-c)*fx[y];eurB=0;}
  if(Sv<0&&!depleted){depleted=true;depY=y;}
  // growth
  const r=o.ret[y-2027];const gL=L*r;L+=gL;Tx*=1+r-0.005;RC*=1+real(s.crRC);RA*=1+real(s.crRA);TI*=1+real(s.crTI);if(Sv>0)Sv*=1+s.cashR;
  let gpv=0;if(annNom>0)for(let t=y+1;t<=s.annY+20;t++)gpv+=annNom*(t===s.annY+20?(s.annM-1)/12:1)/nomf(t,s)/Math.pow(1.02,t-y);
  const flat=((s.flatIn&&s.firstBuy&&y>=s.firstY)?s.flatEUR*fx[y]:0)+((s.flatP&&y>=s.secondBuy)?s.pPrice*fx[y]:0);
  const fin=L+RC+RA+TI+Sv+Tx+eurB*fx[y];
  estate=fin+flat+gpv;
  if(y>=2035)floorMin=Math.min(floorMin,estate);
  if(o.track)o.track[y-2027].push(estate);
  if(rec){const livL=Math.min(W,fromL);rec.push({y,age,Fl,mr:(tx(ord0+W+G+Fl+1000,ss,y,n65,single,s).tax-T.tax)/1000,Lst,contrib,tpaIn,livL,firstL:fromL-livL,gL,aC,aI,bud,need,irm,ss,ssC,ssI,annR,wageNet:cashW,W,G,tax:T.tax,taxBase:tb.tax,agi:T.agi,agiNoG:tb.agi,surplus,L,Trad:RC+RA+TI,Sv,eurB,flat,gpv,fin,Tx,estate,ti:T.agi-stdDed(n65,single),tiBase:tb.ti,single});}
 }
 return {rec,ti:tis,Lend:L,estate,floorMin,depleted,depY,taxSum,irmSum,lastY,firstTax,firstG,firstIrmExtra,agi,agiNoG};
}
function medianRet(s){const s2=Math.log(1+s.sigma*s.sigma/Math.pow(1+s.mu,2));return Math.exp(Math.log(1+s.mu)-s2/2)-1;}
/* ===================== Monte Carlo ===================== */
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;}}
const qG=(age,m,b,mult)=>1-Math.exp(-mult*Math.exp((age-m)/b)*(Math.exp(1/b)-1));
function mc(s,N,seed,bw){
 const rnd=mulberry(seed||12345);const norm=()=>{let u=0;while(u===0)u=rnd();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*rnd());};
 const s2=Math.log(1+s.sigma*s.sigma/Math.pow(1+s.mu,2)),ml=Math.log(1+s.mu)-s2/2,sd=Math.sqrt(s2);
 const dy=(m,b,mult)=>{for(let y=2027;y<2100;y++)if(rnd()<qG(y-BY-1,m,b,mult))return y;return 2100;};
 const est=[],ok=[],dep=[],paths=YEARS.map(()=>[]),cache={};
 for(let p=0;p<N;p++){
  const dC=dy(87.91,10,s.multC),dI=dy(91.4,9,s.multI);
  const ret=YEARS.map(()=>Math.exp(ml+sd*norm())-1);
  const r=sim(s,{dC,dI,ret,stop:2059,cache,track:paths,firstW:bw});
  est.push(r.estate);ok.push(r.floorMin>=s.floor);dep.push(r.depleted);
 }
 const q=(a,p)=>{if(!a.length)return NaN;const b=[...a].sort((x,y)=>x-y);return b[Math.min(b.length-1,Math.floor(p*b.length))];};
 return {pFloor:ok.filter(Boolean).length/N,pDep:dep.filter(Boolean).length/N,med:q(est,.5),p10:q(est,.1),
   fan:{p10:paths.map(a=>q(a,.1)),p50:paths.map(a=>q(a,.5)),p90:paths.map(a=>q(a,.9))}};
}

/* ===================== saved state ===================== */
const FIELDS=[...document.querySelectorAll(".panel input[id],.panel select[id]")].map(e=>e.id).filter(i=>!["scName","scList"].includes(i));
const val=e=>e.type==="checkbox"?e.checked:e.value,setv=(e,v)=>{if(e.type==="checkbox")e.checked=!!v;else e.value=v;};
let auto=true;
FIELDS.forEach(i=>{if(i in DATA.defaults)setv($(i),DATA.defaults[i]);});YEARS.forEach(y=>fx[y]=+DATA.defaults.fxAll||1);
const pack=()=>({f:Object.fromEntries(FIELDS.map(i=>[i,val($(i))])),split:{...split},inc:JSON.parse(JSON.stringify(inc)),fx:{...fx},auto});
function unpack(p){if(!p||!p.f)return;FIELDS.forEach(i=>{if(i in p.f)setv($(i),p.f[i]);});
 Object.keys(split).forEach(k=>delete split[k]);Object.assign(split,p.split);Object.assign(inc,JSON.parse(JSON.stringify(p.inc)));Object.assign(fx,p.fx);auto=p.auto!==false;}

const DEF=pack();
/* ===================== withdrawal planner ===================== */
function needRaise(s){const reqs=[];[...new Set([s.firstBuy?s.firstY:0,s.secondBuy<9999?s.secondBuy:0].filter(Boolean))].sort().forEach(t=>{
  const cost=(s.firstBuy&&s.firstY<=t?s.firstAllIn+s.firstFurn:0)+(s.secondBuy<=t?s.pAll:0),house=s.hY<=t?houseNet(s)/fx[s.hY]:0;
  reqs.push({t,cost,house,req:Math.max(0,Math.ceil((cost+s.cushion-s.eurCash-house)/1000)*1000)});});
 let hi=0;reqs.forEach(r=>{hi=Math.max(hi,r.req);r.cum=hi;});
 const T=hi,last=reqs.filter(r=>r.req===T&&T>0).map(r=>r.t)[0]||0;return {T,reqs,last};}
const short=(w,R)=>{for(const r of R.reqs){let c=0;for(const y in w)if(+y<=r.t)c+=w[y];if(c<r.req-1)return {t:r.t,by:r.req-c};}return null;};
function planSplit(s){const R=needRaise(s),w0={};if(!R.T)return {w:w0,R};
 const yrs=[];for(let y=2027;y<=R.last;y++)yrs.push(y);
 const ret=YEARS.map(()=>medianRet(s)),cache={},stop=Math.max(2032,R.last+2);
 const cost=w=>{if(short(w,R))return Infinity;const q=sim(s,{dC:2059,dI:2059,ret,stop,firstW:w,cache});let p=0;
  if(s.limit==="irmaa")p=20*Object.values(q.firstIrmExtra).reduce((a,b)=>a+Math.max(0,b),0);
  if(s.limit==="12"||s.limit==="22")p=5*yrs.reduce((a,y)=>a+Math.min(q.firstG[y]||0,Math.max(0,q.ti[y]-(s.limit==="12"?100800:211400))),0);
  return q.taxSum+q.irmSum+p;};
 const mk=f=>Object.fromEntries(yrs.map(y=>[y,f(y)])),first=R.reqs.find(r=>r.req>0).t,n=yrs.filter(y=>y<=first).length;
 const eq=Math.floor(R.T/n/1000)*1000,starts=[mk(y=>y>first?0:y===first?R.T-eq*(n-1):eq)];
 for(const z of [first,Math.max(2027,first-1)]){starts.push(mk(y=>y===z?R.T:0));}
 const rnd=mulberry(7);for(let k=0;k<30;k++){const p=yrs.map(y=>y<=first?rnd()**2:0),t=p.reduce((a,b)=>a+b,0)||1;let left=R.T;const w={};yrs.forEach((y,i)=>{w[y]=y===first?0:Math.floor(R.T*p[i]/t/1000)*1000;left-=w[y];});w[first]=left;starts.push(w);}
 let best=null,bc=Infinity;
 for(let w of starts){let c=cost(w);for(const d of [32000,11000,4000,1000]){let go=true;while(go){go=false;for(const a of yrs)for(const b of yrs)if(a!==b&&w[a]>=d){const v={...w};v[a]-=d;v[b]+=d;const e=cost(v);if(e<c-.5){w=v;c=e;go=true;}}}}
  if(c<bc){bc=c;best=w;}}
 return {w:best,R};}
const mkS=o=>derive({...rawS(),...o});
/* ===================== rendering ===================== */
const usdK=v=>(v<0?"−":"")+"$"+Math.round(Math.abs(v)/1000).toLocaleString("en-US")+"k",usdM=v=>Math.abs(v)>=1e6?"$"+(v/1e6).toFixed(2)+"M":usdK(v);
const esc=t=>String(t).replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const kp=a=>a.map(([l,v])=>`<div class="kpi"><div class="l">${l}</div><div class="v">${v}</div></div>`).join("");
let selYear=0,allY=false,incY=2027,cur={},prev=null,charts={},mcTimer=null;
const CR=y=>({2028:-.25,2029:-.2,2030:-.05})[y];
const crashRet=s=>YEARS.map(y=>CR(y)??medianRet(s));
function mkChart(id,cfg){if(!window.Chart)return;if(charts[id]){charts[id].data=cfg.data;charts[id].update();return;}charts[id]=new Chart($(id),cfg);}
const opt=(st,big,yt)=>({responsive:true,maintainAspectRatio:false,animation:false,interaction:{mode:"index",intersect:false},plugins:{tooltip:{callbacks:{label:c=>`${c.dataset.label}: ${usd(c.raw)}`}}},scales:{x:{stacked:st,grid:{display:false},ticks:{maxRotation:0,autoSkipPadding:14}},y:{stacked:st,beginAtZero:true,ticks:{callback:v=>big?"$"+(v/1e6).toFixed(1)+"M":"$"+v/1000+"k"},title:{display:true,text:yt||"2027 dollars"}}}});
const ln=(label,data,c,o)=>({type:"line",label,data:data.map(v=>v==null?null:Math.round(v)),borderColor:c,backgroundColor:c,pointRadius:0,borderWidth:2.5,...o});
function edited(e){const id=e&&e.target&&e.target.id;
 if(id==="pArr")$("pEurM2").value=$("pArr").value;
 if(id==="fxAll"){const v=+$("fxAll").value||1.14;YEARS.forEach(y=>fx[y]=v);buildFx();}
 update();}
function update(){prev=cur.bar||null;render();}
function render(){
 const s=S(),plan=planSplit(s),R=plan.R;
 if(auto){Object.keys(split).forEach(k=>delete split[k]);Object.assign(split,plan.w);}
 const sp=short(split,R),sum=Object.values(split).reduce((a,b)=>a+b,0);
 store.set("rp2-state",pack());
 const med=YEARS.map(()=>medianRet(s)),D=sim(s,{dC:2059,dI:2059,ret:med,stop:2059,record:true}),X={};D.rec.forEach(x=>X[x.y]=x);
 let G=0,T=0,I=0;D.rec.forEach(x=>{G+=x.G;T+=D.firstTax[x.y]||0;I+=D.firstIrmExtra[x.y]||0;});
 // decisions
 const hN=s.hY<9999?houseNet(s):0,hE=hN?hN/fx[s.hY]:0,lastT=R.reqs.length?R.reqs[R.reqs.length-1].t:0,hUse=s.hY<=lastT;
 const rows=[];if(s.firstBuy)rows.push([`${N.A}, ${s.firstY}`,eur(s.firstAllIn+s.firstFurn)]);if(s.secondBuy<9999)rows.push([`${N.B}, ${s.secondBuy}: ${s.pM2} m²`,eur(s.pAll)]);
 if(s.cushion)rows.push(["Cushion",eur(s.cushion)]);rows.push(["Euro savings","−"+eur(s.eurCash)]);if(hN)rows.push([`House sale, ${s.hY}: ${usd(hN)} after costs`,hUse?"−"+eur(hE):"arrives too late"]);
 $("flow").innerHTML=rows.map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join("")+`<tr class="t"><td>To raise from the 401(k)</td><td>${eur(R.T)}</td></tr><tr><td>Gross withdrawal, tax included</td><td>${usd(G)}</td></tr><tr><td>Tax and Medicare surcharge it causes</td><td>${usd(T+I)}</td></tr>`;
 let m="";const net=(s.firstBuy?s.firstAllIn+s.firstFurn:0)+(s.secondBuy<9999?s.pAll:0)+s.cushion-s.eurCash-(hUse?hE:0);
 if(net<-1000)m+=`<p class="ok">${eur(-net)} is left over; it is invested outside the 401(k).</p>`;
 if(R.T>net+1500&&hUse&&R.reqs.length>1)m+=`<p class="note">${eur(R.T)} is needed because ${N.A} is paid before the house money arrives. Selling the house first would lower it.</p>`;
 if(s.secondBuy<9999&&s.hY>s.secondBuy)m+=`<p class="bad">${N.B} is bought before the house is sold, so the whole price must come from the 401(k).</p>`;
 if(!auto)m+=`<p class="note">You are using your own withdrawal split (401(k) tab).</p>`;
 const sm=sp?`<p class="bad">Your split is ${eur(sp.by)} short for ${sp.t}. Your US savings would have to cover it, and may run below zero.</p>`:"";
 $("flowMsg").innerHTML=m+sm;
 $("hTxt").textContent=hN?`About ${usd(hN)} after costs${houseTax(s)?` and ${usd(houseTax(s))} of federal tax`:", with no federal tax"}. House running costs stop in ${s.hY}.`:"Kept: its running costs continue in the budget.";
 const buyable=e=>Math.max(0,(e-s.pFurn)/(1+s.pCost)/s.pEurM2);
 $("pTxt").textContent=s.secondBuy<9999?`Price ${eur(s.pPrice)}, ${eur(s.pAll)} with costs.`+(hN?` The house money alone buys ${buyable(hE).toFixed(0)} m².`:""):"Renting in "+N.B+" throughout.";
 $("ssTxt").textContent=`${N.a} ${usd(SS_C[s.ssC])}/month from ${MN(MA)} ${BY+s.ssC}; ${N.b} ${usd(SS_I[s.ssI])}/month from ${MN(MB)} ${BY+s.ssI}. The survivor keeps the larger.`;
 // rule feedback
 const yrs=[];for(let y=2027;y<=Math.max(R.last,...Object.keys(split).filter(k=>split[k]).map(Number),2027);y++)yrs.push(y);
 const over=s.limit==="12"?100800:211400,bad=yrs.filter(y=>D.firstG[y]>1&&X[y].ti>over+60),irb=yrs.filter(y=>(D.firstIrmExtra[y]||0)>1);
 $("limTxt").innerHTML=!R.T?"No 401(k) withdrawal is needed for the apartments.":s.limit==="cost"?"Finds the split with the least federal tax plus Medicare surcharge.":s.limit==="irmaa"?(irb.length?`<span class="bad">Cannot be avoided in ${irb.join(", ")}.</span>`:'<span class="ok">No surcharge from these withdrawals.</span>'):(bad.length?`<span class="bad">Not possible in ${bad.join(", ")}: your other income already uses that room. This is the closest plan.</span>`:`<span class="ok">Every withdrawal stays within the ${s.limit}% bracket.</span>`);
 const alt=sim(derive({...s,fill:!s.fill}),{dC:2059,dI:2059,ret:med,stop:2059});const at=q=>q.estate-.22*(q.Lend||0),d=(s.fill?at(D)-at(alt):at(alt)-at(D));
 $("fillTxt").textContent=`${s.fill?"This changes":"Turning this on would change"} what is left at 95, after tax, by ${d>0?"+":""}${usd(d)}.`;
 // withdrawals
 $("wK").innerHTML=kp([["To raise",eur(R.T)],["Gross withdrawal",usd(G)],["Tax + surcharge",usd(T+I)],["Average rate",G?pct((T+I)/G):"—"]]);
 $("wMsg").innerHTML=(sp?sm:`<p class="ok">${R.T?(auto?"Automatic plan":"Your split")+" raises "+eur(sum):"Nothing to raise."}</p>`)+((D.firstG[2027]||0)>DATA.k.access?`<p class="bad">${DATA.k.accessText}</p>`:"");
 $("wCards").innerHTML=(R.T||sum?yrs:[]).map(y=>{const x=X[y],g=D.firstG[y]||0,t=D.firstTax[y]||0,i=D.firstIrmExtra[y]||0;
  return `<div class="yc1"><h3>${y}</h3><label class="f">Euros to raise <input type="number" data-w="${y}" value="${split[y]||0}" step="1000"></label><dl><dt>Gross withdrawal</dt><dd><b>${usd(g)}</b></dd><dt>Federal tax</dt><dd>${usd(t)}</dd><dt>Tax rate</dt><dd>${g>1?pct(t/g):"—"}</dd><dt>Medicare surcharge${i>1?" in "+(y+2):""}</dt><dd>${usd(i)}</dd></dl>${brk(x)}</div>`;}).join("");
 document.querySelectorAll("[data-w]").forEach(el=>el.onchange=()=>{split[+el.dataset.w]=Math.max(0,+el.value||0);auto=false;update();});
 $("planT").innerHTML=`<tr><th>Year</th><th>Living</th><th>Apartments</th>${s.fill?"<th>Bracket fill</th>":""}<th>Bracket</th><th>Next $1,000</th><th>Federal tax</th><th>401(k), end</th></tr>`+D.rec.filter(x=>x.y<=2045).map(x=>`<tr><td>${x.y}</td><td>${usd(x.W)}</td><td>${usd(x.G)}</td>${s.fill?`<td>${usd(x.Fl)}</td>`:""}<td>${pct(margRate(x.ti,false),0)}</td><td>${pct(x.mr,0)}</td><td>${usd(x.tax)}</td><td>${usd(x.L)}</td></tr>`).join("");
 $("oneTable").innerHTML=R.T?`<tr><th>All in</th><th>Gross</th><th>Tax</th><th>Surcharge</th><th>Total</th></tr>`+yrs.filter(y=>y<=R.reqs.find(r=>r.req>0).t).map(y=>{const q=sim(s,{dC:2059,dI:2059,ret:med,stop:y+3,firstW:{[y]:R.T}}),i=q.firstIrmExtra[y]||0;return `<tr><td>${y}</td><td>${usd(q.firstG[y])}</td><td>${usd(q.firstTax[y])}</td><td>${usd(i)}</td><td><b>${usd(q.firstTax[y]+i)}</b></td></tr>`;}).join(""):"<tr><td>Nothing to raise.</td></tr>";
 // income
 const IY=[2027,2028,2029,2030,2031,2032,2033,2034,2035];
 $("incPills").innerHTML=IY.map(y=>`<button data-iy="${y}" class="${y===incY?"on":""}">${y}</button>`).join("");
 const cell=(y,h)=>`<td class="yc${y===incY?" on":""}">${h}</td>`,tr=(l,fn,c)=>`<tr class="${c||""}"><td>${l}</td>${IY.map(y=>cell(y,fn(X[y],y))).join("")}</tr>`;
 const inp=k=>(x,y)=>inc[y]?`<input type="number" data-i="${y}|${k}" aria-label="${k} ${y}" value="${inc[y][k]}" step="500">`:"—";
 $("incTable").innerHTML=`<tr><th></th>${IY.map(y=>`<th class="yc${y===incY?" on":""}">${y}</th>`).join("")}</tr>`+
  tr(""+N.a+" salary",inp("sc"))+tr(""+N.b+" salary",inp("si"))+tr(""+N.a+" plan contribution",inp("cc"))+tr(""+N.b+" plan contribution",inp("ci"))+tr(""+N.a+" benefit premiums",inp("hc"))+tr(""+N.b+" benefit premiums",inp("hi"))+tr("Other taxable income",inp("oi"))+
  tr("Take-home before federal tax",x=>usd(x.wageNet),"sub")+tr("Social Security",x=>usd(x.ss))+tr(""+N.p+" annuity",x=>usd(x.annR))+tr("401(k) for living",x=>usd(x.W))+tr("401(k) for apartments",x=>usd(x.G))+
  tr("Adjusted gross income",x=>usd(x.agi),"sub")+tr("Federal tax",x=>usd(x.tax))+tr("Budget",x=>usd(x.need),"sub")+tr("Saved from salary",x=>usd(Math.max(0,x.surplus)));
 document.querySelectorAll("[data-i]").forEach(el=>el.onchange=()=>{const [y,k]=el.dataset.i.split("|");inc[y][k]=+el.value||0;update();});
 document.querySelectorAll("[data-iy]").forEach(b=>b.onclick=()=>{incY=+b.dataset.iy;const l=$("incPills").scrollLeft;render();$("incPills").scrollLeft=l;});
 // budget
 $("budK").innerHTML=kp([2027,2029,2031,2036].map(y=>[y+" per month",usd(X[y].bud.tot/12)]));
 mkChart("chart",{type:"bar",data:{labels:YEARS,datasets:[["Monthly fixed","F","#2f5d8a"],["Monthly variable","V","#7aa6c9"],["Seasonal","A","#d39b5a"]].map(([l,k,c])=>({label:l,data:D.rec.map(x=>Math.round(x.bud[k])),backgroundColor:c}))},options:opt(true,false,"Dollars per year")});
 $("yTable").innerHTML=`<tr><th>Year</th><th>Monthly fixed</th><th>Monthly variable</th><th>Seasonal</th><th>Total</th></tr>`+D.rec.filter(x=>allY||x.y<=2035||x.y===selYear).map(x=>{const b=x.bud;return `<tr class="clk${x.y===selYear?" sel":""}" data-y="${x.y}" tabindex="0"><td>${x.y===selYear?"▾":"▸"} ${x.y}</td><td>${usdK(b.F)}</td><td>${usdK(b.V)}</td><td>${usdK(b.A)}</td><td><b>${usdK(b.tot)}</b></td></tr>`+(x.y===selYear?`<tr><td class="det" colspan="5">${detail(b,x.y)}</td></tr>`:"");}).join("");
 document.querySelectorAll("#yTable .clk").forEach(r=>{r.onclick=()=>{selYear=selYear===+r.dataset.y?0:+r.dataset.y;render();};r.onkeydown=e=>{if(e.key==="Enter")r.onclick();};});
 $("moreY").textContent=allY?"Show 2027–2035 only":"Show all years";
 results(s,D,X,sum,R);
 cur.next={raise:G,tax:T+I};
 clearTimeout(mcTimer);$("mcMsg").textContent="Simulating…";bar(null);mcTimer=setTimeout(()=>monte(s),150);
}
function brk(x){const mx=300000,seg=[0,...BRM],sh=["#eef3f8","#dfe9f4","#cfddee","#bdd0e6"],p=v=>Math.min(100,Math.max(0,v/mx*100));
 const a=margRate(x.tiBase,x.single),b=margRate(x.ti,x.single),h=headroom(x.ti,x.single);
 return `<div class="brk"><svg viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true">${sh.map((c,i)=>`<rect x="${p(seg[i])}" width="${p(seg[i+1])-p(seg[i])}" height="12" fill="${c}"/>`).join("")}<rect x="${p(x.tiBase)}" width="${Math.max(.6,p(x.ti)-p(x.tiBase))}" height="12" fill="#2f5d8a"/></svg><span>${a===b?pct(a,0)+" bracket":pct(a,0)+" → "+pct(b,0)+" bracket"}; ${usd(h)} left in it</span></div>`;}
function detail(b,y){let h=`<table class="d"><tr><th>${y}</th><th>Monthly</th><th>Yearly</th></tr>`;
 ["Monthly Fixed","Monthly Variable","Fixed Seasonal (annual / quarterly)"].forEach(g=>{const gl=b.lines.filter(l=>l.g===g&&l.usd);h+=`<tr class="grp"><td colspan="3">${g}</td></tr>`;
  [...new Set(gl.map(l=>l.cat))].forEach(c=>{const cl=gl.filter(l=>l.cat===c),t=cl.reduce((a,l)=>a+l.usd,0);cl.forEach(l=>h+=`<tr><td>${esc(l.name)}${l.eur?` <span class="note">${eur(l.eur)}</span>`:""}</td><td>${usd(l.usd/12)}</td><td>${usd(l.usd)}</td></tr>`);h+=`<tr class="sub"><td>Total ${esc(c)}</td><td>${usd(t/12)}</td><td>${usd(t)}</td></tr>`;});
  const t=gl.reduce((a,l)=>a+l.usd,0);h+=`<tr class="tot"><td>Total ${g}</td><td>${usd(t/12)}</td><td>${usd(t)}</td></tr>`;});
 return h+`<tr class="tot"><td>TOTAL ${y}</td><td>${usd(b.tot/12)}</td><td>${usd(b.tot)}</td></tr></table>`;}
function results(s,D,X,sum,R){
 const c=D.rec.filter(x=>x.y>=2029&&x.y<=2045);
 const firstCov=D.rec.find(x=>x.y>=2029&&x.ss+x.annR>=x.need);
 $("covTxt").textContent=(firstCov?`Social Security and the annuity cover the whole budget from ${firstCov.y}. `:"Social Security and the annuity never cover the whole budget. ")+`Before that, 2029–2033 takes ${usd([2029,2030,2031,2032,2033].reduce((a,y)=>a+X[y].W,0))} from the 401(k) for living.`;
 mkChart("cov",{type:"bar",data:{labels:c.map(x=>x.y),datasets:[ln("Budget",c.map(x=>x.need),"#1d2433"),{label:"Social Security",data:c.map(x=>Math.round(x.ss)),backgroundColor:"#2f5d8a"},{label:""+N.p+" annuity",data:c.map(x=>Math.round(x.annR)),backgroundColor:"#5f9e7a"}]},options:opt(true,false,"Dollars per year")});
 // crash
 const med=YEARS.map(()=>medianRet(s)),run=(o,ret)=>{const q=sim(derive({...s,...o}),{dC:2059,dI:2059,ret,stop:2059,record:true});return [q.rec.find(x=>x.y===2036).L,q.estate,q.depleted];};
 $("crashT").innerHTML=`<tr><th>${N.b} claims at</th><th>401(k) end 2036, normal</th><th>401(k) end 2036, fall</th><th>Estate at 95, fall</th></tr>`+[65,66,67].map(a=>{const n=run({ssI:a},med),k=run({ssI:a},crashRet(s));return `<tr class="${a===s.ssI?"sel":""}"><td>${a}</td><td>${usd(n[0])}</td><td>${usd(k[0])}</td><td>${usd(k[1])}${k[2]?' <span class="bad">runs out</span>':""}</td></tr>`;}).join("");
 // chosen path
 const ret=s.mkt==="crash"?crashRet(s):med,life={dC:BY+num("dCage"),dI:BY+num("dIage"),ret,stop:2059,record:true},P=sim(s,life);
 mkChart("incChart",{type:"bar",data:{labels:P.rec.map(x=>x.y),datasets:[ln("Spending",P.rec.map(x=>x.need),"#1d2433",{borderWidth:2}),...[["Social Security","ss","#2f5d8a"],[""+N.p+" annuity","annR","#5f9e7a"],["Take-home pay","wageNet","#9bb7d4"],["401(k) for living","W","#d39b5a"]].map(([l,k,col])=>({label:l,data:P.rec.map(x=>Math.round(x[k])),backgroundColor:col}))]},options:opt(true,false,"Dollars per year")});
 const rs=derive({...s,firstBuy:false}),rr=needRaise(rs),rw=rr.T?{[rr.last]:rr.T}:{},P0=sim(rs,{...life,firstW:rw}),liq=x=>x.L+x.Tx+x.Sv+x.eurB*fx[x.y],Z={};P0.rec.forEach(x=>Z[x.y]=x);
 const e=P.rec[P.rec.length-1],e0=P0.rec[P0.rec.length-1];
 $("k401").innerHTML=kp([["401(k) at end of 2036",usdM((P.rec.find(x=>x.y===2036)||e).L)],[`Liquid savings in ${e.y}`,usdM(liq(e))],["Same, renting in "+N.A+"",usdM(liq(e0))],[`Estate in ${e.y}: buy / rent`,usdM(P.estate)+" / "+usdM(P0.estate)]]);
 mkChart("lChart",{type:"line",data:{labels:P.rec.map(x=>x.y),datasets:[ln("All liquid savings",P.rec.map(liq),"#2f5d8a"),ln("401(k) only",P.rec.map(x=>x.L),"#d39b5a"),ln("All liquid, renting in "+N.A+"",P.rec.map(x=>Z[x.y]?liq(Z[x.y]):null),"#7f93ab",{borderDash:[6,4],borderWidth:2})]},options:opt(false,true)});
 $("pTable").innerHTML=`<tr>${["Year","Alive","Spending","Social Security","Annuity","Pay","401(k) living","401(k) apartments","Federal tax","401(k) end","Cash + euros","Invested outside","Flats counted","Estate"].map(t=>`<th>${t}</th>`).join("")}</tr>`+P.rec.map(x=>`<tr><td>${x.y}</td><td>${x.aC&&x.aI?"both":x.aC?""+N.a+"":""+N.b+""}</td>${[x.need,x.ss,x.annR,x.wageNet,x.W,x.G,x.tax,x.L+x.Trad,x.Sv+x.eurB*fx[x.y],x.Tx,x.flat,x.estate].map(v=>`<td>${usd(v)}</td>`).join("")}</tr>`).join("");
 $("estTxt").textContent=`Savings, 401(k), ${s.flatIn&&s.firstBuy?"the "+N.A+" flat, ":""}${s.flatP&&s.secondBuy<9999?"the "+N.B+" flat, ":""}and annuity payments still guaranteed. ${s.flatP?"":"The "+N.B+" flat is not counted, "}${s.flatP?"The":"and the"} house appears only once sold.`;
 const w=y=>X[y]?X[y].W:0,b1=w(2029)+w(2030),b2=[2031,2032,2033,2034,2035,2036].reduce((a,y)=>a+w(y),0);
 $("buckets").innerHTML=`<table class="flow"><tr><td><b>Cash</b><br><span class="note">Living withdrawals of 2029–2030. You have about ${usd(X[2028].Sv)} in US savings then; the rest must be moved to cash inside the 401(k).</span></td><td>${usd(b1)}</td></tr><tr><td><b>Safe money</b><br><span class="note">Withdrawals of 2031–2036. ${esc(DATA.k.safeText)}</span></td><td>${usd(b2)}</td></tr><tr><td><b>Growth</b><br><span class="note">Everything else, for 2037 onward. The apartment withdrawals still to come should not sit here either.</span></td><td>the rest</td></tr></table><p class="note">Every December, top up cash from safe money. Refill safe money from equities only if their last 12 months are better than −5% to −10%.</p>`;
}
function monte(s){const m=mc(s,+$("nPaths").value,2027);
 $("mcMsg").textContent=`${(+$("nPaths").value).toLocaleString("en-US")} simulated lives and markets.`;
 $("mcK").innerHTML=kp([[`Estate above ${usdM(s.floor)} every year from 2035`,pct(m.pFloor)],["Never run out of money",pct(1-m.pDep)],["Median estate at second death",usdM(m.med)],["Bad luck (worst 10%)",usdM(m.p10)]]);
 mkChart("fan",{type:"line",data:{labels:YEARS,datasets:[ln("Best 10%",m.fan.p90,"#7f9dbd",{borderWidth:1.5}),ln("Median",m.fan.p50,"#2f5d8a"),ln("Worst 10%",m.fan.p10,"#d39b5a"),ln("Legacy goal",YEARS.map(()=>s.floor),"#b23b3b",{borderDash:[6,4],borderWidth:1.5})]},options:opt(false,true)});
 cur.bar={...cur.next,floor:m.pFloor,safe:1-m.pDep};bar(cur.bar);}
function bar(b){const o=b||cur.bar;if(!o)return;const p=prev||o;
 const d=(k,f,good)=>{const v=o[k]-p[k];if(!b||Math.abs(v)<(k==="raise"||k==="tax"?500:.0005))return `<div class="dl">${b?"":"…"}</div>`;return `<div class="dl ${(v>0)===good?"up":"dn"}">${v>0?"+":"−"}${f(Math.abs(v))}</div>`;};
 const pp=v=>(v*100).toFixed(1)+" pts",fl=usdM(num("floor"));
 $("barIn").innerHTML=[["From 401(k) for flats",usdK(o.raise),d("raise",usdK,false)],["Tax on that",usdK(o.tax),d("tax",usdK,false)],[fl.replace(".00","")+" legacy met",pct(o.floor),d("floor",pp,true)],["Never run out",pct(o.safe),d("safe",pp,true)]].map(([l,v,x])=>`<div><div class="l">${l}</div><div class="v">${v}</div>${x}</div>`).join("");}
/* ===================== comparisons ===================== */
$("bYears").onclick=()=>{$("yearsBox").innerHTML='<p class="note">Comparing…</p>';setTimeout(()=>{const keep=S().firstY;
 $("yearsBox").innerHTML=`<div class="scroll"><table class="d"><tr><th>Year</th><th>To raise</th><th>Tax + surcharge</th><th>Legacy met</th><th>Median estate</th></tr>`+[2028,2029,2030,2031,2032,2033,2034].map(y=>{const s=mkS({firstY:y,firstBuy:true}),p=planSplit(s),q=sim(s,{dC:2059,dI:2059,ret:YEARS.map(()=>medianRet(s)),stop:2040,firstW:p.w}),t=[...Object.values(q.firstTax),...Object.values(q.firstIrmExtra)].reduce((a,b)=>a+b,0),m=mc(s,1000,2027,p.w);
  return `<tr class="${y===keep?"sel":""}"><td>${y}</td><td>${eur(p.R.T)}</td><td>${usd(t)}</td><td>${pct(m.pFloor)}</td><td>${usdM(m.med)}</td></tr>`;}).join("")+"</table></div>";},30);};
$("bCmp").onclick=()=>{$("cmpBox").innerHTML='<p class="note">Comparing…</p>';setTimeout(()=>{const s=S(),L=[];for(let a=65;a<=70;a++)L.push([a,s.ssI]);for(let a=65;a<=70;a++)if(a!==s.ssI)L.push([s.ssC,a]);
 $("cmpBox").innerHTML=`<div class="scroll"><table class="d"><tr><th>${N.a} / ${N.b}</th><th>Legacy met</th><th>Never run out</th><th>Survivor keeps</th><th>Median estate</th></tr>`+L.map(([c,i])=>{const t=mkS({ssC:c,ssI:i}),m=mc(t,2000,2027);return `<tr class="${c===s.ssC&&i===s.ssI?"sel":""}"><td>${c} / ${i}</td><td>${pct(m.pFloor)}</td><td>${pct(1-m.pDep)}</td><td>${usd(Math.max(SS_C[c],SS_I[i]))}/mo</td><td>${usdM(m.med)}</td></tr>`;}).join("")+"</table></div>";},30);};
/* ===================== wiring ===================== */
function buildFx(){$("fxGrid").innerHTML=YEARS.map(y=>`<label>${y}<input type="number" class="sm" data-fx="${y}" value="${fx[y]}" step="0.01"></label>`).join("");document.querySelectorAll("[data-fx]").forEach(el=>el.onchange=()=>{fx[el.dataset.fx]=+el.value||1.14;update();});}
FIELDS.forEach(i=>$(i).addEventListener("change",edited));
document.querySelectorAll("[data-setfx]").forEach(b=>b.onclick=()=>{$("fxAll").value=b.dataset.setfx;edited({target:$("fxAll")});});
$("bAuto").onclick=()=>{auto=true;update();};
$("bEqual").onclick=()=>{const R=needRaise(S());if(!R.T)return;const f=R.reqs.find(r=>r.req>0).t,n=f-2026,a=Math.floor(R.T/n/1000)*1000;Object.keys(split).forEach(k=>delete split[k]);for(let y=2027;y<=f;y++)split[y]=y===f?R.T-a*(n-1):a;auto=false;update();};
$("moreY").onclick=()=>{allY=!allY;render();};

const scen=()=>store.get("rp2-scen")||{};
function listSc(){const k=Object.keys(scen());$("scList").innerHTML=k.length?k.map(n=>`<option>${esc(n)}</option>`).join(""):"<option value=''>None saved yet</option>";}
$("scSave").onclick=()=>{const n=$("scName").value.trim();if(!n){$("scMsg").textContent="Type a name first.";return;}const a=scen();a[n]=pack();$("scMsg").textContent=store.set("rp2-scen",a)?`Saved "${n}".`:"This browser is not letting the page save.";listSc();$("scList").value=n;};
$("scLoad").onclick=()=>{const a=scen()[$("scList").value];if(a){unpack(a);buildFx();update();$("scMsg").textContent=`Opened "${$("scList").value}".`;}};
$("scDel").onclick=()=>{const a=scen(),n=$("scList").value;if(!a[n])return;delete a[n];store.set("rp2-scen",a);listSc();$("scMsg").textContent=`Deleted "${n}".`;};
$("reset").onclick=()=>{unpack(DEF);buildFx();update();$("scMsg").textContent="Defaults restored.";};
const TABS=["decisions","withdrawals","income","budget","results"];
function showTab(t){if(!TABS.includes(t))t="decisions";document.querySelectorAll(".panel").forEach(p=>p.classList.toggle("on",p.id==="p-"+t));document.querySelectorAll("#tabs button").forEach(b=>b.classList.toggle("on",b.dataset.t===t));Object.values(charts).forEach(c=>c.resize());}
document.querySelectorAll("#tabs button").forEach(b=>b.onclick=()=>{location.hash=b.dataset.t;showTab(b.dataset.t);scrollTo(0,0);});
addEventListener("hashchange",()=>showTab(location.hash.slice(1)));
if(window.Chart){Chart.defaults.font.size=innerWidth<700?11.5:12.5;Chart.defaults.plugins.legend.labels.boxWidth=12;Chart.defaults.plugins.legend.position="bottom";}
unpack(store.get("rp2-state"));buildFx();listSc();showTab(location.hash.slice(1));render();

};
