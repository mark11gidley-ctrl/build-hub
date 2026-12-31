'use strict';
// The air above the sea, solved on the graphics chip: smoke, fire and mist are carried by one flowing field, so a
// blast shoves the smoke that is already there, fire pulls air in at its foot, and the wind leans the whole plume over.
// dye: r soot, g water mist and steam, b heat, a age of the smoke; vel: xy m/s, z gas being let loose (pushes everything outward)
class AirField{
  constructor(R){this.R=R;const gl=this.gl=R.gl;this.ok=false;if(!gl.getExtension('EXT_color_buffer_float')&&!gl.getExtension('EXT_color_buffer_half_float'))return;
    const lo=R.phone;this.W=lo?640:896;this.H=lo?320:448;this.IT=lo?9:14;this.h=1;this.cx=0;this.y0=-14;this.live=0;
    const tex=(w,h,i,f,l)=>{const t=gl.createTexture(),b=gl.createFramebuffer();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,i,w,h,0,f,gl.HALF_FLOAT,null);for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,l?gl.LINEAR:gl.NEAREST);for(const k of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);gl.bindFramebuffer(gl.FRAMEBUFFER,b);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;if(ok){gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)}return{t,b,w,h,ok}};
    gl.activeTexture(gl.TEXTURE8);const w=this.W>>1,h=this.H>>1;this.d=[0,1].map(()=>tex(this.W,this.H,gl.RGBA16F,gl.RGBA,1));this.v=[0,1].map(()=>tex(w,h,gl.RGBA16F,gl.RGBA,1));this.p=[0,1].map(()=>tex(w,h,gl.R16F,gl.RED,0));this.q=tex(w,h,gl.R16F,gl.RED,0);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE0);if(![...this.d,...this.v,...this.p,this.q].every(t=>t.ok))return;
    const V=`out vec2 v;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;v=p;gl_Position=vec4(p*2.-1.,0,1);}`,P=(f)=>R.prog(V,'uniform sampler2D uA,uB,uC2,uN;uniform vec2 uS,uOff;uniform float uDt,uWd,uH,uT;in vec2 v;out vec4 o;'+f);
    // semi-Lagrangian steps. uOff shifts the window as it follows the camera
    this.aV=P(`void main(){float cs=min(1.,1./(uS.x*float(textureSize(uA,0).x)*1.2));vec2 u=v+uOff;vec2 w=texture(uA,u).xy;vec2 b=u-w*uDt*uS;vec4 q=texture(uA,b);if(b.x<0.||b.x>1.||b.y<0.||b.y>1.)q=vec4(uWd,0,0,0);vec4 d=texture(uB,b);float y=v.y/uS.y;
      q.y+=uDt*(d.b*15.+d.a*7.-d.g*2.2);q.x+=(uWd*smoothstep(-2.,60.,y-14.)-q.x)*min(1.,uDt*(.10+.35*step(d.r+d.g+d.b,.02)));q.y*=1.-min(1.,uDt*(.10+.9*step(d.r+d.g+d.b,.02)));
      // curl keeps small billows turning that the coarse grid would smear away
      vec2 e=uS*2.;float L=texture(uA,b-vec2(e.x,0)).y,R=texture(uA,b+vec2(e.x,0)).y,D=texture(uA,b-vec2(0,e.y)).x,U=texture(uA,b+vec2(0,e.y)).x,c=(R-L-U+D);vec2 g=vec2(abs(texture(uA,b+vec2(0,e.y)*2.).x-texture(uA,b).x)-abs(texture(uA,b).x-texture(uA,b-vec2(0,e.y)*2.).x),abs(texture(uA,b+vec2(e.x,0)*2.).y-texture(uA,b).y)-abs(texture(uA,b).y-texture(uA,b-vec2(e.x,0)*2.).y));g/=length(g)+1e-3;q.xy+=vec2(g.x,-g.y)*c*uDt*.65*cs*min(1.,(d.r+d.g+d.b)*3.);
      vec2 n=cs*texture(uN,v*vec2(9.,4.5)+uT*vec2(.05,-.09)).gb-.45*cs;q.xy+=n*uDt*(16.*min(d.b,1.5)+9.*min(1.,d.r*1.5+d.g*.8));
      // gusts tear at the head of a plume, so it frays and never rolls up into a ball
      vec2 n2=cs*(texture(uN,v*vec2(31.,15.5)+uT*vec2(-.11,-.21)).rg-.45);q.xy+=n2*uDt*46.*min(1.,d.r*3.+d.g*1.6)*smoothstep(10.,34.,y-14.);
      q.z*=exp(-uDt*9.);q.xy/=1.+uDt*.010*length(q.xy);q.xy=clamp(q.xy,-90.,90.);if(y<13.)q.y=max(q.y,0.);o=vec4(q.xyz,0);}`);
    this.dv=P(`void main(){vec2 e=uS;float L=texture(uA,v-vec2(e.x,0)).x,R=texture(uA,v+vec2(e.x,0)).x,D=texture(uA,v-vec2(0,e.y)).y,U=texture(uA,v+vec2(0,e.y)).y;o=vec4(.5*(R-L+U-D)-texture(uA,v).z*uH,0,0,1);}`);
    this.ja=P(`void main(){vec2 e=uS;o=vec4((texture(uA,v-vec2(e.x,0)).r+texture(uA,v+vec2(e.x,0)).r+texture(uA,v-vec2(0,e.y)).r+texture(uA,v+vec2(0,e.y)).r-texture(uB,v).r)*.25,0,0,1);}`);
    this.gr=P(`void main(){vec2 e=uS;vec4 q=texture(uA,v);q.xy-=.5*vec2(texture(uB,v+vec2(e.x,0)).r-texture(uB,v-vec2(e.x,0)).r,texture(uB,v+vec2(0,e.y)).r-texture(uB,v-vec2(0,e.y)).r);o=q;}`);
    this.aD=P(`void main(){vec2 u=v+uOff;vec2 w=texture(uA,u).xy;w=texture(uA,u-w*uDt*uS*.5).xy;vec2 b=u-w*uDt*uS;vec4 q=texture(uB,b);if(b.x<0.||b.x>1.||b.y<0.||b.y>1.)q=vec4(0);
      // a little sharpening pays back what the lookup blurs
      vec2 e=uS;vec4 A=texture(uB,b+vec2(e.x,0)),B=texture(uB,b-vec2(e.x,0)),C=texture(uB,b+vec2(0,e.y)),E=texture(uB,b-vec2(0,e.y));vec4 m=(A+B+C+E)*.25;if(b.x>0.&&b.x<1.)q=clamp(q+(q-m)*.07,min(min(A,B),min(C,E)),max(max(A,B),max(C,E)));
      q=min(q,vec4(3.2,3.2,2.6,2.));float burn=q.b;q.b*=exp(-uDt*(2.1+1.1/(.25+q.b)));q.r+=(burn-q.b)*.50;q.r*=exp(-uDt*(.030+.02/(.05+q.r)*.05));q.g*=exp(-uDt*(.27+.07/(.10+q.g)));q.a=q.a*exp(-uDt*.45)+(burn-q.b)*.25;o=q;}`);
    this.rz=P(`uniform vec4 uMap;void main(){vec2 u=v*uMap.xy+uMap.zw;vec4 q=texture(uA,u);if(u.x<0.||u.x>1.||u.y>1.)q=vec4(uWd,0,0,0);o=q;}`);
    this.sp=R.prog(`layout(location=0)in vec4 p;layout(location=1)in vec4 c;uniform vec2 uS;out vec4 k;out vec2 z;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;z=q;k=c;gl_Position=vec4((p.xy+q*p.zw)*2.-1.,0,1);}`,`in vec4 k;in vec2 z;out vec4 o;void main(){float r=dot(z,z);if(r>1.)discard;o=k*(1.-r)*(1.-r);}`);
    this.dr=R.prog(`uniform vec2 uC,uR;uniform float uZ;out vec2 v,w;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;v=p;vec2 s=p*2.-1.;w=uC+s*uR*.5/uZ;gl_Position=vec4(s,0,1);}`,R.COM+`uniform sampler2D uD,uV;uniform vec4 uB4;in vec2 v,w;out vec4 o; // window: x0 y0 width height
      vec4 D(vec2 p){return texture(uD,(p-uB4.xy)/uB4.zw);}
      void main(){vec2 u=(w-uB4.xy)/uB4.zw;if(u.x<.002||u.x>.998||u.y<0.||u.y>.998)discard;float e=sea(w.x).x;if(w.y<e-.4)discard;
        // clear air: most of the sky. Look around before doing any work
        {float q=uB4.z/float(textureSize(uD,0).x)*3.;vec3 k=D(w).rgb+D(w+vec2(q,q)).rgb+D(w+vec2(-q,q)).rgb+D(w+vec2(q,-q)).rgb+D(w-vec2(q,q)).rgb;if(k.r+k.g+k.b<.004)discard;}
        vec2 vel=texture(uV,u).xy;float cell=uB4.z/float(textureSize(uD,0).x);float ph=uT*.55,f0=fract(ph),f1=fract(ph+.5),wt=abs(f0*2.-1.);
        // fine billows: noise carried along with the flow, two copies taking turns so it never smears
        vec2 dv=vel*1.8/(1.+length(vel)*.22);vec2 a0=w-dv*(f0-.5),a1=w-dv*(f1-.5)+37.;float s1=.030/cell,s2=.105/cell;
        vec4 na=mix(texture(uN,a0*s1),texture(uN,a1*s1),wt),nb=mix(texture(uN,a0*s2),texture(uN,a1*s2),wt);vec2 wob=(vec2(na.g,nb.g)-.45)*cell*3.2+(nb.br-.45)*cell*1.4;
        vec4 d=D(w+wob);if(d.r+d.g+d.b<.004)discard;float n=na.g*.55+nb.g*.45;
        float soot=max(0.,d.r-(1.-n)*.05)*(.25+1.5*n*n+.4*n),mist=max(0.,d.g-(1.-n)*.05)*(.22+1.5*n*n+.4*n);
        // light from over the shoulder, thinned by what it has come through
        vec2 L=normalize(vec2(-.55,.85))*cell;float sh=D(w+wob+L*2.).r+D(w+wob+L*5.).r*1.3+D(w+wob+L*11.).r*1.5,sm=D(w+wob+L*2.).g+D(w+wob+L*6.).g;float lit=exp(-sh*.55),litm=exp(-(sm*.32+sh*.7));
        float as=1.-exp(-soot*2.6),am=1.-exp(-mist*1.7);vec3 sun=uSun*(1.-uStorm*.8);
        vec3 cs=mix(vec3(.060,.055,.052),vec3(.26,.245,.23),smoothstep(1.4,.05,soot))*(uSky*(.45+.75*n)+sun*(lit*1.5+.10*n)),cm=vec3(.84,.88,.90)*(uSky*(.66+.25*n)+sun*(.12+.62*litm));
        // fire: only the hottest gas shows, torn into tongues that stretch the way it is moving
        vec2 dir=vel/(length(vel)+2.);vec2 fu=vec2(dot(w,vec2(dir.y,-dir.x)),dot(w,vec2(dir.x,dir.y)));vec4 t1=texture(uN,vec2(w.x*.075,w.y*.034-uT*.42)/cell*.9),t2=texture(uN,vec2(w.x*.21+t1.g*.2,w.y*.085-uT*.95)/cell*.9);float tn=t1.r*.5+t2.g*.62;
        float T=max(0.,D(w+wob*.8).b*(.45+1.1*tn)-(1.-tn)*.55*smoothstep(1.6,.1,d.b));float hot=smoothstep(.03,.40,T);vec3 fl=mix(vec3(.62,.035,.004),vec3(1.30,.27,.018),smoothstep(.08,.55,T));fl=mix(fl,vec3(2.1,.95,.16),smoothstep(.5,1.35,T));fl=mix(fl,vec3(3.6,2.9,1.5),smoothstep(1.3,2.5,T));
        float glow_=min(1.,d.b*.9);vec3 c=cs*as;float al=as;c=c*(1.-am)+cm*am;al=al*(1.-am)+am;c+=vec3(.50,.11,.014)*glow_*as*.16/uExp*(.2+n*n*1.6);
        c=mix(c,fogc(),uFog*.6*al);vec3 s=show(c/max(al,.001))*al;float fa=hot*(1.-.75*smoothstep(.35,2.2,soot)*(1.-.6*smoothstep(.3,1.6,T)));vec3 fs=pow(fl/(fl+.35),vec3(.4545));s=s*(1.-fa*.92)+fs*fa*.97;al=al*(1.-fa*.92)+fa*.92;float ed=smoothstep(-.4,.5,w.y-e);o=vec4(s,al)*ed;}`);
    const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,1700*32,gl.DYNAMIC_DRAW);this.sb=b;this.sv=gl.createVertexArray();gl.bindVertexArray(this.sv);R.at(b,0,4,32,0,1);R.at(b,1,4,32,16,1);gl.bindVertexArray(null);this.sb2=new Float32Array(1700*8);this.ok=true}
  clear(){if(!this.ok)return;const gl=this.gl;gl.clearColor(0,0,0,0);for(const t of[...this.d,...this.v,...this.p]){gl.bindFramebuffer(gl.FRAMEBUFFER,t.b);gl.clear(gl.COLOR_BUFFER_BIT)}gl.bindFramebuffer(gl.FRAMEBUFFER,null);this.live=0}
  scale(h){h*=896/this.W;if(this.ok&&(Math.abs(h-this.b)>.01||this.h!==h)){this.h=this.b=h;this.clear()}}
  // the patch of sky being worked on opens out with the view, and takes the smoke already in it along
  fit(){if(!this.ok||!this.b)return;const c=this.R.cam,n=Math.min(this.b*16,Math.max(this.b,innerWidth/c.z*1.06/this.W,(c.y+innerHeight*.5/c.z-this.y0)*1.04/this.H));if(n>this.h*1.001)this.size(n>this.b?n*1.22:n);else if(this.h>this.b&&n<this.h*.52)this.size(Math.max(this.b,n*1.2))}
  size(h){const k=h/this.h;this.h=h;if(this.live<0)return;const gl=this.gl,wd=this.wd||0;gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(null);this.m=1;gl.useProgram(this.rz.p);gl.uniform4f(this.rz.u.uMap,k,k,.5-.5*k,0);this.pass(this.rz,this.v[1],this.v[0],null);this.v.reverse();this.wd=0;this.pass(this.rz,this.d[1],this.d[0],null);this.d.reverse();this.wd=wd;gl.clearColor(0,0,0,0);for(const t of this.p){gl.bindFramebuffer(gl.FRAMEBUFFER,t.b);gl.clear(gl.COLOR_BUFFER_BIT)}gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE0)}
  pass(q,to,A,B,dt,off){const gl=this.gl,u=q.u;gl.useProgram(q.p);gl.bindFramebuffer(gl.FRAMEBUFFER,to.b);gl.viewport(0,0,to.w,to.h);gl.activeTexture(gl.TEXTURE8);gl.bindTexture(gl.TEXTURE_2D,A.t);if(u.uA)gl.uniform1i(u.uA,8);if(B){gl.activeTexture(gl.TEXTURE9);gl.bindTexture(gl.TEXTURE_2D,B.t);if(u.uB)gl.uniform1i(u.uB,9)}if(u.uN)gl.uniform1i(u.uN,2);
    if(u.uS)gl.uniform2f(u.uS,1/(to.w*this.m),1/(to.h*this.m));if(u.uDt)gl.uniform1f(u.uDt,dt||0);if(u.uOff)gl.uniform2f(u.uOff,off?off[0]:0,off?off[1]:0);if(u.uWd)gl.uniform1f(u.uWd,this.wd||0);if(u.uH)gl.uniform1f(u.uH,1);if(u.uT)gl.uniform1f(u.uT,this.R.time);gl.drawArrays(gl.TRIANGLES,0,3)}
  // S.src holds what was let loose since the last frame: x y vx vy size type life
  step(S,cx,dt,wind){if(!this.ok)return;const gl=this.gl,M=S.M,n=M.srcTake?M.srcTake():0;if(n)this.live=26;else this.live-=dt;if(this.live<0){this.cx=cx;return}this.wd=wind*.55+(wind<0?-2.1:2.1);const Ww=this.W*this.h,Hh=this.H*this.h,snap=2*this.h,nx=Math.round(cx/snap)*snap;let off=[(nx-this.cx)/Ww,0];if(Math.abs(off[0])>1){this.clear();this.live=26;off=[0,0]}this.cx=nx;const x0=nx-Ww/2,y0=this.y0;
    gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(null);const sub=dt>.045?2:1;dt/=sub;
    for(let k=0;k<sub;k++){this.m=this.h*2;let[a,b]=this.v;this.m=2*this.h;this.pass(this.aV,b,a,this.d[0],dt,k?null:off);this.v=[b,a];
      if(n&&!k)this.splat(S,n,x0,y0,Ww,Hh,1);
      this.m=1;this.pass(this.dv,this.q,this.v[0],null);gl.bindFramebuffer(gl.FRAMEBUFFER,this.p[0].b);for(let i=0,I=this.R.dyn<.7?8:this.IT;i<I;i++){this.pass(this.ja,this.p[1],this.p[0],this.q);this.p.reverse()}this.pass(this.gr,this.v[1],this.v[0],this.p[0]);this.v.reverse();
      this.m=this.h;this.pass(this.aD,this.d[1],this.v[0],this.d[0],dt,k?null:off);this.d.reverse();if(n&&!k)this.splat(S,n,x0,y0,Ww,Hh,0)}
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE0)}
  splat(S,n,x0,y0,W,H,vel){const gl=this.gl,q=S.srcq,b=this.sb2;let k=0;
    // gas let loose on a ship that leans starts where that part of her now is
    if(vel)for(const s of this.R.fleet||[]){const T=s.po;if(!T||!T.on||Math.abs(T.s)<.01||this.R.view!==1)continue;const c=this.R.cam.x,dk=S.dkh[s.slot]>50?s.plan.wl:S.dkh[s.slot]||0;for(let i=0;i<n;i++){const o=i*7,a=q[o]-c-T.ax,e=q[o+1]-T.ay,h=a*T.nx+e*T.ny,l=(a*T.tx+e*T.ty)/T.w+T.x0;if(l<0||l>1||h<-30||h>60||q[o+3]<-9)continue;const z=h>dk+1?.1:.45,m=h*(T.c-1)-z*T.B*Tilt.wide(T,l)*T.s;q[o]+=T.nx*m;q[o+1]+=T.ny*m}}
    for(let i=0;i<n;i++){const o=i*7,z=q[o+4],t=q[o+5],r=Math.max(z*(t===10?1:1.25),this.h*(vel?2.2:1.5)),j=k*8;b[j]=(q[o]-x0)/W;b[j+1]=(q[o+1]-y0)/H;b[j+2]=r*(vel?1.5:1)/W;b[j+3]=r*(vel?1.5:1)/H;const f=Math.min(1,z*z/(r*r)*1.6),l=q[o+6];
      if(vel){const g=t===10?1:t===1?.035*f:t===8?.18*f:l<1.05||t===2&&l<3?.04*f:.30*f;b[j+4]=q[o+2]*g;b[j+5]=q[o+3]*g;b[j+6]=t===10?l:0;b[j+7]=0}
      else if(t===2){b[j+4]=.20*f*Math.min(1.4,l*.2);b[j+5]=0;b[j+6]=0;b[j+7]=b[j+4]*1.3}else if(t===3){b[j+4]=.02*f;b[j+5]=0;b[j+6]=l>1?.62*f*1.2:.085*f*(.4+l);b[j+7]=0}else if(t===8){b[j+4]=0;b[j+5]=.20*f*Math.min(1.6,l*.35);b[j+6]=0;b[j+7]=0}else if(t===1){b[j+4]=0;b[j+5]=.052*f;b[j+6]=0;b[j+7]=0}else continue;k++}
    if(!k)return;const to=vel?this.v[0]:this.d[0];gl.useProgram(this.sp.p);gl.bindFramebuffer(gl.FRAMEBUFFER,to.b);gl.viewport(0,0,to.w,to.h);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.bindVertexArray(this.sv);gl.bindBuffer(gl.ARRAY_BUFFER,this.sb);gl.bufferSubData(gl.ARRAY_BUFFER,0,b,0,k*8);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,k);gl.disable(gl.BLEND);gl.bindVertexArray(null)}
  draw(R){if(!this.ok||this.live<0)return;const gl=this.gl,u=R.use(this.dr);gl.activeTexture(gl.TEXTURE8);gl.bindTexture(gl.TEXTURE_2D,this.d[0].t);gl.uniform1i(u.uD,8);gl.activeTexture(gl.TEXTURE9);gl.bindTexture(gl.TEXTURE_2D,this.v[0].t);gl.uniform1i(u.uV,9);gl.activeTexture(gl.TEXTURE0);const W=this.W*this.h;gl.uniform4f(u.uB4,this.cx-W/2,this.y0,W,this.H*this.h);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3)}
}
