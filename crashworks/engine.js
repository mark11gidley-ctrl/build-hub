// Engine bench: turns a built engine (bore, stroke, valves, boost, fuel) into a torque curve and its breaking limits.
(self=>{
const cl=(x,a,b)=>x<a?a:x>b?b:x;
const OCT={91:10.9,95:12,98:13,E85:15.5},ROD={cast:21,forged:25.5,billet:29},PIS={cast:1750,forged:3400};
const DEF={cyl:6,bore:95,stroke:82,cr:10.6,cam:.35,flow:.5,boost:0,charger:'none',fuel:'95',red:6900,rod:'cast',piston:'cast',rad:1};
function build(e){e={...DEF,...e};if(+e.ev)return motor(e);const b=e.bore/1000,s=e.stroke/1000,Vd=Math.PI/4*b*b*s*e.cyl,trq=[],bmepA=[];const pk=2900+e.cam*3300+e.flow*900,wd=3300+e.flow*1500,idle=700+e.cam*450;
 const charge=N=>e.charger=='none'?0:e.charger=='turbo'?e.boost/(1+Math.exp(-(N-(1900+e.boost*700))/330)):e.boost*cl(.35+N/6000,.35,1.05);
 const r=e.cr,eta=.40*(1-Math.pow(r,-.32))/(1-Math.pow(10.6,-.32));let maxB=0,kn=0;
 for(let i=0;i<64;i++){const N=Math.max(i*250,1),mps=2*s*N/60,ve=(.90+.10*e.flow+.05*e.cam)*Math.exp(-(((N-pk)/wd)**2)*.42),z=mps*4.7/(340*(.27+.12*e.flow+.05*e.cam)),choke=1/(1+Math.pow(Math.max(z,0)/1.12,7)),bo=charge(N);
  const ma=1.18*ve*choke*Vd*(1+bo*.86),lam=bo>.05?11.8:12.9,imep=ma/lam*(e.fuel=='E85'?46.5e6:43.4e6)*eta/Vd/1000,fmep=97+15*N/1000+5*(N/1000)**2+(e.charger=='super'?bo*70*(N/6000):0),bm=imep-fmep;
  const k=Math.max(0,e.cr*Math.pow(1+bo,.62)/OCT[e.fuel]-1)*cl(1.5-N/7000,.45,1.3)*2.2;if(i>4&&i*250<=e.red){kn=Math.max(kn,k);maxB=Math.max(maxB,bm)}
  trq.push(Math.max(0,bm*Vd*1000/(4*Math.PI))*(1-Math.min(.3,k*.5))*(i<3?.6:1));bmepA.push(bm)}
 const rodLim=ROD[e.rod]*60/(2*s),mass=60+Vd*1e3*21+e.cyl*6+(e.charger=='none'?0:18)+(e.piston=='forged'?0:4),over=maxB/PIS[e.piston];
 let hp=0,hpN=0,tq=0,tqN=0;for(let i=2;i*250<=e.red;i++){const p=trq[i]*i*250/7120.9;if(p>hp){hp=p;hpN=i*250}if(trq[i]>tq){tq=trq[i];tqN=i*250}}
 const fr=(97+15*3+45)*Vd*1000/(4*Math.PI)*.9;
 return{spec:e,trq,rpmMax:e.red,fric:fr,idle,I:.05+Vd*34,cap:Math.max(620,tq*1.75),limit:rodLim,knock:kn+Math.max(0,over-1)*1.6,heat:(1+kn*.8)*(eta?.40/eta:1),rad:e.rad,mass,Vd,hp,hpN,tq,tqN,maxB,over,mpsRed:2*s*e.red/60}}
// electric motor: flat pull up to its power limit, then falling away
function motor(e){const trq=[],P=e.kw*1000;let hp=0,hpN=0;for(let i=0;i<64;i++){const N=i*250;trq.push(N>e.red+300?0:Math.min(e.nm,P/Math.max(N*.10472,1))*.97)}hp=e.kw*1.341*.97;hpN=Math.round(P/e.nm/.10472/100)*100;return{spec:e,ev:1,trq,rpmMax:e.red,fric:3,idle:0,I:.045,cap:e.nm*2.5,limit:1e6,knock:0,heat:.05,rad:1,mass:95,Vd:0,hp,hpN,tq:e.nm*.97,tqN:0,maxB:0,over:0,mpsRed:0}}
const LAY={3:'I3',4:'I4',5:'I5',6:'V6',8:'V8',10:'V10',12:'V12'};
self.ENGINE={build,DEF,LAY,ROD,PIS,OCT};
})(typeof self=='undefined'?globalThis:self);
