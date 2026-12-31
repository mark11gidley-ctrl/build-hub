// Shader pieces shared by everything in the scene: light, shadow, sky, water loss.
import*as T from'./three.module.min.js';
export const v3=(x,y,z)=>new T.Vector3(x,y,z),lin=(h,k=1)=>{const c=new T.Color(h);return v3(c.r*k,c.g*k,c.b*k)};
export const U={uDry:{value:0},uLens:{value:v3(0,0,0)},uT:{value:0},uSun:{value:v3(.5,.4,.3)},uSunC:{value:v3(3,2.6,2)},uAmbU:{value:v3(.4,.5,.7)},uAmbD:{value:v3(.05,.08,.1)},uEnv:{value:null},uShadow:{value:null},uShM:{value:new T.Matrix4()},uNoise:{value:null},uWN:{value:null},uAbs:{value:v3(.19,.078,.056)},uDeep:{value:v3(.004,.03,.045)},uUnder:{value:0},uHor:{value:v3(.6,.7,.8)},uFogD:{value:1/9000},uLit:{value:1},uClipY:{value:-1e9},uRip:{value:null},uRipO:{value:new T.Vector4(0,0,512,0)},uW:{value:new Float32Array(64)},uWm:{value:new Float32Array(64)},uCamY:{value:10},uFlash:{value:new T.Vector4(0,0,0,0)},uFlashC:{value:v3(0,0,0)},uBeam:{value:0},uIn:{value:0},uEye:{value:v3(0,0,0)},uLook:{value:v3(0,0,1)},uTank:{value:new T.Vector4(0,0,1,1e6)},uTon:{value:0},uSee:{value:0},uFl:{value:-400},uRog:{value:new Float32Array(4)},uRa:{value:new Float32Array(2)},uVor:{value:new Float32Array(4)}};
export const LIGHT=`
uniform float uDry,uT,uUnder,uFogD,uLit,uCamY,uBeam,uIn;uniform vec3 uLook,uSun,uSunC,uAmbU,uAmbD,uAbs,uDeep,uHor,uFlashC;uniform vec4 uFlash;uniform sampler2D uEnv,uNoise,uWN;uniform highp sampler2DShadow uShadow;uniform mat4 uShM;
const float PI=3.14159265;
float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float hash3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec2 eq(vec3 d){return vec2(atan(d.z,d.x)/(2.*PI)+.5,acos(clamp(d.y,-1.,1.))/PI);}
vec3 env(vec3 d,float l){d.y=abs(d.y);return textureLod(uEnv,eq(d),l).rgb;}
float shadow(vec3 P,float nl){vec4 q=uShM*vec4(P,1.);vec3 s=q.xyz;if(any(lessThan(s,vec3(0.)))||any(greaterThan(s,vec3(1.))))return 1.;float b=.0009+.0016*(1.-nl);s.z-=b;vec2 t=vec2(1./2048.);float r=0.;r+=texture(uShadow,s+vec3(-.6,-.4,0.)*t.x);r+=texture(uShadow,s+vec3(.7,-.5,0.)*t.x);r+=texture(uShadow,s+vec3(-.4,.7,0.)*t.x);r+=texture(uShadow,s+vec3(.5,.5,0.)*t.x);return r*.25;}
// what the sea takes out of light coming down through it
vec3 sink(float y){return y<0.?max(exp(uAbs*y*.42),vec3(.004,.022,.028)):vec3(1.);}
float caus(vec3 P){vec2 p=P.xz+uSun.xz/max(uSun.y,.2)*-P.y;float a=texture(uWN,p*.021+uT*.013).b,b=texture(uWN,p*.027-uT*.011).b;float c=1.-abs(a-b)*3.2;return pow(clamp(c,0.,1.),4.)*2.2;}
vec3 lit(vec3 P,vec3 N,vec3 V,vec3 alb,float rough,float metal,float ao,float sh){
  float nl=dot(N,uSun),l=max(nl,0.);vec3 sk=sink(P.y);if(P.y<.5)l*=mix(1.,.78+caus(P)*.55,clamp(.5-P.y,0.,1.)*exp(P.y*.14));
  vec3 F0=mix(vec3(.04),alb,metal),H=normalize(uSun+V);float nh=max(dot(N,H),0.),nv=max(dot(N,V),.03),a=rough*rough,a2=a*a,d=nh*nh*(a2-1.)+1.,D=a2/(PI*d*d),k=(rough+1.)*(rough+1.)/8.,G=1./((nv*(1.-k)+k)*(max(nl,0.)*(1.-k)+k)*4.);
  vec3 F=F0+(1.-F0)*pow(1.-max(dot(H,V),0.),5.);vec3 dif=alb*(1.-metal);
  vec3 c=(dif/PI+min(D*G,40.)*F)*uSunC*l*sh*sk;
  vec3 am=mix(uAmbD,uAmbU,N.y*.5+.5)*mix(vec3(1.),sk,step(P.y,0.));c+=dif*am*ao;
  vec3 R=reflect(-V,N);if(P.y>-.5&&uUnder<.5){vec3 e=env(R,rough*7.);if(R.y<0.)e=mix(e*.5,uAmbD*2.,min(1.,-R.y*2.5));vec3 Fr=F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.);c+=e*Fr*ao*mix(1.,.35,rough);}
  vec3 fd=uFlash.xyz-P;float fl=dot(fd,fd);c+=alb*uFlashC*(max(dot(N,normalize(fd)),0.)*.8+.2)/(1.+fl/(uFlash.w*uFlash.w));
  if(uBeam>.0){vec3 q=P-cameraPosition;float t=length(q);c+=alb*uBeam*max(dot(N,V),.0)*exp(-t*.011)*vec3(.95,1.,.95)*5.5*smoothstep(1.1,.2,length(cross(normalize(q),-uLook))*2.2);}
  return c;}
vec3 haze(vec3 c,vec3 P){if(uUnder>.5||uDry>.5&&P.y<-.2)return c;float d=length(P-cameraPosition);return mix(c,uHor,1.-exp(-d*uFogD));}
`;
// looking through sea water: what is lost, what glows back, and the shafts of light from above
export const MURK=`uniform float uClear;uniform vec3 uEye;vec3 murk(vec3 c,vec3 d,float t,vec3 E){vec3 tr=exp(-uAbs*t*uClear);float dn=max(exp(uAbs.y*min(E.y,0.)*.24),.07);vec3 sw=mix(vec3(dot(uSunC,vec3(.25,.6,.15))),uSunC,.2);vec3 aw=mix(vec3(dot(uAmbU,vec3(.25,.6,.15))),uAmbU,.35);vec3 is=uDeep*(aw*1.25+sw*.25)*4.4*(1.+d.y*.9)*dn;
  float g=0.,mt=min(t,130.);vec2 s=uSun.xz/max(uSun.y,.25);float j=hash(gl_FragCoord.xy)*.9;for(int i=0;i<6;i++){vec3 p=E+d*mt*(float(i)+j)/6.;vec2 q=p.xz-s*p.y;float a=textureLod(uWN,q*.010+uT*.005,1.5).b*textureLod(uWN,q*.015-uT*.004,1.5).b;g+=step(p.y,0.)*smoothstep(.42,.9,a)*exp(min(p.y,0.)*.02)*exp(-length(p-E)*.013);}
  is+=sw*vec3(.09,.55,.64)*g/6.*.085*(1.-exp(-mt*.04))*(1.+1.5*pow(max(dot(d,uSun),0.),3.));return c*tr+is*(1.-tr);}`;
export const VS=`precision highp float;precision highp sampler3D;`;
// a full-screen pass
const tri=new T.BufferGeometry();tri.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));const qs=new T.Scene(),qc=new T.Camera(),qm=new T.Mesh(tri);qm.frustumCulled=false;qs.add(qm);
export const pass=(fs,u,o={})=>new T.ShaderMaterial({glslVersion:T.GLSL3,depthTest:false,depthWrite:false,uniforms:u,vertexShader:'out vec2 uv0;void main(){uv0=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;in vec2 uv0;out vec4 o;\n'+fs,...o});
export const blit=(r,m,t)=>{qm.material=m;r.setRenderTarget(t||null);r.render(qs,qc)};
export const target=(w,h,o={})=>new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false,generateMipmaps:false,...o});
// ---- textures made once at start
const TN=`float hh(vec2 p,float s){p=mod(p,s);p=fract(p*vec2(.1031,.1030)+.17);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 p,float s){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hh(i,s),hh(i+vec2(1,0),s),f.x),mix(hh(i+vec2(0,1),s),hh(i+vec2(1,1),s),f.x),f.y);}
float fb(vec2 u,float s,int n){float a=.5,r=0.,t=0.;for(int i=0;i<n;i++){r+=a*vn(u*s+float(i)*7.3*0.,s);t+=a;s*=2.;a*=.5;}return r/t;}
float wo(vec2 u,float s){vec2 p=u*s,i=floor(p);float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=i+vec2(x,y);vec2 q=g+vec2(hh(g,s),hh(g+31.,s))-p;float d=dot(q,q);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}
`;
export function bakeNoise(r){const n=target(512,512,{type:T.UnsignedByteType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping});n.texture.anisotropy=4;blit(r,pass(TN+`void main(){float l=min(1.,min(wo(uv0+vec2(fb(uv0,8.,4),fb(uv0+.37,8.,4))*.09,14.),wo(uv0+vec2(fb(uv0+.5,16.,3),fb(uv0+.7,16.,3))*.05,29.)*1.3)*2.2);o=vec4(fb(uv0,4.,7),fb(uv0+.41,16.,5),1.-l,fb(uv0+.13,64.,3));}`,{}),n);
  // small wind waves that tile: slopes in rg, height in b
  let s=3;const R=()=>(s=(s*16807)%2147483647)/2147483647;let w='';for(let i=0;i<46;i++){const k=2+Math.pow(R(),1.7)*46,t=(R()-.5)*2.5,x=Math.round(Math.cos(t)*k),y=Math.round(Math.sin(t)*k),q=Math.hypot(x,y)||1;w+=`{float p=6.2831853*(${x}.*uv0.x+${y}.*uv0.y)+${(R()*6.28).toFixed(3)};float a=${(.9/Math.pow(q,1.25)).toFixed(5)};float e=exp(sin(p)-1.);h+=a*e;d-=a*e*cos(p)*vec2(${x}.,${y}.);}`}
  const m=target(512,512,{type:T.UnsignedByteType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping});m.texture.anisotropy=8;blit(r,pass(`void main(){float h=0.;vec2 d=vec2(0.);${w}o=vec4(d*.085+.5,h*.55,1.);}`,{}),m);U.uNoise.value=n.texture;U.uWN.value=m.texture;
  // sixteen puffs of smoke: which way each part faces, how thick it is, and how it frays
  const p=target(1024,1024,{type:T.UnsignedByteType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});blit(r,pass(TN+`float H(vec2 p,vec2 s){float r=length(p);vec2 w=vec2(fb(p*.13+s,16.,4),fb(p*.13+s+.3,16.,4))-.5;float f=fb(p*.16+s+w*.09,16.,6);float b=1.-abs(fb(p*.2+s*1.7+w*.1,16.,5)*2.-1.);return (1.-r*1.12)+(f-.5)*1.5+(b-.6)*.45;}
  void main(){vec2 g=uv0*4.,i=floor(g),p=(fract(g)*2.-1.)*1.06;vec2 s=vec2(hh(i,64.),hh(i+9.,64.));float e=.02,h=H(p,s),x=H(p+vec2(e,0),s)-h,y=H(p+vec2(0,e),s)-h;float r=length(p);vec3 n=normalize(vec3(-x/e*.45+p.x*.9,-y/e*.45+p.y*.9,.75));float d=smoothstep(.02,.75,h)*smoothstep(1.,.72,r);o=vec4(n.xy*.5+.5,d,clamp(fb(p*.3+s*2.3,16.,5)*1.5-.25,0.,1.));}`,{}),p);return p.texture}
// ---- the sky, painted once for each time of day
export const SKYF=`uniform vec3 kZ,kH,kG,kL,kD;uniform vec4 kP;
float fbm2(vec2 p){return texture(uNoise,p).r*.62+texture(uNoise,p*3.7+.3).g*.26+texture(uNoise,p*11.+.7).a*.12;}
vec3 skyc(vec3 d,float cl){float h=max(d.y,0.),mu=max(dot(d,uSun),0.);vec3 c=mix(kH,kZ,1.-exp(-h*3.4));c+=kG*(pow(mu,5.)*.30+pow(mu,40.)*.6+pow(mu,400.)*1.5)*mix(1.,.35,h);c=mix(c,kH*1.04,exp(-h*22.)*.6);
  if(cl>0.&&d.y>.004){vec2 p=d.xz/(d.y+.11);vec2 q=p*.030*kP.y+kP.zw;float w=fbm2(q*.6+.2);float n=fbm2(q+w*.05);float dn=smoothstep(kP.x,kP.x+.20,n);vec2 sd=normalize(uSun.xz+1e-4)*.006*kP.y;float s=0.;for(int i=1;i<5;i++)s+=smoothstep(kP.x-.03,kP.x+.24,fbm2(q+w*.05+sd*float(i)));float L=exp(-s*.55-dn*.55);vec3 cc=mix(kD,kL,L)+kG*pow(mu,10.)*(1.-dn)*1.2;float fa=smoothstep(.0,.16,d.y);c=mix(c,mix(kH,cc,fa*.92+.0),dn*.94*smoothstep(.004,.10,d.y));
    float ci=smoothstep(.5,.86,texture(uNoise,p*vec2(.012,.05)+.6).r*.7+texture(uNoise,p*vec2(.05,.16)).g*.35);c=mix(c,kL*.95,ci*.30*(1.-dn)*smoothstep(.05,.3,d.y));}
  return c;}
`;
export const TIMES={
 noon:{n:'Clear day',el:42,az:60,sun:'#ffeed2',si:6.0,Z:['#3f6fc0',.80],H:['#c6d3ea',.86],G:['#fff0d8',.5],L:['#fffaf2',1.9],D:['#a3adc6',.85],P:[.452,1.15,.13,.42],amb:.92,exp:.88,lit:.12,deep:['#07454f',.215]},
 gold:{n:'Golden hour',el:11,az:34,sun:'#ffc287',si:5.6,Z:['#2f62a8',.50],H:['#e9bf9c',.74],G:['#ff9a4d',1.6],L:['#ffd9ae',1.15],D:['#6b6f8e',.42],P:[.445,1.1,.37,.12],amb:.85,exp:1.05,lit:.8,deep:['#0a3b48',.46]},
 grey:{n:'Overcast',el:38,az:62,sun:'#dfe6ee',si:1.1,Z:['#8593a0',.62],H:['#a9b3ba',.72],G:['#ffffff',.08],L:['#b9c2c9',.78],D:['#5c6771',.45],P:[.30,1.5,.6,.8],amb:1.05,exp:1.0,lit:.6,deep:['#0a3138',.20]},
 night:{n:'Night, April 1912',el:32,az:128,sun:'#a9bcff',si:.20,Z:['#0a1230',.40],H:['#22305c',.34],G:['#6070a0',.02],L:['#10141f',.1],D:['#0a0d15',.1],P:[.95,1,0,0],amb:1,exp:3.1,lit:1,deep:['#02080f',.05]}};
let skyRT=null;
export function bakeSky(r,k){const t=typeof k==="string"?TIMES[k]:k;const e=t.el/57.296,a=t.az/57.296;U.uSun.value.set(Math.cos(e)*Math.cos(a),Math.sin(e),-Math.cos(e)*Math.sin(a)*-1);U.uSunC.value.copy(lin(t.sun,t.si));const u=skyU;for(const c of['Z','H','G','L','D'])u['k'+c].value.copy(lin(t[c][0],t[c][1]));u.kP.value.set(...t.P);U.uHor.value.copy(lin(t.H[0],t.H[1]));U.uDeep.value.copy(lin(t.deep[0],t.deep[1]));U.uLit.value=t.lit;
  if(!skyRT)skyRT=target(2048,1024,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,wrapS:T.RepeatWrapping});const m=pass(LIGHT+SKYF+`void main(){float a=(uv0.x-.5)*2.*PI,b=uv0.y*PI;vec3 d=vec3(cos(a)*sin(b),cos(b),sin(a)*sin(b));d.y=abs(d.y);o=vec4(min(skyc(normalize(d),1.),vec3(30.)),1.);}`,{...U,...skyU});U.uEnv.value=null;blit(r,m,skyRT);m.dispose();U.uEnv.value=skyRT.texture;
  // light from the whole sky, for the shaded sides
  const px=new Uint16Array(4),avg=[0,0,0];const small=target(8,4,{type:T.FloatType});const q=pass(`uniform sampler2D t;void main(){vec3 c=vec3(0.);for(int i=0;i<8;i++)for(int j=0;j<8;j++)c+=textureLod(t,vec2((float(i)+.5)/8.,(float(j)+.5)/16.),5.).rgb*sin((float(j)+.5)/16.*3.1416);o=vec4(c/64.,1.);}`,{t:{value:skyRT.texture}});blit(r,q,small);const f=new Float32Array(4*32);try{r.readRenderTargetPixels(small,0,0,8,4,f)}catch(_){}if(f[1]>0)U.uAmbU.value.set(f[0]*2.1,f[1]*2.1,f[2]*2.1).multiplyScalar(t.amb);else U.uAmbU.value.copy(lin(t.Z[0],t.Z[1])).add(U.uHor.value).multiplyScalar(.8);U.uAmbD.value.copy(U.uAmbU.value).multiplyScalar(.30).add(U.uDeep.value.clone().multiplyScalar(1.2));small.dispose();return t}
export const skyU={kZ:{value:v3(0,0,0)},kH:{value:v3(0,0,0)},kG:{value:v3(0,0,0)},kL:{value:v3(0,0,0)},kD:{value:v3(0,0,0)},kP:{value:new T.Vector4()}};
// the dome itself: baked clouds, with sun, moon and stars drawn sharp on top
export const skyMat=()=>new T.ShaderMaterial({glslVersion:T.GLSL3,depthWrite:false,depthTest:true,side:T.DoubleSide,uniforms:{...U,uStar:{value:0}},vertexShader:'out vec3 d;void main(){d=(inverse(viewMatrix)*vec4((inverse(projectionMatrix)*vec4(position.xy,1.,1.)).xyz,0.)).xyz;gl_Position=vec4(position.xy,1.,1.);}',fragmentShader:`precision highp float;precision highp sampler2DShadow;in vec3 d;out vec4 o;uniform float uStar;${LIGHT}
void main(){vec3 v=normalize(d);if(uUnder>.5){o=vec4(0.,0.,0.,1.);return;}vec3 c=textureLod(uEnv,eq(vec3(v.x,abs(v.y),v.z)),0.).rgb;float m=dot(v,uSun);c+=uSunC*smoothstep(.99994,.99998,m)*14.*step(uStar,.5)*step(0.,v.y);
 if(uStar>.5&&v.y>0.){vec3 q=v*210.;vec3 i=floor(q);float h=hash3(i);vec3 f=fract(q)-.5-(vec3(hash3(i+7.),hash3(i+13.),hash3(i+23.))-.5)*.6;float s=smoothstep(.22,.0,length(f))*step(.985,h);float mg=pow(hash3(i+41.),6.);c+=vec3(.85,.92,1.)*s*(.05+mg*1.3)*smoothstep(0.,.18,v.y)*(.8+.2*sin(uT*5.+h*900.));float mw=smoothstep(.35,.0,abs(dot(v,normalize(vec3(.5,.45,-.6)))));c+=vec3(.012,.014,.022)*mw*texture(uNoise,v.xz*.9).r*smoothstep(0.,.3,v.y);}
 o=vec4(c,1.);}`});
