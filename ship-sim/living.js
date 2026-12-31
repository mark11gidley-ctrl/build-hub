'use strict';
// The sea around the ship: gulls, fish, whales, weather that changes by itself.
class Living{
  constructor(g){this.g=g;this.auto=false;this.t=0;this.goal=null;this.birds=[];this.fish=[];this.whale=null;this.wt=240;this.on=true}
  clear(){const r=Math.random;this.birds=Array.from({length:7},()=>({x:(r()-.5)*260,y:22+r()*40,p:r()*6,v:5+r()*5,d:r()<.5?-1:1}));this.fish=Array.from({length:4},()=>({x:(r()-.5)*420,y:-14-r()*46,v:1.6+r()*1.4,d:r()<.5?-1:1,p:r()*6,f:0,n:Array.from({length:11},()=>[(r()-.5)*13,(r()-.5)*5,.8+r()*.5])}));this.whale=null}
  step(dt){const{S,R,sea,apply}=this.g,M=S.M,c=R.cam.x,W=innerWidth/R.cam.z*.7+120;this.t+=dt;if(this.hush>0)this.hush-=dt;
    for(const b of this.birds){b.p+=dt*5;b.x+=(b.v*b.d+S.P[4]*.25)*dt;if(Math.abs(b.x-c)>W){b.x=c-Math.sign(b.x-c)*W;b.y=20+Math.random()*44}}
    for(const f of this.fish){f.p+=dt;if(f.f>0)f.f-=dt;const v=f.v*(f.f>0?6:1);f.x+=(v*f.d+S.P[19])*dt;f.y+=Math.sin(f.p*.3)*.4*dt;const lo=M.floorAt(f.x)+4;if(f.y<lo)f.y+=(lo-f.y)*.1;if(f.y>-6)f.y=-6;if(Math.random()<.004)f.d=-f.d;if(Math.abs(f.x-c)>W){f.x=c-Math.sign(f.x-c)*W;f.y=Math.max(lo,-10-Math.random()*60)}}
    if(!this.whale&&(this.wt-=dt)<0){this.wt=300+Math.random()*420;if(this.on&&!(this.hush>0)&&M.floorAt(c)<-60)this.whale={x:c-W,y:-34,d:1,p:0}}
    if(this.whale){const w=this.whale;w.p+=dt;w.x+=(w.run?11:4.5)*w.d*dt;const g=w.run?-70:-26+Math.sin(w.p*.23)*24;w.y+=(g-w.y)*dt*.4;if(w.y>M.etaAt(w.x)-3&&Math.random()<.3)M.jemit(w.x+7,M.etaAt(w.x)+1,(Math.random()-.5)*1.5,7+Math.random()*5,1.4,.7,1);if(Math.abs(w.x-c)>W+80)this.whale=null}
    // weather that drifts toward a new mood every minute or so
    if(this.auto){if(!this.goal||this.t>this.goal.t){const r=Math.random(),m=[[.6,4,0,0],[1.6,9,0,.1],[3.5,14,.3,.25],[7,24,.8,.2],[10.5,33,1,.1],[1,3,0,.8]][r<.25?0:r<.5?1:r<.7?2:r<.83?3:r<.91?4:5];this.goal={W:m[0],V:m[1],R:m[2],F:m[3],t:this.t+45+Math.random()*50}}
      const k=dt*.05;for(const q of['W','V','R','F'])sea[q]+=(this.goal[q]-sea[q])*k;sea.D=.5+.5*Math.sin(this.t*.021+1.2);if((this.n=(this.n||0)+1)%30===0)apply()}}
  scare(x,y){this.hush=180;if(this.whale){const w=this.whale;w.d=w.x>x?1:-1;w.run=1}for(const f of this.fish)if(Math.hypot(f.x-x,f.y-y)<130){f.f=4;f.d=f.x>x?1:-1}for(const b of this.birds)if(Math.hypot(b.x-x,b.y-y)<200)b.y+=6}
  draw(R,cx,z){if(z>.9&&this.on){const S=this.g.S,st=R.storm;if(st<.8)for(const b of this.birds){const x=b.x-cx,g=(Math.sin(b.p*.17+b.v)>.1),f=g?Math.sin(b.p)*.55:.16,l=.62,y=b.y,c=[.62,.64,.65],d=b.d;for(const s of[-1,1]){R.line(x,y+.05,x+s*l*.62,y+.05+f*l*.8,.05,...c);R.line(x+s*l*.62,y+.05+f*l*.8,x+s*l*1.35,y+.02+f*l*.55,.032,.30,.31,.32)}R.line(x-.24*d,y,x+.30*d,y+.02,.085,.80,.81,.80)}
      for(const f of this.fish)for(const[a,b,s]of f.n){const x=f.x+a-cx+Math.sin(f.p*2+a)*.4,y=f.y+b+Math.sin(f.p*1.4+b*2)*.3,t=Math.sin(f.p*9+a)*.25;R.line(x,y,x+f.d*s*.8,y,.13,.40,.47,.50);R.line(x-f.d*.1,y,x-f.d*.42,y+t*.6,.06,.34,.40,.43)}
      const w=this.whale;if(w){ // a humpback: deep chest, long flipper, a slow beat running down to the flukes
        const X=w.x-cx,Y=w.y,d=w.d,at=u=>[X+u*d,Y+Math.sin(w.p*1.3-(9-u)*.16)*Math.max(0,(4-u))**1.5*.020],rr=u=>u>5?2.05*Math.sqrt(Math.max(.02,1-((u-5)/4.6)**2))*.95+.05:u>0?2.05-.02*u:Math.max(.22,2.05*(1+u/14.5)**1.25),c=[.115,.145,.165],b=[.27,.30,.31];
        for(let u=-13;u<9.2;u+=.8){const[p,q]=at(u),[m,n]=at(u+.8);R.line(p,q,m,n,rr(u+.4),...c)}for(let u=-1;u<8.2;u+=.8){const[p,q]=at(u),[m,n]=at(u+.8),k=rr(u+.4);for(let g=0;g<3;g++)R.line(p,q-k*(.62+g*.13),m,n-k*(.62+g*.13),.07,...b)}
        const[tx,ty]=at(-13),tq=Math.sin(w.p*1.3-3.4)*.9;for(const e of[-1,1]){R.line(tx,ty,tx-1.5*d,ty+e*.55+tq*.5,.26,...c);R.line(tx-1.5*d,ty+e*.55+tq*.5,tx-2.5*d,ty+e*1.25+tq,.12,...c)}
        const[fx,fy]=at(3.6),fq=Math.sin(w.p*.7)*.6;R.line(fx,fy-1.2,fx-2.2*d,fy-3.2-fq,.40,.16,.19,.21);R.line(fx-2.2*d,fy-3.2-fq,fx-4.4*d,fy-4.3-fq*1.6,.22,.20,.23,.25);const[bx,by]=at(-5);R.line(bx,by+1.2,bx-.9*d,by+1.75,.22,...c);const[ex,ey]=at(6.6);R.line(ex,ey-.5,ex+.05,ey-.5,.09,.02,.02,.02);R.line(ex+2.4*d,ey-.55,ex-.4*d,ey-.95,.05,.03,.04,.05)}}}
}
