'use strict';
// People aboard. They walk the real decks (plates), read the slope and the water, climb, jump and swim.
class Crew{
  constructor(S){this.S=S;this.a=[]}
  floors(sh){const S=this.S,o=[],flat=e=>Math.abs(S.ny[S.ea[e]]-S.ny[S.eb[e]])<.38*Math.abs(S.nx[S.ea[e]]-S.nx[S.eb[e]]);for(let c=sh.c0;c<sh.c1;c++){const e=S.ce[c*4];if(e>=0&&this.deck(e)&&flat(e)&&S.cst[c]===1&&S.ctype[c]!==5&&S.ctype[c]!==6&&S.ctype[c]!==4&&!(sh.plan.oil&&S.ctype[c]===3)&&S.ecA[e]>=0&&sh.cells[c-sh.c0].j*sh.plan.dx>1)o.push(e);const t=sh.plan.paint&&sh.plan.paint.sub?-1:S.ce[c*4+2];if(t>=0&&S.ecB[t]<0&&this.deck(t)&&flat(t)&&sh.cells[c-sh.c0].z!==3&&!(sh.plan.bare&&(sh.plan.bare===1||sh.cells[c-sh.c0].z===2))&&!(sh.plan.oars&&S.ccy[c]<S.ny[sh.n0]+9&&sh.cells[c-sh.c0].j<4))o.push(t)}return o}
  deck(e){const S=this.S,s=S.es[e];return e>=0&&S.salive[s]&&S.skind[s]!==0}
  board(sh,n){const f=this.floors(sh);if(!f.length)return;const col=[[.80,.30,.22],[.22,.32,.45],[.88,.84,.74],[.16,.17,.19],[.42,.48,.35],[.62,.50,.34]];for(let i=0;i<n;i++)this.a.push({e:f[Math.random()*f.length|0],u:Math.random(),d:Math.random()<.5?-1:1,m:0,p:0,w:0,k:col[Math.random()*col.length|0],f:Math.random()*6,s:.8+Math.random()*.5,x:0,y:0,vx:0,vy:0,rot:0,sh})}
  ends(e){const S=this.S;let a=S.ea[e],b=S.eb[e];return[a,b]}
  step(dt){const S=this.S,M=S.M;let ab=0,sw=0,lost=0,bt=0;const RA=this.RA||(this.RA=S.i32('refA',8)),RB=this.RB||(this.RB=S.i32('refB',8)),tl=[];for(let s=0;s<8;s++){const x=Math.abs(S.nx[RB[s]]-S.nx[RA[s]]),y=S.ny[RB[s]]-S.ny[RA[s]];tl[s]=RA[s]===RB[s]?0:Math.max(Math.abs(y)/(x+.1),Math.abs(S.roll[s])*.6)}
    for(const q of this.a){if(q.m===3){bt++;continue}
      if(q.m===0){const e=q.e;if(!this.deck(e)){this.fall(q);continue}const[a,b]=this.ends(e);const ax=S.nx[a],ay=S.ny[a],bx=S.nx[b],by=S.ny[b];const L=Math.hypot(bx-ax,by-ay)||1,sl=(by-ay)/L,up=S.ecB[e],lo=S.ecA[e];if(S.fo&&S.fo[S.cship[up>=0?up:lo]&7]){/* a ship built to stand on end: they go in and wait it out, strapped down */q.x=ax+(bx-ax)*q.u;q.y=ay+(by-ay)*q.u;q.p=0;ab++;continue}q.x=ax+(bx-ax)*q.u;q.y=ay+(by-ay)*q.u;q.vx=S.nvx[a];q.vy=S.nvy[a];q.rot=sl;
        if(bx<ax){this.fall(q);continue}
        const inside=up>=0&&S.cst[up]===1;const wl=inside?S.clv[up]:M.etaAt(q.x);const wet=Math.max(0,wl-q.y);const f=inside?S.cfill[up]:0;
        if(!inside&&wet>1.1){/* a sea coming aboard knocks them about; they hang on to the rails unless it is deep or stays */q.hg=(q.hg||0)+dt*(wet>2.2?3:1);if(q.hg>1.3){q.hg=0;this.fall(q);q.vy+=1;continue}}else if(q.hg>0)q.hg-=dt*.6;
        if(S.nT[a]>90||S.nT[b]>90){q.p=1;const hot=S.nT[b]>S.nT[a]?-1:1;if(q.d!==hot&&Math.abs(S.nT[b]-S.nT[a])>25&&!(q.tn>0)){q.d=hot;q.tn=1.5}q.tn=(q.tn||0)-dt;if(S.nT[a]>420&&Math.random()<dt*.5){q.m=2;q.dead=1;continue}}
        const ts=tl[S.cship[up>=0?up:lo]&7]||0;if(wet>.35||ts>.16||S.P[10]>.985&&q.p>.05)q.p=Math.min(1,q.p+dt*(.1+wet));else if(q.p>0&&ts<.1)q.p=Math.max(0,q.p-dt*.025);
        if(f>.93){q.w+=dt;if(q.w>14){q.m=2;q.dead=1;continue}}else q.w=Math.max(0,q.w-dt);
        let v=(q.p>.35?2.9:q.stop>0?0:1.1)*q.s;if(q.stop>0)q.stop-=dt;else if(q.p<.35&&Math.random()<dt*.15)q.stop=1+Math.random()*5;
        v*=1-Math.min(.6,wet*.35);let mv=q.d*v*dt;
        if(Math.abs(sl)>.5){mv=-Math.sign(sl)*dt*(Math.abs(sl)-.35)*9;q.slide=1}else{q.slide=0;if(q.p>.35)mv-=sl*dt*2}
        q.f+=Math.abs(mv)*3.6;q.u+=mv/L;
        if(q.u>1||q.u<0){const R=q.u>1,ref=inside?up:lo,nb=ref>=0?S.cnb[ref*4+(R?1:3)]:-1,se=ref>=0?S.ce[ref*4+(R?1:3)]:-1;let ne=-1;
          if(inside){const pass=se>=0&&(S.eop[se]>.15||S.skind[S.es[se]]===4||!S.salive[S.es[se]]);if(nb>=0&&S.cst[nb]===1&&pass){ne=S.ce[nb*4];if(!this.deck(ne))ne=-1}}
          else if(nb>=0&&S.cst[nb]===1){const t=S.ce[nb*4+2];if(S.ecB[t]<0&&this.deck(t))ne=t;else if(S.ecB[t]>=0){const g=S.ecB[t];const w=S.ce[g*4+(R?3:1)];if(w>=0&&S.eop[w]>.03||q.p>.3){const e2=S.ce[g*4];if(this.deck(e2))ne=e2}}}
          else if(q.p>.75&&Math.random()<.4&&(wet>.1||ts>.2||S.nT[a]>60)||Math.abs(sl)>.5&&ts>.25){q.x+=R?1:-1;this.fall(q);q.vx+=R?2.5:-2.5;q.vy+=2;continue}
          if(ne>=0&&S.nT[S.ea[ne]]>150&&S.nT[a]<S.nT[S.ea[ne]]){q.p=1;ne=-1}if(ne>=0){q.e=ne;q.u=R?.01:.99}else{q.u=R?.98:.02;q.d=-q.d}}
        // take the stairs up when it gets bad
        if(q.p>.35&&inside&&Math.random()<dt*.45){let c=up;for(let k=0;k<5;k++){const t=S.ce[c*4+2];if(t<0)break;const g=S.ecB[t];if(this.deck(t)){if(S.eop[t]>.003||wet>1.2){if(g<0||S.cst[g]===1)q.e=t}break}if(g<0||S.cst[g]!==1)break;c=g}}
        ab++;
      }else{const wl=M.etaAt(q.x);const fl=M.floorAt(q.x);
        if(q.y<wl-(q.dead?.1:.9)){q.vx*=.96;q.vy*=.93;if(q.dead){q.vy-=dt*.5}else{q.vy+=(Math.min(3,(wl-.55-q.y)*2.2)-q.vy)*.12;q.vx+=q.d*dt*1.1;q.w+=dt*(q.y<wl-2?1:0);if(q.w>16)q.dead=1}}else{q.vy-=9.81*dt;}
        q.x+=q.vx*dt;q.y+=q.vy*dt;if(q.y<fl){q.y=fl;q.vx=0;q.vy=0}q.f+=dt*5;q.rot=q.dead?1:.6;if(q.dead)lost++;else sw++;}
    }
    this.n={ab,sw,lost,bt}}
  fall(q){q.m=1;q.w=0}
  blast(x,y,r){for(const q of this.a){if(q.m===3)continue;const dx=q.x-x,dy=q.y-y,d=Math.hypot(dx,dy);if(d<r*1.7){if(d<r*.8)q.dead=1;q.m=1;const v=16*(1-d/(r*1.8));q.vx+=dx/(d+.5)*v;q.vy+=dy/(d+.5)*v+5}else if(d<r*6)q.p=1}}
  draw(R,cx,z,hull){const S=this.S;for(const q of this.a){if(q.m===3)continue;R.rl=null;if(q.m===0){if(S.fo&&S.fo[S.cship[S.ecA[q.e]>=0?S.ecA[q.e]:S.ecB[q.e]]&7])continue;const c=S.ecA[q.e]>=0?S.ecA[q.e]:S.ecB[q.e],s=R.fleet&&R.fleet.find(s=>s.slot===S.cship[c]);if(s){R.on(s);R.rz=((q.k*7919|0)%5)*.12+.3}}if(hull&&q.m===0&&S.ecB[q.e]>=0)continue;if(hull&&q.m&&((q.hk=(q.hk||0)+1)%6===1?(q.hid=S.M.inhull(q.x,q.y+.6)):q.hid))continue;const x=q.x-cx,y=q.y+.05,k=q.k;const swim=q.m&&q.y<S.M.etaAt(q.x)+.2;
      if(z<2.2){R.line(x,y+.3,x,y+1.2,.32,k[0],k[1],k[2]);continue}
      let tx=-q.rot*.7,ty=Math.sqrt(1-Math.min(.9,tx*tx));if(q.m){tx=q.dead?.98:swim?.25*q.d:.3;ty=q.dead?.15:.95}
      const hx=x+tx*.75,hy=y+ty*.82,sx=x+tx*1.32,sy=y+ty*1.38;const sw=q.stop>0&&!q.m?0:Math.sin(q.f*2)*.34;
      R.line(hx,hy,x+sw,y,.085,.13,.14,.17);R.line(hx,hy,x-sw,y+Math.abs(sw)*.3,.085,.13,.14,.17);R.line(hx,hy,sx,sy,.17,q.m||q.p>.6?.93:k[0],q.m||q.p>.6?.42:k[1],q.m||q.p>.6?.10:k[2]);
      if(z>5){const up=q.p>.5||q.m?.55:-.45,w=Math.sin(q.f*3)*.14;R.line(sx,sy-.08,sx+.32+w*.4,sy+up*.8+w,.06,.80,.62,.50);R.line(sx,sy-.08,sx-.32+w*.4,sy+up*.8-w,.06,.80,.62,.50)}
      R.line(sx+tx*.2,sy+.26,sx+tx*.2,sy+.29,.15,.82,.64,.52)}R.rl=null}
}
