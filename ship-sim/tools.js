'use strict';
// Hand tools as machines: each has a weight, a speed and a limit, and works on the steel through the same forces everything else does.
const LIFT=[0,5000,14000,48000]; // tonnes: a big sheerleg, the largest crane ships, the largest lifting ship
class Rig{
  constructor(g){this.g=g;this.clear()}
  clear(){this.ham=[];this.saws=[];this.burn=[];this.ball=null;this.jaw=null;this.mag=null;this.blade=null;this.pad=null;this.yrs=0;this.grip=null;this.wh=null}
  let(){const g=this.g;this.ball=this.jaw=this.mag=this.blade=this.pad=this.grip=this.wh=null;if(this.yrs>1)g.say(`About ${Math.round(this.yrs)} years of sea water`);this.yrs=0}
  get dt(){return this.g.S.P[27]}
  bits(x,y,n,v,k=4,l=.5,s=.13){const M=this.g.M,uw=y<M.etaAt(x);for(let i=0;i<n;i++)M.jemit(x,y,(Math.random()-.5)*v,(Math.random()-.2)*v*.8,uw?1.6:l,uw?.3:s,uw?0:k)}
  // ---- a 25 tonne hydraulic hammer. On a deck it comes down from above; on the side it swings in and beats the plating open
  hammer(x,y,size){const{M,L}=this.g;if(this.ham.length>3)return;const r=(1.1+L()*.0045)*size,top=M.nearest(x,y+r*2.4,r*1.6)<0;this.ham.push({x,y:top?y+7+r:y,ty:y,r,v:top?-3:0,t:0,top,m:25000*size*size/2})}
  // ---- a wire saw: it runs down the line you drew and nowhere else
  saw(a,b,x,y){const d=Math.hypot(x-a,y-b),{S}=this.g,s=S.i32('refA',8)[0];this.saws.push({a,b,u:(x-a)/d,v:(y-b)/d,d,t:0,sp:d/Math.max(.45,Math.min(2.4,d/55)),n:0,r:s,x0:S.nx[s],y0:S.ny[s]})}
  // ---- a thermal lance: burns through in under a second, wider while you hold it there
  lance(x,y,r){if(this.burn.length<14)this.burn.push({x,y,r,t:0})}
  step(dt){const g=this.g,{S,M,snd,R}=g;
    for(const h of this.ham){h.t+=dt;if(h.top){h.v-=19.6*dt;h.y+=h.v*dt;if(M.nearest(h.x,h.y-h.r*.5,h.r*1.1)>=0||h.y<h.ty-14){const n=M.impact(h.x,h.y-h.r*.6,h.r*1.9,0,h.v,h.m);if(n){M.batter(h.x,h.y-h.r*1.3,h.r*1.2,.4);g.batterPeople(h.x,h.y,h.r+1);snd.shot('clang',.9,.55);snd.shot('boom',.25,1.7);this.bits(h.x,h.y-h.r,14,16);R.shake=Math.max(R.shake,.5)}h.k=1}}
      else if(h.t>.34){const n=M.batter(h.x,h.y,h.r*1.25,.42);if(n){M.impact(h.x,h.y,h.r*1.6,(Math.random()-.5)*5,-2.5,h.m);g.batterPeople(h.x,h.y,h.r);snd.shot('clang',.9,.6);snd.shot('boom',.22,1.8);this.bits(h.x,h.y,16,18);R.shake=Math.max(R.shake,.45)}h.k=1}}this.ham=this.ham.filter(h=>!h.k);
    for(const s of this.saws){const t0=s.t;s.t=Math.min(s.d,s.t+s.sp*dt);const ox=S.nx[s.r]-s.x0,oy=S.ny[s.r]-s.y0,D=g.DX(),b=Math.max(0,t0-D*1.6),X=s.a+ox,Y=s.b+oy;s.n+=M.cut(X+s.u*b,Y+s.v*b,X+s.u*s.t,Y+s.v*s.t);s.hx=X+s.u*s.t;s.hy=Y+s.v*s.t;const on=M.nearest(s.hx,s.hy,D*1.4)>=0;if(on){for(let i=0;i<3;i++)this.bits(s.hx,s.hy,1,20);if((s.q=(s.q||0)-dt)<0){s.q=.16;snd.shot('scrape',.5,1.9);snd.shot('tear',.22,1.8)}R.shake=Math.max(R.shake,.12)}if(s.t>=s.d){s.k=1;g.cutDone(s.n)}}this.saws=this.saws.filter(s=>!s.k);
    for(const b of this.burn){b.t+=dt;if(b.t<.8){const n=M.batter(b.x,b.y,b.r*(.35+.65*b.t/.8),dt*2.6);if(n){this.bits(b.x+(Math.random()-.5)*b.r,b.y+(Math.random()-.5)*b.r,2,9,4,.7,.16);if(b.y>M.etaAt(b.x))M.warm(b.x,b.y,b.r+.8,900,.03);if((b.q=(b.q||0)-dt)<0){b.q=.3;snd.shot('steam',.3,1.6)}}else if(b.t>.1)b.k=1}else b.k=1}this.burn=this.burn.filter(b=>!b.k)}
  // held tools, once per tick, with the finger at x,y
  hold(tool,x,y,size){const g=this.g,{S,M,snd,R,L}=g,dt=this.dt,l=L();
    if(tool==='cut'){const b=this.blade||(this.blade={x,y}),d=Math.hypot(x-b.x,y-b.y),v=(12+l*.09)*dt;if(d>.2){const k=Math.min(1,v/d),X=b.x+(x-b.x)*k,Y=b.y+(y-b.y)*k,u=(x-b.x)/d,w=(y-b.y)/d,D=g.DX()*1.3;M.cut(b.x-u*Math.min(D,b.run||0),b.y-w*Math.min(D,b.run||0),X,Y);b.run=(b.run||0)+d*k;b.x=X;b.y=Y}if(M.nearest(b.x,b.y,g.DX())>=0){this.bits(b.x,b.y,2,11,4,.8,.17);M.warm(b.x,b.y,g.DX()*1.1,1000,.02);if((b.q=(b.q||0)-dt)<0){b.q=.3;snd.shot('steam',.35,1.5)}}}
    else if(tool==='ball'){const r=(.8+l*.0032)*size,m=16441*r*r,c=9+l*.05;let b=this.ball;if(!b)b=this.ball={x:x-c*.55,y:y+c*.17,vx:0,vy:0,px:x,py:y+c,r,c};const mv=(9+l*.05)*dt,ex=x-b.px,ey=y+c-b.py,e=Math.hypot(ex,ey);if(e>0){const k=Math.min(1,mv/e,dt*7);b.px+=ex*k;b.py+=ey*k}
      const uw=b.y<M.etaAt(b.x);b.vy-=9.81*(uw?.87:1)*dt;if(uw){const q=1-dt*.5;b.vx*=q;b.vy*=q}b.x+=b.vx*dt;b.y+=b.vy*dt;const dx=b.x-b.px,dy=b.y-b.py,d=Math.hypot(dx,dy)||1;if(d>c){const nx=dx/d,ny=dy/d;b.x=b.px+nx*c;b.y=b.py+ny*c;const v=b.vx*nx+b.vy*ny,pv=(ex*nx+ey*ny)*Math.min(1,mv/(e||1),dt*7)/dt;if(v>pv){b.vx-=(v-pv)*nx;b.vy-=(v-pv)*ny}}b.vx*=1-dt*.12;
      const n=M.impact(b.x,b.y,r*1.25,b.vx,b.vy,m);if(n){const h=S.f32('bv',4);b.vx=h[0];b.vy=h[1];const v=h[2];if(v>3&&(b.q||0)<=0){b.q=.25;const k=Math.min(1,v/14);snd.shot('clang',.8*k,.5);snd.shot('boom',.4*k,1.5);this.bits(b.x,b.y,6+v|0,v*1.4);R.shake=Math.max(R.shake,.6*k);g.batterPeople(b.x,b.y,r+.6)}if(v>5)M.batter(b.x,b.y,r,.006*v)}b.q=(b.q||0)-dt;this.load=null}
    else if(tool==='press'){const j=this.jaw||(this.jaw={x,g:l*.10*size+g.DX()*5,w:l*.04*size+1,k:1});j.x+=(x-j.x)*Math.min(1,dt*3);j.y=j.y??y;j.y+=(y-j.y)*Math.min(1,dt*1.2);const F=[0,3e8,8e8,2.4e9][size],v=1.8;j.g0=j.g0||j.g;j.k=M.press(j.x,j.w,j.y-j.g,j.y+j.g,v*j.k,F);j.g=Math.max(g.DX()*.7,j.g0*.13,j.g-v*j.k*dt);if(j.k<.9&&(j.q=(j.q||0)-dt)<0){j.q=.5;snd.shot(j.k<.3?'groan':'crush',.4,.8)}}
    else if(tool==='mag'){const r=(1.4+l*.012)*size,m=this.mag||(this.mag={x,y,vx:0,vy:0,r});const ex=x-m.x,ey=y-m.y,e=Math.hypot(ex,ey)||1,v=Math.min(e*3,7+l*.03);m.vx+=(ex/e*v-m.vx)*dt*5;m.vy+=(ey/e*v-m.vy)*dt*5;m.x+=m.vx*dt;m.y+=m.vy*dt;let sk=0;for(const s of g.ships())if(s.plan.style==='wood'||s.plan.berg)sk|=1<<s.slot;m.f=M.magnet(m.x,m.y,r,1e6*2*r,sk,m.vx,m.vy);if((m.q=(m.q||0)-dt)<0){m.q=.5;snd.tone(.05,.5,100,100,'sawtooth')}}
    else if(tool==='wave'){const p=this.pad||(this.pad={x,y:M.etaAt(x)});p.x+=(x-p.x)*Math.min(1,dt*4);const t=Math.max(-9,Math.min(12,y));p.y+=Math.max(-7*dt,Math.min(7*dt,t-p.y));p.r=(6+l*.03)*size;M.odrag(p.x,p.y,p.r)}
    else if(tool==='rust'){const r=(3+l*.018)*size;M.corrode(x,y,r);this.yrs+=dt*9}
    else if(tool==='torch'){const r=(2.4+l*.007)*size;M.warm(x,y,r,1150,.0055);for(let i=0;i<3;i++)M.jemit(x+(Math.random()-.5)*r*.7,y+(Math.random()-.5)*r*.5,(Math.random()-.5)*3,4+Math.random()*4,.35,.8+r*.16,y<M.etaAt(x)?0:3);if((this.tq=(this.tq||0)-dt)<0){this.tq=.4;snd.shot('steam',.3,.6)}}
    else if(tool==='ice'){const r=(3+l*.014)*size;M.warm(x,y,r,-190,.012);for(let i=0;i<2;i++)M.jemit(x+(Math.random()-.5)*r,y+(Math.random()-.5)*r,(Math.random()-.5)*2,-1.6,2.2,1.2+r*.12,8);if((this.tq=(this.tq||0)-dt)<0){this.tq=.5;snd.shot('steam',.22,1.9)}}
    else if(tool==='vort'){const w=this.wh||(this.wh={x,t:0});w.x+=(x-w.x)*Math.min(1,dt);w.t+=dt;w.r=(20+l*.10)*size;const k=Math.min(1,w.t/5),V=10*Math.sqrt(size);M.swirl(w.x,w.r,V*k,20+w.r*.8);M.odrag(w.x,-V*V/19.6*1.2*k,w.r*.55);for(let i=0;i<5;i++){const u=Math.random()*2-1,X=w.x+u*w.r*.7;M.jemit(X,M.etaAt(X)+.2,(Math.random()<.5?-1:1)*V*(1-Math.abs(u))*k,.6,1.1,.5+Math.random()*.9,5)}}}
  // tonnes on a grapple: one spring to the finger, with a limit
  draw(R,cx,z){const g=this.g,M=g.M,S=g.S,T=R.cam.y+innerHeight/z*.5+4,ln=(a,b,c,d,r,...k)=>R.line(a-cx,b,c-cx,d,r,...k);
    for(const h of this.ham){if(h.top){ln(h.x,h.y+h.r,h.x,T,.12+h.r*.05,.16,.17,.18);ln(h.x,h.y-h.r*.45,h.x,h.y+h.r*1.4,h.r*.62,.36,.38,.39);ln(h.x-h.r*.35,h.y-h.r*.95,h.x+h.r*.35,h.y-h.r*.95,h.r*.4,.22,.23,.24);ln(h.x-h.r*.3,h.y+h.r*.9,h.x+h.r*.3,h.y+h.r*.9,h.r*.2,.86,.62,.16)}
      else{const k=1-h.t/.34,q=h.r*(.9+k*2.2),X=h.x+k*k*h.r*4,Y=h.y+k*k*h.r*3;ln(X+q*.18,Y-q*.2,X+q*.18,Y-q*.19,q*1.04,.05,.05,.06);ln(X,Y,X,Y+.01,q,.30,.31,.33);ln(X-q*.08,Y+q*.1,X-q*.08,Y+q*.11,q*.80,.40,.42,.44);ln(X-q*.3,Y+q*.36,X-q*.26,Y+q*.38,q*.22,.62,.64,.66)}}
    for(const s of this.saws)if(s.hx!==undefined){const X=s.hx,Y=s.hy;ln(s.a+S.nx[s.r]-s.x0,s.b+S.ny[s.r]-s.y0,X,Y,.10,.9,.45,.15,1);ln(X,Y,X,Y+.01,.42,1,.86,.55,1)}
    for(const b of this.burn)ln(b.x,b.y,b.x,b.y+.01,.25+Math.random()*.25,1,.92,.7,1);
    if(this.blade)ln(this.blade.x,this.blade.y,this.blade.x,this.blade.y+.01,.3+Math.random()*.25,1,.93,.72,1);
    if(this.ball){const b=this.ball;ln(b.px,b.py,b.x,b.y,.14,.2,.2,.2);ln(b.px,b.py,b.px,T,.16,.2,.2,.2);ln(b.x,b.y,b.x,b.y+.01,b.r,.19,.20,.21);ln(b.x-b.r*.3,b.y+b.r*.35,b.x-b.r*.28,b.y+b.r*.36,b.r*.35,.33,.35,.36)}
    if(this.jaw){const j=this.jaw;for(const s of[-1,1]){const Y=j.y+s*j.g;ln(j.x-j.w,Y+s*.8,j.x+j.w,Y+s*.8,.8,.50,.52,.52);ln(j.x-j.w*.9,Y+s*2.2,j.x+j.w*.9,Y+s*2.2,.9,.80,.58,.16);ln(j.x,Y+s*3,j.x,Y+s*90,Math.min(2.2,j.w*.35),.62,.64,.65);ln(j.x-.5,Y+s*3,j.x-.5,Y+s*90,.2,.85,.87,.88)}}
    if(this.mag){const m=this.mag;ln(m.x,m.y+m.r*.5,m.x,T,.14,.2,.2,.2);ln(m.x-m.r*.75,m.y,m.x+m.r*.75,m.y,m.r*.3,.20,.22,.24);ln(m.x-m.r*.8,m.y-m.r*.22,m.x+m.r*.8,m.y-m.r*.22,m.r*.12,.78,.24,.16);for(const s of[-1,1])ln(m.x+s*m.r*.6,m.y+m.r*.2,m.x,m.y+m.r*1.5,.07,.2,.2,.2)}
    if(this.pad){const p=this.pad,h=p.r*.35;ln(p.x-h,p.y+.8,p.x+h,p.y+.8,.8,.80,.58,.16);ln(p.x,p.y+1.6,p.x,T,Math.min(1,h*.25),.5,.52,.53)}
}
}
