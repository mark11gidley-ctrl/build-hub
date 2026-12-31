// The sea: a disc of waves around the camera, mirror of the ship on top, the ship seen through it below, foam where it is broken.
import*as T from'./three.module.min.js';import{U,LIGHT,MURK,pass,blit,target}from'./shade.js';
export const NB=8,NL=4;const HW=192,HR=34;
const V4=(n,f)=>[...Array(n)].map(f);
// eight pieces of hull at most, four different ships: how wide each is, and where it lies this moment
export const hullU={uHalf:{value:null},uInv:{value:V4(NB,()=>new T.Matrix4())},uBx:{value:V4(NB,()=>new T.Vector4(1,0,0,0))},uBs:{value:V4(NB,()=>new T.Vector4(0,-9999,0,0))},uHx:{value:V4(NL,()=>new T.Vector4(1,1,1,0))}};
export function halfLayer(l,S){let t=hullU.uHalf.value;if(!t){t=new T.DataArrayTexture(new Float32Array(HW*HR*NL),HW,HR,NL);t.format=T.RedFormat;t.type=T.FloatType;t.minFilter=t.magFilter=T.NearestFilter;hullU.uHalf.value=t}const d=t.image.data,o=l*HW*HR,Y=S.rig?0:Math.max(S.D,S.lines?31:0)+4;for(let i=0;i<HW;i++){const x=-S.HL+(i+.5)/HW*S.L;for(let j=0;j<HR-1;j++)d[o+j*HW+i]=S.rig?0:S.half(x,j/(HR-2)*Y);d[o+(HR-1)*HW+i]=S.rig?-1:S.lines?(x>-87.5&&x<80?S.top(x)+5.6:S.top(x)):S.top(x)}hullU.uHx.value[l].set(S.HL,S.L,Math.max(1,Y),0);t.needsUpdate=true}
export const INHULL=`uniform highp sampler2DArray uHalf;uniform mat4 uInv[${NB}];uniform vec4 uBx[${NB}],uBs[${NB}],uHx[${NL}];
float hb(vec2 p,int l){vec4 h=uHx[l];vec2 q=vec2((p.x+h.x)/h.y*192.-.5,p.y/h.z*32.);ivec2 i=clamp(ivec2(floor(q)),ivec2(0),ivec2(190,31));vec2 f=clamp(q-vec2(i),0.,1.);return mix(mix(texelFetch(uHalf,ivec3(i,l),0).r,texelFetch(uHalf,ivec3(i+ivec2(1,0),l),0).r,f.x),mix(texelFetch(uHalf,ivec3(i+ivec2(0,1),l),0).r,texelFetch(uHalf,ivec3(i+ivec2(1,1),l),0).r,f.x),f.y);}
float topd(float x,int l){vec4 h=uHx[l];return texelFetch(uHalf,ivec3(clamp(int((x+h.x)/h.y*192.),0,191),33,l),0).r;}
bool inhull(vec3 P){for(int i=0;i<${NB};i++){vec4 b=uBx[i];if(b.y<=b.x)continue;vec4 s=uBs[i];vec3 e=P-s.xyz;if(dot(e,e)>s.w*s.w)continue;vec3 l=(uInv[i]*vec4(P,1.)).xyz;int k=int(b.z+.5);if(l.x>b.x&&l.x<b.y&&l.y>.02&&l.y<topd(l.x,k)-.02&&abs(l.z)<hb(vec2(l.x,l.y),k)-.04)return true;}return false;}`;
// the sea cut like a fish tank: where a line of sight goes in through the glass
export const TANK=`uniform vec4 uTank;uniform float uTon,uSee,uSeaH;uniform vec4 uW[16];uniform vec4 uWm[16];
uniform vec4 uRog,uVor;uniform vec2 uRa;float big(vec2 p){float y=0.;if(uRa.x>0.){float s=(dot(p,uRog.xy)-uRog.z)/uRog.w;if(abs(s)<6.)y+=uRa.x*exp(-s*s)*(1.+uRa.y*s);}if(uVor.w>0.){vec2 e=p-uVor.xy;float d=dot(e,e)/(uVor.z*uVor.z);if(d<9.)y-=uVor.w*exp(-d*1.6);}return y;}float seah(vec2 p){float h=big(p);for(int i=0;i<16;i++)h+=uW[i].z*sin(dot(uW[i].xy,p)-uW[i].w*uT+uWm[i].x);return h;}
// how far along d (unit) from E the glass is, or -1 when the sight line passes above the water
float tank(vec3 E,vec3 d,float t,out vec3 Q,out float h){Q=E;h=0.;if(uTon<.5)return -1.;float c=dot(E,uTank.xyz)-uTank.w,k=-dot(d,uTank.xyz);if(c<=0.||k<=1e-5)return -1.;float s=c/k;if(s>=t)return -1.;Q=E+d*s;if(Q.y>uSeaH)return -1.;h=seah(Q.xz);return Q.y<h?s:-1.;}`;
export const WAVE=`uniform vec4 uRog,uVor;uniform vec2 uRa;float big(vec2 p){float y=0.;if(uRa.x>0.){float s=(dot(p,uRog.xy)-uRog.z)/uRog.w;if(abs(s)<6.)y+=uRa.x*exp(-s*s)*(1.+uRa.y*s);}if(uVor.w>0.){vec2 e=p-uVor.xy;float d=dot(e,e)/(uVor.z*uVor.z);if(d<9.)y-=uVor.w*exp(-d*1.6);}return y;}uniform vec4 uW[16];uniform vec4 uWm[16];uniform float uT;uniform sampler2D uRip;uniform vec4 uRipO;`;
export function makeOcean(tex){const R=170,A=200,p=new Float32Array((R*A+1)*3),ix=[];let r=1.2;const g=1.0585;p[0]=p[1]=p[2]=0;for(let i=0;i<R;i++){for(let k=0;k<A;k++){const a=(k+(i&1)*.5)/A*Math.PI*2,o=(1+i*A+k)*3;p[o]=Math.cos(a)*r;p[o+1]=r;p[o+2]=Math.sin(a)*r}r*=g+(i>120?.02:0)}for(let k=0;k<A;k++)ix.push(0,1+(k+1)%A,1+k);for(let i=0;i<R-1;i++)for(let k=0;k<A;k++){const a=1+i*A+k,b=1+i*A+(k+1)%A,c=a+A,d=b+A;if(i&1)ix.push(a,b,d,a,d,c);else ix.push(a,b,c,b,d,c)}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(p,3));geo.setIndex(new T.BufferAttribute(new Uint32Array(ix),1));
  const u={...U,...hullU,tS:{value:null},tD:{value:null},tR:{value:null},uRes:{value:new T.Vector2()},uNF:{value:new T.Vector2()},uC:{value:new T.Vector3()},uRough:{value:.2},uClear:{value:1},uIP:{value:new T.Matrix4()},uSeaH:{value:3}};
  const m=new T.ShaderMaterial({glslVersion:T.GLSL3,uniforms:u,side:T.DoubleSide,vertexShader:`precision highp float;out vec3 vP;out vec4 vS;${WAVE}uniform vec3 uC;
void main(){float r=position.y;vec2 q=vec2(position.x,position.z)+uC.xz;float sp=r*.045+.4;vec3 d=vec3(0.);vec2 s=vec2(0.);float J=0.,lost=0.;
 for(int i=0;i<16;i++){vec4 w=uW[i];float k=length(w.xy),L=6.2832/k,f=smoothstep(2.2*sp,5.*sp,L),a=w.z;float ph=dot(w.xy,q)-w.w*uT+uWm[i].x;float sn=sin(ph),cs=cos(ph);d.y+=a*f*sn;d.xz+=w.xy/k*(a*f*.8)*cs;s+=w.xy*a*cs*f;J+=k*a*f*sn;lost+=(1.-f)*a*a*k*k;}
 {float b0=big(q),e=2.5;if(uRa.x>0.||uVor.w>0.){d.y+=b0;vec2 g=vec2(big(q+vec2(e,0))-b0,big(q+vec2(0,e))-b0)/e;s+=g;if(uRa.x>4.){float sl=length(g);J+=smoothstep(.30,.9,sl)*1.2;}if(uVor.w>0.){vec2 e2=q-uVor.xy;float r=length(e2)/uVor.z,an=atan(e2.y,e2.x);float arm=pow(.5+.5*sin(an*4.+log(r+.02)*7.+uT*2.6),2.);J+=smoothstep(.12,.7,length(g))*(arm*.95+.05)+smoothstep(.34,.10,r)*.6*smoothstep(4.,14.,uVor.w);}}}
 vec2 ru=(q-uRipO.xy)/uRipO.z+.5;if(all(greaterThan(ru,vec2(.02)))&&all(lessThan(ru,vec2(.98)))){float e=1./256.;float h=textureLod(uRip,ru,0.).g;d.y+=h;s+=vec2(textureLod(uRip,ru+vec2(e,0),0.).g-textureLod(uRip,ru-vec2(e,0),0.).g,textureLod(uRip,ru+vec2(0,e),0.).g-textureLod(uRip,ru-vec2(0,e),0.).g)/(2.*e*uRipO.z);}
 vP=vec3(q.x+d.x,d.y,q.y+d.z);vS=vec4(s,J,lost);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
 fragmentShader:`precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;in vec3 vP;in vec4 vS;out vec4 o;uniform sampler2D tS,tR;uniform highp sampler2D tD;uniform vec2 uRes,uNF;uniform float uRough;uniform sampler2D uRip;uniform vec4 uRipO;uniform mat4 uIP;
${LIGHT}${MURK}${INHULL}${TANK}
float ld(float d){float z=d*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x));}
void main(){vec2 uv=gl_FragCoord.xy/uRes;vec3 E=cameraPosition-vP;float D=length(E);vec3 V=E/D;float zw=ld(gl_FragCoord.z),zs=ld(texture(tD,uv).r);if(zs<zw-.05)discard;if(D<900.&&inhull(vP))discard;if(uTon>.5&&dot(vP,uTank.xyz)>uTank.w)discard;vec3 Q9;float h9,s9=tank(cameraPosition,-V,D,Q9,h9);bool thr=s9>0.;if(thr&&uSee>.5&&inhull(Q9))discard;
 float ds=1./(1.+D*.006);vec2 w1=texture(uWN,vP.xz*.0185+vec2(uT*.017,uT*.009)).rg-.5,w2=texture(uWN,vP.zx*.043+vec2(-uT*.028,uT*.021)).rg-.5,w3=texture(uWN,vP.xz*.0031+vec2(uT*.0022,0.)).rg-.5;float near=smoothstep(60.,4.,D);vec2 w4=near>0.?texture(uWN,vP.xz*.19+uT*vec2(.06,.05)).rg-.5:vec2(0.);
 float ru=uRough;vec2 dn=(w1*1.25+vec2(w2.y,w2.x)*1.1)*ru*mix(1.,.38,1.-ds)+w3*ru*.8+w4*near*ru*.8;vec3 N=normalize(vec3(-vS.x-dn.x,1.,-vS.y-dn.y));
 float var=vS.w*.5+ru*ru*.05*(1.-ds);bool below=uUnder>.5||thr;
 vec2 rq=(vP.xz-uRipO.xy)/uRipO.z+.5;vec4 rp=vec4(0.);if(all(greaterThan(rq,vec2(.01)))&&all(lessThan(rq,vec2(.99))))rp=texture(uRip,rq);
 vec4 fl=texture(uNoise,vP.xz*.045+N.xz*.02),f2=texture(uNoise,vP.xz*.16-uT*.004);float lace=fl.b*.65+f2.b*.45;
 float cap=smoothstep(.34,.75,vS.z*1.15+(fl.r-.5)*.8)*smoothstep(.12,.3,uRough);
 vec3 light=uSunC*max(uSun.y,.06)*.32*shadow(vP,1.)+uAmbU*.85;
 if(below){N=-N;float c=max(dot(V,N),0.);vec3 T2=refract(-V,-(-N),1.33);vec3 col;vec3 R=refract(-V,N,1.33);float k=1.-1.33*1.33*(1.-c*c);
   vec3 deepc=uDeep*(uAmbU+uSunC*.18)*5.;if(k>0.){vec3 q=env(normalize(R),1.5);col=mix(q*1.1,deepc,.12);float m=max(dot(normalize(R),uSun),0.);col+=uSunC*pow(m,180.)*3.;}else col=deepc*1.4+uAmbU*(thr?.34:.02);col=mix(col,vec3(.55)*light,clamp(rp.r*lace*1.5,0.,.9)*.6);
   o=vec4(thr?murk(col,-V,D-s9,Q9):murk(col,-V,D,uEye),1.);return;}
 if(dot(N,V)<.02)N=normalize(N+V*(.02-dot(N,V)));float nv=max(dot(N,V),.001);
 float F=.02+.98*pow(1.-nv,5.);F*=1./(1.+var*14.)*.25+.75;F=min(F,.92);
 vec3 R=reflect(-V,N);R.y=abs(R.y)+.004;float rl=clamp(log2(1.+var*420.)+D*.0007,0.,5.);vec3 sk=env(normalize(R),rl);
 vec2 off=(viewMatrix*vec4(N.x,0.,N.z,0.)).xy;vec4 rf=texture(tR,uv+vec2(off.x*.55,off.y*.35-abs(N.x+N.z)*.02)*clamp(26./D,.02,.35));sk=mix(sk,rf.rgb/max(rf.a,.001),clamp(rf.a,0.,1.)*.9);
 // through the surface
 vec2 rv=uv-off*clamp(3.2/D,.0,.06)*clamp((zs-zw)*.25,0.,1.);float z2=ld(texture(tD,rv).r);if(z2<zw){rv=uv;z2=zs;}float path=min((z2-zw)*D/zw,400.);
 vec3 tr=exp(-uAbs*path*uClear*1.25),bg=texture(tS,rv).rgb;if(path>=399.)bg=vec3(0.);
 float sc=pow(max(dot(-V,normalize(uSun+N*.35)),0.),3.)*max(vP.y+.6,0.)*.35/(1.+D*.004);vec3 is=uDeep*light*(1.55+w3.x*.7)+vec3(.01,.16,.13)*sc*uSunC*.35;
 vec3 col=bg*tr+is*(1.-tr*.92);
 // air driven under turns the water pale green before it breaks as foam
 float ae=clamp(rp.r*.55,0.,.75);col=mix(col,vec3(.12,.42,.42)*light,ae*(1.-exp(-path*.5)));
 vec3 c=mix(col,sk*.86,F);
 vec3 H2=normalize(uSun+V);float nh=max(dot(N,H2),0.),a=.0022+var*.16+ru*ru*.012,d=nh*nh*(a-1.)+1.;float sp=a/(PI*d*d)*(.02+.98*pow(1.-max(dot(H2,V),0.),5.))/(4.*max(nv,.12));c+=uSunC*min(sp,60.)*max(uSun.y*2.,.25)*shadow(vP,1.);
 // foam: old foam breaks into lace, fresh foam is solid; a thin line where the sea meets steel
 float ed=smoothstep(1.3,.0,path)*clamp(uRough*1.2-.12,0.,.6);float fo=clamp(rp.r*1.35+cap*.9+ed,0.,1.6);float fm=smoothstep(1.02-fo*.95,1.25-fo*.62,lace+.18)*smoothstep(.04,.22,fo);fm=max(fm,smoothstep(1.0,1.9,fo)*(.55+.6*f2.r));fm*=mix(1.,.55,smoothstep(200.,1500.,D));
 vec3 fc=vec3(.74,.79,.81)*(.45+.55*f2.r+.35*fl.g*f2.b)*light;c=mix(c,fc,clamp(fm,0.,1.)*.93);
 vec3 fd=uFlash.xyz-vP;c+=(vec3(.25)*fm+.10+F*.4)*uFlashC/(1.+dot(fd,fd)/(uFlash.w*uFlash.w));
 float hz=1.-exp(-D*uFogD);c=mix(c,uHor*.96,max(hz,smoothstep(5000.,13000.,D)));o=vec4(min(c,vec3(60.)),1.);}`});
  const mesh=new T.Mesh(geo,m);mesh.frustumCulled=false;return{mesh,u}}
// foam and ripples on a 256 square of sea that follows her about
export class Ripple{constructor(r){this.r=r;this.sz=460;this.a=target(256,256,{wrapS:T.ClampToEdgeWrapping});this.b=target(256,256);this.x=0;this.z=0;this.S=[...Array(24)].map(()=>new T.Vector4(0,0,0,0));this.F=[...Array(24)].map(()=>new T.Vector2(0,0));this.n=0;this.q=[];
    this.u={t:{value:null},uO:{value:new T.Vector2()},uS:{value:this.S},uF:{value:this.F},uN:{value:0},uSz:{value:this.sz},uD:{value:.985},uC:{value:new T.Vector2()},uNoise:U.uNoise,uT:U.uT};
    this.m=pass(`uniform sampler2D t,uNoise;uniform vec2 uO,uC;uniform vec4 uS[24];uniform vec2 uF[24];uniform int uN;uniform float uSz,uD,uT;void main(){float e=1./256.;vec2 u=uv0+uO;vec4 c=texture(t,u);if(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.))))c=vec4(0.);
 vec4 l=texture(t,u-vec2(e,0)),r=texture(t,u+vec2(e,0)),d=texture(t,u-vec2(0,e)),k=texture(t,u+vec2(0,e));float a4=(l.g+r.g+d.g+k.g)*.25;float v=(c.g-c.b)*.985;float h=c.g+v+(a4-c.g)*.55;h*=.994;float f=mix(c.r,(l.r+r.r+d.r+k.r)*.25,.10)*uD-.0004;
 vec2 p=(uv0-.5)*uSz+uC;for(int i=0;i<uN;i++){float q=distance(p,uS[i].xy)/uS[i].z;if(q>2.)continue;float nz=texture(uNoise,p*.03+uT*.05).g;f+=uS[i].w*smoothstep(1.15,.2,q+(nz-.5)*.7);h+=uF[i].x*exp(-q*q*2.5);}
 float ed=smoothstep(.0,.06,min(min(uv0.x,1.-uv0.x),min(uv0.y,1.-uv0.y)));o=vec4(clamp(f,0.,2.2),clamp(h,-9.,12.)*ed,c.g*ed,1.);}`,this.u);blit(r,pass('void main(){o=vec4(0.);}',{}),this.a);blit(r,pass('void main(){o=vec4(0.);}',{}),this.b)}
  add(x,z,r,foam,kick=0){if(this.q.length<90)this.q.push([x,z,r,foam,kick])}
  step(cx,cz,dt){const g=this.sz/256,nx=Math.round(cx/g)*g,nz=Math.round(cz/g)*g;this.u.uO.value.set((nx-this.x)/this.sz,(nz-this.z)/this.sz);this.x=nx;this.z=nz;this.u.uC.value.set(nx,nz);const n=Math.min(24,this.q.length);for(let i=0;i<n;i++){const s=this.q[i];this.S[i].set(s[0],s[1],s[2],s[3]);this.F[i].set(s[4],0)}this.q.splice(0,n);this.u.uN.value=n;this.u.uD.value=Math.pow(.9,dt);this.u.t.value=this.a.texture;blit(this.r,this.m,this.b);[this.a,this.b]=[this.b,this.a];U.uRip.value=this.a.texture;U.uRipO.value.set(nx,nz,this.sz,0)}
  clear(){this.q.length=0;this.u.uO.value.set(5,5);this.x=this.z=1e6}}
