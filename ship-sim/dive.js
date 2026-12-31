'use strict';
// A small research sub with a lamp, things to find in the wreck, and lift bags to raise her.
const FINDS=["The ship's bell","A brass telegraph","A captain's safe","A crate of china","A pocket watch, stopped","The builder's plate","A child's music box","A bosun's whistle"];
class Dive{
  constructor(g){this.g=g;this.clear()}
  clear(){this.s=null;this.bags=[];this.f=null;this.got=0;this.tx=this.ty=0;this.go=false}
  toggle(){const{S,R,ships,say}=this.g,M=S.M;if(this.s){this.s=null;return false}const w=ships()[0];M.shipinfo(0,1);let x=S.info[0]-w.plan.L*.3,y=S.info[1];const d=y<-50;y=d?y+45+w.plan.top:M.etaAt(x)-3;this.s={x,y,vx:0,vy:0,a:0,k:0,d:1};R.cam.z=Math.min(innerWidth/70,14);R.cam.x=x;R.cam.y=y;this.hide(w);say(d?`Sub away. ${this.f.length} things to find in the wreck.`:'Sub away. Hold where you want her to go.');return true}
  hide(w){if(this.f&&this.f.id===w)return;const S=this.g.S,c=[];for(let k=0;k<600&&c.length<8;k++){const q=w.c0+(Math.random()*(w.c1-w.c0)|0);if(S.cst[q]===1&&[0,3].includes(S.ctype[q])&&w.cells[q-w.c0].j*w.plan.dx>1.5&&c.every(o=>Math.abs(o.i-w.cells[q-w.c0].i)>w.plan.W/14))c.push({c:q,i:w.cells[q-w.c0].i,n:FINDS[c.length]})}this.f=c;this.f.id=w;this.got=0}
  bag(x,y){const{S,say}=this.g,M=S.M,n=M.nearest(x,y,8);if(n<0)return say('Tap the wreck');if(S.ny[n]>M.etaAt(S.nx[n])-4)return say('Bags only lift under water');if(this.bags.length>11)return say('Twelve bags is all we carry');this.bags.push({n,d:-S.ny[n],f:0,k:Math.random()*6});say(`Bag ${this.bags.length} filling`)}
  step(dt){const{S,R,ships,say,L,down}=this.g,M=S.M;
    // air in a bag swells as it rises, so a slow lift can turn into a fast one
    const pl=ships()[0].plan;for(const b of this.bags){b.f=Math.min(1,b.f+dt*.12);b.k+=dt;const x=S.nx[b.n],y=S.ny[b.n],e=M.etaAt(x);if(y>e-1.5)continue;const g=Math.min(2.2,Math.sqrt((10+b.d)/(10+e-y)));M.force(x,y,5+pl.L*.11,0,.13*b.f*g,0,0);if(g>1.6&&Math.random()<.3)M.jemit(x,y+6,Math.random()-.5,2,3,.6,0)}
    const s=this.s;if(!s)return;s.k+=dt;const dx=this.tx-s.x,dy=this.ty-s.y,d=Math.hypot(dx,dy);let ax=0,ay=0;if(this.go&&d>2){const p=Math.min(1,d/14)*7;ax=dx/d*p;ay=dy/d*p}s.vx+=(ax-(s.vx-S.P[19])*.9)*dt;s.vy+=(ay-s.vy*.9)*dt;if(Math.abs(s.vx)>.4)s.d+=(Math.sign(s.vx)-s.d)*dt*3;s.a+=(Math.atan2(s.vy,Math.abs(s.vx)+3)*.6-s.a)*dt*2;
    const nx=s.x+s.vx*dt,ny=s.y+s.vy*dt,n=M.nearest(nx,ny,1.7);if(n>=0){const a=nx-S.nx[n],b=ny-S.ny[n],q=Math.hypot(a,b)||1;const v=Math.hypot(s.vx,s.vy);s.vx=a/q*Math.max(.8,v*.4);s.vy=b/q*Math.max(.8,v*.4);if(v>2&&this.g.snd.on)this.g.snd.tone(.2,.4,240,120,'triangle')}s.x+=s.vx*dt;s.y+=s.vy*dt;
    const e=M.etaAt(s.x)-1.4,f=M.floorAt(s.x)+1.6;if(s.y>e){s.y=e;s.vy=Math.min(0,s.vy)}if(s.y<f){s.y=f;if(s.vy<-1)for(let i=0;i<4;i++)M.jemit(s.x+(Math.random()-.5)*4,f-1,(Math.random()-.5)*2,1,5,2,7);s.vy=Math.max(0,s.vy)}
    if(Math.random()<.12)M.jemit(s.x-s.d*2,s.y,-s.d,.6,3,.2,0);
    if(this.f)for(const q of this.f)if(!q.t&&Math.hypot(S.ccx[q.c]-s.x,S.ccy[q.c]-s.y)<4.6){q.t=1;this.got++;say(this.got===this.f.length?`${q.n}. That is everything she had.`:`${q.n}. ${this.got} of ${this.f.length}.`);if(this.g.snd.on)this.g.snd.tone(.2,1.4,880,870,'sine')}
    const c=R.cam;c.x+=(s.x+s.vx*1.2-c.x)*.06;c.y+=(s.y-innerHeight/c.z*.08-c.y)*.06}
  lamp(){const s=this.s;return s?[s.x+s.d*2,s.y,s.d>0?1:-1]:null}
  depth(){return this.s?Math.round(-this.s.y):0}
  draw(R,cx){const S=this.g.S;for(const b of this.bags){const x=S.nx[b.n]-cx,y=S.ny[b.n],h=5+b.f*2,r=.5+b.f*2.1;R.line(x,y,x+Math.sin(b.k)*.4,y+h,.07,.8,.78,.7);R.line(x+Math.sin(b.k)*.4,y+h,x+Math.sin(b.k)*.5,y+h+r*.7,r,.93,.66,.16)}
    const s=this.s;if(this.f&&s)for(const q of this.f)if(!q.t&&S.cst[q.c]===1){const x=S.ccx[q.c],y=S.ccy[q.c],d=Math.hypot(x-s.x,y-s.y);if(d<26){const w=.12+.08*Math.sin(s.k*5+q.c);R.line(x-cx-.35,y,x-cx+.35,y,w,1,.84,.35,1);R.line(x-cx,y-.35,x-cx,y+.35,w,1,.84,.35,1)}}
    if(!s)return;const x=s.x-cx,y=s.y,c=Math.cos(s.a*s.d),n=Math.sin(s.a*s.d),p=(u,v)=>[x+(u*c-v*n)*1,y+u*n+v*c],l=(a,b,A,B,r,...k)=>{const q=p(a*s.d,b),w=p(A*s.d,B);R.line(q[0],q[1],w[0],w[1],r,...k)};
    l(-1.6,0,1,0,.95,.93,.70,.16);l(-1.9,-1.1,1.4,-1.1,.16,.25,.27,.28);l(1.5,.05,1.5,.06,.72,.55,.78,.82,.5);l(-.4,1,-.1,1,.3,.93,.70,.16);l(-2.4,0,-2.4,.01,.5,.3,.32,.33);const w=Math.sin(s.k*18)*.8;l(-3,-w,-3,w,.1,.7,.7,.66);l(1.6,-1,2.9,-1.1,.09,.6,.62,.6);l(2,.7,2.1,.7,.18,1,.97,.8,1)}
}
