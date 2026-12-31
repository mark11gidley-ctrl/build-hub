// One fighter: movement, attacks, reactions and the animation driver. Everything runs in seconds, any frame rate.
import * as T from './three.module.js';import{Rig,pose,blend,mirror,rotBone,rotBonePre,qeul,qmul,qrot,B,NB,PS}from'./rig.js';import{CharView}from'./toon.js';import{ANIM,STYLES}from'./moves.js';
const {sin,cos,atan2,hypot,min,max,abs,PI,sign,exp}=Math;const cl=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,wrap=a=>{while(a>PI)a-=2*PI;while(a<-PI)a+=2*PI;return a},R=Math.random;
const E={o:t=>1-(1-t)*(1-t)*(1-t),i:t=>t*t*t,s:t=>t*t*(3-2*t),l:t=>t};
const PA=pose(),PB=pose(),PC=pose();
export const GRAV=34;
export const blank=()=>({mx:0,mz:0,jump:0,dash:0,light:0,heavy:0,guard:false,guardP:0,s1:0,s2:0,s3:0,ult:0,chase:0,over:0,hold:false,sprint:false,charge:false});
const DEF_X={y:0,p:0,r:0,h:0,tw:0,ln:0};
export class Fighter{
 constructor(G,def,asset,map,team,o={}){this.G=G;this.def=def;this.S=STYLES[def.style];this.team=team;this.rig=new Rig(asset);this.rig.scale=def.scale||1;for(const[n,s]of Object.entries(def.bones||{})){const b=asset.j.H[n];if(b!=null)this.rig.bs[b]=s}this.view=new CharView(asset,map,this.rig,G.scene,{low:o.low});if(G.shadow)this.sh=G.shadow.add(this.view.mainMesh,this.view.mainMesh.customDepthMaterial);this.col=new T.Color(def.col);this.col2=new T.Color(def.col2||def.col);this.view.u.aura.value.copy(this.col);
  this.p={x:0,y:0,z:0};this.v={x:0,y:0,z:0};this.yaw=0;this.in=blank();this.x={...DEF_X};this.pose=pose();this.snap=pose();this.snapX={...DEF_X};this.bt=0;this.bd=1;this.phase=0;this.foot=[{},{}];this.r=.36*(def.scale||1);this.h=1.75*(def.scale||1);this.hipH=asset.hipY*(def.scale||1);this.maxhp=def.hp||1000;this.pid=o.pid;this.blinkT=2;this.gear=def.gear?def.gear(this):null;this.swayV=0;this.sway=0;this.reset(0,0,0)}
 reset(x,z,yaw){Object.assign(this.p,{x,z,y:this.G.world?this.G.world.ground(x,z,50):0});this.v={x:0,y:0,z:0};this.yaw=yaw;this.hp=this.hpT=this.maxhp;this.en=0;this.gd=100;this.od=0;this.odT=0;this.st=3;this.lag=0;this.inv=0;this.comboN=0;this.comboD=0;this.taken=0;this.takenT=0;this.juggle=0;this.aj=0;this.ad=0;this.stun=0;this.float=0;this.li=0;this.dead=false;this.cd={s1:0,s2:0,s3:0};this.buf={};this.freeze=0;this.slowT=0;this.rig.fresh=true;this.st_('idle');this.view.u.diss.value=0;this.view.u.flashA.value=0;this.view.visible=true;this.stats={dmg:0,hits:0,max:0,par:0};this.cin=null;this.burn=0;this.chill=0;this.wallC=0}
 st_(s,anim,o={}){if(this.s==='attack'&&s!=='attack')this.mv=null;this.prev=this.s;this.s=s;this.t=0;this.a=anim?ANIM[anim]||anim:null;this.at=0;this.as=o.sp||1;this.snap.set(this.pose);Object.assign(this.snapX,this.x);this.snapX.y=wrap(this.snapX.y);this.snapX.p=wrap(this.snapX.p);this.bt=this.bd=o.b??.07}
 get busy(){return this.s!=='idle'&&this.s!=='air'}
 get air(){return!this.gr}
 tgt(){const T=this.target;return T&&!T.dead?T:null}
 dist(o){return hypot(o.p.x-this.p.x,o.p.z-this.p.z)}
 face(o,k=1){const a=atan2(o.p.x-this.p.x,o.p.z-this.p.z);this.yaw+=wrap(a-this.yaw)*k}
 fwd(){return[sin(this.yaw),cos(this.yaw)]}
 press(k){const t=this.in[k];return t>0&&this.G.time-t<.24}
 take(k){if(this.press(k)){this.in[k]=0;return true}return false}
 // ------------------------------------------------ frame
 update(dt){const G=this.G,I=this.in,W=G.world;if(this.slowT>0){this.slowT-=dt;dt*=.35}
  if(this.lag>0){this.lag-=dt;this.shake=this.lagS||0;this.animate(0,dt);return}this.shake=0;
  if(this.freeze>0){this.freeze-=dt;this.animate(0,dt);if(this.freeze<=0){this.view.u.flashA.value=0;G.fx.burst(this.p.x,this.p.y+1,this.p.z,0xbfeaff,.6)}return}
  this.t+=dt;this.at+=dt*this.as;for(const k in this.cd)if(this.cd[k]>0)this.cd[k]-=dt;if(this.inv>0)this.inv-=dt;if(this.float>0)this.float-=dt;this.hpT+=(this.hp-this.hpT)*min(1,dt*2.4);if(this.hpT-this.hp<1)this.hpT=this.hp;
  if(this.st<3&&this.s!=='dash')this.st=min(3,this.st+dt*.85);if(this.takenT>0){this.takenT-=dt;if(this.takenT<=0){this.taken=0;this.juggle=0;this.wallC=0}}if(this.s!=='guard'&&this.gd<100)this.gd=min(100,this.gd+dt*14);
  if(this.odT>0){this.odT-=dt;this.en=min(100,this.en+dt*3);if(R()<dt*30*G.fx.q.fxk){const a=R()*6.28,q=.5;G.fx.p(6,this.p.x+cos(a)*q,this.p.y+R()*1.2,this.p.z+sin(a)*q,{vy:3+R()*3,s:.22+R()*.2,l:.35,c:this.col,ro:0,k:1.3})}if(this.odT<=0){this.view.u.auraA.value=0}}
  if(this.dead){this.phys(dt);this.animate(dt,dt);return}
  if(this.burn>0){this.burn-=dt;if(R()<dt*16)G.fx.p(6,this.p.x+(R()-.5)*.5,this.p.y+.4+R(),this.p.z+(R()-.5)*.5,{vy:2.4,s:.25,l:.35,c:0xff7a2a,ro:0,k:1.4})}
  const f=this['S_'+this.s];if(f)f.call(this,dt);this.phys(dt);this.animate(dt,dt)}
 // steering shared by ground states
 move(dt,sp,acc=14){const I=this.in,m=hypot(I.mx,I.mz);const tx=m>.12?I.mx/max(1,m)*sp:0,tz=m>.12?I.mz/max(1,m)*sp:0;const k=1-exp(-(m>.12?acc:acc*1.15)*dt);this.v.x+=(tx-this.v.x)*k;this.v.z+=(tz-this.v.z)*k;if(m>.12){const a=atan2(I.mx,I.mz),d=wrap(a-this.yaw);this.yaw+=d*(1-exp(-17*dt));this.sway+=(cl(d*3,-1,1)*.32-this.sway)*min(1,dt*9)}else this.sway*=exp(-9*dt);return m}
 fric(dt,k=9){const e=exp(-k*dt);this.v.x*=e;this.v.z*=e}
 speed(){let s=8.8*(this.def.spd||1);if(this.odT>0)s*=1.15;if(this.chill>0)s*=.65;return s}
 // read buttons and start whatever comes next. lv: 0 anything, 1 attack chain only, 2 cancels only
 act(lv=0){const G=this.G,I=this.in,T=this.tgt();
  if(this.press('ult')&&this.en>=100&&(this.gr||1)){this.take('ult');return G.ultimate(this)}
  if(this.press('over')&&this.od>=100&&this.odT<=0){this.take('over');this.overdrive();return true}
  for(const k of['s1','s2','s3'])if(this.press(k)&&this.cd[k]<=0){const s=this.def.sp[k];if(this.en>=s.cost||s.cost<=0){this.take(k);this.en-=s.cost;this.cd[k]=s.cd;return this.special(s)}else if(this.pid===0){this.take(k);G.nope(k)}}
  if(this.press('chase')&&T&&this.st>=1){this.take('chase');return this.chase(T)}
  if(this.press('dash')&&lv!==1&&(this.gr||this.ad<2)&&this.st>=1){this.take('dash');return this.dash()}
  if(lv===2)return false;
  if(this.gr){if(this.press('jump')&&lv!==1){this.take('jump');return this.jump()}
   if(this.press('heavy')){this.take('heavy');const S=this.S;if(this.sprintT>.25&&lv===0)return this.attack(S.DH);const n=min(this.li,S.H.length-1);this.li=0;return this.attack(S.H[n])}
   if(this.press('light')){this.take('light');const S=this.S;if(this.sprintT>.25&&lv===0){this.li=1;return this.attack(S.D)}const n=this.li%S.L.length;this.li=n+1;return this.attack(S.L[n])}
   if(I.guard&&lv===0){this.st_('guard','guard',{b:.05});return true}}
  else{if(this.press('jump')&&lv!==1&&this.wallNear&&this.G.time-this.wallNear.t<.18){this.take('jump');return this.walljump()}
   if(this.press('jump')&&lv!==1&&this.aj<1){this.take('jump');this.aj++;this.v.y=12.6;this.float=0;this.st_('air','djump',{b:.05});G.fx.d(0,this.p.x,this.p.y+.1,this.p.z,1.5,.35,0xffffff);G.fx.dust(this.p.x,this.p.y,this.p.z,5,2.5,.3,0xffffff,.3);G.sfx('jump2',this);return true}
   if(this.press('heavy')){this.take('heavy');const S=this.S;const m=hypot(I.mx,I.mz);if(T&&this.p.y-T.p.y>2.6&&T.gr)return this.attack(S.DV);this.li=0;return this.attack(S.AH)}
   if(this.press('light')&&(this.al||0)<8){this.take('light');const S=this.S;const n=(this.al||0)%S.A.length;this.al=(this.al||0)+1;return this.attack(S.A[n])}}
  return false}
 jump(){const G=this.G;this.v.y=12.9;this.gr=false;this.aj=0;this.ad=0;this.al=0;this.float=0;const m=hypot(this.in.mx,this.in.mz);if(m>.2){const s=max(hypot(this.v.x,this.v.z),7);this.v.x=this.in.mx/m*s;this.v.z=this.in.mz/m*s}this.st_('air','jump',{b:.05});G.fx.dust(this.p.x,this.p.y,this.p.z,7,3,.35);G.sfx('jump',this);return true}
 walljump(){const w=this.wallNear,G=this.G;this.wallNear=null;this.v.x=w.nx*11+this.in.mx*4;this.v.z=w.nz*11+this.in.mz*4;this.v.y=13;this.yaw=atan2(this.v.x,this.v.z);this.aj=0;this.ad=0;this.al=0;this.st_('air','djump',{b:.05});G.fx.d(0,this.p.x-w.nx*.3,this.p.y+.6,this.p.z-w.nz*.3,1.6,.35,0xffffff,{q:quatUp(w.nx,0,w.nz)});G.sfx('jump2',this);return true}
 dash(){const G=this.G,I=this.in,T=this.tgt();this.st-=1;let m=hypot(I.mx,I.mz),dx,dz;if(m>.2){dx=I.mx/m;dz=I.mz/m}else{const f=this.fwd();const s=T?-1:1;dx=f[0]*s;dz=f[1]*s}
  if(!this.gr)this.ad++;const near=T&&this.dist(T)<14;let a='dashf';if(near&&this.gr){const f=atan2(T.p.x-this.p.x,T.p.z-this.p.z),d=wrap(atan2(dx,dz)-f);if(abs(d)>2.2){a='dashb';this.yaw=f}else if(abs(d)>.9){a=d>0?'dashl':'dashr';this.yaw=f}else this.yaw=atan2(dx,dz)}else this.yaw=atan2(dx,dz);
  if(!this.gr){a='adash';this.yaw=atan2(dx,dz)}this.dd=[dx,dz];this.st_('dash',a,{b:.03});this.inv=.2;this.dt0=G.time;this.v.y=0;this.dashV=this.gr?25:27;this.gh=0;G.fx.dust(this.p.x,this.p.y,this.p.z,6,3,.35);G.sfx('dash',this);G.fx.d(0,this.p.x,this.p.y+.8,this.p.z,1.3,.25,this.col,{q:quatUp(dx,0,dz)});return true}
 chase(T){const G=this.G;this.st-=1;if(this.gr&&this.dist(T)<3&&T.gr){this.face(T);return this.attack(this.S.GB)}this.st_('chase','chase',{b:.04});this.inv=.12;this.gr=false;this.gh=0;G.fx.burst(this.p.x,this.p.y+.8,this.p.z,this.col,.45);G.fx.wave(this.p.x,this.p.y,this.p.z,2.4,this.col,.35);G.sfx('chase',this);if(this.pid===0)G.cam.kick(8,.3);return true}
 overdrive(){const G=this.G;this.od=0;this.odT=14;this.st_('power','powerup',{b:.06});this.inv=1.2;this.v.x=this.v.z=0;G.overdrive(this)}
 attack(m){const G=this.G;this.mv=m;this.hi=0;this.st_('attack',m.anim,{b:.045,sp:1});this.hitSet=new Set();this.connected=false;this.slI=0;this.ev=0;this.cr=false;const T=this.pick(m);this.mt=T;if(T)this.face(T,1);else{const M=hypot(this.in.mx,this.in.mz);if(M>.2)this.yaw=atan2(this.in.mx,this.in.mz)}
  const sp=this.odT>0?1.14:1;this.as=sp;this.sp=sp;if(!this.gr&&!m.dive){this.v.y=max(this.v.y,0)*.2+1.2;this.float=.32}
  if(m.dive){const d=T?[T.p.x-this.p.x,T.p.y+.6-this.p.y,T.p.z-this.p.z]:[sin(this.yaw)*6,-8,cos(this.yaw)*6];const l=hypot(...d)||1;this.dv=d.map(v=>v/l*30)}
  this.sprintT=0;G.trailOn(this,m);G.sfx(m.trail==='blade'?'swing':(m.hits[0]?.w||0)>1?'whooshH':'whoosh',this);return true}
 pick(m){// best target for the lunge: stick direction first, then lock
  let b=null,bs=1e9;const M=hypot(this.in.mx,this.in.mz),a=M>.3?atan2(this.in.mx,this.in.mz):this.yaw;for(const o of this.G.fighters){if(o.team===this.team||o.dead)continue;const d=hypot(o.p.x-this.p.x,o.p.z-this.p.z),dy=abs(o.p.y-this.p.y);if(d>9||dy>(this.gr?3:7))continue;const an=abs(wrap(atan2(o.p.x-this.p.x,o.p.z-this.p.z)-a));let s=d+dy*.5+an*2.2;if(o===this.target)s-=4.5;if(s<bs){bs=s;b=o}}return b}
 special(s){this.sm=s;this.mv=null;this.li=0;this.st_('special',s.anim,{b:.05,sp:this.odT>0?1.12:1});this.ev=0;this.data={};this.hitSet=new Set();const T=this.tgt();if(T&&this.dist(T)<40)this.face(T);if(!this.gr){this.v.y=1;this.float=s.dur*.8}this.v.x*=.3;this.v.z*=.3;this.G.callout(this,s.n);if(s.start)s.start(this,this.G);this.G.sfx('charge',this);return true}
 // ------------------------------------------------ states
 S_idle(dt){const I=this.in;if(!this.gr){this.st_('air','fall',{b:.15});return}if(this.act(0))return;const sprint=I.sprint&&hypot(I.mx,I.mz)>.3;this.sprintT=sprint?(this.sprintT||0)+dt:0;const was=hypot(this.v.x,this.v.z);const m=this.move(dt,sprint?this.speed()*1.72:this.speed(),sprint?9:14);this.li=this.t<.35?this.li:0;if(I.charge&&m<.2&&this.en<100){this.st_('charge','charge',{b:.1});return}
  if(was>12&&m<.12&&!this.skd){this.skd=1;this.st_('land','skid',{b:.05});this.keepV=1;this.G.fx.dust(this.p.x,this.p.y,this.p.z,8,2.5,.4);return}this.skd=0;if(sprint&&R()<dt*14)this.G.fx.dust(this.p.x,this.p.y,this.p.z,1,1,.3)}
 S_charge(dt){const G=this.G,I=this.in;this.fric(dt,14);if(!I.charge||this.en>=100||hypot(I.mx,I.mz)>.4||!this.gr){this.st_('idle',null,{b:.12});return}if(this.act(0))return;this.en=min(100,this.en+dt*22);this.view.u.auraA.value=max(this.view.u.auraA.value,.55);const n=G.fx.q.fxk;if(R()<dt*50*n){const a=R()*6.28,q=1.2+R();G.fx.p(1,this.p.x+cos(a)*q,this.p.y+R()*2,this.p.z+sin(a)*q,{vx:-cos(a)*6,vy:1.5,vz:-sin(a)*6,s:.05,l:.22,c:this.col,k:1.5})}if(R()<dt*20*n)G.fx.p(6,this.p.x+(R()-.5)*.9,this.p.y,this.p.z+(R()-.5)*.9,{vy:5,s:.35,l:.35,c:this.col,ro:0,k:1.3});if((this.ct=(this.ct||0)-dt)<0){this.ct=.45;G.fx.wave(this.p.x,this.p.y,this.p.z,2.2,this.col,.4);G.sfx('hum',this)}}
 S_land(dt){if(this.keepV)this.fric(dt,7);else this.fric(dt,12);if(this.t>(this.keepV?.1:.06)&&this.act(0)){this.keepV=0;return}if(this.t>.12&&hypot(this.in.mx,this.in.mz)>.3||this.t>.3){this.keepV=0;this.st_('idle',null,{b:.12})}}
 S_air(dt){const I=this.in,G=this.G;if(this.act(0))return;const m=hypot(I.mx,I.mz),k=1-exp(-4.5*dt),s=max(9,hypot(this.v.x,this.v.z)*.98);if(m>.12){this.v.x+=(I.mx/max(1,m)*s-this.v.x)*k;this.v.z+=(I.mz/max(1,m)*s-this.v.z)*k;this.yaw+=wrap(atan2(I.mx,I.mz)-this.yaw)*(1-exp(-8*dt))}
  if(!I.hold&&this.v.y>5&&this.a===ANIM.jump)this.v.y-=GRAV*.9*dt;if(this.gr)this.land();else if(this.a!==ANIM.fall&&this.at>.7)this.st_('air','fall',{b:.2});
  if(this.hitW&&m>.3&&!this.hitW.edge){const w=this.hitW,d=(I.mx*w.nx+I.mz*w.nz)/m;if(d<-.25&&this.v.y<9&&w.c&&w.c.y1-this.p.y>1.2&&this.wallC<3)this.wallrun(w)}}
 wallrun(w){this.wallC++;const I=this.in;let tx=-w.nz,tz=w.nx;const s=tx*this.v.x+tz*this.v.z;const d=-(I.mx*w.nx+I.mz*w.nz)/max(.01,hypot(I.mx,I.mz));this.wu=d>.86?1:0;if(s<0){tx=-tx;tz=-tz}this.wt=[tx,tz];this.wn=[w.nx,w.nz];this.wc=w.c;this.st_('wall',null,{b:.09});this.v.y=this.wu?11.5:4.6;this.aj=0;this.ad=0;this.al=0;this.G.sfx('jump',this)}
 S_wall(dt){const I=this.in,[nx,nz]=this.wn,[tx,tz]=this.wt,G=this.G;const c=this.wc;const sp=this.wu?0:13.5;this.v.x=tx*sp-nx*2;this.v.z=tz*sp-nz*2;this.v.y-=(this.wu?9:7.5)*dt;this.yaw=this.wu?atan2(-nx,-nz):atan2(tx,tz);if(R()<dt*26)G.fx.p(2,this.p.x-nx*.2,this.p.y+.2,this.p.z-nz*.2,{vx:nx*2,vy:1,vz:nz*2,d:.1,s:.16,gs:.7,l:.35,c:0xe6dfe6});this.wallNear={nx,nz,t:G.time};if(this.press('jump')){this.take('jump');this.walljump();return}
  if(this.press('light')||this.press('heavy')){const T=this.tgt();this.in.light=this.in.heavy=0;if(T){this.v.x=nx*6;this.v.z=nz*6;this.p.x+=nx*.3;this.p.z+=nz*.3;this.attack(this.S.DV);return}}
  if(this.press('chase')||this.press('dash')){this.st_('air','fall',{b:.05});this.act(2);return}
  if(this.p.y>c.y1-.5&&this.wu){this.v.y=9;this.v.x=-nx*5;this.v.z=-nz*5;this.p.y=c.y1;this.st_('air','djump',{b:.06});return}
  if(!this.hitW&&this.t>.08||hypot(I.mx,I.mz)<.2&&this.t>.1||this.t>1.15||this.v.y<-6||this.gr){this.st_(this.gr?'idle':'air',this.gr?null:'fall',{b:.12})}}
 land(){const v=-(this.vyL||0),G=this.G;this.al=0;this.aj=0;this.ad=0;this.wallC=0;const run=hypot(this.in.mx,this.in.mz)>.3;G.sfx('land',this);G.fx.dust(this.p.x,this.p.y,this.p.z,v>20?16:6,v>20?5:2.4,v>20?.6:.35);if(v>26){this.st_('land','hland',{b:.04});G.fx.wave(this.p.x,this.p.y,this.p.z,2.6,0xffffff,.4);G.cam.shake(.25)}else if(run)this.st_('idle',null,{b:.12});else this.st_('land','land',{b:.05})}
 S_dash(dt){const G=this.G,I=this.in,D=this.gr?.2:.22;const k=this.t/D;const v=this.dashV*(k<1?1-.35*k:max(0,1-(k-1)*3)*.6);this.v.x=this.dd[0]*v;this.v.z=this.dd[1]*v;if(!this.gr)this.v.y=max(this.v.y,-1);this.gh-=dt;if(this.gh<=0&&this.t<D){this.gh=.035;G.ghosts.add(this.view,this.col,.26,.75)}
  if(this.hitW&&!this.gr&&this.hitW.c&&this.hitW.c.y1-this.p.y>1.2&&!this.hitW.edge&&hypot(I.mx,I.mz)>.2){this.wallC=0;this.wallrun(this.hitW);return}
  if(this.t>D*.55){if(this.press('light')&&this.gr){this.take('light');this.li=1;this.attack(this.S.D);return}if(this.press('heavy')&&this.gr){this.take('heavy');this.li=0;this.attack(this.S.DH);return}if(this.act(this.t>D?0:2))return;if(!this.gr&&this.act(0))return}
  if(this.t>D*1.15){if(this.gr){this.sprintT=I.sprint?.3:0;this.st_('idle',null,{b:.14})}else{this.v.x*=.5;this.v.z*=.5;this.st_('air','fall',{b:.12})}}}
 S_chase(dt){const G=this.G,T=this.tgt();if(!T||this.t>.85){this.st_('air','fall');return}const tx=T.p.x-this.p.x,ty=T.p.y+(T.gr?.15:0)-this.p.y,tz=T.p.z-this.p.z,d=hypot(tx,ty,tz);this.yaw=atan2(tx,tz);const s=min(52,22+this.t*110);const st=1.35;this.pit=-atan2(ty,hypot(tx,tz));if(d<st+s*dt*1.2){this.p.x=T.p.x-tx/d*st;this.p.z=T.p.z-tz/d*st;this.p.y=T.p.y+.05;this.v={x:T.v.x*.5,y:max(0,T.v.y*.5),z:T.v.z*.5};this.gr=T.gr;this.float=.4;if(!T.gr){this.al=0;T.float=max(T.float,.3);T.v.x*=.25;T.v.z*=.25;if(T.v.y<0)T.v.y=1}G.fx.d(0,this.p.x,this.p.y+1,this.p.z,1.6,.25,this.col,{q:quatUp(tx/d,ty/d,tz/d)});if(this.press('chase')&&this.st>=.5){// vanish behind
     this.take('chase');this.vanish(T);return}if(this.press('heavy')){this.take('heavy');this.attack(this.gr?this.S.H[0]:this.S.AH);return}if(this.press('light')){this.take('light');this.li=1;this.attack(this.gr?this.S.L[0]:this.S.A[0]);return}this.st_(this.gr?'idle':'air',this.gr?null:'fall',{b:.06});this.float=.25;return}
  this.v.x=tx/d*s;this.v.y=ty/d*s;this.v.z=tz/d*s;this.gh-=dt;if(this.gh<=0){this.gh=.03;G.ghosts.add(this.view,this.col,.24,.7)}G.fx.p(1,this.p.x+(R()-.5),this.p.y+.8+(R()-.5),this.p.z+(R()-.5),{vx:-this.v.x*.2,vy:-this.v.y*.2,vz:-this.v.z*.2,s:.06,l:.2,c:this.col,k:1.4})}
 vanish(T,side=1.3){const G=this.G;G.fx.d(5,this.p.x,this.p.y+.05,this.p.z,.9,.3,0x120a1a,{a:.6});G.ghosts.add(this.view,this.col,.35,1);for(let i=0;i<8;i++)G.fx.p(1,this.p.x+(R()-.5)*.6,this.p.y+R()*1.7,this.p.z+(R()-.5)*.6,{vy:(R()-.5)*10,s:.05,l:.2,c:this.col,k:1.4});const f=T.fwd();const dx=T.p.x-this.p.x,dz=T.p.z-this.p.z,d=hypot(dx,dz)||1;this.p.x=T.p.x+dx/d*side;this.p.z=T.p.z+dz/d*side;this.p.y=T.p.y;this.gr=T.gr;this.face(T);this.rig.fresh=true;this.inv=.15;this.v={x:0,y:0,z:0};this.float=.35;G.sfx('vanish',this);this.st_(this.gr?'idle':'air',this.gr?null:'fall',{b:0});if(this.pid===0)G.cam.kick(6,.2)}
 S_attack(dt){const G=this.G,m=this.mv,t=this.t*this.sp;if(!m){this.st_('idle');return}const T=this.mt&&!this.mt.dead?this.mt:null;
  if(m.dive){this.v.x=this.dv[0];this.v.y=this.dv[1];this.v.z=this.dv[2];if(R()<dt*60)G.ghosts.add(this.view,this.col,.2,.6);if(this.gr||this.t>1.2||this.connected){if(this.gr){G.fx.crater(this.p.x,this.p.y,this.p.z,1.4,this.col,G.rock);G.sfx('slam',this);G.cam.shake(.4)}if(this.connected){this.v.x*=-.15;this.v.z*=-.15;this.v.y=8;this.st_('air','djump',{b:.05});this.al=0;this.aj=0}else this.st_('land','hland',{b:.05});return}}
  else{const h0=m.hits[min(this.hi,m.hits.length-1)],ht=h0.t;// lunge: arrive in range exactly as the blow lands
   if(T&&t<ht&&!m.still){const dx=T.p.x-this.p.x,dz=T.p.z-this.p.z,d=hypot(dx,dz)||1;const want=max(0,d-(h0.cut?1.75:1.2)-(m.through?-3:0));const left=max(ht-t,.02)/this.sp;const mx=m.run||(m.step/.1);let s=min(want/left,mx,34);if(d>m.step+h0.r+1.2)s=min(s,m.step/ht);this.v.x=dx/d*s;this.v.z=dz/d*s;this.yaw+=wrap(atan2(dx,dz)-this.yaw)*min(1,dt*22);if(!this.gr){const dy=T.p.y-.05-this.p.y;this.v.y=cl(dy/left,-16,16)}}
   else if(t<ht&&!T){const f=this.fwd(),s=m.run||m.step*1.6;this.v.x=lerp(this.v.x,f[0]*s,min(1,dt*20));this.v.z=lerp(this.v.z,f[1]*s,min(1,dt*20))}
   else if(m.through&&t<ht+.12){}else this.fric(dt,this.gr?13:5);
   if(!this.gr&&T&&t>=ht&&this.connected&&!T.gr){this.v.y=cl((T.p.y-.05-this.p.y)*7,-7,7);this.float=max(this.float,.05)}
   if(!this.gr&&this.float>0&&!T)this.v.y*=exp(-6*dt)}
  while(m.sl&&this.slI<m.sl.length&&t>=m.sl[this.slI][0]){const s=m.sl[this.slI++];G.slash(this,s[1],s[2])}
  while(this.hi<m.hits.length&&t>=m.hits[this.hi].t){const h=m.hits[this.hi];if(h.hold&&t<h.t+h.hold&&!this.connected){if(this.strike(h))this.connected=true;break}if(!h.hold||t>=h.t+.045){}if(this.strike(h))this.connected=true;if(!h.hold){if(m.crater&&!this.cr&&this.gr&&h===m.hits[m.hits.length-1]){this.cr=true;const f=this.fwd();G.fx.crater(this.p.x+f[0]*1.1,this.p.y,this.p.z+f[1]*1.1,m.crater,this.col,G.rock);G.cam.shake(.5);G.sfx('slam',this)}this.hi++;this.hitSet.clear()}else{if(t>h.t+h.hold)this.hi++;break}}
  if(t>=m.cancel||this.connected&&t>m.hits[m.hits.length-1].t+.05){const chain=t>=m.cancel?0:2;if(m.launcher&&this.connected&&(this.press('jump')||this.press('light'))&&T){this.take('jump');this.take('light');this.gr=false;this.v.y=13.4;this.p.y+=.1;this.al=0;this.aj=0;this.ad=0;this.float=0;this.st_('air','jump',{b:.05});this.follow=T;G.fx.dust(this.p.x,this.p.y,this.p.z,8,3,.4);G.sfx('jump',this);return}
   if(this.act(chain===0?0:2))return}
  if(t>=m.dur){if(this.gr)this.st_('idle',null,{b:.1});else this.st_('air','fall',{b:.12})}else if(this.gr&&m.anim===this.S.AH.anim&&t>m.hits[0].t+.06){this.land()}
  else if(t>m.cancel+.06&&this.gr&&hypot(this.in.mx,this.in.mz)>.5)this.st_('idle',null,{b:.14})}
 S_special(dt){const s=this.sm,G=this.G;this.fric(dt,this.gr?12:5);if(!this.gr&&this.float>0)this.v.y*=exp(-7*dt);while(this.ev<s.ev.length&&this.t*this.as>=s.ev[this.ev][0]){const e=s.ev[this.ev++];e[1](this,G)}if(s.tick)s.tick(this,G,dt,this.t*this.as);if(this.s!=='special')return;if(this.t*this.as>(s.cancel||s.dur)&&this.act(0))return;if(this.t*this.as>=s.dur)this.st_(this.gr?'idle':'air',this.gr?null:'fall',{b:.12})}
 S_power(dt){this.fric(dt,14);this.v.y=max(this.v.y,-2);if(this.t>1.1)this.st_(this.gr?'idle':'air',this.gr?null:'fall',{b:.12})}
 S_guard(dt){this.fric(dt,16);const T=this.tgt();if(T)this.face(T,min(1,dt*16));if(!this.gr){this.st_('air','fall');return}if(this.stun>0){this.stun-=dt;return}if(this.press('dash')||this.press('jump')||this.press('chase')||this.press('s1')||this.press('s2')||this.press('s3')||this.press('light')||this.press('heavy')){if(this.act(0))return}if(!this.in.guard&&this.t>.12)this.st_('idle',null,{b:.1})}
 S_parry(dt){this.fric(dt,14);if(this.t>.08&&this.act(0))return;if(this.t>.32)this.st_('idle',null,{b:.1})}
 S_hurt(dt){this.fric(dt,this.gr?7:1.2);this.stun-=dt;if(this.breaker())return;if(this.gr&&this.stun<=0){this.st_('idle',null,{b:.12});this.li=0}}
 breaker(){if(this.press('dash')&&this.en>=35&&this.t>.05){this.take('dash');this.en-=35;const G=this.G,A=this.by;G.fx.burst(this.p.x,this.p.y+1,this.p.z,this.col,.9);G.cam.shake(.35);G.slow(.35,.28);G.callout(this,'Flash escape');if(A&&!A.dead){this.vanish(A,1.8);A.lag=0;this.inv=.5}this.takenT=.01;return true}return false}
 // launched, blasted, slammed: airborne and helpless
 S_fly(dt){const G=this.G;if(this.breaker())return;const sp=hypot(this.v.x,this.v.z);if(sp>12&&R()<dt*40)G.fx.p(2,this.p.x,this.p.y+.7,this.p.z,{vx:this.v.x*.2,vz:this.v.z*.2,d:.1,s:.2,gs:.8,l:.4,c:0xf0eaf2,a:.8});if(sp>17&&(this.gh=(this.gh||0)-dt)<0){this.gh=.05;G.ghosts.add(this.view,this.by?this.by.col:this.col,.22,.4)}
  if(this.kind!=='slam')this.v.x*=exp(-.55*dt),this.v.z*=exp(-.55*dt);
  if(this.hitW&&sp>13&&this.t>.03){const w=this.hitW;if(w.c&&w.c.prop)G.smash(w.c.prop,this.v.x,this.v.z,this);else{this.v={x:0,y:0,z:0};this.yaw=atan2(w.nx,w.nz);this.st_('splat','wall',{b:.03});this.wn=[w.nx,w.nz];this.gr=false;this.lag=.09;const q=quatUp(w.nx,0,w.nz);const x=this.p.x-w.nx*.3,z=this.p.z-w.nz*.3,y=this.p.y+1;if(w.c)G.fx.d(1,x+w.nx*.04,y,z+w.nz*.04,2.1,4,0xffffff,{q});else G.fx.ball(1,0,0,0,G.world.R+1,.5,this.by?this.by.col:0x88ccff,{a:.9});G.fx.d(0,x,y,z,3.2,.4,0xffffff,{q});for(let i=0;i<14;i++){const a=R()*6.28,s=2+R()*5;G.fx.chunk(x,y+(R()-.5),z,.06+R()*.14,w.c?G.rock:0x9fd8ff,w.nx*s+cos(a)*2,3+R()*4,w.nz*s+sin(a)*2,1.6)}G.fx.dust(x,y,z,12,5,.6);G.cam.shake(.55);G.sfx('wall',this);this.hurt(18,this.by);return}}
  if(this.gr&&this.t>.04){const v=-(this.vyL||0);if(this.kind==='slam'&&v>18&&!this.gb){this.gb=1;this.gr=false;this.v.y=10.5;this.v.x*=.4;this.v.z*=.4;this.kind='juggle';this.st_('fly','juggle',{b:.05});this.stun=.9;G.fx.crater(this.p.x,this.p.y,this.p.z,2.4,this.by?this.by.col:0xffffff,G.rock);G.cam.shake(.75);G.sfx('slam',this);this.lag=.07;return}
   G.fx.dust(this.p.x,this.p.y,this.p.z,8,3.4,.45);G.sfx('thud',this);if(v>9&&!this.bn){this.bn=1;this.gr=false;this.v.y=v*.24;this.v.x*=.6;this.v.z*=.6;this.t=0;return}this.st_('down',this.kind==='slam'?'floorface':'floor',{b:.06});this.inv=0}
  else if(this.t>.35&&this.stun<this.t&&this.kind!=='slam'){// air recovery
   if(this.press('jump')||this.press('dash')){this.in.jump=this.in.dash=0;this.inv=.35;this.v.x*=.3;this.v.z*=.3;this.v.y=6;this.st_('tech','tech',{b:.06});G.fx.d(0,this.p.x,this.p.y+.6,this.p.z,1.6,.3,this.col);G.sfx('jump2',this)}}}
 S_tech(dt){this.fric(dt,2);if(this.t>.4||this.gr){this.aj=0;this.ad=0;this.st_(this.gr?'idle':'air',this.gr?null:'fall',{b:.1})}}
 S_splat(dt){this.v={x:0,y:this.t<.45?0:-9,z:0};if(this.breaker())return;if(this.t>.45&&this.gr){this.st_('down','floorface',{b:.12})}}
 S_down(dt){this.fric(dt,6);if(this.t<.12)return;const I=this.in;if(this.t>.18&&(this.press('jump')||this.press('dash')||hypot(I.mx,I.mz)>.5)||this.t>.85){I.jump=I.dash=0;this.inv=.55;const m=hypot(I.mx,I.mz);if(m>.3){this.v.x=I.mx/m*9;this.v.z=I.mz/m*9}this.st_('getup','kip',{b:.08});this.takenT=.01}}
 S_getup(dt){this.fric(dt,4);if(this.t>.46)this.st_('idle',null,{b:.1})}
 S_cine(dt){this.v={x:0,y:0,z:0};if(this.cin)this.cin(this,dt)}
 S_win(){this.fric(.016,14)}
 // ------------------------------------------------ hits
 strike(h){const G=this.G;let any=false;const f=this.fwd();for(const o of G.fighters){if(o.team===this.team||o.dead||this.hitSet.has(o))continue;const dx=o.p.x-this.p.x,dz=o.p.z-this.p.z,d=hypot(dx,dz),dy=o.p.y+o.h*.5-(this.p.y+this.h*.5);if(d>h.r+o.r||abs(dy)>h.v)continue;const an=abs(wrap(atan2(dx,dz)-this.yaw));if(an>h.a&&d>.85)continue;this.hitSet.add(o);if(G.hit(this,o,h))any=true}
  for(const p of G.world.props){if(p.dead||p.y>this.p.y+2.2)continue;const dx=p.x-this.p.x,dz=p.z-this.p.z,d=hypot(dx,dz);if(d<h.r+p.r&&(dx*f[0]+dz*f[1])/(d||1)>.2)G.smash(p,f[0]*16*h.w,f[1]*16*h.w,this,h.d)}return any}
 hurt(d,by){d*=(this.def.arm||1);this.hp=max(this.G.ctx?.T_===this&&this.s==='cine'?1:0,this.hp-d);if(by){by.stats.dmg+=d;by.comboD+=d}if(this.hp<=0&&!this.dead&&!this.G.noKO)this.G.ko(this,by);return d}
 react(k,dx,dz,push,up,stun,by){this.by=by;this.li=0;this.stun=stun;this.kind=k;this.bn=0;const an=atan2(-dx,-dz);
  if(k==='launch'||k==='blast'||k==='slam'||k==='juggle'||!this.gr){if(!this.gr&&(k==='gut'||k==='head'||k==='side'||k==='stagger'))k=this.kind='juggle';this.yaw=an;this.gr=false;if(k==='juggle'){this.v.x=dx*push*.35;this.v.z=dz*push*.35;this.v.y=max(3.4-this.juggle*.12,1.2);this.float=max(.05,.34-this.juggle*.016);this.juggle++}else{this.v.x=dx*push;this.v.z=dz*push;this.v.y=up;this.float=0;if(k==='slam')this.gb=this.gb&&this.takenT>0?this.gb:0;if(k!=='slam')this.gb=0;this.p.y+=.05}
   this.st_('fly',k==='slam'?'slam':k==='juggle'?'juggle':k==='launch'?'launch':(R()<.3?'spinout':'blast'),{b:.035})}
  else{this.yaw=k==='side'?this.yaw:an;this.v.x=dx*push;this.v.z=dz*push;this.st_('hurt',k==='stagger'?'stagger':k,{b:.03})}}
 // ------------------------------------------------ physics
 phys(dt){const G=this.G,W=G.world,p=this.p,v=this.v;if(this.s==='cine')return;if(!this.gr){const g=this.float>0?GRAV*.12:this.s==='fly'?GRAV*.82:this.s==='wall'||this.s==='chase'||(this.s==='dash')?0:GRAV;v.y-=g*dt;if(v.y<-40)v.y=-40}
  const n=max(1,Math.ceil(hypot(v.x,v.z)*dt/.35));this.hitW=null;for(let i=0;i<n;i++){p.x+=v.x*dt/n;p.z+=v.z*dt/n;const w=W.clip(p,this.r,this.h);if(w)this.hitW=w}
  if(this.hitW&&!this.gr)this.wallNear={nx:this.hitW.nx,nz:this.hitW.nz,t:G.time};
  const g=W.ground(p.x,p.z,p.y+(this.gr?.35:0));if(this.gr){if(p.y-g>.36){this.gr=false}else{p.y=g;v.y=0}}else{p.y+=v.y*dt;if(p.y<=g&&v.y<=0){this.vyL=v.y;p.y=g;v.y=0;this.gr=true;if(this.s==='air')this.land()}}
  if(p.y<-30){p.x*=.5;p.z*=.5;p.y=12;v.x=v.z=0;v.y=-2;this.hurt(60,this.by);this.rig.fresh=true}
  // bodies push each other apart
  if(this.s!=='dash'&&this.s!=='fly')for(const o of G.fighters){if(o===this||o.dead||o.s==='fly'||o.s==='cine'||o.s==='dash')continue;const dx=p.x-o.p.x,dz=p.z-o.p.z,d=hypot(dx,dz),m=this.r+o.r+.2;if(d<m&&abs(p.y-o.p.y)<1.4){const k=(m-d)*.5*min(1,dt*22)/(d||1);p.x+=(dx||.01)*k;p.z+=(dz||.01)*k}}}
 // ------------------------------------------------ animation
 loco(dt,o){const C=this.G.clips,v=hypot(this.v.x,this.v.z),H=this.hipH,S=this.S;const idle=S.idle;C.sample(idle,this.G.time*1.0+this.def.seed,PA,true);PA[NB*4+1]-=.035;if(v<.35){o.set(PA);this.phase=0;return}
  const J=C.get('jog'),N=C.get(this.def.run||'run-stealth'),Sp=C.get(this.def.sprint||'sprint');const sJ=J.s*H,sN=N.s*H,sS=Sp.s*H;let a,b,w;if(v<sJ){a=null;b=J;w=cl(v/3,0,1)}else if(v<10.5){a=J;b=N;w=cl((v-sJ)/(8-sJ),0,1)}else{a=N;b=Sp;w=cl((v-10.5)/3.5,0,1)}
  const len=c=>c.s*H*c.d;const L=a?lerp(len(a),len(b),w):len(b);this.phase=(this.phase+v*dt/L*(v>11?.86:1))%1;C.sample(b,this.phase*b.d,PB,true);if(a){C.sample(a,this.phase*a.d,PC,true);blend(PB,PC,PB,w)}else blend(PB,PA,PB,w);o.set(PB);
  if(v>11&&this.def.armsBack!==0){const u=cl((v-11)/3,0,1)*.9;for(const s of['left','right']){const m=s==='left'?1:-1;const q=qeul(.95,m*.25,-m*1.15);const k=B[s+'UpperArm']*4;lerpQ(o,k,q,u);lerpQ(o,B[s+'LowerArm']*4,qeul(0,-m*.18,0),u)}}
  if(v>9.5){this.x.ln=cl((v-9.5)/5,0,1)*.2}
  // steps kick up dust on foot falls
  const f=this.phase<.5?0:1;if(f!==this.ff){this.ff=f;if(v>5){this.G.sfx('step',this);if(v>9)this.G.fx.dust(this.p.x,this.p.y,this.p.z,1,1.2,.22)}}}
 spec(a,t,o){let i=0;while(i<a.length-1&&a[i+1].t<=t)i++;const A=a[i],D=a[min(i+1,a.length-1)],C=this.G.clips;let u=D===A?1:cl((t-A.t)/(D.t-A.t),0,1);u=(E[D.e]||E.l)(u);if(A.c===D.c&&!A.m===!D.m){C.sample(A.c,lerp(A.ct,D.ct,u),o,false);if(A.m)mirror(o,o)}else{C.sample(A.c,A.ct,o,false);if(A.m)mirror(o,o);C.sample(D.c,D.ct,PB,false);if(D.m)mirror(PB,PB);blend(o,o,PB,u)}for(const q of['y','p','r','h','tw','ln'])this.x[q]=lerp(A[q]||0,D[q]||0,u)}
 animate(dt,real){const G=this.G,X=this.x,rig=this.rig,o=this.pose;if(dt>0||!this.posed){for(const q in X)X[q]=0;if(this.a)this.spec(this.a,this.at,PA0);else if(this.s==='wall'){G.clips.sample('wall-run',(this.phase=(this.phase+dt*1.9)%10)*.708,PA0,true)}else this.loco(dt,PA0);
   if(this.bt>0){this.bt-=dt;const w=1-max(0,this.bt)/this.bd,e=w*w*(3-2*w);blend(PA0,this.snap,PA0,e);for(const q in X)X[q]=lerp(this.snapX[q],q==='y'||q==='p'?(e<1?this.snapX[q]+wrap(X[q]-this.snapX[q]):X[q]):X[q],e)}o.set(PA0);this.posed=true}
  PD.set(o);// procedural layer on top: lean, twist, breathing, look-at
  const br=sin(G.time*2.3+this.def.seed)*.018;rotBone(PD,B.spine,X.ln*.45,X.tw*.3,0);rotBone(PD,B.chest,X.ln*.3+br,X.tw*.4,0);rotBone(PD,B.upperChest,X.ln*.2,X.tw*.25,0);rotBone(PD,B.head,-X.ln*.45,-X.tw*.75,0);PD[NB*4+1]+=X.h;
  const T=this.tgt();if(T&&(this.s==='idle'||this.s==='land'||this.s==='guard'||this.s==='air')){const a=wrap(atan2(T.p.x-this.p.x,T.p.z-this.p.z)-this.yaw);const k=abs(a)<1.7?1:0;this.look=(this.look||0)+(cl(a,-1.1,1.1)*k-(this.look||0))*min(1,real*8);const dy=atan2(T.p.y-this.p.y,max(1,this.dist(T)));rotBone(PD,B.head,-cl(dy,-.5,.6)*.7*k,this.look*.7,0);rotBone(PD,B.neck,0,this.look*.25,0);rig.eye[1]=cl(this.look,-.25,.25)*.6}else this.look=(this.look||0)*.9;
  // root orientation
  const r=rig.root;const jx=this.shake?(R()-.5)*this.shake:0,jz=this.shake?(R()-.5)*this.shake:0;r.x=this.p.x+jx;r.y=this.p.y;r.z=this.p.z+jz;const yw=[0,sin(this.yaw/2),0,cos(this.yaw/2)];r.pivot=this.hipH*.95;
  if(this.s==='wall'){const[nx,nz]=this.wn;const w=min(1,this.t*9);if(this.wu){r.pivot=0;qeul(-1.35*w,0,0,Q);qmul(r.q,0,yw,0,Q,0);r.x+=nx*.0;r.z+=nz*.0}else{const s=sign(sin(this.yaw)*nz-cos(this.yaw)*nx)||1;r.pivot=0;qeul(-.12,0,s*.95*w,Q);qmul(r.q,0,yw,0,Q,0)}}
  else{let pit=X.p;if(this.s==='chase')pit+=(this.pit||0)*1+1.45*0;qeul(pit,X.y,X.r-(this.a?0:this.sway*.9),Q);qmul(r.q,0,yw,0,Q,0)}
  if(this.s==='chase'){}
  rig.grip[0]+=((this.grip0??1)-rig.grip[0])*.3;rig.grip[1]+=((this.grip1??1)-rig.grip[1])*.3;
  rig.solve(PD,dt>0?dt:0,null);if(this.gr&&!this.dead)this.plant(dt);rig.springsDone=0;
  // face
  this.blinkT-=real;if(this.blinkT<-.12)this.blinkT=1.5+R()*3;const bl=this.blinkT<0?1:0;const S=this.s;this.view.expr(S==='hurt'||S==='fly'||S==='splat'?{sorrow:.7,wow:.35,o:.5}:this.dead||S==='down'?{blink:1,sorrow:.4}:S==='attack'||S==='special'||S==='power'?{angry:.75,a:this.lag>0||S!=='attack'?.6:.25}:S==='win'?{fun:.8,joy:.2}:{angry:.35,blink:bl});
  const U=this.view.u;if(U.flashA.value>0&&this.freeze<=0)U.flashA.value=max(0,U.flashA.value-real*9);if(this.odT>0)U.auraA.value=.75+.25*sin(G.time*18);else if(S!=='charge'&&U.auraA.value>0)U.auraA.value=max(0,U.auraA.value-real*3);
  this.view.sync();if(this.gear)this.gear.step(real,this)}
 // keep standing feet where they landed instead of letting them slide
 plant(dt){if(this.s==='wall'||this.x.p||abs(this.x.y)>.05&&this.s!=='idle')return void(this.foot[0].on=this.foot[1].on=false);const v=hypot(this.v.x,this.v.z);const rig=this.rig,A=rig.A,ik=[];const base=A.rest[A.hb[B.leftFoot]*3+1]*rig.scale;let dy=0;
  for(const i of[0,1]){const b=A.hb[i?B.rightFoot:B.leftFoot]*3,F=this.foot[i];const x=rig.wp[b],y=rig.wp[b+1]-this.p.y,z=rig.wp[b+2];const low=y<base+.045;if(this.s==='idle'&&v>.6){F.on=false;continue}
   if(F.on){const d=hypot(x-F.x,z-F.z);if(d>.3||y>base+.13){F.on=false;F.w=1;F.ox=F.x-x;F.oz=F.z-z}else{ik.push({l:!i,leg:1,x:F.x,y:max(rig.wp[b+1],this.p.y+base),z:F.z})}}
   else if(low){F.on=true;F.x=x;F.z=z;F.w=0}
   if(!F.on&&F.w>0){F.w-=dt*9;const k=max(0,F.w);if(k>0)ik.push({l:!i,leg:1,x:x+F.ox*k,y:max(rig.wp[b+1],this.p.y+base),z:z+F.oz*k})}
   if(!F.on&&y<base-.012&&!ik.some(q=>q.l===!i))ik.push({l:!i,leg:1,x,y:this.p.y+base,z})}
  if(ik.length){rig.ik(ik);rig.holdSprings();rig.write()}}
 dispose(){for(const m of this.view.meshes)this.G.scene.remove(m);this.G.shadow?.remove(this.view.mainMesh);this.gear?.dispose?.();this.rig.tex.dispose()}
}
const PA0=pose(),PD=pose(),Q=[0,0,0,1];
function lerpQ(o,k,q,u){let s=o[k]*q[0]+o[k+1]*q[1]+o[k+2]*q[2]+o[k+3]*q[3]<0?-u:u,v=1-u;const a=o[k]*v+q[0]*s,b=o[k+1]*v+q[1]*s,c=o[k+2]*v+q[2]*s,d=o[k+3]*v+q[3]*s,l=1/hypot(a,b,c,d);o[k]=a*l;o[k+1]=b*l;o[k+2]=c*l;o[k+3]=d*l}
// quaternion turning +Y to a direction
export function quatUp(x,y,z){const l=hypot(x,y,z)||1;x/=l;y/=l;z/=l;const w=1+y;if(w<1e-4)return[1,0,0,0];const a=z,c=-x,n=hypot(a,c,w);return[a/n,0,c/n,w/n]}
