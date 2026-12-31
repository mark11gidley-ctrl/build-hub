'use strict';
// Damage is painted onto a sheet that belongs to the ship, finer than her mesh: where the plating is open, how far it is
// pushed in, soot, and bare metal. The sheet moves, bends and breaks with her.
// a mark: x y (metres on her plan), r metres, kind, a size of effect 0..1, s seed, d direction
const MARK={BLAST:0,SHOT:1,BURST:2,DENT:3,SOOT:4,SPLIT:5};
class Scars{
  constructor(R){this.R=R;const gl=R.gl;this.sp=R.prog(`uniform vec4 uM;uniform vec2 uT;uniform float uB;out vec2 z;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;z=q*uB;gl_Position=vec4((uM.xy+z)/uT*2.-1.,0,1);}`,`uniform vec4 uM;uniform vec4 uK;uniform sampler2D uN;in vec2 z;out vec4 o; // uM x y r, uK kind amount seed direction
    float h1(float a){return fract(sin(a*127.1+uK.z*31.7)*43758.55);}
    float vn(float a){float i=floor(a),f=a-i;f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
    float pn(float th,float n){float a=(th/6.28318+.5)*n,i=floor(a),f=a-i;f=f*f*(3.-2.*f);return mix(h1(mod(i,n)),h1(mod(i+1.,n)),f)-.5;}
    void main(){float R=uM.z,d=length(z),th=atan(z.y,z.x);vec2 w=uM.xy+z;float k=uK.x,am=uK.y,H=0.,D=0.,S=0.,B=0.;vec4 n=texture(uN,w*.11+uK.z),n2=texture(uN,w*.37+uK.z*2.);
      if(k<.5){ // a blast from the sea: the side is driven in over twice the width of the hole. It tears along the seams, so the edge runs in steps and tongues
        float st=floor(w.y/1.62),bt=floor((w.x+mod(st,3.)*2.9)/2.15);float seam=(h1(st*3.1)-.5)*.42+(h1(bt*7.7+st*13.)-.5)*.34;float rg=R*(1.+.24*pn(th,5.)+.20*pn(th,11.)+.12*pn(th,27.)+seam);
        H=clamp(.5+(rg-d)/(1.1+R*.10),0.,1.)*am;float q=d/(R*2.3);D=q<1.?pow(1.-q*q,1.6)*.95:0.;B=clamp(1.15-(d-rg)/(R*.45),0.,1.)*.9;S=clamp(1.-d/(R*1.7),0.,1.)*.45*(.4+n.r);
        float cr=pn(th,9.)+.5;if(cr>.70&&d<R*2.1)H=max(H,(.62-abs(sin(th*4.5+n.r*2.))*2.2-(d/R-1.)*.5)*step(R*.8,d));}
      else if(k<1.5){ // a solid shot: a clean round hole, the lip turned in, paint flaked off round it
        float rg=R*(1.+.10*pn(th,7.));H=clamp(.5+(rg-d)/.34,0.,1.);D=exp(-d*d/(R*R*7.))*.35;B=clamp(1.4-d/(R*2.6),0.,1.);S=exp(-d*d/(R*R*14.))*.6;}
      else if(k<2.5){ // a shell bursting on her: a jagged star, a spray of splinter holes, soot blown up and back
        float rg=R*(1.+.55*pn(th,7.)+.35*pn(th,15.)+.22*pn(th,33.));H=clamp(.5+(rg-d)/.8,0.,1.)*am;float q=d/(R*2.1);D=q<1.?pow(1.-q*q,1.5)*.9:0.;
        vec2 g=w/.62,c=floor(g),f=fract(g)-.5;float hs=fract(sin(dot(c,vec2(12.98,78.23))+uK.z)*43758.5),pr=.17*exp(-pow(max(0.,d-R)/(R*1.5),2.));if(hs<pr){float r0=.10+.20*fract(hs*91.),el=1.+.9*(fract(hs*317.)-.5);f.x*=el;H=max(H,clamp(.5+(r0-length(f))/.18,0.,1.)*step(R*.8,d));B=max(B,.22*step(length(f),r0+.05));}
        float up=max(0.,z.y);S=clamp((1.25-d/(R*(2.3+1.9*step(0.,z.y)*up/(d+.1))))*(.55+.9*n.r),0.,1.);B=max(B,clamp(1.2-(d-rg)/(R*.5),0.,1.)*.8);}
      else if(k<3.5){ // struck by something heavy and blunt
        float q=d/R*(1.+.18*pn(th,5.));D=q<1.?pow(1.-q*q,1.7)*am:0.;/* scraped to the metal where it landed, and cracked paint along the creases at the rim */float cs=abs(pn(th,13.)*1.6);B=max(0.,D*1.5-.75)*(.4+n2.a)+smoothstep(.16,.02,abs(q-.80))*smoothstep(.40,.62,cs+n.a*.25)*.55*min(1.,am);H=max(0.,am-1.)*clamp(.5+(R*.35*(1.+.6*pn(th,9.)+.4*pn(th,21.))-d)/.7,0.,1.);}
      else if(k<4.5){ // smoke and heat climb the side above a fire: thickest just over it, drawn out upward in long licks, and thin at the edges
        float y=z.y/R,x=z.x/R/(1.+max(0.,y)*.30);float q=y<0.?length(vec2(x,y*2.4)):length(vec2(x,y*.52));q+=(texture(uN,w*vec2(.04,.05)).a-.5)*.9;float sk=texture(uN,vec2(w.x*.085+uK.z,w.y*.012)).a*.6+texture(uN,vec2(w.x*.19,w.y*.022+uK.z)).a*.4;
        S=smoothstep(.0,.75,1.-q+(sk-.5)*(.35+1.1*q))*am*.85;B=smoothstep(-.1,1.,1.-length(z/R*vec2(1.,1.25))*1.05+(texture(uN,w*.06).a-.5)*.7)*am*.8;}
      else{vec2 e=vec2(cos(uK.w),sin(uK.w));float u=dot(z,e),v=dot(z,vec2(-e.y,e.x));float t=clamp(1.-abs(u)/R,0.,1.);v+=(vn(u*1.3)-.5)*.9+(vn(u*4.1+9.)-.5)*.4;H=clamp(.5+(t*am*1.1-abs(v))/.4,0.,1.)*step(.02,t);D=clamp(1.-abs(v)/2.2,0.,1.)*t*.5;B=clamp(1.-abs(v)/1.1,0.,1.)*t;}
      o=vec4(H,D,S,B);}`)}
  sheet(sh){if(sh.scar)return sh.scar;const gl=this.R.gl,p=sh.plan,W=p.W*p.dx,H=p.H*p.dx,k=Math.min(7,2048/W,9/Math.max(.75,p.dx)),w=Math.max(16,Math.round(W*k)),h=Math.max(16,Math.round(H*k)),t=gl.createTexture(),b=gl.createFramebuffer();gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);for(const q of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,q,gl.LINEAR);for(const q of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,q,gl.CLAMP_TO_EDGE);gl.bindFramebuffer(gl.FRAMEBUFFER,b);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE0);return sh.scar={t,b,w,h,W,H,m:[],n:0,dirty:1}}
  drop(sh){if(sh.scar){const gl=this.R.gl;gl.deleteTexture(sh.scar.t);gl.deleteFramebuffer(sh.scar.b);sh.scar=null}}
  // world point to a place on her plan, through whichever plate is nearest
  place(S,sh,x,y,max=6){let b=-1,bd=max*max;const D=sh.plan.dx;for(let c=sh.c0;c<sh.c1;c++){if(S.cst[c]!==1)continue;const dx=S.ccx[c]-x,dy=S.ccy[c]-y,d=dx*dx+dy*dy;if(d<bd){bd=d;b=c}}if(b<0)return null;const n=k=>S.cn[b*4+k],ax=S.nx[n(1)]-S.nx[n(0)],ay=S.ny[n(1)]-S.ny[n(0)],l=Math.hypot(ax,ay)||1,c=sh.cells[b-sh.c0],u=((x-S.ccx[b])*ax+(y-S.ccy[b])*ay)/l,v=((y-S.ccy[b])*ax-(x-S.ccx[b])*ay)/l;return{x:c.i*D-D*.5+u,y:(c.j+.5)*D+v,c:b,a:Math.atan2(ay,ax)}}
  add(sh,kind,x,y,r,a=1,d=0){const s=this.sheet(sh);if(s.m.length>900)s.m.splice(0,60),s.dirty=1;s.m.push([x,y,r,kind,a,Math.random()*50,d,this.now||0])}
  // brings the sheets up to date before the ships are drawn
  sync(ships){const gl=this.R.gl;let on=0;for(const sh of ships){const s=sh.scar;if(!s||!s.dirty&&s.n===s.m.length)continue;if(!on){on=1;gl.bindVertexArray(null);gl.useProgram(this.sp.p);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.blendEquation(gl.MAX);gl.disable(gl.DEPTH_TEST);gl.uniform1i(this.sp.u.uN,2)}
      gl.bindFramebuffer(gl.FRAMEBUFFER,s.b);gl.viewport(0,0,s.w,s.h);if(s.dirty||s.n>s.m.length){gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);s.n=0;s.dirty=0}const u=this.sp.u;gl.uniform2f(u.uT,s.W,s.H);const dx=sh.plan.dx;for(;s.n<s.m.length;s.n++){const[x,y,r,k,a,q,d]=s.m[s.n];if(r<=.02)continue;gl.uniform4f(u.uM,x+dx,y,r,0);gl.uniform4f(u.uK,k,a,q,d);gl.uniform1f(u.uB,k===4?r*2.2:k===2?r*4.4+1:k===5?r+2:k===3?r*1.3+.5:r*2.7+1.5);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}}
    if(on){gl.blendEquation(gl.FUNC_ADD);gl.disable(gl.BLEND);gl.bindFramebuffer(gl.FRAMEBUFFER,null)}}
  // wound back: anything that happened later is undone
  back(ships,t){for(const sh of ships){const s=sh.scar;if(!s)continue;const n=s.m.length;s.m=s.m.filter(m=>m[7]<=t);if(s.m.length!==n)s.dirty=1}}
  // every tool and weapon works through these few calls, so this is where the marks are taken from
  wrap(S,ships){const M=S.M,Z=this,near=(x,y,r,f)=>{for(const sh of ships()){if(sh.plan.berg)continue;const p=Z.place(S,sh,x,y,r);if(p)f(sh,p)}},t=()=>Z.now=S.P[9],A=()=>S.arr(Float32Array,'gashn',1)[0];
    const ex=M.explode;M.explode=(x,y,R,pw)=>{t();const uw=y<M.etaAt(x)-1;const pos=[];near(x,y,R*1.4,(sh,p)=>{const d=Math.hypot(S.ccx[p.c]-x,S.ccy[p.c]-y);pos.push([sh,p,Math.max(0,d-sh.plan.dx)])});const r=ex(x,y,R,pw);const n=S.gashn[0],D=n?1:0;
      for(const[sh,p,d]of pos){const dx=sh.plan.dx;if(uw){const q=n?Math.min(R*.85,Math.sqrt(n*dx*dx/3.14)*1.02):0;if(q>0)Z.add(sh,0,p.x,p.y,Math.max(q,dx*.5));else Z.add(sh,3,p.x,p.y,R*.7,.8)}else{const k=1-d/(R*1.4);if(k>.15)Z.add(sh,2,p.x,p.y,Math.max(.7,(n?Math.min(R*.62,Math.sqrt(n*dx*dx/3.14)):R*.22)*k),n?1:.75)}}return r};
    const pu=M.puncture;M.puncture=(x,y,r)=>{t();near(x,y,4,(sh,p)=>Z.add(sh,1,p.x,p.y,r));return pu(x,y,r)};
    const ba=M.batter;let bl=[0,0,-9];M.batter=(x,y,r,h)=>{t();const n=ba(x,y,r,h);if(n&&Z.blow)Z.blow(x,y,r,h);if(n)near(x,y,r+2,(sh,p)=>{const s=Z.sheet(sh);let m=null;for(let i=s.m.length-1;i>=0&&i>s.m.length-12;i--){const q=s.m[i];if(q[3]===3&&Math.hypot(q[0]-p.x,q[1]-p.y)<r*.45){m=q;break}}if(m){m[4]=Math.min(1.9,m[4]+h*.8);m[2]=Math.max(m[2],r*1.5);s.dirty=1}else Z.add(sh,3,p.x,p.y,r*1.5,.35+h*.8)});return n};
    const im=M.impact;M.impact=(x,y,r,vx,vy,m)=>{t();const n=im(x,y,r,vx,vy,m);if(n){if(Z.blow){const v=S.arr(Float32Array,'bv',4)[2];if(v>3)Z.blow(x,y,r*1.6,Math.min(1.2,m*v*v/6e7))}const v=S.arr(Float32Array,'bv',4)[2];if(v>2)near(x,y,r+1.5,(sh,p)=>Z.add(sh,3,p.x,p.y,r*1.25,Math.min(.95,v*.07)))}return n};
    const re=M.repair;M.repair=(x,y,r,k)=>{for(const sh of ships())Z.heal(S,sh,x,y,r,(k||1)*2);return re(x,y,r,k)};this.S=S;this.ships=ships;this.k=0}
  // fires blacken the paint above them
  soot(){const S=this.S;if(!S||++this.k%9)return;this.now=S.P[9];for(const sh of this.ships()){if(sh.plan.berg)continue;for(let q=0;q<26;q++){const c=sh.c0+(Math.random()*(sh.c1-sh.c0)|0);if(S.cst[c]!==1)continue;const n=S.cn[c*4+3],T=Math.max(S.nT[n],S.nT[S.cn[c*4+1]]);if(T<330||S.ccy[c]<this.S.M.etaAt(S.ccx[c]))continue;const p=this.place(S,sh,S.ccx[c],S.ccy[c],3);if(!p)continue;const s=this.sheet(sh);if(s.m.some(m=>m[3]===4&&Math.abs(m[0]-p.x)<3&&Math.abs(m[1]-p.y)<3))continue;this.add(sh,4,p.x+(Math.random()-.5),p.y+1,3.5+Math.random()*4,.7+Math.random()*.3)}}}
  // welding closes the marks it reaches, a little at a time
  heal(S,sh,x,y,r,k){const s=sh.scar;if(!s||!s.m.length)return;const p=this.place(S,sh,x,y,r+4);if(!p)return;let n=0;for(const m of s.m){if(m[3]===4)continue;const d=Math.hypot(m[0]-p.x,m[1]-p.y);if(d<r+m[2]*.6){m[2]*=1-.02*k;if(m[2]<.25)m[2]=0;n++}}if(n){s.m=s.m.filter(m=>m[2]>0);s.dirty=1}}
}
