// All sound effects are made from maths when the game loads: noise, sweeps and ringing metal. Music is three loops rendered by tools/music.mjs.
export const SR=32000;
const TAU=Math.PI*2,{sin,exp,max,min,abs,floor,tanh,pow}=Math;
let seed=7;const rn=()=>{seed=(seed*16807)%2147483647;return seed/1073741823.5-1};
// building blocks: each adds into buffer b
export const mk=s=>new Float32Array(floor(s*SR));
export function noise(b,o){// filtered noise with moving cut-off. f0->f1 Hz, q resonance, a attack, d decay
 const{t=0,g=1,f0=2000,f1=f0,q=.7,a=.002,d=.1,mode='bp',cv=1,len=d*6}=o;let lo=0,bd=0;const s=floor(t*SR),n=min(b.length-s,floor(len*SR));for(let i=0;i<n;i++){const u=i/n,T=i/SR;const f=f0*pow(f1/f0,pow(u,cv));const k=2*sin(Math.PI*min(.24,f/SR));const x=rn();const hi=x-lo-q*bd;bd+=k*hi;lo+=k*bd;const y=mode==='bp'?bd:mode==='lp'?lo:hi;b[s+i]+=y*g*min(1,T/a)*exp(-max(0,T-a)/d)*min(1,(n-i)/200)}return b}
export function tone(b,o){const{t=0,g=1,f0=200,f1=f0,d=.1,a=.001,sh='sin',cv=.35,len=d*6,vib=0,vr=0,det=0,dr=0}=o;let p=0,p2=0;const s=floor(t*SR),n=min(b.length-s,floor(len*SR));for(let i=0;i<n;i++){const T=i/SR;const f=(f1+(f0-f1)*exp(-T/(d*cv)))*(1+vib*sin(TAU*vr*T));p+=f/SR;p2+=f*(1+det)/SR;const w=sh==='sin'?sin(TAU*p):sh==='saw'?2*(p%1)-1:sh==='sq'?(p%1<.5?.7:-.7):sin(TAU*p+2*sin(TAU*p*1.41));let y=w;if(det)y=(y+(sh==='saw'?2*(p2%1)-1:sin(TAU*p2)))*.5;if(dr)y=tanh(y*dr);b[s+i]+=y*g*min(1,T/a)*exp(-max(0,T-a)/d)*min(1,(n-i)/200)}return b}
export function ring(b,o){const{t=0,g=1,f=900,d=.3,r=[1,2.76,5.4,8.93,3.61]}=o;r.forEach((k,i)=>f*k<SR*.45&&tone(b,{t,g:g/(1+i*.8),f0:f*k,d:d/(1+i*.45),a:.0008}));return b}
export function fold(b,k){for(let i=0;i<b.length;i++)b[i]=tanh(b[i]*k)/tanh(k);return b}
export function echo(b,t,g,n=3){const s=floor(t*SR);for(let i=s;i<b.length;i++)b[i]+=b[i-s]*g;return b}
export function room(b,g=.25,k=1){const D=[1117,1423,1789,2141].map(x=>floor(x*k)),o=new Float32Array(b.length);for(const d of D){const L=new Float32Array(d);let p=0,lp=0;for(let i=0;i<b.length;i++){const y=L[p];lp+=(y-lp)*.4;L[p]=b[i]+lp*.72;p=(p+1)%d;o[i]+=y*.25}}for(let i=0;i<b.length;i++)b[i]+=o[i]*g;return b}
export function norm(b,p=.9){let m=0;for(const v of b)m=max(m,abs(v));if(m)for(let i=0;i<b.length;i++)b[i]*=p/m;return b}
const crackle=(b,o)=>{const{t=0,len=.4,n=40,g=.5,f=4000}=o;for(let i=0;i<n;i++)noise(b,{t:t+abs(rn())*len,g:g*abs(rn()),f0:f*(.5+abs(rn())),d:.004+abs(rn())*.008,q:.5});return b};
const punch=(b,w)=>{noise(b,{g:.9,f0:5200,f1:1300,d:.018+.012*w,q:.8});noise(b,{g:.7*w,f0:900,f1:260,d:.05+.03*w,q:.9});tone(b,{g:1.1,f0:210+90*w,f1:48,d:.07+.07*w,cv:.22});return b};
export const SFX={
 jump:()=>noise(tone(mk(.3),{g:.35,f0:220,f1:520,d:.07,cv:1}),{g:.6,f0:700,f1:2600,d:.07,a:.02}),
 jump2:()=>noise(tone(mk(.35),{g:.4,f0:420,f1:980,d:.08,cv:1}),{g:.6,f0:1400,f1:4600,d:.08,a:.015}),
 dash:()=>noise(noise(mk(.42),{g:1,f0:900,f1:5200,d:.09,a:.03,q:.5}),{t:.02,g:.6,f0:300,f1:140,d:.09,mode:'lp'}),
 chase:()=>noise(tone(noise(mk(.6),{g:1,f0:600,f1:7000,d:.14,a:.05,q:.35}),{g:.5,f0:130,f1:760,d:.16,cv:1.2,sh:'saw',dr:2}),{g:.5,f0:200,f1:90,d:.16,mode:'lp'}),
 vanish:()=>noise(tone(tone(mk(.4),{g:.5,f0:2600,f1:320,d:.07}),{t:.07,g:.5,f0:380,f1:2900,d:.05,cv:1}),{g:.6,f0:6500,f1:1500,d:.08,q:.4}),
 step:()=>noise(tone(mk(.12),{g:.5,f0:150,f1:70,d:.02}),{g:.6,f0:1900,f1:700,d:.018}),
 land:()=>noise(tone(mk(.25),{g:.9,f0:150,f1:52,d:.05}),{g:.6,f0:1300,f1:400,d:.045}),
 whoosh:()=>noise(mk(.26),{g:1,f0:900,f1:3600,d:.05,a:.035,q:.45}),
 whooshH:()=>noise(noise(mk(.4),{g:1,f0:380,f1:1900,d:.09,a:.05,q:.4}),{g:.5,f0:1500,f1:4200,d:.06,a:.06,q:.5}),
 swing:()=>ring(noise(mk(.36),{g:1,f0:2300,f1:7200,d:.055,a:.03,q:.3}),{t:.03,g:.16,f:2900,d:.09,r:[1,1.51,2.2]}),
 charge:()=>noise(tone(tone(mk(.5),{g:.5,f0:180,f1:640,d:.18,cv:1.4,sh:'fm',a:.02}),{g:.3,f0:360,f1:1290,d:.16,cv:1.4,a:.02}),{g:.3,f0:900,f1:4200,d:.14,a:.06}),
 hum:()=>noise(tone(mk(.7),{g:.7,f0:92,f1:150,d:.24,cv:1.2,sh:'saw',det:.012,a:.08,dr:1.6}),{g:.35,f0:600,f1:2200,d:.2,a:.1}),
 zap:()=>{const b=mk(.4);crackle(b,{len:.16,n:44,g:1.6,f:4600});tone(b,{g:.6,f0:1900,f1:130,d:.06,sh:'saw',dr:2});return b},
 thunder:()=>{const b=mk(1.5);noise(b,{g:1.4,f0:7000,f1:900,d:.05,q:.4});crackle(b,{len:.35,n:60,g:1.4,f:3200});noise(b,{t:.03,g:1.6,f0:300,f1:60,d:.35,mode:'lp',len:1.4});tone(b,{g:.8,f0:95,f1:34,d:.3});return fold(b,1.6)},
 fire:()=>{const b=mk(.8);noise(b,{g:1.2,f0:260,f1:900,d:.18,a:.05,q:.6});noise(b,{g:.6,f0:2200,f1:900,d:.13,a:.03});crackle(b,{len:.5,n:26,g:.6,f:2600});return b},
 ice:()=>{const b=mk(.9);for(let i=0;i<9;i++)ring(b,{t:i*.022+abs(rn())*.02,g:.4,f:1700+abs(rn())*2600,d:.13,r:[1,1.58,2.3]});noise(b,{g:.6,f0:8000,f1:4000,d:.07,q:.3});return room(b,.5)},
 shatter:()=>{const b=mk(1.1);noise(b,{g:1,f0:7600,f1:2600,d:.07,q:.3});for(let i=0;i<22;i++)ring(b,{t:abs(rn())*.35,g:.35*abs(rn()),f:1900+abs(rn())*4300,d:.07,r:[1,1.7,2.41]});tone(b,{g:.6,f0:180,f1:50,d:.1});return room(b,.35)},
 wind:()=>noise(noise(mk(.8),{g:1,f0:500,f1:2400,d:.2,a:.1,q:.22}),{g:.6,f0:1700,f1:700,d:.22,a:.14,q:.25}),
 grav:()=>noise(tone(tone(mk(.9),{g:.9,f0:300,f1:44,d:.26,cv:.6,sh:'fm',a:.02}),{g:.4,f0:610,f1:90,d:.22,cv:.7,vib:.05,vr:23}),{g:.35,f0:1500,f1:180,d:.2,a:.04}),
 boom:()=>{const b=mk(1.2);noise(b,{g:1.2,f0:3600,f1:300,d:.07,q:.6});noise(b,{g:1.5,f0:420,f1:60,d:.24,mode:'lp',len:1.1});tone(b,{g:1.2,f0:150,f1:33,d:.24,cv:.25});return fold(b,1.8)},
 slam:()=>{const b=mk(1);punch(b,1.5);noise(b,{t:.01,g:1.2,f0:700,f1:80,d:.18,mode:'lp',len:.9});crackle(b,{t:.05,len:.35,n:22,g:.6,f:1500});return fold(b,2)},
 thud:()=>noise(tone(mk(.35),{g:1,f0:125,f1:42,d:.075}),{g:.6,f0:700,f1:200,d:.055}),
 wall:()=>{const b=mk(.9);punch(b,1.3);crackle(b,{t:.03,len:.4,n:30,g:.8,f:1900});noise(b,{g:.9,f0:500,f1:90,d:.16,mode:'lp'});return fold(b,1.8)},
 break:()=>{const b=mk(.9);noise(b,{g:1,f0:3000,f1:500,d:.08});crackle(b,{len:.5,n:46,g:1,f:1700});tone(b,{g:.7,f0:170,f1:55,d:.09});return b},
 hitL:()=>punch(mk(.28),.35),hitM:()=>fold(punch(mk(.4),.9),1.5),
 hitH:()=>{const b=punch(mk(.75),1.6);noise(b,{t:.005,g:.8,f0:260,f1:70,d:.13,mode:'lp'});noise(b,{g:.6,f0:8200,f1:2400,d:.02,q:.4});return fold(b,2.3)},
 cut:()=>ring(noise(noise(mk(.35),{g:1,f0:8200,f1:3200,d:.03,q:.3}),{g:.6,f0:1300,f1:420,d:.05}),{g:.3,f:3400,d:.07,r:[1,1.42,2.1]}),
 cutH:()=>{const b=mk(.7);noise(b,{g:1.2,f0:9500,f1:2200,d:.06,q:.25});ring(b,{g:.5,f:2500,d:.16,r:[1,1.47,2.09,2.9]});tone(b,{g:.9,f0:230,f1:46,d:.1});return fold(b,1.5)},
 guard:()=>noise(tone(ring(mk(.3),{g:.4,f:640,d:.06,r:[1,1.8,2.9]}),{g:.7,f0:260,f1:110,d:.04}),{g:.6,f0:2600,f1:1200,d:.02}),
 gbreak:()=>{const b=mk(.9);ring(b,{g:.6,f:880,d:.16,r:[1,1.53,2.3,3.7]});noise(b,{g:1,f0:6000,f1:1100,d:.08,q:.3});for(let i=0;i<12;i++)ring(b,{t:abs(rn())*.25,g:.25,f:1500+abs(rn())*2600,d:.06,r:[1,1.7]});tone(b,{g:.8,f0:200,f1:50,d:.1});return b},
 parry:()=>{const b=mk(1);ring(b,{g:.8,f:1240,d:.3,r:[1,1.505,2.51,3.98,5.3]});noise(b,{g:.8,f0:9000,f1:5000,d:.012});tone(b,{g:.4,f0:420,f1:180,d:.05});return room(b,.5)},
 dodge:()=>noise(tone(tone(mk(.8),{g:.45,f0:1318,d:.14,a:.005}),{t:.05,g:.45,f0:1976,d:.18,a:.005}),{g:.6,f0:1200,f1:6200,d:.1,a:.04,q:.35}),
 clash:()=>{const b=mk(1.2);ring(b,{g:.8,f:760,d:.3,r:[1,1.47,2.56,4.1,6.2]});punch(b,1.5);noise(b,{g:.8,f0:9000,f1:3000,d:.04,q:.3});return room(fold(b,1.6),.35)},
 over:()=>{const b=mk(1.6);tone(b,{g:.6,f0:110,f1:440,d:.3,cv:1,sh:'saw',det:.01,dr:2,len:1.2});noise(b,{g:.9,f0:300,f1:6000,d:.25,a:.18,q:.3});tone(b,{t:.05,g:1.1,f0:160,f1:36,d:.28});[523,784,1046].forEach((f,i)=>tone(b,{t:.12+i*.05,g:.25,f0:f,d:.35,sh:'saw',det:.008}));return room(fold(b,1.4),.3)},
 ultcharge:()=>{const b=mk(1.3);tone(b,{g:.5,f0:90,f1:920,d:1,cv:1.4,sh:'saw',det:.013,a:.2,len:1.2,dr:1.5});noise(b,{g:.8,f0:300,f1:8000,d:.9,a:.5,q:.25,len:1.2});tone(b,{g:.8,f0:140,f1:40,d:.2});ring(b,{t:.02,g:.35,f:1760,d:.35,r:[1,1.5,2]});return b},
 ult:()=>{const b=mk(1.2);ring(b,{g:.5,f:1046,d:.3,r:[1,1.5,2,3]});noise(b,{g:1,f0:9000,f1:700,d:.16,q:.3});tone(b,{g:1.2,f0:210,f1:32,d:.3,cv:.2});return room(fold(b,1.7),.3)},
 ultboom:()=>{const b=mk(2.6);punch(b,2);noise(b,{g:1.2,f0:5200,f1:240,d:.18,q:.5});noise(b,{t:.02,g:2.2,f0:380,f1:42,d:.65,mode:'lp',len:2.4});tone(b,{g:1.6,f0:130,f1:27,d:.55,cv:.2,len:2.2});crackle(b,{t:.2,len:1.2,n:50,g:.5,f:1300});return room(fold(b,2.2),.25)},
 ko:()=>{const b=mk(2.2);punch(b,2);ring(b,{t:.02,g:.5,f:196,d:.8,r:[1,2.01,2.99,4.2,5.4]});noise(b,{g:1,f0:6000,f1:200,d:.2,q:.4});tone(b,{g:1,f0:110,f1:30,d:.5});return room(fold(b,1.8),.45)},
 bell:()=>{const b=mk(2);ring(b,{g:.8,f:330,d:.6,r:[1,2.0,2.4,3,4.5,5.33]});tone(b,{g:.7,f0:120,f1:55,d:.14});return room(b,.4)},
 count:()=>{const b=mk(.7);tone(b,{g:1.2,f0:140,f1:62,d:.13});noise(b,{g:.6,f0:1500,f1:500,d:.03});return room(b,.5)},
 ui:()=>tone(noise(mk(.1),{g:.3,f0:4200,d:.008}),{g:.5,f0:880,f1:1320,d:.022,cv:.6}),
 ok:()=>noise(tone(tone(mk(.4),{g:.5,f0:660,d:.05,sh:'fm'}),{t:.05,g:.6,f0:1320,d:.08,sh:'fm'}),{g:.7,f0:1200,f1:6500,d:.05,a:.01,q:.4}),
 back:()=>tone(mk(.2),{g:.6,f0:740,f1:360,d:.04,cv:.8,sh:'fm'}),
};
const GAIN={step:.16,land:.4,whoosh:.32,whooshH:.42,swing:.36,jump:.35,jump2:.4,dash:.5,hum:.3,charge:.4,guard:.6,hitL:.62,hitM:.78,hitH:.95,cut:.6,cutH:.85,ui:.3,ok:.45,back:.35,thud:.6,zap:.5,fire:.55,wind:.55,ice:.55};
export class Audio2{
 constructor(){this.vol=.8;this.mus=.55;this.b={};this.last={};this.live=[]}
 async start(){if(this.c){this.c.resume?.();return}const C=window.AudioContext||window.webkitAudioContext;if(!C)return;this.c=new C();this.c.resume?.();const c=this.c;this.m=c.createGain();this.m.gain.value=this.vol;const lim=c.createDynamicsCompressor();lim.threshold.value=-9;lim.ratio.value=6;lim.attack.value=.002;lim.release.value=.14;this.m.connect(lim);lim.connect(c.destination);this.g=c.createGain();this.g.gain.value=this.mus;this.lp=c.createBiquadFilter();this.lp.type='lowpass';this.lp.frequency.value=18000;this.g.connect(this.lp);this.lp.connect(lim);
  for(const n in SFX){const d=norm(SFX[n](),.95);const b=c.createBuffer(1,d.length,SR);b.copyToChannel(d,0);this.b[n]=b;if(performance.now()-(this.y||0)>9){await new Promise(r=>setTimeout(r));this.y=performance.now()}}if(this.want)this.music(this.want)}
 set(v,m){this.vol=v;this.mus=m;if(this.c){this.m.gain.value=v;this.g.gain.value=m}}
 play(n,v=1,pan=0){const c=this.c,b=this.b[n];if(!c||!b||c.state!=='running'||this.vol<=0)return;const t=c.currentTime;if(t-(this.last[n]||-1)<.035)return;this.last[n]=t;this.live=this.live.filter(s=>s.e>t);if(this.live.length>26)return;const s=c.createBufferSource();s.buffer=b;s.playbackRate.value=(n==='ui'||n==='ok'||n==='bell'?1:.93+Math.random()*.14)*(this.slow||1);const g=c.createGain();g.gain.value=v*(GAIN[n]??.8);s.connect(g);if(c.createStereoPanner&&pan){const p=c.createStereoPanner();p.pan.value=pan;g.connect(p);p.connect(this.m)}else g.connect(this.m);s.start();this.live.push({e:t+b.duration})}
 duck(k){if(this.lp&&k!==this.dk){this.dk=k;this.lp.frequency.setTargetAtTime(k?700:18000,this.c.currentTime,.06)}}
 async music(n){this.want=n;const c=this.c;if(!c||this.now===n)return;this.now=n;if(this.ms){const o=this.ms,g=this.mg;g.gain.setTargetAtTime(0,c.currentTime,.25);setTimeout(()=>{try{o.stop()}catch{}},1400);this.ms=null}if(!n)return;try{this.mb??={};this.mb[n]??=await fetch('assets/'+n+'.mp3').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(a=>c.decodeAudioData(a));if(this.now!==n)return;const s=c.createBufferSource();s.buffer=this.mb[n];s.loop=true;const L=LOOPS[n];s.loopStart=L[0];s.loopEnd=L[1];const g=c.createGain();g.gain.value=1;s.connect(g);g.connect(this.g);s.start(0,L[0]);this.ms=s;this.mg=g}catch{this.now=null}}
}
export const LOOPS={battle1:[.1,45.81429],battle2:[.1,43.73636],menu:[.1,40.1]};
