'use strict';
// All sound is made here, no recordings. Struck steel is built from the ringing modes of a plate, blasts from
// layered pressure waves, the sea from filtered noise that swells with the waves. Everything runs through one
// space with its own echo, and far or underwater sounds lose their top end the way real ones do.
// Every sound is worked out from scratch. That is seconds of arithmetic on a phone, so it runs on another thread;
// where that is not allowed it is cut into slivers a frame never notices. now: do a step at once, later: queue a sliver
function synthAll(S,put_,later){const R=Math.random,P=Math.PI*2;const put=(k,sec,f)=>put_(k,1,sec*S|0,([d])=>f(d),1);
  put_('nb',1,4*S|0,([d])=>{let b=0;for(let i=0;i<d.length;i++){const w=Math.random()*2-1;b=(b+.03*w)/1.03;d[i]=w*.25+b*3}},0);
  put_('brown',1,6*S|0,([d])=>{let b=0;for(let i=0;i<d.length;i++){b=b*.998+(Math.random()*2-1)*.045;d[i]=b*2.2}const f=S*.3|0;for(let i=0;i<f;i++){const u=i/f;d[i]=d[i]*u+d[d.length-f+i]*(1-u)}},0);
  // echo of open water with a steel hull nearby
  put_('ir',2,2.6*S|0,D=>D.forEach((d,c)=>later(()=>{let l=0;for(let i=0;i<d.length;i++){const t=i/S,e=Math.exp(-t*2.3)*(t<.012?0:1);l+=(Math.random()*2-1-l)*Math.max(.05,.55*Math.exp(-t*1.6));d[i]=l*e*.8}for(const[t,a]of[[.043,.5],[.071,.35],[.118,.28],[.31,.22],[.52,.13]])d[(t+c*.006)*S|0]+=a})),0);
    // modes: frequencies of a free plate are not in tune with each other, and the high ones die first
    const ring=(d,f0,n,dec,bend=0,t0=0,amp=1)=>{for(let k=0;k<n;k++)later(()=>{const r=k?Math.pow(k+1,1.62)*(.93+R()*.14):1,f=f0*r;if(f>S*.42)return;const a=amp*(k?1/Math.pow(k+1,.72):1)*(.5+R()*.8),D=dec*(1/(1+k*.42))*(.7+R()*.6),w=P*f/S,o=t0*S|0;let ph=R()*P;const lp=Math.exp(-1/(D*S));let e=a;for(let i=o;i<d.length&&e>.0004;i++){const u=(i-o)/S;ph+=w*(1+bend*Math.min(1,u*2.2)+.0012*Math.sin(P*4.7*u+k));d[i]+=Math.sin(ph)*e;e*=lp}})};
    const burst=(d,t0,len,lp0,lp1,amp,pw=2)=>later(()=>{const o=t0*S|0,n=len*S|0;let l=0,l2=0;for(let i=0;i<n&&i+o<d.length;i++){const u=i/n,c=lp0*Math.pow(lp1/lp0,Math.min(1,u*1.4)),a=1-Math.exp(-P*c/S);l+=(R()*2-1-l)*a;l2+=(l-l2)*a;d[i+o]+=l2*amp*Math.pow(1-u,pw)*Math.min(1,i/24)*Math.sqrt(2200/(c+90))}});
    const sweep=(d,t0,len,f0,f1,amp,drv=1)=>later(()=>{const o=t0*S|0,n=len*S|0;let ph=0;for(let i=0;i<n&&i+o<d.length;i++){const u=i/n;ph+=P*(f1+(f0-f1)*Math.exp(-u*6))/S;d[i+o]+=Math.tanh(Math.sin(ph)*drv)*amp*Math.pow(1-u,1.6)*Math.min(1,i/60)}});
    // a plate tearing: hundreds of small cracks that bunch up, each one ringing the sheet a little
    for(let q=0;q<4;q++)put('tear',.9+q*.35,d=>{const T=d.length/S;let t=0;while(t<T*.85){const u=t/T;burst(d,t,.012+R()*.03,5200-R()*2500,900,.35+R()*.5*(1-u));if(R()<.22)ring(d,170+R()*420,7,.10+R()*.16,0,t,.20*(1-u*.6));t+=.006+R()*R()*.075*(1+u*2)}burst(d,0,T*.9,1900,260,.30,1.2)});
    for(let q=0;q<4;q++)put('snap',1.5,d=>{burst(d,0,.05,9000,1500,1.1);sweep(d,0,.16,210,58,.9,1.6);ring(d,68+R()*70,16,.55,-.02,.002,.62);ring(d,410+R()*500,9,.24,0,.004,.22)});
    for(let q=0;q<3;q++)put('clang',2.2,d=>{burst(d,0,.02,8000,2500,.7);ring(d,120+q*46+R()*40,22,1.1,-.006,.001,.8)});
    // groans: stick and slip between plates under load, heard through the hull
    for(let q=0;q<5;q++)put('groan',2.4+R()*1.8,d=>{const T=d.length/S,f=34+R()*44,k1=1+(R()-.45)*.9,m=[[1,1],[2.02,.8],[2.98,.62],[4.1,.42],[5.3,.36],[7.2,.26],[9.4,.16]];let ph=0,jit=0,lp=0;for(let i=0;i<d.length;i++){const u=i/d.length,t=i/S;jit+=(R()-.5)*.02;jit*=.9995;const F=f*(1+(k1-1)*u)*(1+.05*Math.sin(P*(.7+q*.2)*t)+jit*.5);ph+=F/S;const s=(ph%1);const st=(s<.82?s/.82:(1-s)/.18)*2-1;let v=0;for(const[r,a]of m)v+=Math.sin(P*ph*r+Math.sin(P*ph)*1.4)*a;lp+=(st*.8+v*.45+(R()-.5)*.5*Math.max(0,st)-lp)*.10;const env=Math.min(1,u*5)*Math.pow(1-u,1.1)*(.6+.4*Math.sin(P*(1.3+q*.35)*t+q));d[i]=Math.tanh(lp*1.5)*env}ring(d,f*4.2,8,.7,.03,T*.2,.05)});
    for(let q=0;q<3;q++)put('boom',3.6,d=>{burst(d,0,.035,12000,3000,1.5);sweep(d,0,.9,120,24,1.9,2.4);burst(d,.004,.55,2400,140,1.5,1.6);burst(d,.05,3.2,360,46,1.35,2.2);for(let k=0;k<16;k++)burst(d,.25+R()*1.6,.02+R()*.05,3500+R()*3000,700,.16*R())});
    for(let q=0;q<2;q++)put('deep',4.2,d=>{sweep(d,0,1.3,74,17,2.1,2);burst(d,0,1.2,420,60,1.2,1.8);sweep(d,.62,.8,46,20,.8,1.5);burst(d,.5,3.2,900,130,.55,1.4)});
    for(let q=0;q<2;q++)put('gun',2.6,d=>{burst(d,0,.02,14000,5000,1.7);sweep(d,0,.34,170,36,1.7,2.6);burst(d,.003,.32,3400,190,1.4,1.8);burst(d,.04,2.3,520,60,.7,2.4)});
    for(let q=0;q<3;q++)put('splash',2.2,d=>{burst(d,0,1.1,1500,280,1.0,1.4);burst(d,.12,1.9,3800,900,.55,1.8);for(let k=0;k<26;k++){const t=.15+R()*1.5,f=380+R()*900;sweep(d,t,.03+R()*.04,f*1.5,f*.8,.10)}});
    put('crush',2.6,d=>{sweep(d,0,.30,260,30,2,2.4);ring(d,54,14,.5,-.15,.0,1.0);burst(d,0,.7,3000,170,1.3,1.6);for(let k=0;k<30;k++)burst(d,.1+R()*1.3,.02+R()*.03,5200,900,.35*R())});
    for(let q=0;q<2;q++)put('wood',1.1,d=>{for(let k=0;k<9;k++){const t=k?R()*.5:0;burst(d,t,.012+R()*.02,5200,1100,(k?.4:1)*R()+.2);ring(d,210+R()*380,5,.035,0,t,.4*R())}});
    for(let q=0;q<2;q++)put('ice',1.4,d=>{burst(d,0,.05,9500,2400,1);ring(d,820+R()*600,14,.16,-.18,0,.5);for(let k=0;k<18;k++)burst(d,.04+R()*.8,.01,9000,3000,.3*R())});
    put('steam',2.4,d=>{burst(d,0,2.3,9000,5200,1,1.3)});put('scrape',2.2,d=>{const T=d.length/S;for(let t=0;t<T*.9;t+=.004+R()*.02)burst(d,t,.02,1400,220,.4*Math.sin(Math.PI*t/T));ring(d,88,9,1.2,.05,.1,.15)});
    put('horn',3.4,d=>{const T=d.length/S;for(const[f,a]of[[86,1],[86.7,.8],[129,.62],[172.6,.34]]){let p=R()*P;for(let i=0;i<d.length;i++){const t=i/S,e=Math.min(1,t*5)*Math.min(1,(T-t)*3.2);p+=P*f*(1-.03*Math.exp(-t*9))/S;d[i]+=Math.tanh((Math.sin(p)+.5*Math.sin(2*p+.4)+.3*Math.sin(3*p))*1.7)*a*e*(.94+.06*Math.sin(P*5.1*t))}}let l=0;for(let i=0;i<d.length;i++){l+=(d[i]+(R()-.5)*.35-l)*.16;d[i]=l}});
}
const tidy=(d,S)=>{let m=1e-6;for(let i=0;i<d.length;i++){const v=Math.abs(d[i]);if(v>m)m=v}const f0=S*.02|0;for(let i=0;i<d.length;i++){d[i]*=.92/m;if(d.length-i<f0)d[i]*=(d.length-i)/f0}};
class Sound{
  constructor(){this.on=false;this.last={};this.vol=.8;this.off=false;this.b={};this.live=0}
  start(){if(this.x){if(this.x.state==='suspended')this.x.resume?.();return}try{const x=this.x=new(window.AudioContext||webkitAudioContext)();this.out=x.createGain();this.out.gain.value=this.off?0:this.vol;
      this.bus=x.createGain();this.mf=x.createBiquadFilter();this.mf.type='lowpass';this.mf.frequency.value=20000;this.mf.Q.value=.4;const c=x.createDynamicsCompressor();c.threshold.value=-16;c.ratio.value=5;c.attack.value=.004;c.release.value=.28;this.bus.connect(this.mf);this.mf.connect(c);c.connect(this.out);this.out.connect(x.destination);
      this.sr=x.sampleRate;
      this.rv=x.createConvolver();const rg=x.createGain();rg.gain.value=.34;this.rv.connect(rg);rg.connect(this.bus);
      this.on=true;this.bake()}catch(e){console.warn('no sound',e)}}
  beds(){const x=this.x;
      const loop=(b,f,t,q=.7)=>{const s=x.createBufferSource();s.buffer=b;s.loop=true;const F=x.createBiquadFilter();F.type=t;F.frequency.value=f;F.Q.value=q;const g=x.createGain();g.gain.value=0;s.connect(F);F.connect(g);g.connect(this.bus);s.start(0,Math.random()*3);return{F,g,s}};
      this.sea=loop(this.brown,520,'lowpass',.3);this.wash=loop(this.nb,1500,'bandpass',.5);this.wind=loop(this.nb,520,'bandpass',2.2);this.howl=loop(this.nb,940,'bandpass',9);this.flood=loop(this.nb,700,'bandpass',.45);this.gush=loop(this.brown,260,'lowpass',.5);this.fire=loop(this.brown,900,'bandpass',.35);this.crk=loop(this.nb,3400,'highpass',.6);this.under=loop(this.brown,150,'lowpass',.6);
      // engine: slow piston thump over a low hum
      this.eng=loop(this.brown,85,'lowpass',2.5);this.thb=x.createOscillator();this.thb.type='sine';this.thb.frequency.value=1.2;const tg=x.createGain();tg.gain.value=0;this.thb.connect(tg);tg.connect(this.eng.g.gain);this.thb.start();this.tg=tg;}
  got(k,D){const x=this.x,b=x.createBuffer(D.length,D[0].length,this.sr);D.forEach((d,c)=>b.copyToChannel(d,c));if(k==='nb')this.nb=b;else if(k==='brown'){this.brown=b;this.beds()}else if(k==='ir')this.rv.buffer=b;else(this.b[k]=this.b[k]||[]).push(b)}
  bake(){const S=this.sr;let w=null,n=0;const slow=()=>{const q=[];synthAll(S,(k,c,len,f,t)=>{let D;q.push(()=>{D=[...Array(c)].map(()=>new Float32Array(len))},()=>f(D),t?()=>tidy(D[0],S):()=>{},()=>this.got(k,D))},f=>q.splice(0,0,{f}));
      // slivers queued while a sound is being laid out run before that sound is finished
      const run=()=>{const t=performance.now();while(q.length&&performance.now()-t<2.5){const f=q.shift();(f.f||f)()}if(q.length)setTimeout(run,30)};setTimeout(run,60)};
    try{const src='const tidy='+tidy+';('+(()=>{onmessage=e=>{const S=e.data;SYN(S,(k,c,len,f,t)=>{const D=[...Array(c)].map(()=>new Float32Array(len));f(D);if(t)tidy(D[0],S);postMessage([k,D],D.map(d=>d.buffer))},f=>f())}}).toString().replace('SYN','('+synthAll+')')+')()';const u=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));w=new Worker(u);const quit=()=>{if(w){w.terminate();w=null;if(!n)slow()}};w.onerror=e=>{e.preventDefault?.();quit()};w.onmessage=e=>{n++;this.got(...e.data)};setTimeout(()=>{if(!n)quit()},9000);w.postMessage(S)}catch(e){w=null;slow()}}
  level(v){this.vol=v;if(this.out)this.out.gain.setTargetAtTime(this.off?0:v,this.x.currentTime,.03)}
  set(o,v,f){if(!this.on||!o)return;const t=this.x.currentTime;o.g.gain.setTargetAtTime(v,t,.25);if(f)o.F.frequency.setTargetAtTime(f,t,.3)}
  // what the listener hears of the world: sea state, wind, flooding, fire, engines, and whether they are under water
  world(w){if(!this.on)return;const t=this.x.currentTime,q=this.x.currentTime*1,sw=.5+.5*Math.sin(t*.63)*Math.sin(t*.21+1);const u=w.under;this.mf.frequency.setTargetAtTime(u?520:19000,t,.12);
    this.set(this.sea,(.10+w.storm*.62)*(.65+.5*sw)*(u?.5:1),380+w.storm*700+sw*160);this.set(this.wash,u?0:(.010+w.storm*.085)*(.25+1.1*sw*sw),1100+sw*1100);this.set(this.wind,u?0:Math.min(.30,w.wind*.0052)*(.7+.5*Math.sin(t*.37+2)*sw),330+w.wind*13+sw*90);this.set(this.howl,u?0:Math.max(0,w.wind-14)*.0042*(.4+sw),620+w.wind*11+sw*170);
    this.set(this.flood,Math.min(.34,w.flood*.010)*(.8+.3*Math.random()),620+Math.min(700,w.flood*9));this.set(this.gush,Math.min(.75,w.flood*.018),200+Math.min(260,w.flood*4));this.set(this.fire,Math.min(.5,w.burn*.0040),700);this.set(this.crk,Math.min(.05,w.burn*.0005)*(Math.random()<.35?2.2:.35),3200);this.set(this.under,u?.55:0,130);
    const e=Math.abs(w.eng);this.set(this.eng,e*.42,70+e*50);if(!this.tg)return;this.tg.gain.setTargetAtTime(e*.30,t,.4);this.thb.frequency.setTargetAtTime(.8+e*1.7,t,.8)}
  gate(k,ms){const n=performance.now();if(n-(this.last[k]||0)<ms)return false;this.last[k]=n;return true}
  // play a one-shot: v loudness, r pitch, pan, far 0..1 dulls and delays it
  shot(k,v,r=1,pan=0,far=0){const l=this.b[k];if(!this.on||!l||!(v>.004)||this.live>18)return;const x=this.x,s=x.createBufferSource();s.buffer=l[Math.random()*l.length|0];s.playbackRate.value=r*(.93+Math.random()*.14);const g=x.createGain();g.gain.value=v;const F=x.createBiquadFilter();F.type='lowpass';F.frequency.value=Math.max(260,17000*Math.pow(1-Math.min(.98,far),2.2));s.connect(F);F.connect(g);const p=x.createStereoPanner?.();let o=g;if(p){p.pan.value=pan;g.connect(p);o=p}o.connect(this.bus);const w=x.createGain();w.gain.value=.35+far*.9;o.connect(w);w.connect(this.rv);this.live++;s.onended=()=>{this.live--;o.disconnect();w.disconnect()};s.start(x.currentTime+far*.35)}
  noise(v,d,f0,f1,type='lowpass',q=1,pan=0){if(!this.on||!this.nb||!(v>.002))return;const x=this.x,s=x.createBufferSource();s.buffer=this.nb;const F=x.createBiquadFilter();F.type=type;F.Q.value=q;const g=x.createGain(),t=x.currentTime;F.frequency.setValueAtTime(f0,t);F.frequency.exponentialRampToValueAtTime(f1,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0008,t+d);s.connect(F);F.connect(g);const p=x.createStereoPanner?.();if(p){p.pan.value=pan;g.connect(p);p.connect(this.bus)}else g.connect(this.bus);s.start(t,Math.random()*2);s.stop(t+d+.05)}
  tone(v,d,f0,f1,type='sine',a=.005){if(!this.on||!(v>.002))return;const x=this.x,o=x.createOscillator(),g=x.createGain(),t=x.currentTime;o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+d);g.gain.setValueAtTime(.0008,t);g.gain.exponentialRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(.0008,t+d);o.connect(g);g.connect(this.bus);o.start(t);o.stop(t+d+.05)}
  play(t,mag,pan,near){if(!this.on)return;const v=near,far=1-near,r=Math.random;
    if(t===0)this.shot('boom',1.1*Math.min(1.4,.55+mag*.06)*v,Math.max(.55,1.25-mag*.035),pan,far*.8);
    else if(t===8){this.shot('deep',1.2*v,Math.max(.6,1.2-mag*.03),pan,far*.6);this.shot('splash',.7*v,.8,pan,far)}
    else if(t===3)this.shot('splash',.6*v,.7,pan,far);
    else if(t===1){const k=Math.min(1,.22+mag*.055);if(mag<2){if(this.gate('wood',55))this.shot('wood',.5*v*k*2,1,pan,far)}else{if(this.gate('snap',70))this.shot('snap',.55*v*k,1.25-Math.min(.6,mag*.03),pan,far);if(this.gate('tear',420))this.shot('tear',.5*v*k,.9+r()*.3,pan,far)}}
    else if(t===6&&this.gate('groan',900+r()*900))this.shot('groan',.55*v,.7+r()*.7,pan,far*.6);
    else if(t===5&&this.gate('imp',140))this.shot('crush',.9*v,.85+r()*.3,pan,far);
    else if(t===2&&this.gate('floor',420))this.shot('scrape',.55*v,.6+r()*.5,pan,far);
    else if(t===7&&this.gate('steam',500))this.shot('steam',.35*v,1,pan,far);
    else if(t===9){this.shot('clang',.6*v,.8+r()*.5,pan,far)}
    else if(t===10&&this.gate('rivet',140))this.shot('snap',.16*v,2.2,pan,far);
    else if(t===4&&this.gate('ice',80))this.shot('ice',.45*v,.8+r()*.4,pan,far)}
  gun(c){this.shot('gun',Math.min(1.2,.25+c/330),Math.max(.45,1.5-c/380))}
  // a shell outruns the sound of its own gun: first the tearing air, then the hit, then the thump of the gun that fired it
  incoming(c,rail){if(!this.on)return;const k=Math.min(1,.25+c/500);if(!rail)this.noise(.34*k,.36,rail?6000:3200-c*3,520,'bandpass',1.6);else this.noise(.5,.16,9000,2600,'bandpass',.8);if(!rail)setTimeout(()=>this.shot('gun',Math.min(.75,.12+c/520),Math.max(.42,1.3-c/420),0,.72),1050+Math.random()*250)}
  fall(){if(!this.on)return;this.tone(.10,1.25,1450,620,'triangle',.5);this.noise(.10,1.3,1900,800,'bandpass',5)}
  rocket(){this.noise(.55,2.6,900,2600,'bandpass',.6);this.noise(.4,2.4,300,160,'lowpass',.7)}
  ping(){if(this.gate('ping',50))this.shot('clang',.45,2.1+Math.random())}
  horn(){this.shot('horn',.55,1)}
}
