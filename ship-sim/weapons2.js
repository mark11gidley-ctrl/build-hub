'use strict';
// Second rack of weapons. None of these is a bigger bang: each one does its harm by another road.
const ARMS2=[
 {id:'jet',n:'Shaped charge',k:'spec',cal:300,m:120,v:0,w:38,hz:2,pen:950},
 {id:'rkt',n:'Rocket barrage',k:'spec',cal:127,m:61,v:0,w:9,c0:18},
 {id:'air',n:'Airburst',k:'spec',cal:127,m:32,v:0,w:7},
 {id:'clus',n:'Cluster bomb',k:'spec',cal:400,m:430,v:0,w:.4,c0:64},
 {id:'fae',n:'Fuel-air bomb',k:'spec',cal:600,m:900,v:0,w:700},
 {id:'deep',n:'Quake bomb',k:'spec',cal:950,m:5400,v:0,w:2400},
 {id:'rod',n:'Tungsten rod',k:'spec',cal:300,m:9000,v:3000,w:0},
 {id:'las',n:'Laser',k:'spec',cal:0,m:0,v:0,w:0,hold:1,hz:.1},
 {id:'dron',n:'Drone swarm',k:'spec',cal:150,m:40,v:0,w:6,c0:8},
 {id:'emp',n:'EMP',k:'spec',cal:0,m:0,v:0,w:0},
 {id:'hedge',n:'Hedgehog',k:'spec',cal:178,m:29,v:0,w:16,c0:24},
 {id:'chain',n:'Chain shot',k:'spec',cal:160,m:14,v:0,w:0,c0:7},
 {id:'hot',n:'Red-hot shot',k:'spec',cal:160,m:14,v:0,w:0,c0:7}];
ARMS.splice(ARMS.length-1,0,...ARMS2);
Object.assign(NEEDS.own,{jet:'Tap her side. A jet of copper at 8 km/s goes through 950 mm of armor and leaves a hole you could cover with a hand. What it does is all behind the plate.',
rkt:'Tap her side. Eighteen rockets in three seconds, and none of them lands quite where it was aimed.',
air:'Tap above a deck. It bursts in the air: splinters for the crew, the boats, the radar and the wires, and hardly a scratch on the hull.',
clus:'Tap her decks. The case opens in the air and drops 64 bomblets along her. Small holes, everywhere.',
fae:'Tap the ship. First a cloud of fuel, then a spark. No splinters and no hole, only pressure, and it folds up everything thin.',
deep:'Tap the ship. 5.4 tonnes at the speed of sound. It goes down through every deck and out of her bottom before it goes off. Two of these finished the Tirpitz in 1944.',
rod:'Tap the ship. Nine tonnes of tungsten, dropped from orbit. No explosive. It has never been built.',
las:'Hold on one spot above the water. It makes no hole at first. It heats her until the steel runs. The sea stops it dead.',
dron:'Tap the ship. Eight of them, and each one goes for something she needs: the bridge, the radar, a funnel, a gun.',
emp:'Tap the ship. No blast. Everything electronic aboard goes dead: lights, pumps, steering, radar. A steamer from 1912 will not even notice.',
hedge:'Tap the water over a submarine. A ring of 24 charges sinks, and they only go off if they touch her.',
chain:'Tap her masts. Two half balls and a chain, spinning. Made to bring down rigging.',
hot:'Tap a wooden hull. The balls are heated to 800 °C first. They stick in her timbers and wait.'});
NEEDS.hint.spec='Tap the ship.';
class Arms2 extends Arms{
  constructor(g){super(g);this.sx=[]}
  clear(){super.clear();this.sx=[];this.be=null;this.fl=null}
  // drones and falling cases, for whatever shoots back
  flyers(){return this.sx.filter(q=>q.k==='dron'&&q.hp>0)}
  // the plating nearest to a point as you see it
  face(x,y,lim=9){const S=this.g.S,M=S.M;let c=-1,bd=lim;for(let k=0;k<M.cnt(3);k++)if(S.cst[k]===1&&S.csrc[k]<0){const d=Math.hypot(S.ccx[k]-x,S.ccy[k]-y);if(d<bd){bd=d;c=k}}const s=c>=0?this.g.shipOf(c):null;return s?{c,s}:null}
  thick(c,s){const S=this.g.S;return S.bt[c]>0?S.bt[c]:s.plan.style==='wood'?180:s.plan.L>150?22:12}
  bits(x,y,n,v,t=4,l=.5,s=.14){const M=this.g.S.M;for(let i=0;i<n;i++){const a=Math.random()*6.28,q=v*(.3+Math.random());M.jemit(x,y,Math.cos(a)*q,Math.sin(a)*q+v*.15,l*(.5+Math.random()),s*(.6+Math.random()*.8),t)}}
  miss(x,p=3){const M=this.g.S.M,e=M.etaAt(x);M.osplash(x,p,p*1.1);for(let i=0;i<16+p*5;i++)M.jemit(x+(Math.random()-.5)*p,e+1,(Math.random()-.5)*6,(7+p*2)*(.3+Math.random()),1.8,.3+Math.random()*.2*p,1);this.g.snd.shot('splash',.5,1.1)}
  fire(a,x,y,tx,ty){if(a.k!=='spec')return super.fire(a,x,y,tx,ty);const g=this.g,S=g.S,M=S.M,snd=g.snd,top=Math.max(ty+200,g.top()+30),n=a.c0||1,P=o=>this.sx.push({a,k:a.id,t:0,x:tx,y:ty,...o});
    if(a.id==='jet'){P({d:.95});snd.rocket()}
    else if(a.id==='rkt'){for(let i=0;i<n;i++){const q=Math.random()+Math.random()-1,w=Math.random()+Math.random()-1;P({x:tx+q*20,y:ty+w*7,d:1.1,t:-i*.17-Math.random()*.08,s:i})}}
    else if(a.id==='air'){P({d:.4});snd.incoming(127,0)}
    else if(a.id==='clus'||a.id==='fae'){P({y:top,vy:-55,ty});snd.fall()}
    else if(a.id==='deep'){P({y:top+60,vy:-330,ty});snd.fall()}
    else if(a.id==='rod')P({d:.7,top:top+300})
    else if(a.id==='las'){if(this.be&&Math.hypot(this.be.x-tx,this.be.y-ty)<2.5+this.be.r*3){this.be.x=tx;this.be.y=ty;this.be.l=.34}else this.be={x:tx,y:ty,l:.34,h:0,r:.25,k:0,a}}
    else if(a.id==='dron'){const f=this.face(tx,ty,60);const T=[];if(f){const O=['radar','bridge','funnel','gun','radio','torp','emerg','rudder','stove','mast','well','valve'];for(const q of f.s.parts||[])if(q.hp>0&&O.includes(q.k)&&S.cst[q.c]===1&&!(q.k==='rudder'))T.push(q);T.sort(()=>Math.random()-.5)}for(let i=0;i<n;i++){const d=i%2?1:-1;P({x:tx+d*(230+g.L()*.5+i*22),y:Math.max(22,ty)+24+Math.random()*34,vx:-d*30,vy:0,hp:1,q:T.length?T[i%T.length]:null,sh:f&&f.s,ox:tx+(Math.random()-.5)*g.L()*.5,oy:ty,p:Math.random()*6,t:-i*.25})}snd.shot('steam',.5,2.4)}
    else if(a.id==='emp')P({d:.05});
    else if(a.id==='hedge'){for(let i=0;i<n;i++){const u=i/n*6.283;P({x:tx+Math.cos(u)*20,x0:tx+Math.cos(u)*20,d:1.1+Math.sin(u)*.35,wet:0})}snd.shot('snap',.7,.8);snd.shot('steam',.5,1.6)}
    else{for(let i=0;i<n;i++){const q=Math.random()+Math.random()-1;P({x:tx+q*(a.id==='hot'?13:7),y:ty+(Math.random()-.5)*(a.id==='hot'?3:7),d:.42,t:-i*.11})}snd.incoming(160,0);snd.gun&&snd.gun(150)}}
  step(dt){super.step(dt);const g=this.g,S=g.S,M=S.M,snd=g.snd,R=g.R,note=g.note;if(this.be)this.burnt(dt);if(this.fl&&(this.fl.t-=dt)<0)this.fl=null;if(!this.sx.length)return;
    for(const q of this.sx){q.t+=dt;if(q.t<0)continue;const a=q.a,e=M.etaAt(q.x);
      if(q.k==='jet'){this.trail(q,1);if(q.t<q.d)continue;q.z=1;if(q.y<e-1){this.miss(q.x,4);continue}const f=this.face(q.x,q.y);if(!f){this.miss(q.x,4);continue}const th=this.thick(f.c,f.s),x=q.x,y=q.y;g.hitAt(x,y);R.flash=Math.max(R.flash,.12);snd.shot('boom',.7,1.5);snd.shot('snap',1,.7);this.bits(x,y,26,30,4,.4);this.bits(x,y,10,9,3,.35,1.2);this.bits(x,y,8,4,2,2.4,1.2);
          if(th>a.pen){M.batter(x,y,.8,.1);note(`${Math.round(th)} mm. Too much, even for this`,1);continue}M.puncture(x,y,.17);g.crew.blast(x,y,2.4);M.warm(x,y,3.2,980,.45);
          // what stands behind the plate takes a jet of metal and the plug it pushed through
          for(const s of g.ships())g.mach().near(x,y,s,(p,d,u)=>g.mach().hurt(p,s,(1-d/6)*1.5,u,'shot'),5);this.bits(x,y,10,14,4,.5);note(`Through ${Math.round(th)} mm. A hole as wide as a hand, and the room behind it is gone`,1)}
      else if(q.k==='rkt'){if(!q.f){q.f=1;if(q.s%3===0)snd.rocket()}this.trail(q,.45);if(q.t<q.d)continue;q.z=1;const f=q.y>e-1.5&&this.face(q.x,q.y,4);if(!f){this.miss(q.x,2.4);continue}g.boom(q.x,q.y,1.28*Math.cbrt(a.w)*.86)}
      else if(q.k==='air'){if(q.t<q.d)continue;q.z=1;const x=q.x,y=Math.max(q.y,e+4);snd.shot('boom',.8,1.7);R.flash=Math.max(R.flash,.1);this.bits(x,y,30,9,2,2.6,1.5);this.bits(x,y,10,6,3,.3,1.5);this.bits(x,y,46,60,4,.5,.09);g.crew.blast(x,y-3,6.5);let n=0;for(const s of g.ships()){if(s.plan.berg)continue;for(let c=s.c0;c<s.c1&&n<26;c++)if(S.cst[c]===1&&S.ccy[c]<y&&Math.hypot(S.ccx[c]-x,S.ccy[c]-y)<13&&Math.random()<.35&&(s.cells[c-s.c0].z===2||S.ecB[S.ce[c*4+2]]<0)){n++;if(n<9)M.puncture(S.ccx[c]+(Math.random()-.5)*2,S.ccy[c]+(Math.random()-.5)*2,.07)}g.mach().near(x,y-4,s,(p,d,u)=>{if(['radar','radio','bridge','gun','stove','torp','anchor','scope'].includes(p.k))g.mach().hurt(p,s,p.k==='gun'&&p.g.arm==='ap'?.05:.75*(1-d/14),u,'shot')},11)}this.stays(x,y,12,.4);if(n)note('Splinters across her decks',0)}
      else if(q.k==='clus'){if(!q.o){q.y+=q.vy*dt;if(q.y<Math.max(e,q.ty)+62){q.o=1;q.z=1;snd.shot('snap',.8,1.2);this.bits(q.x,q.y,16,8,2,1,.8);for(let i=0;i<a.c0;i++){const u=Math.random()+Math.random()-1;this.sx.push({a,k:'blet',t:0,x:q.x+u*3,y:q.y,vx:u*15+(Math.random()-.5)*3,vy:-22-Math.random()*16})}}}}
      else if(q.k==='blet'){const y0=q.y,x0=q.x;q.vy-=9.8*dt;q.vx*=1-dt*.5;q.x+=q.vx*dt;q.y+=q.vy*dt;if(q.y<e){q.z=1;M.jemit(q.x,e+.3,0,6,1.2,.6,1);M.jemit(q.x,e+.3,1,9,1.4,.4,1);continue}const h=M.ray(x0,y0,q.x,q.y,-1);if(h<0)continue;q.z=1;const u=S.hit[0],x=x0+(q.x-x0)*u,y=y0+(q.y-y0)*u;M.puncture(x,y-.5,.22);M.hole(h,.12,.02);g.crew.blast(x,y+.5,1.5);g.parts.shot(x,y-.6,70,10);this.bits(x,y,7,22,4,.35,.12);this.bits(x,y,3,3,2,1.4,.9);this.bits(x,y,2,3,3,.2,.9);if((this.bq=(this.bq||0)+1)%4===0)snd.shot('snap',.55,1.3+Math.random()*.5);if(this.bq%7===0&&Math.random()<.5)M.warm(x,y,2,700,.35)}
      else if(q.k==='fae'){if(!q.o){q.y+=q.vy*dt;if(q.y<Math.max(e+2,q.ty)+7){q.o=1;q.t=0;q.r=1.28*Math.cbrt(a.w)*1.5;snd.shot('steam',1,.9);snd.shot('snap',.5,1)}}
          else if(q.t<1.25){const r=q.r*Math.min(1,q.t/.9);for(let i=0;i<9;i++){const u=Math.random()*6.283,w=Math.sqrt(Math.random())*r;M.jemit(q.x+Math.cos(u)*w*1.25,Math.max(e+.6,q.y-4+Math.sin(u)*w*.75),(Math.random()-.5)*3,-.6,.9,1.6+Math.random()*1.8,8)}}
          else{q.z=1;const x=q.x,y=q.y-3,r=q.r;R.flash=Math.max(R.flash,.8);R.shake=Math.max(R.shake,2.2);snd.shot('boom',1,.4);snd.shot('deep',1,.5);snd.shot('crush',.9,.8);
            for(let i=0;i<90;i++){const u=Math.random()*6.283,w=Math.sqrt(Math.random())*r;M.jemit(x+Math.cos(u)*w*1.2,Math.max(e+.5,y+Math.sin(u)*w*.8),Math.cos(u)*14,Math.sin(u)*12+5,.4+Math.random()*.7,2+Math.random()*2.6,3)}for(let i=0;i<30;i++)M.jemit(x+(Math.random()-.5)*r*2,y+Math.random()*r*.6,(Math.random()-.5)*8,7+Math.random()*8,4+Math.random()*3,2.5+Math.random()*2,2);
            // a long push, not a sharp blow: thin houses, funnels and decks fold, thick hull plating only dishes
            for(const s of g.ships()){if(s.plan.berg)continue;const wood=s.plan.style==='wood',k0=S.M.cnt(1);for(let c=s.c0;c<s.c1;c++){if(S.cst[c]!==1)continue;const z=s.cells[c-s.c0].z,d=Math.hypot(S.ccx[c]-x,(S.ccy[c]-y)*1.2);if(d>r*1.15||S.ccy[c]<M.etaAt(S.ccx[c])-.5)continue;const f=1-d/(r*1.25);if(z===2||z===3||wood){for(let i=0;i<6;i++){const E=i<2?-1:S.ce[c*4+i-2],k=i<2?S.cd[c*2+i]:E>=0?S.es[E]:-1;if(k>=0&&S.salive[k]&&Math.random()<Math.min(.95,f*(i<2?1.7:i%2?1.15:.16)))M.breakS(k)}}if(f>.25&&z===2&&Math.random()<f)M.batter(S.ccx[c],S.ccy[c],s.plan.dx*.7,.25+.5*f)}}
            for(let i=0;i<9;i++)this.later.push({t:i*.05,f:()=>M.force(x,y+4,r*1.2,0,-3.2,.5,0)});M.batter(x-r*.35,y-3,r*.42,.24);M.batter(x+r*.35,y-3,r*.42,.24);M.osplash(x,r*.8,-5);M.heat(x,y,r*1.1,430);g.crew.blast(x,y,r*.8);g.mach().blast(x,y,r*.85,0,0);this.stays(x,y,r*1.2,.8);M.touch(S.P[9]);note('The cloud went off all at once. Everything thin is folded flat',1)}}
      else if(q.k==='deep'){const y0=q.y;let v=q.vy;const uw=q.y<e;if(uw)q.vy+=(-55-q.vy)*Math.min(1,dt*7);q.y+=q.vy*dt;const D=S.sdx[0]||1.5;for(let y=y0;y>q.y&&!q.z;y-=D*.7){const c=M.inhull(q.x,y);if(c){if(!q.in){q.in=1;snd.shot('crush',1,1);snd.shot('clang',1,.4);R.shake=Math.max(R.shake,1);g.hitAt(q.x,y);this.bits(q.x,y,20,20,4,.5)}q.ls=y;M.puncture(q.x,y,.62);M.batter(q.x,y,1.1,.3);g.parts.shot(q.x,y,330,12);g.crew.blast(q.x,y,1.2);q.vy*=.985}}if(!q.in&&uw&&!q.sp){q.sp=1;this.miss(q.x,8)}if(q.in&&!q.out&&!M.inhull(q.x,q.y)&&q.y<(q.ls??0)-1){q.out=q.t;note('In at the top and out through the bottom. Now it goes off',1)}const fl=M.floorAt(q.x);if(q.out&&(q.t-q.out>.05||q.y<(q.ls??0)-9)||!q.out&&q.y<Math.max(fl+.5,e-19)||q.in&&q.t>4){q.z=1;const r=1.28*Math.cbrt(a.w)*.8;g.boom(q.x,q.y,r)}}
      else if(q.k==='rod'){if(q.t<q.d)continue;q.z=1;const x=q.x,D=S.sdx[0]||1.5;let hit=0,lo=1e9;for(let y=q.top-300;y>e-90;y-=D*.8){if(!M.inhull(x,y))continue;if(!hit)g.hitAt(x,y);hit++;lo=y;M.puncture(x,y,.75);M.batter(x,y,1.5,.55);g.parts.shot(x,y,520,30);g.crew.blast(x,y,2.6);this.bits(x,y,7,40,4,.6,.16)}this.fl={x,t:.5,y0:Math.min(lo,e)-8,y1:q.top};R.flash=Math.max(R.flash,.9);R.shake=Math.max(R.shake,2.4);snd.shot('snap',1,.4);snd.shot('boom',1,.5);snd.shot('deep',1,.7);const y=Math.min(hit?lo:e,e)-5;M.shock(x,y,2,30,9);M.osplash(x,9,-9);for(let i=0;i<90;i++)M.jemit(x+(Math.random()-.5)*8,e+1,(Math.random()-.5)*16,20+Math.random()*52,3.4,1+Math.random()*1.6,1);for(let i=0;i<50;i++)M.jemit(x+(Math.random()-.5)*6,y-Math.random()*20,(Math.random()-.5)*14,(Math.random()-.4)*12,3,1+Math.random()*2,0);if(hit)M.force(x,lo,9,0,-3,-1.5,0);note(hit?'Three kilometers a second. It went through her before she could move':'Missed her, and boiled a column of sea',1)}
      else if(q.k==='dron')this.drone(q,dt);
      else if(q.k==='emp'){if(q.t<q.d)continue;q.z=1;R.flash=Math.max(R.flash,.55);snd.shot('snap',1,1.9);snd.tone&&snd.tone(.2,1.4,900,40,'sawtooth',.01);const f=this.face(q.x,q.y,60),s=f&&f.s;if(!s){note('Nothing there to upset');continue}const old=s.plan.style==='wood'||s.plan.rivet||s.plan.paint.sail;for(let i=0;i<34;i++){const c=s.c0+(Math.random()*(s.c1-s.c0)|0);if(S.cst[c]===1&&S.ccy[c]>e)this.bits(S.ccx[c],S.ccy[c]+1,3,9,4,.3,.1)}if(old){note('Oil lamps, steam and brass. She carries on as if nothing happened',1);continue}s.emp=S.P[9]+45;for(const p of s.parts||[]){if(p.k==='radar'||p.k==='radio')g.mach().hurt(p,s,2,0,'emp')}note('Every circuit in her has tripped. No lights, no pumps, no steering',1)}
      else if(q.k==='hedge'){if(q.t<q.d)continue;if(!q.wet){q.wet=1;q.y=M.etaAt(q.x);M.jemit(q.x,q.y+.5,0,7,1.3,.7,1);M.jemit(q.x,q.y+.5,.6,5,1.3,.6,1);if((this.hq=(this.hq||0)+1)%6===0)snd.shot('splash',.35,1.5)}q.y-=7*dt;if(Math.random()<.15)M.jemit(q.x,q.y,0,.6,1.4,.15,0);if(M.nearest(q.x,q.y,1.5+(S.sdx[0]||1.5)*.35)>=0){q.z=1;g.boom(q.x,q.y,1.28*Math.cbrt(a.w)*1.05);note('Contact',1)}else if(q.y<M.floorAt(q.x)+.4||q.y<-420)q.z=1}
      else if(q.k==='chain'||q.k==='hot'){if(q.t<q.d)continue;q.z=1;const f=this.face(q.x,q.y,5),x=q.x,y=q.y;
          if(q.k==='chain'){const n=this.stays(x,y,4.6,1);if(n){snd.shot('snap',.9,.8+Math.random()*.4);snd.shot('tear',.5,1.5);for(const s of g.ships())for(const p of s.masts||[]){if(p.hp<=0)continue;const D=Math.abs(S.nx[p.n0]-x);if(D<6)g.mach().hurt(p,s,.34,0,'shot')}this.bits(x,y,10,12,6,1.1,.3);g.crew.blast(x,y,1.2);continue}if(!f||y<e){this.miss(x,1.4);continue}M.batter(x,y,.6,.07);this.bits(x,y,8,14,f.s.plan.style==='wood'?6:4,.7,.2);g.crew.blast(x,y,1.3);snd.shot('clang',.5,1.4)}
          else{if(!f||y<e-.4){this.miss(x,1.2);for(let i=0;i<8;i++)M.jemit(x,e+.5,(Math.random()-.5)*2,3,2,.9,5);continue}if(f.s.plan.style!=='wood'){this.bits(x,y,14,20,4,.7);snd.shot('clang',.8,1.2);note('It rings off her steel and drops into the sea. This one is for timber',0);continue}M.puncture(x,y,.13);this.bits(x,y,10,10,6,.9,.25);this.bits(x,y,6,10,4,.6);snd.shot('crush',.6,1.3);M.warm(x,y,1.6,240,.4);g.crew.blast(x,y,.8);this.later.push({t:5+Math.random()*9,f:()=>{const c=this.face(x,y,6);if(c&&S.cfill[c.c]<.4&&y>M.etaAt(x)-.4){this.lite(x,y);note('The timber round the ball has caught',0)}}});if(!this.ht){this.ht=1;note('Seven red-hot balls buried in her side. Nothing yet')}}}}
    this.sx=this.sx.filter(q=>!q.z&&q.t<60);}
  // wires, stays and spars within reach part
  stays(x,y,r,p){const S=this.g.S,M=S.M;let n=0;for(let k=0,N=M.cnt(1);k<N;k++){if(!S.salive[k]||S.skind[k]!==K.ROPE&&S.skind[k]!==K.MAST)continue;const a=S.sa[k],b=S.sb[k],vx=S.nx[b]-S.nx[a],vy=S.ny[b]-S.ny[a],l=vx*vx+vy*vy||1,u=Math.max(0,Math.min(1,((x-S.nx[a])*vx+(y-S.ny[a])*vy)/l)),d=Math.hypot(S.nx[a]+vx*u-x,S.ny[a]+vy*u-y);if(d<(S.skind[k]===K.MAST?r*.35:r)&&Math.random()<p*(S.skind[k]===K.MAST?.55:1)){M.breakS(k);n++}}return n}
  trail(q,k){const M=this.g.S.M,u=Math.max(0,1-q.t/q.d),o=u*u;if(Math.random()<.9)M.jemit(q.x-o*66,q.y-o*24+Math.sin(u*3.1)*8,-2,.4,1.6,(.4+o*2)*k,2)}
  drone(q,dt){const g=this.g,S=g.S,M=S.M;if(q.hp<=0){q.vy-=9.8*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;M.jemit(q.x,q.y,0,0,.8,.4,2);if(q.y<M.etaAt(q.x)){this.miss(q.x,1);q.z=1}return}
    let tx=q.ox,ty=q.oy;if(q.q&&S.cst[q.q.c]===1){[tx,ty]=g.mach().P(q.q,q.sh);if(q.q.k==='mast')ty+=8}const dx=tx-q.x,dy=ty+2-q.y,d=Math.hypot(dx,dy)||1,far=d>75,v=far?44:58,wx=dx/d*v,wy=(far?((ty+30-q.y)*.35+Math.sin(q.t*2.2+q.p)*6):dy/d*v);q.vx+=(wx-q.vx)*Math.min(1,dt*2.4);q.vy+=(wy-q.vy)*Math.min(1,dt*2.6);q.x+=q.vx*dt;q.y+=q.vy*dt;q.y=Math.max(q.y,M.etaAt(q.x)+1.5);if((this.dq=(this.dq||0)+1)%50===0)g.snd.tone&&g.snd.tone(.03,.7,220+Math.random()*40,200,'sawtooth',.1);
    if(d<3||q.t>1&&M.nearest(q.x,q.y,1.2)>=0&&d<30){q.z=1;if(q.q&&d<12&&q.q.hp>0)g.mach().hurt(q.q,q.sh,.85,0,'shock');g.boom(q.x,q.y,1.28*Math.cbrt(q.a.w)*.8)}}
  // 300 kW on a spot the size of a dinner plate
  burnt(dt){const b=this.be,g=this.g,S=g.S,M=S.M;if((b.l-=dt)<0){this.be=null;return}b.k++;const e=M.etaAt(b.x);if(b.y<e){if(b.k%3===0)M.jemit(b.x,e+.2,(Math.random()-.5)*2,3,1.6,.9,5);b.h=0;if(!b.w){b.w=1;g.note('The top hand of water boils and the rest never feels it')}return}const f=this.face(b.x,b.y,3.5);if(!f){b.h=0;return}
    const wood=f.s.plan.style==='wood',th=this.thick(f.c,f.s),need=wood?1.2:.5+th*.10;b.h+=dt;b.n=f.s;M.warm(b.x,b.y,2.1,wood?900:1250,.035);if(b.k%2===0)this.bits(b.x,b.y,1,7,4,.6,.12);if(b.k%6===0)M.jemit(b.x,b.y+.5,S.P[4]*.2,3,2,.6,2);if(b.k%24===0)g.snd.shot('steam',.25,1.8);if(b.k%8===0){for(const s of g.ships())g.mach().near(b.x,b.y,s,(p,d,u)=>{if(['radar','radio','bridge','gun','stove','torp','scope','funnel','mast','emerg'].includes(p.k))g.mach().hurt(p,s,p.k==='gun'&&p.g.arm==='ap'?.004:.05,u,'fire')},2.2);g.crew.blast(b.x,b.y,.5)}
    if(b.h>need){b.h=need*.72;M.puncture(b.x,b.y,.24);this.bits(b.x,b.y,12,9,4,1,.17);if(!b.d){b.d=1;g.note(`Burned through ${Math.round(th)} mm${wood?' of oak':''}. Drag to cut`,1)}}}
  draw(R,cx,z){super.draw(R,cx,z);const g=this.g,S=g.S,M=S.M,px=1/z,ln=(a,b,c,d,r,...k)=>R.line(a-cx,b,c-cx,d,r,...k);
    if(this.be){const b=this.be,X=b.x+innerWidth/z*.55,Y=b.y+innerHeight/z*.5,f=.7+.3*Math.sin(S.P[9]*90);ln(X,Y,b.x,b.y,Math.max(.05,1.3*px)*f,1,.42,.30,1);ln(b.x,b.y,b.x,b.y+.01,.5*f+.15,1,.93,.78,1)}
    if(this.fl){const f=this.fl,u=f.t/.5;ln(f.x,f.y1,f.x,f.y0,.25+1.1*u,1,.9,.68,1);ln(f.x,f.y1,f.x,f.y0,.12+.4*u,1,1,.95,1)}
    for(const q of this.sx){if(q.t<0)continue;const k=q.k;
      if(k==='jet'||k==='rkt'){const u=Math.max(0,1-q.t/q.d),o=u*u,X=q.x-o*62,Y=q.y-o*23+Math.sin(u*3.1)*8,w=(k==='jet'?.17:.09)+o*(k==='jet'?1.2:.6);ln(X-o*4-w,Y-o*1.8,X,Y,w,.55,.57,.52);ln(X-o*5-w*1.6,Y-o*2.3,X-o*4-w,Y-o*1.8,w*1.3,1,.78,.40,1)}
      else if(k==='air'){const u=1-q.t/q.d,o=u*u;ln(q.x-o*5,q.y+o*8,q.x-o*5+.3,q.y+o*8-.4,.1+o*.5,1,.8,.45,1)}
      else if(k==='chain'||k==='hot'){const u=1-q.t/q.d,o=u*u,X=q.x-o*7,Y=q.y+o*2.5,w=.09+o*.4;if(k==='hot')ln(X,Y,X,Y+.01,w*1.3,1,.35,.08,1);else{const a=q.t*46,l=.8+o*2;ln(X-Math.cos(a)*l,Y-Math.sin(a)*l,X+Math.cos(a)*l,Y+Math.sin(a)*l,w*.3,.16,.16,.16);for(const s of[-1,1])ln(X+s*Math.cos(a)*l,Y+s*Math.sin(a)*l,X+s*Math.cos(a)*l,Y+s*Math.sin(a)*l+.01,w*1.1,.13,.13,.14)}}
      else if(k==='clus'||k==='fae'&&!q.o){ln(q.x,q.y-1.3,q.x,q.y+1.3,.36,.34,.37,.30);ln(q.x-.6,q.y+1.6,q.x+.6,q.y+1.6,.10,.28,.30,.25)}
      else if(k==='blet')ln(q.x,q.y,q.x-q.vx*.02,q.y-q.vy*.02,Math.max(.09,1.1*px),.22,.22,.20);
      else if(k==='deep'){if(!q.in){ln(q.x,q.y-2.6,q.x,q.y+1.6,.5,.27,.30,.27);ln(q.x,q.y+1.6,q.x,q.y+4,.22,.27,.30,.27);ln(q.x-.75,q.y+3.6,q.x+.75,q.y+3.6,.09,.2,.22,.2);ln(q.x,q.y+4,q.x,q.y+14,.08,.8,.85,.88)}}
      else if(k==='rod')ln(q.x,q.top-q.t*60,q.x,q.top+200,Math.max(.12,2*px),1,.82,.55,1);
      else if(k==='dron'){const c=q.vx<0?-1:1,t=Math.max(-.5,Math.min(.5,q.vy*.03));ln(q.x-1.1*c,q.y-t,q.x+1.2*c,q.y+t,.20,.30,.32,.33);ln(q.x-.9*c,q.y+.1-t,q.x-1.2*c,q.y+.75-t,.08,.30,.32,.33);ln(q.x-.25,q.y+.12,q.x+.35,q.y+.12,.34,.40,.42,.43);const w=Math.sin(S.P[9]*70+q.p)*.5;ln(q.x-1.35*c,q.y-t-w,q.x-1.35*c,q.y-t+w,.04,.6,.6,.6);if(q.hp>0&&(S.P[9]*3+q.p|0)%2)ln(q.x,q.y-.15,q.x,q.y-.14,.10,1,.2,.1,1)}
      else if(k==='hedge'){if(!q.wet){const u=q.t/q.d,X=q.x0-(1-u)*70,Y=M.etaAt(q.x)+3+60*u*(1-u)*1.6;ln(X,Y,X-.9,Y-(.5-u)*1.6,.14,.25,.27,.26)}else{ln(q.x,q.y,q.x,q.y+.5,.20,.24,.27,.27);ln(q.x,q.y+.5,q.x,q.y+1.5,.06,.24,.27,.27);ln(q.x-.25,q.y+1.5,q.x+.25,q.y+1.5,.05,.24,.27,.27)}}}}
}
