'use strict';
// Weapons. Shells use the Krupp armour formula: thickness^0.7 = sqrt(mass) * speed / (C * calibre^0.75), kg, m/s, decimetres.
// kind: shell, rail, torp, mine, charge, bomb, missile. cal mm, m kg, v m/s, w kg of explosive, ap 0..1 nose hardness, fuse s after impact, n rounds per shot
const ARMS=[
 {id:'mg',n:'Autocannon',k:'shell',cal:40,m:.9,v:880,w:.07,ap:.3,fuse:0,c:9,gap:5,hz:.13},
 {id:'g127',n:'Deck gun',k:'shell',cal:127,m:25,v:790,w:3.3,ap:.25,fuse:.004,c:1},
 {id:'he',n:'15-inch HE',k:'shell',cal:381,m:870,v:740,w:102,ap:.1,fuse:0,c:1},
 {id:'ap',n:'15-inch AP',k:'shell',cal:381,m:879,v:740,w:22,ap:1,fuse:.022,c:1},
 {id:'sal',n:'Broadside',k:'shell',cal:406,m:1200,v:760,w:20,ap:1,fuse:.022,c:4,gap:9,sp:.03,hz:10},
 {id:'rail',n:'Railgun',k:'rail',cal:60,m:12,v:2600,w:0,ap:1,fuse:0,c:1,hz:6},
 {id:'torp',n:'Torpedo',k:'torp',cal:533,m:1500,v:24,w:300,ap:0,fuse:0,c:1},
 {id:'mine',n:'Keel mine',k:'mine',cal:900,m:700,v:0,w:430,ap:0,fuse:0,c:1},
 {id:'dc',n:'Depth charge',k:'charge',cal:450,m:190,v:4.5,w:135,ap:0,fuse:0,c:1},
 {id:'bomb',n:'Air bomb',k:'bomb',cal:460,m:500,v:0,w:240,ap:.45,fuse:.03,c:1},
 {id:'mis',n:'Missile',k:'missile',cal:350,m:700,v:290,w:220,ap:.3,fuse:.035,c:1},
 {id:'skip',n:'Skip bomb',k:'skip',cal:900,m:580,v:165,w:420,ap:0,fuse:0,c:1},
 {id:'shot',n:'Round shot',k:'shell',cal:160,m:14.5,v:430,w:0,ap:.2,fuse:0,c:14,gap:4,sw:17,wd:150,hz:1.1},
 {id:'horn',n:'Drifting mine',k:'mine',cal:900,m:850,v:0,w:320,ap:0,fuse:0,c:1,trip:2,drift:1,hz:1.5},
 {id:'inc',n:'Fire bombs',k:'bomb',cal:200,m:45,v:0,w:1,ap:.05,fuse:0,c:14,sx:6.5,gp:.07,inc:1,hz:3},
 {id:'nuke',n:'Nuke',k:'bomb',cal:700,m:1000,v:0,w:1000000,ap:0,fuse:0,c:1}];
const NEEDS={own:{horn:'Tap the sea. An old horned mine comes in on the swell, and goes off when a horn touches steel.',inc:'Tap the ship. A string of small bombs that hardly blow up at all. They burn, at 1,000 °C, where they land.'},hint:{shell:'Tap for one shot. Hold to keep firing, and drag to walk the shots along her.',rail:'Tap for one shot, hold to keep firing. It goes through nearly everything.',torp:'Tap her side below the waterline: it runs in from your side and hits there. Tap open water and it runs along.',mine:'Tap under the keel. It goes off when a ship is close.',charge:'Tap the depth where it should go off.',skip:'Tap her side. It comes in low from your side, bounces off the sea, hits her, sinks against the plating and goes off nine meters down.',bomb:'Tap the ship. It falls from above.',missile:'Tap what it should hit.'}};
// Krupp's armour formula, fitted to the published figures for the British 15-inch gun (687 mm at the muzzle, 422 at 9,100 m, 353 at 13,700 m).
// mm of plate a shell can just get through; cs is the cosine of the angle off square
const PLATE_C=2130,punch=(a,v,cs,C)=>100*Math.pow(Math.sqrt(a.m)*v*Math.pow(Math.max(cs,.02),.7)*(.62+.38*(a.ap||0))/(C*Math.pow(a.cal/100,.75)),1.43),limitV=(a,mm,cs,C)=>Math.pow(mm/100,.7)*C*Math.pow(a.cal/100,.75)/(Math.sqrt(a.m)*Math.pow(Math.max(cs,.02),.7)*(.62+.38*(a.ap||0)));
const blastR=w=>w>0?1.28*Math.cbrt(w):0;
const TOUGH={1:1900,2:1900,3:1900,4:1500,5:620,7:420,9:2300}; // Krupp constant by plate kind; armour plate overrides
class Arms{
  constructor(g){this.g=g;this.fires=[];this.p=[];this.q=[];this.mines=[];this.later=[]}
  clear(){this.p=[];this.q=[];this.mines=[];this.later=[];this.fires=[]}
  // fire weapon a from (x,y) toward (tx,ty)
  fire(a,x,y,tx,ty){const g=this.g,S=g.S,M=S.M;const d=Math.hypot(tx-x,ty-y)||1,ux=(tx-x)/d,uy=(ty-y)/d;
    if((a.k==='shell'||a.k==='rail')&&a.side){for(let i=0;i<(a.c||1);i++){const w=i*(a.gap||0)/60,q=(a.c||1)>1?Math.min(9,2+a.cal*.012):0;this.p.push({a,x:x+(i?(Math.random()-.5)*2*(a.sw||q):0),y:y+(i?(Math.random()-.5)*q:0),vx:0,vy:0,t:0,side:.34+w,sh:1})}g.snd.incoming(a.cal,a.k==='rail');if(g.flash)g.flash(a)}
    else if(a.k==='shell'||a.k==='rail'){for(let i=0;i<(a.c||1);i++)this.q.push({t:i*(a.gap||0)/60,a,x,y,ux,uy,s:i?(a.sp??.018):0});g.snd.gun(a.cal)}
    else if(a.k==='missile'&&a.side){this.p.push({a,x,y,vx:0,vy:0,t:0,side:1.15,sh:1});g.snd.rocket()}
    else if(a.k==='torp'&&a.mag){let k=0;for(let c=0;c<M.cnt(3);c++)if(S.cst[c]===1&&S.csrc[c]<0&&(!a.side||Math.abs(S.ccx[c]-x)<9)&&S.ccy[c]<k)k=S.ccy[c];k-=2.6;if(a.side)this.p.push({a,x,y:k,vx:0,vy:0,t:0,side:1.5});else this.p.push({a,x,y:k,vx:Math.sign(ux||1)*a.v,vy:0,t:0,run:k,mg:1})}
    else if(a.k==='torp'&&a.side)this.p.push({a,x,y,vx:0,vy:0,t:0,side:1.5});
    else if(a.k==='torp')this.p.push({a,x,y,vx:Math.sign(ux||1)*a.v,vy:0,t:0});
    else if(a.k==='mine')this.mines.push({a,x,y,t:0,ph:Math.random()*6});
    else if(a.k==='charge')this.p.push({a,x,y:M.etaAt(x)+1,vx:0,vy:-a.v,t:0,dep:ty});
    else if(a.k==='skip'){g.snd.shot&&g.snd.shot('deep',.5,2);this.p.push({a,x:tx,y:M.etaAt(tx),vx:0,vy:0,t:0,n:0})}
    else if(a.k==='bomb'){if(a.w<3e4)g.snd.fall();const h=Math.max(ty+260,g.top()+40);this.p.push({a,x:tx-(a.w>3e4?0:(h-ty)*.16),y:h,vx:a.w>3e4?0:32,vy:a.w>3e4?-90:-200,t:0})} // from 3,000 m a 500 kg bomb arrives at about 230 m/s
   
    else if(a.k==='missile'){g.snd.rocket();const s=ux>=0?1:-1;this.p.push({a,x,y,vx:s*a.v,vy:0,t:0,tx,ty})}}
  step(dt){const g=this.g,S=g.S,M=S.M;if(this.fires.length)this.burn(dt);if(this.later.length){const L=this.later;this.later=[];for(const l of L)(l.t-=dt)<=0?l.f():this.later.push(l)}
    for(const q of this.q){q.t-=dt;if(q.t<=0){q.k=1;const s=(Math.random()-.5)*2*q.s,c=Math.cos(s),n=Math.sin(s);this.p.push({a:q.a,x:q.x,y:q.y,vx:(q.ux*c-q.uy*n)*q.a.v,vy:(q.ux*n+q.uy*c)*q.a.v,t:0,sk:-1,own:q.own})}}this.q=this.q.filter(q=>!q.k);
    for(const m of this.mines){m.t+=dt;if(m.a.drift){if(!(m.q=(m.q||0)-1>0?m.q-1:0)){m.q=30;const k=M.nearest(m.x,m.y,420);m.d=k>=0?Math.sign(S.nx[k]-m.x):Math.sign(S.P[4])}m.x+=((m.d||0)*1.15+S.P[4]*.03+(S.P[19]||0))*dt;m.y=M.etaAt(m.x)-.9}const n=M.nearest(m.x,m.y,m.a.drift?Math.max(m.a.trip||2,(g.L?g.L():100)*.012+.6):m.a.trip||blastR(m.a.w)*.95);if(n>=0&&m.t>.5){this.boom(m.a,m.x,m.y);m.k=1}if(m.y>M.etaAt(m.x)-.8)m.y=M.etaAt(m.x)-.8}this.mines=this.mines.filter(m=>!m.k);
    for(const p of this.p){p.t+=dt;const a=p.a,uw=p.y<M.etaAt(p.x);
      if(!p.sh&&(a.k==='shell'||a.k==='rail'||a.k==='bomb'||a.k==='missile')){
        if(a.k==='missile'&&p.t<30){const D=Math.abs(p.tx-p.x),d=Math.hypot(p.tx-p.x,p.ty-p.y),sea=M.etaAt(p.x)+5;if(D>130&&M.floorAt(p.x)<0){ // skims a few metres over the waves, then goes for the hull
          p.vx+=(Math.sign(p.tx-p.x)*a.v-p.vx)*Math.min(1,dt*2);p.vy=(sea-p.y)*2.2;for(let i=0;i<2;i++)M.jemit(p.x-p.vx*dt*Math.random(),p.y,p.vx*.02,0,1.2,.7,2);M.jemit(p.x,p.y,p.vx*.1,p.vy*.1,.12,.9,3);this.fly(p,dt,false);continue}const w=Math.min(1,dt*(d<220?6:1.6));const sp=a.v;p.vx+=((p.tx-p.x)/d*sp-p.vx)*w;p.vy+=((p.ty-p.y)/d*sp-p.vy)*w;for(let i=0;i<2;i++)M.jemit(p.x-p.vx*dt*Math.random(),p.y,p.vx*.02,0,1.2,.7,2);M.jemit(p.x,p.y,p.vx*.1,p.vy*.1,.12,.9,3)}
        else p.vy-=9.81*dt;if(a.frag&&(p.t>1.2||uw)){p.k=1;continue}
        if(p.det!==undefined&&(p.det-=dt)<=0){this.boom(a,p.x,p.y,1);p.k=1;continue}
        this.fly(p,dt,uw)}
      else if(p.sh){if(a.k==='missile'&&p.sh===1&&Math.random()<.9){const q=p.side/1.15,o=q*q;M.jemit(p.x-o*76,p.y-o*29+Math.sin(q*3.1)*9,-3,.4,2.2,.5+o*2.2,2)}if((p.side-=dt)<=0){p.k=1;p.sh===2?this.boom(a,p.x,p.y,p.run>2.5):this.broad(p)}}
      else if(p.side){const q=p.side/1.5,X=p.x-q*16,Y=Math.min(p.y-Math.pow(q,1.4)*20,M.etaAt(p.x)-1.5);if((p.side-=dt)<=0){if(!(g.net&&g.net(p)))this.boom(a,p.x,p.y);p.k=1}else for(let i=0;i<3;i++)M.jemit(X+(Math.random()-.5)*(1+q*3),Y+(Math.random()-.5)*(1+q*3),0,.6,1.1,.25+q*.7,0)}
      else if(a.k==='torp'){if(!uw&&p.y>M.etaAt(p.x)+.5){p.vy-=9.81*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.air=1;continue}if(p.air){p.air=0;p.vy=0;p.vx=Math.sign(p.vx)*a.v;p.run=-5;M.osplash(p.x,3,4);for(let i=0;i<14;i++)M.jemit(p.x+(Math.random()-.5)*3,M.etaAt(p.x)+.5,(Math.random()-.5)*6,5+Math.random()*7,1.5,.6,1)}if(p.run)p.y+=(p.run-p.y)*dt*.8;p.x+=p.vx*dt;p.y+=(Math.min(-1.2,a.dp&&!p.mg?-a.dp:p.y)-p.y)*(a.dp?Math.min(1,dt):.1);if(Math.random()<.7)M.jemit(p.x-Math.sign(p.vx)*3,p.y,-Math.sign(p.vx)*2,.3,2.5,.35,0);if(p.mg?M.nearest(p.x,p.y+3,3.4)>=0&&(p.un=(p.un||0)+Math.abs(p.vx)*dt)>22:M.nearest(p.x+Math.sign(p.vx)*3,p.y,2.4)>=0){this.boom(a,p.x+Math.sign(p.vx)*2,p.y);p.k=1}if(p.t>60||p.y<M.floorAt(p.x))p.k=1}
      else if(a.k==='skip')this.skim(p,dt);
      else if(a.k==='charge'){p.y+=p.vy*dt;if(Math.random()<.3)M.jemit(p.x,p.y,0,.5,2,.2,0);if(p.y<=p.dep||p.y<M.floorAt(p.x)+1||M.nearest(p.x,p.y,1.4)>=0){this.boom(a,p.x,p.y);p.k=1}}
      if(p.t>25&&a.k!=='torp')p.k=1}
    this.p=this.p.filter(p=>!p.k)}
  keel(x){const S=this.g.S;let lo=0;for(let i=0;i<S.M.cnt(0);i++)if(Math.abs(S.nx[i]-x)<12&&!S.ngone[i])lo=Math.min(lo,S.ny[i]);return 1.5-lo}
  // where a skip bomb is as you see it: big and near, then smaller with every bounce, until it meets her side
  hop(p){const q=Math.min(1,p.t/1.75),o=(1-q)*(1-q),B=[0,.34,.61,.82,1],k=q<B[1]?0:q<B[2]?1:q<B[3]?2:3,u=(q-B[k])/(B[k+1]-B[k]),h=[17,11,7,4][k];return{q,k,o,X:p.x-o*78,Y:this.g.S.M.etaAt(p.x)+.5+(k?4*u*(1-u):1-u*u)*h*(1+o*1.6),s:1+o*3.4}}
  // a round bomb spun backward. Shallow and fast enough, it bounces off the water; when it meets a hull the spin holds it against her side all the way down
  skim(p,dt){const g=this.g,S=g.S,M=S.M,a=p.a;if(!p.dn){const w=this.hop(p);if(w.k>p.n){p.n=w.k;const e=M.etaAt(p.x);g.snd.shot('splash',.9,.9+.15*w.k);for(let i=0;i<40;i++)M.jemit(w.X+(Math.random()-.5)*3*w.s,e+.4,8*w.s*Math.random()+(Math.random()-.5)*6,(6+Math.random()*13)*(.6+.4*w.s),1.7,(.4+Math.random()*.8)*w.s*.7,1)}
      if(w.q>=1){const e=M.etaAt(p.x);let c=-1,bd=7,lo=0;for(let k=0;k<M.cnt(3);k++)if(S.cst[k]===1&&S.csrc[k]<0){const dx=Math.abs(S.ccx[k]-p.x);if(dx<5)lo=Math.min(lo,S.ccy[k]-e);const d=Math.hypot(dx,S.ccy[k]-e);if(d<bd){bd=d;c=k}}p.dn=1;p.y=e+.6;p.vy=-1.2;p.dp=e-Math.max(3.5,Math.min(9.5,-lo*.86));if(c>=0){g.snd.shot('clang',1,.55);M.batter(p.x,e+1,1.2,.08);if(g.net&&g.net(p)){p.k=1;return}g.note('It has hit her side and is rolling down it',1)}else p.dp=e-9;M.osplash(p.x,3,2)}return}
    p.vy+=(-4.8-p.vy)*dt*2;p.y+=p.vy*dt;if(Math.random()<.6)M.jemit(p.x+(Math.random()-.5),p.y,0,1,2,.35,0);if(p.y<p.dp||p.y<M.floorAt(p.x)+1){this.boom(a,p.x,p.y);p.k=1}}
  // a shell from your own side of the sea, square on to her. It meets the plating where you tapped, and what is behind it only if it gets through
  broad(p){const g=this.g,S=g.S,M=S.M,a=p.a,x=p.x,y=p.y,e=M.etaAt(x);let c=-1,bd=9;for(let k=0;k<M.cnt(3);k++)if(S.cst[k]===1&&S.csrc[k]<0){const d=Math.hypot(S.ccx[k]-x,S.ccy[k]-y);if(d<bd){bd=d;c=k}}
    const s=c>=0?g.shipOf(c):null;if(!s||y<e-3){for(let i=0;i<30+a.cal*.1;i++)M.jemit(x+(Math.random()-.5)*3,e+1,(Math.random()-.5)*7,(10+a.cal*.06)*(.3+Math.random()),2+Math.random()*2,.4+Math.random()*a.cal*.003,1);a.wd?M.osplash(x,1.2,.25):M.osplash(x,2+a.cal*.012,3+a.cal*.02);if(a.w>8)this.boom(a,x,Math.min(y,e-3));return}
    const p_=s.plan,wood=p_.style==='wood',up=S.ccy[c]>e+p_.L*.045,belt=S.bt[c]>0?S.bt[c]:0,th=belt||(wood?180:up?8:p_.L>150?22:12),ang=4+Math.random()*24,v=a.v*(a.k==='rail'?1:.78),cs=Math.cos(ang/57.3),cap=punch(a,v,cs,wood?(a.wd||420):th>=75?PLATE_C:1900),near=cap/th,r=a.cal/1000;g.hitAt(x,y);
    for(let i=0;i<Math.min(46,8+a.cal*.07);i++){const q=Math.random()*6.28,w=8+Math.random()*30*Math.min(1,a.cal/200);M.jemit(x,y,Math.cos(q)*w,Math.sin(q)*w+4,.18+Math.random()*.5,.10+Math.random()*.10,wood?6:4)}
    if(th>=75&&a.cal>=100&&!wood&&g.close)g.close(a,v,ang,th,near);
    if((a.ap||0)<.35&&a.w>0&&a.fuse===0&&(th>a.cal*.12&&th>=20)){g.note(g.wooden&&g.wooden()?'Burst against her timbers':`Burst on the face of ${Math.round(th)} mm plate`,1);if(near<1.4){this.boom(a,x,y);return}}
    if(near<1){M.batter(x,y,r*2.4,.04+.25*near*near);g.snd.ping();g.note(near>.8?`Stuck in ${Math.round(th)} mm of armor`:`Stopped by ${Math.round(th)} mm of armor`,1);return}
    const u=Math.sqrt(Math.max(.02,1-Math.pow(1/near,1.4)));M.puncture(x,y,r*(a.ap>.5?.62:.8));g.parts.shot(x,y,a.cal,th);if(th>=75)g.note(`Through ${Math.round(th)} mm, still doing ${Math.round(v*u)} m/s`,0);g.crew.blast(x,y,1.5+r*3);
    if(a.k==='rail'){M.warm(x,y,3,600,.5);M.puncture(x+1,y-.6,.35);g.parts.shot(x,y,260,th);for(let i=0;i<18;i++)M.jemit(x,y,(Math.random()-.5)*30,(Math.random()-.4)*24,.5,.18,4);g.note('In one side and out of the other',1);return}
    if(!(a.w>0)){if(wood&&a.cal>100){M.batter(x,y,.7,.20);g.crew.blast(x,y,1.2);for(let i=0;i<12;i++)M.jemit(x,y,(Math.random()-.5)*20,(Math.random()-.2)*16,1.2,.3,6)}return}const run=(a.fuse||.0015)*v*u;if(run>p_.beam*1.05){g.note('Clean through both sides before the fuse ran out',1);const q=y-1.2;setTimeout(()=>{for(let i=0;i<26;i++)M.jemit(x+(Math.random()-.5)*2,M.etaAt(x)+1,(Math.random()-.5)*8,12+Math.random()*14,2,.7,1)},300);return}
    if(a.w<1.5){M.batter(x,y,1,.12);return}
    this.p.push({a,x,y,vx:0,vy:0,t:0,side:Math.max(.02,a.fuse||0),sh:2,run})}
  fly(p,dt,uw){const g=this.g,S=g.S,M=S.M,a=p.a;let left=dt,hits=0;
    while(left>1e-6&&hits++<9&&!p.k){let v=Math.hypot(p.vx,p.vy);if(v<(a.frag?40:18)){p.k=1;break}
      if(p.y<M.etaAt(p.x)){const k=Math.exp(-v*left/(a.cal*.11+2));p.vx*=k;p.vy*=k;if(!p.wet){p.wet=1;if(a.w>0&&p.det===undefined&&!a.frag)p.det=a.w>3e4?0:a.fuse===0?.012:a.k==='bomb'||a.k==='missile'?.06:undefined;if(p.det===undefined)delete p.det;a.wd?M.osplash(p.x,1.2,.25):M.osplash(p.x,2+a.cal*.012,3+a.cal*.02);for(let i=0;i<14+a.cal*.06;i++)M.jemit(p.x+(Math.random()-.5)*2,p.y+1,(Math.random()-.5)*6,(8+a.cal*.05)*(.3+Math.random()),1.5+Math.random(),.3+Math.random()*a.cal*.003,1)}else M.jemit(p.x,p.y,0,.5,1.6,.3,0)}
      const x1=p.x+p.vx*left,y1=p.y+p.vy*left,e=M.ray(p.x,p.y,x1,y1,p.sk);p.tr=[p.x,p.y];
      if(e<0){if(y1<M.floorAt(x1)){this.boom(a,x1,y1);p.k=1}p.x=x1;p.y=y1;break}
      const[ht,nx,ny,cs,th,kd]=S.hit;if(p.own&&S.ea[e]>=p.own.n0&&S.ea[e]<p.own.n1&&p.t<.35){p.x+=p.vx*left*ht;p.y+=p.vy*left*ht;left*=1-ht;p.sk=e;continue}p.x+=p.vx*left*ht;p.y+=p.vy*left*ht;left*=1-ht;p.sk=e;
      const cal=a.cal,C=kd===5?a.wd||620:th>=75?PLATE_C:TOUGH[kd]||1900,cap=punch(a,v,cs,C),ang=Math.acos(Math.min(1,cs))*57.3,near=(a.ap||0)<.35&&a.w>0&&a.fuse===0&&!a.frag&&th>cal*.12&&th>=20?Math.min(.8,cap/th):cap/th,ux=p.vx/v,uy=p.vy/v;g.hitAt(p.x,p.y);const hot=Math.min(1,v/500);
      if(!a.frag)for(let i=0;i<Math.min(16,4+cal*.03);i++)M.jemit(p.x,p.y,-p.vx*.02+(Math.random()-.5)*34*hot,-p.vy*.02+(Math.random()-.5)*34*hot,.35,.16,kd===5?6:4);
      if(th>=75&&cal>=100&&!a.frag&&kd!==5&&g.close)g.close(a,v,ang,th,near);
      if(a.wd&&kd===5&&ang>50){p.vx*=.93;p.vy*=.93;continue} // skids along a deck beam and flies on
      // glances off: too shallow to bite. The plate is gouged, the shell goes on slower, often tumbling
      if(ang>(near>1.6?74:near>1.1?68:58)&&th>cal*.08&&kd!==5){const d=2*(p.vx*nx+p.vy*ny),k=.45+.35*(ang-55)/35;p.vx=(p.vx-d*nx)*k;p.vy=(p.vy-d*ny)*k;M.hole(e,0,.015+.02*Math.min(1,cal/200));g.snd.ping();if(!a.frag)g.note(`Bounced off ${Math.round(th)} mm at ${Math.round(ang)}°`,1);p.sk=e;p.det=undefined;continue}
      if(near>=1){const u=Math.sqrt(Math.max(0,1-Math.pow(1/near,1.4)));
        // a clean hole in steel, a ragged one in timber; ice and glass houses shatter
        if(kd===7||kd===4&&cal>100&&(a.ap||0)<.5)M.breakS(S.es[e]);else M.hole(e,Math.min(.9,cal/1000*(kd===5?2.2:1.25)/S.sdx[S.cship[Math.max(S.ecA[e],S.ecB[e])]&7]),.004);
        if(kd===5)for(let i=0;i<14;i++)M.jemit(p.x,p.y,p.vx*.02+(Math.random()-.5)*16,p.vy*.02+(Math.random()-.3)*14,2,.35,6);
        else if(th>=20&&!a.frag)this.spall(p,a,th,v*u,ux,uy,1);
        if(th>=20&&!a.frag&&!a.wd)g.note(a.k==='rail'&&th<75?'Straight through':`Went through ${Math.round(th)} mm, still doing ${Math.round(v*u)} m/s`,0);
        if(a.cal>30||a.m>3)g.parts.shot(p.x,p.y,a.frag?a.cal*.6:a.cal,th);p.vx*=u;p.vy*=u;if(a.w>0&&p.det===undefined&&(a.fuse===0||th>=12))p.det=a.fuse||0;if(a.fuse===0&&a.w>0){this.boom(a,p.x,p.y);p.k=1}continue}
      // failed to get through: a dent, a bulge, or a cracked plate that throws scabs off its back
      p.k=1;if(a.frag||a.wd){if(Math.random()<.3)M.hole(e,.01,.002);continue}M.hole(e,near>.85?.05:0,.008+.06*near*near);const q=Math.min(1.2,a.m*v/6e5);M.force(p.x,p.y,5,ux*q,uy*q,0,0);if(near>.72&&th>=20)this.spall(p,a,th*.35,v*.16,ux,uy,.5);
      if((a.ap||0)<.5&&a.w>0){this.boom(a,p.x-ux*.8,p.y-uy*.8);g.note(g.wooden&&g.wooden()?'Burst against her timbers':`Burst on the face of ${Math.round(th)} mm plate`,1)}else{g.note(near>.85?`Stuck in ${Math.round(th)} mm, back of the plate split`:near>.55?`Stopped by ${Math.round(th)} mm, plate bulged`:`Broke up on ${Math.round(th)} mm`,1);for(let i=0;i<16;i++)M.jemit(p.x,p.y,-ux*20+(Math.random()-.5)*46,-uy*20+(Math.random()-.5)*46,.6,.2,4);g.snd.ping()}}}
  // what comes off the back of the plate: the plug it punched out and a cone of splinters, each flying on its own and holing whatever thin steel it meets
  spall(p,a,th,v,ux,uy,k){const plug=.785*(a.cal/1000)**2*th/1000*7850,n=Math.round(Math.min(11,2+Math.sqrt(plug)*.55)*k);if(v<60)v=60;for(let i=0;i<n;i++){const s=(Math.random()+Math.random()-1)*(i?.75:.12),c=Math.cos(s),q=Math.sin(s),m=i?Math.max(.15,plug*.5/n*(.3+Math.random()*1.4)):Math.max(.5,plug*.5),w=v*(i?.5+Math.random()*.9:.85);this.p.push({a:{k:'shell',cal:Math.max(12,Math.min(a.cal*.8,60*Math.cbrt(m))),m,v:w,w:0,ap:0,frag:1},x:p.x+ux*.15,y:p.y+uy*.15,vx:(ux*c-uy*q)*w,vy:(ux*q+uy*c)*w,t:0,sk:p.sk})}this.g.crew.blast(p.x+ux*2,p.y+uy*2,1.6*k)}
  // a fire bomb: no blast worth the name, then half a minute of burning metal and jelly that sticks where it lands
  lite(x,y){const S=this.g.S,M=S.M,n=M.nearest(x,y,3.5);if(this.fires.length>44)this.fires.shift();this.fires.push(n>=0?{n,dx:x-S.nx[n],dy:y-S.ny[n],t:0,l:24+Math.random()*16}:{n:-1,x,t:0,l:9+Math.random()*6});for(let i=0;i<16;i++){const q=Math.random()*6.28,v=5+Math.random()*13;M.jemit(x,y+.4,Math.cos(q)*v,Math.abs(Math.sin(q))*v,.9,.3+Math.random()*.4,i%3?3:4)}this.g.snd.shot('snap',.5,1.5);this.g.snd.shot('steam',.4,1.5)}
  burn(dt){const S=this.g.S,M=S.M;this.bk=(this.bk||0)+1;for(const f of this.fires){f.t+=dt;let x,y;if(f.n>=0){if(S.ngone[f.n]){f.t=99;continue}x=S.nx[f.n]+f.dx;y=S.ny[f.n]+f.dy}else{x=f.x;y=M.etaAt(x)+.2}const u=Math.min(1,f.t/2)*Math.min(1,(f.l-f.t)/5),wet=y<M.etaAt(x)-.3;if(wet){f.t+=dt*4;if(this.bk%4===0)M.jemit(x,y,0,2,2,.5,0);continue}if((this.bk+(f.l*9|0))%3===0){if(f.n>=0)M.warm(x,y,3.4,1000,.13*u);M.jemit(x+(Math.random()-.5)*2,y+.3,S.P[4]*.2,2.5+Math.random()*3,.6,(.6+Math.random()*.7)*u+.1,3);if(Math.random()<.3)M.jemit(x,y+1.5,S.P[4]*.3,3,3,1+Math.random(),2);if(Math.random()<.35)M.jemit(x,y+.3,(Math.random()-.5)*9,3+Math.random()*8,.6,.1,4)}S.P[16]=Math.max(S.P[16],8)}this.fires=this.fires.filter(f=>f.t<f.l)}
  boom(a,x,y,inside){if(a.inc)return this.lite(x,y);const r=blastR(a.w);if(a.w>3e4)return this.g.nuke(x,y,a.w);if(r>0)this.g.boom(x,y,Math.max(1.3,r),inside)}
  draw(R,cx,z){for(const m of this.mines){if(m.a.drift){const X=m.x-cx,Y=m.y,w=Math.sin(m.t*.9+m.ph)*.35;for(let i=0;i<8;i++){const t=i*.785+w;R.line(X+Math.cos(t)*.9,Y+Math.sin(t)*.9,X+Math.cos(t)*1.45,Y+Math.sin(t)*1.45,.13,.45,.30,.20)}R.line(X,Y,X,Y+.01,1.02,.23,.14,.10);R.line(X-.3,Y+.32,X-.29,Y+.33,.5,.38,.25,.17);R.line(X+Math.sin(w)*.3,Y-1,X+Math.sin(w)*1.4,Y-3.4,.06,.22,.17,.14);for(let i=0;i<4;i++)R.line(X-.7+i*.45,Y-.7,X-.7+i*.45+Math.sin(m.t+i)*.25,Y-1.5-i%2*.5,.07,.18,.30,.16);continue}R.line(m.x-cx,m.y,m.x-cx,m.y+.01,1.1,.12,.13,.14);for(let i=0;i<6;i++){const t=i*1.047;R.line(m.x-cx+Math.cos(t),m.y+Math.sin(t),m.x-cx+Math.cos(t)*1.5,m.y+Math.sin(t)*1.5,.12,.3,.3,.3)}}
    for(const p of this.p){if(p.sh===2)continue;if(p.a.k==='skip'){const h=p.dn?{X:p.x,Y:p.y,s:1}:this.hop(p),X=h.X-cx,Y=h.Y,q=h.s,w=p.t*-30;R.line(X-.35*q,Y,X+.35*q,Y+.01,.72*q,.17,.18,.17);R.line(X-.3*q,Y+.24*q,X+.3*q,Y+.25*q,.14*q,.42,.42,.39);R.line(X-.34*q,Y+Math.cos(w)*.4*q,X+.34*q,Y+Math.cos(w)*.4*q,.10*q,.66,.62,.52);continue}if(p.sh){if(p.a.k==='missile'){const q=p.side/1.15,o=q*q,X=p.x-cx-o*70,Y=p.y-o*26+Math.sin(q*3.1)*9,w=.2+o*1.6;R.line(X-o*5,Y-o*2.4,X,Y,w,.62,.64,.63);R.line(X-o*6-.3,Y-o*2.9,X-o*5,Y-o*2.4,w*1.5,1,.8,.42,1);continue}const q=p.side/.34;if(q>1)continue;const o=q*q,X=p.x-cx-o*5,Y=p.y+o*9,w=(.05+p.a.cal*.0006)*(1+o*3.2);R.line(X-.5-o*1.2,Y+.8+o*2.2,X,Y,w,.34,.33,.31);R.line(X-.5-o*1.3,Y+.9+o*2.3,X-.4-o,Y+.7+o*2,w*.7,1,.72,.38,1);continue}if(p.side){const q=p.side/1.5,X=p.x-q*16-cx,Y=Math.min(p.y-Math.pow(q,1.4)*20,this.g.S.M.etaAt(p.x)-1.5),r=.27*(1+q*4);R.line(X-r*1.6,Y-r*1.9,X+r*.9,Y+r,r,.20,.23,.24);R.line(X+r*.5,Y+r*.6,X+r*.9,Y+r,r*.92,.42,.36,.24);continue}const v=Math.hypot(p.vx,p.vy)||1,ux=p.vx/v,uy=p.vy/v,k=p.a.k;if(p.a.frag){R.line(p.x-cx-ux*v*.010,p.y-uy*v*.010,p.x-cx,p.y,.03+p.a.cal*.0008,1,.62,.25,1);continue}const L=k==='shell'?Math.min(16,v*.018):k==='rail'?70:k==='torp'?3.2:k==='charge'?.5:2.2;if(k==='shell'||k==='rail')R.line(p.x-cx-ux*L,p.y-uy*L,p.x-cx,p.y,k==='rail'?.14:.1+p.a.cal*.0006,1,k==='rail'?.95:.8,k==='rail'?1:.45,1);else R.line(p.x-cx-ux*L,p.y-uy*L,p.x-cx+ux*L,p.y+uy*L,.18+p.a.cal*.0006,.28,.31,.31)}}
}
