'use strict';
// Damage control parties, magazines that cook off, and lifeboats.
class Rescue{
  constructor(g){this.g=g;this.boats=[];this.on=false;this.call=false;this.t=0;this.k=0;this.site=null}
  clear(){this.boats=[];this.on=this.call=false;this.cap=1;this.t=0;this.site=null}
  step(dt){this.k++;if(this.on)this.parties(dt);if(this.k%20===0)this.cook();if(this.call)this.lower(dt);this.row(dt)}
  // working parties need people aboard and pumps need steam
  parties(dt){const{S,crew,ships}=this.g,M=S.M,s=ships()[0];if(this.k%6)return;const n=crew.n?crew.n.ab:0;if(n<2)return;let gen=0,w=-1;const hot=[];let ht=70,bestY=1e9;const wet=[];
    for(let c=s.c0;c<s.c1;c++){if(S.cst[c]!==1)continue;if(S.ctype[c]===2&&S.cfill[c]<.45&&S.clit[c])gen++;if(S.ctype[c]!==5&&S.ctype[c]!==8&&S.cfill[c]>.03&&S.cfill[c]<.92)wet.push(c);const q=S.cn[c*4];if(S.nT[q]>ht)hot.push(q)}
    // pumps: real ones move only a few percent of what a big hole lets in
    const h=s.plan.dx,cap=(this.cap||1)*(s.pumps??1)*(gen>1?.32:.06)*6/60;if(wet.length)for(let k=0;k<2;k++){const c=wet[Math.random()*wet.length|0];M.flood(S.ccx[c],S.ccy[c],h*.3,-cap*.5);if(gen>1&&Math.random()<.25){const e=M.etaAt(S.ccx[c]);let hi=s.n0;for(let i=s.n0;i<s.n1;i+=7)if(Math.abs(S.nx[i]-S.ccx[c])<h*3&&S.ny[i]>e&&S.ny[i]<e+7)hi=i;if(S.ny[hi]>e)M.jemit(S.nx[hi],S.ny[hi],1.2,.6,1.1,.3,1)}}
    for(let k=0;k<Math.min(hot.length,gen>1?2+Math.min(4,n/12|0):1);k++){const q=hot[Math.random()*hot.length|0];M.douse(S.nx[q],S.ny[q],3+h);if(Math.random()<.3)M.jemit(S.nx[q],S.ny[q],Math.random()-.5,1.5,1.2,.8,8)}
    // shoring: one leak at a time, small ones first
    if(this.k%36===0){let b=-1,bv=9;for(let k=0;k<400;k++){const e=Math.random()*M.cnt(2)|0;if(S.ea[e]<s.n0||S.ea[e]>=s.n1)continue;const o=S.ehole[e]+S.splast[S.es[e]]*4;if(S.salive[S.es[e]]&&o>.02&&o<.55&&o<bv){b=e;bv=o}}if(b>=0){const x=(S.nx[S.ea[b]]+S.nx[S.eb[b]])/2,y=(S.ny[S.ea[b]]+S.ny[S.eb[b]])/2;M.repair(x,y,h*1.1);this.site={x,y,t:.6}}}
    // and a collision mat over the worst of the holes they can get to, drawn tight a little at a time
    if(this.k%36===18){let b=-1,bv=9;for(let k=0;k<500;k++){const c=s.c0+(Math.random()*(s.c1-s.c0)|0),o=S.hs[c];if(S.cst[c]===1&&o>.02&&o<=1&&S.cfill[c]<.97&&o<bv){b=c;bv=o}}if(b>=0){M.repair(S.ccx[b],S.ccy[b],h*.8,4);this.site={x:S.ccx[b],y:S.ccy[b],t:.6}}}
    if(this.site&&(this.site.t-=dt*6)<0)this.site=null}
  // shells and fuel left in a fire too long
  cook(){const{S,ships,boom,say}=this.g;for(const s of ships())if(s.plan.ammo&&!s.blown)for(let c=s.c0;c<s.c1;c+=3)if(S.ctype[c]===3&&S.cst[c]===1&&S.cfill[c]<.5&&S.nT[S.cn[c*4]]>330){s.fuse=(s.fuse||0)+1;if(s.fuse===6)say('Fire is close to the magazine');if(s.fuse>(s.cookAt||(s.cookAt=110+Math.random()*150))){s.blown=1;say('The fire reached the magazine');boom(S.ccx[c],S.ccy[c],s.plan.L*.075)}break}}
  // boats go down the falls, but not off a deck that leans too far
  lower(dt){const{S,crew,ships,say}=this.g,M=S.M,s=ships()[0],P=s.plan;if((this.t-=dt)>0)return;this.t=1.1;const wait=crew.a.filter(q=>q.m===0&&q.sh===s&&!q.dead);if(!wait.length){this.call=false;return}M.shipinfo(s.slot,1);const tr=Math.abs(Math.atan2(S.info[2],S.info[6]))*57.3,cx=S.info[0],ls=Math.abs(S.roll[s.slot]||0)*57.3;
    // davits only work near level: past fifteen degrees the high side boats hang inboard against her, past twenty five nothing goes
    if(ls>15&&!this.w3){this.w3=1;say('Half the boats are useless. The high side ones swing in against her')}if(ls>15&&Math.random()<.55)return;
    if(tr>(P.paint.cross?20:28)||ls>25){if(!this.w){this.w=1;say('Too steep to lower the boats')}return}if(this.boats.length>=Math.max(2,Math.min(26,Math.ceil((s.f&&s.f.boats||(s.nb||(s.nb=wait.length))*1.15)/6.5)))){if(!this.w2){this.w2=1;say('No more boats')}return}
    const f=crew.floors(s).filter(e=>S.ecB[e]<0&&S.ny[S.ea[e]]>M.etaAt(S.nx[S.ea[e]])+.4);if(!f.length)return;const e=f[Math.random()*f.length|0],x=S.nx[S.ea[e]],y=S.ny[S.ea[e]]+1.2;wait.sort((a,b)=>Math.abs(a.x-x)-Math.abs(b.x-x));const go=wait.slice(0,5+Math.random()*5|0);for(const q of go)q.m=3;this.boats.push({x,y,v:0,n:go.length,d:x<cx?-1:1,st:0,a:0,ln:y,k:Math.random()*6})}
  row(dt){const{S,crew}=this.g,M=S.M;for(const b of this.boats){const e=M.etaAt(b.x);b.k+=dt;if(b.st===0){b.y-=dt*2.4;if(b.y<=e+.3){b.st=1;b.y=e+.3}}else{const sl=(M.etaAt(b.x+2)-M.etaAt(b.x-2))/4;b.a+=(Math.atan(sl)-b.a)*.2;if(b.far){const t=crew.a.find(q=>q.m===1&&!q.dead);b.d=t?Math.sign(t.x-b.x)||1:b.d;b.v+=((t&&Math.abs(t.x-b.x)<3?0:b.d*4.2)-b.v)*dt*.6}else b.v+=(b.d*1.5-sl*3-b.v)*dt*.5;b.x+=b.v*dt;const f=M.floorAt(b.x);b.y+=(Math.max(e+.3,f+.3)-b.y)*.25;if(f>e)b.v=0;if(b.n<14&&this.k%15===0)for(const q of crew.a)if(q.m===1&&!q.dead&&Math.abs(q.x-b.x)<4&&Math.abs(q.y-b.y)<3){q.m=3;b.n++;break}}}}
  blast(x,y,r){const{crew}=this.g;this.boats=this.boats.filter(b=>{if(Math.hypot(b.x-x,b.y-y)>r)return true;let n=b.n;for(const q of crew.a)if(q.m===3&&n-->0){q.m=1;q.x=b.x;q.y=b.y;q.vx=q.vy=0;q.dead=Math.random()<.6?1:0;q.w=0}return false})}
  draw(R,cx){for(const b of this.boats){const x=b.x-cx,c=Math.cos(b.a),s=Math.sin(b.a),p=(u,v)=>[x+u*c-v*s,b.y+u*s+v*c];const[l,m]=p(-2.6,.1),[n,o]=p(2.6,.1);if(b.st===0){R.line(l,m,l,b.ln+1.5,.05,.7,.65,.5);R.line(n,o,n,b.ln+1.5,.05,.7,.65,.5)}for(let i=0;i<Math.min(b.n,9);i++){const[h,k]=p(-2+i*.5,.95);R.line(h,k-.35,h,k,.16,.92,.42,.12);R.line(h,k+.2,h,k+.21,.14,.82,.64,.52)}R.line(l,m,n,o,.42,.90,.88,.82);if(b.st)for(const u of[-1,1]){const[h,k]=p(u,.4),w=Math.sin(b.k*2.4);R.line(h,k,h+w*1.6,k-.9,.06,.6,.45,.28)}}
    if(this.site){const q=this.site,x=q.x-cx;R.line(x-.5,q.y,x+.5,q.y,.12,.45,1,.6,1);R.line(x,q.y-.5,x,q.y+.5,.12,.45,1,.6,1)}}
}
