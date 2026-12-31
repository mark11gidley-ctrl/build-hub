// Physics thread. The page asks for a slice of time and gets back where every node is.
importScripts('car.js','sim.js','site.js','places.js','engine.js','phys.wasm.js');
let S,cars=[],site=SITE,logs=[],defs={},T=0,peak;
const boxes={};
const G9=9.81;
function boot(){const b=Uint8Array.from(atob(self.PHYS_WASM),c=>c.charCodeAt(0));S=new Sim(b);site.terrain(S.hf,S.hm);soft=[];dent.clear();site.B.forEach((o,k)=>{S.box(o);if(o.soft)soft.push(k)});for(const o of site.C)S.cyl(o);site.P.forEach((o,k)=>S.loose({...site.KIND[o.n],...o}));if(wx){S.w.weather(...wx);S.grip=1-.28*wx[0]-.62*wx[1]}}
// ---- the yard: loose things, the ball and the press
let wx=null,press={s:0,F:0,y:3.4},nextP=0,noFire=0,hits=[];
function stand(){dent.clear();for(const k of soft)S.xf[k*S.sz[3]/4+6+20]=0;site.P.forEach((o,k)=>{S.setLoose(k,o);S.gs(k,'v',0,1)});press={s:0,F:0,y:3.4};nextP=0}
// walls of tires that have been pushed in, and where
let soft=[];const dent=new Map();function dents(){let o=null;for(const k of soft){const f=k*S.sz[3]/4+6,p=S.xf[f+20];if(p>.02&&p>(dent.get(k)||0)+.015){dent.set(k,p);(o||(o=[])).push([k,+p.toFixed(3),+S.xf[f+21].toFixed(2)])}}return o}
function swing(v){const[x,y,z,L]=site.YARD.ball,a=Math.acos(Math.max(0,1-Math.min(v,14)**2/19.62/L));S.setLoose(site.BALL,{x,y:y-L*Math.cos(a),z:z-L*Math.sin(a),wake:1})}
function yard(dt){const G=S.gf,W=S.sz[5]/4,D=Sim.D;for(let k=0;k<site.P.length;k++){const s=k*W;if(!S.gi[s+1])continue;const h=G[s+D.hit];if(h>.8){G[s+D.hit]=0;const n=site.P[k].n;if(hits.length<24)hits.push([k,+h.toFixed(1)]);if(n=='crate'&&h>site.KIND.crate.brk)split(k,h)}}
 if(press.s){const k=site.PRESS,bot=S.pose(k)[1]-site.KIND.press.h[1],F=S.gg(k,'vc');press.F=F;let v=0;
  if(press.s==1){const cap=1.5e6;v=-.55*Math.max(0,Math.min(1,(cap-F)/3e5));if(bot<.42){press.s=2;press.t=0}else if(F>cap*.93){press.w=(press.w||0)+dt;if(press.w>1.2){press.s=2;press.t=0}}else press.w=0;press.pk=Math.max(press.pk||0,F)}
  else if(press.s==2){press.t+=dt;if(press.t>.7)press.s=3}else if(press.s==3){v=.9;if(bot>=3.1){v=0;press.s=0;logs.push([0,0,`Crusher done: ${Math.round(press.pk/1e3)} kN, ${Math.round(press.pk/9810)} tons of push`])}}
  if(press.s<3&&F>1.2e5)for(const c of S.cars)if(S.cg(c.i,'on')){const p=S.com(c.i);if(Math.abs(p.x-site.YARD.press[0])<3.5&&Math.abs(p.z-site.YARD.press[1])<2)S.creep(c.i,Math.min(1,dt*9))}
  S.gs(k,'v',v,1);press.y=bot;for(const c of S.cars)if(c.i&&S.cg(c.i,'on')){S.cset(c.i,'sleep',0);c.still=0}}
 const b=S.awake(site.BALL)&&Math.hypot(S.gg(site.BALL,'v',0),S.gg(site.BALL,'v',1),S.gg(site.BALL,'v',2))>.3;for(const c of S.cars)if(c.i&&S.cg(c.i,'on')&&S.cg(c.i,'sleep')){if(b){S.cset(c.i,'sleep',0);c.still=0;continue}const p=S.com(c.i);for(let k=0;k<site.P.length;k++){const s=k*W;if(!S.gi[s+1]||!S.gi[s+3])continue;const q=S.gi[s]*S.sz[3]/8,x=S.xd[q]-p.x,z=S.xd[q+2]-p.z;if(x*x+z*z<20){S.cset(c.i,'sleep',0);c.still=0;break}}}}
// a crate hit hard enough comes apart into boards that fly on by themselves
function split(k,h){const p=S.pose(k),v=[0,1,2].map(i=>S.gg(k,'v',i));S.gi[k*S.sz[5]/4+1]=0;S.xi[S.gi[k*S.sz[5]/4]*S.sz[3]/4+24]=0;for(let i=0;i<5;i++){const a=i*1.257+Math.random(),u=site.PLANK+nextP++%32,r=()=>Math.random()-.5;S.setLoose(u,{x:p[0]+Math.cos(a)*.34,y:Math.max(.12,p[1]+r()*.7),z:p[2]+Math.sin(a)*.34,q:(()=>{const q=[r(),r(),r(),r()],l=Math.hypot(...q);return q.map(e=>e/l)})(),v:[v[0]*(.7+.5*Math.random())+Math.cos(a)*h*.12,v[1]+Math.random()*h*.22,v[2]*(.7+.5*Math.random())+Math.sin(a)*h*.12],w:[r()*18,r()*18,r()*18],wake:1})}hits.push([k,h,1])}
function poses(){const n=site.P.length,o=new Float32Array(n*8),W=S.sz[5]/4,G=S.gf;for(let k=0;k<n;k++){const s=k*W,q=S.gi[s]*S.sz[3]/8;o[k*8]=S.xd[q];o[k*8+1]=S.xd[q+1];o[k*8+2]=S.xd[q+2];for(let j=0;j<4;j++)o[k*8+3+j]=G[s+10+j];o[k*8+7]=S.gi[s+1]?1+(S.gi[s+3]?1:0):0}return o}
const engMass=e=>e?e.mass+65:0;
function make(spec){const p={...spec};if(p.engine&&!p.engine.trq)p.engine=ENGINE.build(p.engine);const d=CAR.build({dummy:p.dummy===0?0:1,seat:p.seat||0,body:p.body});if(p.engine){const cur=d.parts.engine.slice(0,12).reduce((a,i)=>a+d.N[i].m,0),k=p.engine.mass/(p.em||170);for(const i of d.parts.engine.slice(0,12))d.N[i].m*=Math.max(.45,k)}if(p.load){for(const i of d.parts.body)if(d.N[i].x<-1.1&&d.N[i].x>-2)d.N[i].m+=p.load/14}d.M=d.N.reduce((a,n)=>a+n.m,0);return[d,p]}
function add(spec){const[d,p]=make(spec),i=S.addCar(d,p);cars[i]=1;S.cars[i].log=t=>logs.push([i,+(S.w.time()-(S.cars[i].t0||0)).toFixed(3),t]);return i}
let two=null;
function rebuild(list){// fresh solver keeps memory simple when the car itself changes
 boot();cars=[];list.forEach(add)}
// the ground a car stands on: a bridge or a pavement counts too. Away from the flat test ground it is set down level with the slope
const gnd=(x,z)=>{const h=S.w.hgt(x,z);return site.top?site.top(x,z,h):h};
function place(i,o){const h=gnd(o.x,o.z);if(site.id!='proving'&&o.low==null&&!o.pitch){const c=Math.cos(o.yaw||0),s=Math.sin(o.yaw||0);o={...o,pitch:Math.atan2(gnd(o.x+c*1.3,o.z-s*1.3)-gnd(o.x-c*1.3,o.z+s*1.3),2.6),roll:-Math.atan2(gnd(o.x+s*.8,o.z+c*.8)-gnd(o.x-s*.8,o.z-c*.8),1.6)||0,y:(o.y||0)+.02}}let y=(o.y||0)+h-.012;S.place(i,o.x,y,o.z,o.yaw||0,o.v||0,o);if(o.low!=null){const c=S.cars[i];let m=9;for(let k=c.n0;k<c.n0+c.def.N.length;k++)m=Math.min(m,S.py[k]-S.w.hgt(S.px[k],S.pz[k])-(S.nrad[k]||0));y+=o.low-m;S.place(i,o.x,y,o.z,o.yaw||0,o.v||0,o)}S.cars[i].t0=S.w.time();S.cars[i].hx=null;S.w.evn(1)}
const need=()=>{let n=0;for(const c of S.cars)n+=c.def.N.length;return n};
function frame(dtReal){const nodes=S.n,buf=new Float32Array(nodes*8+S.cars.length*160),out=[];let o=0;
 for(const c of S.cars){if(!S.cg(c.i,'on')){out.push(null);continue}S.w.orient(c.i,3);const r=S.com(c.i),ox=r.x,oz=r.z,N=c.def.N.length;const at=o;for(let k=0;k<N;k++){const j=c.n0+k;buf[o++]=S.px[j]-ox;buf[o++]=S.py[j];buf[o++]=S.pz[j]-oz;buf[o++]=S.strain[j]+Math.floor(Math.min(60,Math.sqrt(Math.max(0,S.scrape[j]))*.35))*8;buf[o++]=S.qx[j];buf[o++]=S.qy[j];buf[o++]=S.qz[j];buf[o++]=S.qw[j]}
  const w=[];for(let k=0;k<4;k++){const g=f=>S.wg(c.i,k,f),A=g('A'),B=g('B'),U=g('U'),L=g('L');w.push([g('cx')-ox,g('cy'),g('cz')-oz,S.px[B]-S.px[A],S.py[B]-S.py[A],S.pz[B]-S.pz[A],g('ang'),g('om'),g('pop'),g('Fz'),g('slipv'),g('tmp'),g('p'),g('contact'),g('surf'),g('rim'),g('dep'),g('Tb'),S.px[U]-S.px[L],S.py[U]-S.py[L],S.pz[U]-S.pz[L],g('kap'),g('alp'),(c.wst&&c.wst[k].rim)||0,c.bt?c.bt[k]:25])}
  const t0_=c.t0||0;const pl=S.cg(c.i,'plastic'),im=S.cg(c.i,'impact'),sc=S.cg(c.i,'scr'),br=S.cg(c.i,'brokenF');S.cset(c.i,'impact',0);S.cset(c.i,'scr',0);S.cset(c.i,'brokenF',0);
  const vv=[r.vx,r.vy,r.vz],h=c.pv||vv;c.pv=vv;
  out.push({t0:t0_,at,N,x:ox,y:r.y,z:oz,vx:r.vx,vy:r.vy,vz:r.vz,v:c.v||0,vs:c.vs||0,yr:c.yawr||0,rpm:c.rpm||0,gear:c.gear,thr:S.cg(c.i,'thr'),w,pl,dpl:pl-(c.ppl||0),im,sc,br,abs:S.cg(c.i,'absOn'),esc:c.escOn,tcs:S.cg(c.i,'tcCut')>.05,temp:c.temp,cool:c.cool,leak:c.leak,fire:c.fire||0,fsp:c.fsp||0,fo:c.fo||0,hot:c.hot,dead:c.dead,gasket:c.gasket,rod:c.rod,gbx:c.gbx,fleak:c.fleak,bag:c.bagF||0,trig:c.trig||0,kw:c.kw||0,tq:S.cg(c.i,'engT'),rack:c.rackX||0,wst:c.wst});c.ppl=pl}
 return{buf,out,pr:poses()}}
// crash report from the 1 kHz recorder, with the filters real labs use (100 Hz for the car, 1000 Hz class left raw for the dummy)
const lp=(a,fc)=>{const k=Math.exp(-2*Math.PI*fc*.0012);let y=a[0];const f=a.map(v=>y=y*k+v*(1-k));y=f[f.length-1];for(let j=f.length-1;j>=0;j--)f[j]=y=y*k+f[j]*(1-k);return f};
function report(i,from){const c=S.cars[i],R=S.rows(i);if(R.length<40)return null;const n=R.length,ac=[];const ax=j=>j?[(R[j][1]-R[j-1][1])/.001,(R[j][2]-R[j-1][2])/.001,(R[j][3]-R[j-1][3])/.001]:[0,0,0];const X=[],Y=[],Z=[];for(let j=0;j<n;j++){const a=ax(j);X.push(a[0]);Y.push(a[1]);Z.push(a[2])}const fx=lp(X,100),fy=lp(Y,100),fz=lp(Z,100),g=fx.map((v,j)=>Math.hypot(v,fy[j],fz[j])/G9);
 // the main hit is where the speed changes most inside 120 ms, not a stray knock later on
 let J=0,mv=0;for(let j=0;j<n-20;j+=3){const e=Math.min(n-1,j+120),q=Math.hypot(R[e][1]-R[j][1],R[e][2]-R[j][2],R[e][3]-R[j][3]);if(q>mv+.02){mv=q;J=j}}let pk=0,at=0;for(let j=Math.max(6,J-10);j<=Math.min(n-1,J+130);j++)if(g[j]>pk){pk=g[j];at=j}
 let a=at,b=at;while(a>1&&at-a<150&&(g[a]>2||g[Math.max(0,a-12)]>2.5))a--;while(b<n-2&&b-at<200&&(g[b]>2||g[Math.min(n-1,b+12)]>2.5))b++;
 for(let j=Math.max(0,a-60);j<a;j++)if(R[j][7]>1500){a=j;break} // first touch on a wall or pole
 {const d=j=>Math.hypot(R[j][1]-R[a][1],R[j][2]-R[a][2],R[j][3]-R[a][3]);let m=0;for(let j=a;j<=Math.min(n-1,at+140);j++)m=Math.max(m,d(j));if(m>2){b=at;while(b<n-1&&d(b)<.96*m)b++}} // the hit is over once the speed has stopped changing
 const dv=Math.hypot(R[b][1]-R[a][1],R[b][2]-R[a][2],R[b][3]-R[a][3]),v0=Math.hypot(R[a][1],R[a][2],R[a][3]);const F=lp(R.map(r=>r[7]),100);let Fm=0;for(let j=a;j<=b;j++)Fm=Math.max(Fm,F[j]);
 const dir=[R[a][1]/(v0||1),R[a][3]/(v0||1),R[a][2]/(v0||1)];let cr=0;for(let j=a;j<=b;j++)cr=Math.max(cr,(R[j][4]-R[a][4])*dir[0]+(R[j][6]-R[a][6])*dir[1]+(R[j][5]-R[a][5])*dir[2]);
 const out={peak:pk,at:at-a,ms:b-a,dv:dv*3.6,v0:v0*3.6,F:Fm/1e3,crush:cr,pulse:Array.from({length:Math.min(181,n-a)},(_,j)=>+(g[a+j]||0).toFixed(1)),kJ:S.cg(i,'plastic')/1e3};
 if(c.sensKeys&&c.def.dum){const K=c.sensKeys,L=c.loadKeys,q=(k,j)=>R[j][8+K.indexOf(k)]/G9,ld=(k,j)=>R[j][8+K.length+L.indexOf(k)],a1=Math.max(0,a-5),b1=Math.min(n-1,Math.max(b,a+180)),ser=f=>{const s=[];for(let j=a1;j<=b1;j++)s.push(f(j));return s};
  const hd=lp(ser(j=>(q('hdB',j)+q('hdT',j)+q('hdF',j))/3),220),ch=lp(ser(j=>q('spU',j)),180),pe=lp(ser(j=>(q('pelR',j)+q('pelL',j))/2),180),mx=s=>Math.max(...s),ms3=s=>{let m=0;for(let j=0;j+3<s.length;j++)m=Math.max(m,Math.min(s[j],s[j+1],s[j+2],s[j+3]));return m};
  let hic=0;const cum=[0];hd.forEach((v,j)=>cum.push(cum[j]+v*.001));for(let p=0;p<hd.length;p++)for(let r=p+1;r<=Math.min(hd.length,p+15);r++){const t=(r-p)*.001,m=(cum[r]-cum[p])/t;hic=Math.max(hic,t*Math.pow(m,2.5))}
  const nk=lp(ser(j=>ld('neck',j)),600),ext=s=>[Math.max(...s,0),Math.max(...s.map(v=>-v),0)];const fem=k=>ext(lp(ser(j=>ld(k,j)),600))[1],[nt,nc]=ext(nk);
  const jaw=mx(lp(ser(j=>Math.hypot(ld('jaw0',j),ld('jaw1',j))+.5*Math.abs(ld('jaw2',j)+ld('jaw3',j))),600));
  const d=c.def.dum,st0=S.dist0(c,d.st,d.spU);const slosh={};for(const[k,m]of[['sHead',.9],['sCh',.7],['sChR',.7],['sChL',.7],['sAb',1.2],['sAbL',.7]])slosh[k]=[mx(lp(ser(j=>q(k,j)),300)),0];for(const k in slosh)slosh[k][1]=slosh[k][0]*G9*c.def.N[d[k]].m;
  out.dum={hic,head:mx(hd),head3:ms3(hd),chest3:ms3(ch),pel:mx(pe),nt,nc,femR:fem('femR'),femL:fem('femL'),tibR:fem('tibR'),tibL:fem('tibL'),footR:mx(lp(ser(j=>q('anR',j)),180)),footL:mx(lp(ser(j=>q('anL',j)),180)),jaw,sag:c.sag||0,slosh,bag:c.trig>0,hs:hd.map(v=>+v.toFixed(1)),cs:ch.map(v=>+v.toFixed(1))}}
 return out}
let rate=1;
onmessage=({data:m})=>{
 if(m.site&&m.site!=site.id){site.use(m.site);logs=[]}if(m.t=='init'){rebuild(m.cars);m.place.forEach((p,i)=>place(i,p));postMessage({t:'ready',layout:S.cars.map(c=>({n0:c.n0,N:c.def.N.length}))});return}
 if(m.t=='rebuild'){rebuild(m.cars);m.place.forEach((p,i)=>place(i,p));logs=[];postMessage({t:'rebuilt',id:m.id});return}
 if(m.t=='place'){place(m.i,m.p);logs=[];return}
 if(m.t=='stand'){stand();return}
 if(m.t=='swing'){swing(m.v);return}
 if(m.t=='press'){if(!press.s){press.s=1;press.pk=0;press.w=0}else if(press.s<3)press.s=3;return}
 if(m.t=='weather'){wx=[m.wet,m.snow];S.w.weather(...wx);S.grip=1-.28*m.wet-.62*m.snow;return}
 if(m.t=='fire'){S.noFire=!m.on;return}
 if(m.t=='ignite'){S.ignite(0);if(m.r){S.cars[0].fsp=m.r;S.cars[0].fire=.9}return}
 if(m.t=='on'){S.cset(m.i,'on',m.v);return}
 if(m.t=='setup'){const p={...S.cars[m.i].p,...m.p};if(p.engine&&!p.engine.trq)p.engine=ENGINE.build(p.engine);const r=S.cars[m.i].rackX;S.setup(m.i,p);S.rack(m.i,r||0);return}
 if(m.t=='hold'){S.cars[m.i].hold=m.v;S.cars[m.i].tow=m.tow||0;return}
 if(m.t=='kick'){const c=S.cars[m.i];for(let k=0;k<c.def.N.length;k++){const j=c.n0+k;S.vx[j]+=m.v[0];S.vy[j]+=m.v[1];S.vz[j]+=m.v[2]}return}
 if(m.t=='pop'){S.wset(m.i,m.k,'pop',1);const c=S.cars[m.i];(c.wst||(c.wst=[{},{},{},{}]))[m.k].pop=1;logs.push([m.i,0,'Tire let down by hand']);return}
 if(m.t=='report'){postMessage({t:'report',r:S.cars.map((c,i)=>S.cg(i,'on')?report(i):null)});return}
 if(m.t=='step'){const t0=performance.now();let n=Math.round(m.dt/S.dt);T+=0;const ch=15;let left=n;
  while(left>0){const k=Math.min(ch,left);for(const c of S.cars){if(!S.cg(c.i,'on'))continue;c.acc=(c.acc||0)+k;if(c.acc>=15){S.control(c.i,c.i==0?m.u:{brk:c.hold?1:0,noRev:1},c.acc*S.dt);c.acc=0;
     const g=c.def.dum;if(g){const s=1-S.dist(c,g.st,g.spU)/S.dist0(c,g.st,g.spU);const mm=s*S.dist0(c,g.st,g.spU)*1000;if(mm>(c.sag||0))c.sag=mm}}}
   S.step(k);yard(k*S.dt);left-=k;if(performance.now()-t0>70)break}
  // a still, untouched car can sleep
  for(const c of S.cars)if(c.i>0){const r=S.com(c.i);if(Math.hypot(r.vx,r.vy,r.vz)<.05&&c.v!=null&&(c.still=(c.still||0)+m.dt)>1.5)S.cset(c.i,'sleep',1);else if(Math.hypot(r.vx,r.vy,r.vz)>.05){c.still=0}}
  const f=frame(m.dt);postMessage({t:'frame',pr:f.pr,hits,press:press.s?[press.s,press.F,press.y]:0,buf:f.buf,cars:f.out,dents:dents(),logs,ms:performance.now()-t0,sim:(n-left)*S.dt,time:S.w.time()},[f.buf.buffer,f.pr.buffer]);logs=[];hits=[]}};
