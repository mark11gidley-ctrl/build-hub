// Cel shading for fighters: two-tone light, rim, hair sheen, ink outline, flash and dissolve. Colours are display-referred (no gamma maths).
import * as T from './three.module.js';
export const LIGHT={L:{value:new T.Vector3(.5,.8,.6).normalize()},lit:{value:new T.Color(1.04,1.02,1)},shade:{value:new T.Color(.62,.56,.78)},rim:{value:new T.Color(1,1,1)},rimAmt:{value:.55},fogC:{value:new T.Color(.6,.7,.9)},fog:{value:new T.Vector2(60,260)},time:{value:0},ink:{value:0},inkA:{value:new T.Color(0,0,0)},inkB:{value:new T.Color(1,1,1)}};
const SK=`precision highp float;precision highp int;precision highp sampler2D;
in vec3 position;in vec4 nrm;in vec2 uv;in vec4 ji;in vec4 wi;
uniform mat4 viewMatrix,projectionMatrix;uniform sampler2D bones;uniform vec3 mn,sz;
#ifdef MORPH
uniform sampler2D mt;uniform int mrows;uniform vec4 mw;uniform ivec4 me;
vec3 mo(int e){return texelFetch(mt,ivec2(gl_VertexID%1024,e*mrows+gl_VertexID/1024),0).xyz;}
#endif
void skin(out vec3 P,out vec3 N){vec3 p=position*sz+mn;
#ifdef MORPH
if(mw.x>.001)p+=mo(me.x)*mw.x;if(mw.y>.001)p+=mo(me.y)*mw.y;if(mw.z>.001)p+=mo(me.z)*mw.z;if(mw.w>.001)p+=mo(me.w)*mw.w;
#endif
vec4 a=vec4(0),b=vec4(0),c=vec4(0);for(int i=0;i<4;i++){float w=wi[i];if(w>0.){int j=int(ji[i]+.5);a+=texelFetch(bones,ivec2(0,j),0)*w;b+=texelFetch(bones,ivec2(1,j),0)*w;c+=texelFetch(bones,ivec2(2,j),0)*w;}}
vec4 q=vec4(p,1);P=vec3(dot(a,q),dot(b,q),dot(c,q));vec3 n=nrm.xyz/127.;N=normalize(vec3(dot(a.xyz,n),dot(b.xyz,n),dot(c.xyz,n)));}`;
const VS=SK+`out vec2 vu;out vec3 vN,vP;flat out float vk;uniform vec3 headC;uniform vec3 headF;void main(){vec3 P,N;skin(P,N);vk=nrm.w;vu=uv;if(vk>.5&&vk<1.5){N=normalize(mix(N,normalize(P-headC+headF*.05),.55));}vN=N;vP=P;gl_Position=projectionMatrix*viewMatrix*vec4(P,1);
#ifdef OVER
gl_Position.z-=.0004*gl_Position.w;
#endif
}`;
const FS=`precision highp float;precision highp int;in vec2 vu;in vec3 vN,vP;flat in float vk;out vec4 o;
uniform sampler2D map;uniform vec3 L,lit,shade,rim,cameraPosition,flash,fogC,aura,inkA,inkB;uniform vec2 fog;uniform float rimAmt,flashA,shadow,diss,time,auraA,ink,alphaT;
float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){vec4 t=texture(map,vu);if(t.a<alphaT)discard;
if(diss>0.){float n=ns(vP*14.);if(n<diss)discard;if(n<diss+.08){o=vec4(aura*2.2+.3,1);return;}}
vec3 N=normalize(vN),V=normalize(cameraPosition-vP);if(!gl_FrontFacing)N=-N;float d=dot(N,L);bool hair=vk>1.5&&vk<2.5,sk=vk<1.5,ft=vk>3.5;
float e=hair?.03:sk?.05:.035;float s=smoothstep(-e,e,d-(ft?-2.:sk?-.12:.02));s*=1.-shadow;
if(ink>.5){float v=s>.5?1.:0.;if(ft)v=dot(t.rgb,vec3(.33))>.45?1.:0.;if(1.-max(dot(N,V),0.)>.72)v=1.;o=vec4(mix(inkA,inkB,ink>1.5?1.-v:v),1);return;}
vec3 sh=sk||ft?mix(shade,vec3(.95,.66,.66),.42):shade;vec3 c=t.rgb*mix(sh,lit,s);
if(hair){vec3 H=normalize(L+V);float b=abs(dot(normalize(vec3(N.x*.35,N.y,N.z*.35)),H));c+=t.rgb*smoothstep(.955,.985,b)*.55*s+smoothstep(.975,.995,b)*.12*s;}
if(vk>2.5&&vk<3.5){vec3 H=normalize(L+V);c+=smoothstep(.95,.965,dot(N,H))*.1*s;}
float f=1.-max(dot(N,V),0.);float r=smoothstep(.62,.7,f*(.62+.5*max(0.,dot(N,L)*.5+.5)));if(!ft)c+=rim*r*rimAmt*(sk?.55:1.)*(.35+.65*s);
if(auraA>0.){c=mix(c,c*.6+aura*.75,auraA*(.25+.75*smoothstep(.35,.9,f)));c+=aura*auraA*pow(f,2.5)*1.5;}
c=mix(c,flash,flashA);float z=length(vP-cameraPosition);c=mix(c,fogC,smoothstep(fog.x,fog.y,z)*.85);o=vec4(c,t.a);
#ifdef OPAQUE
o.a=1.;
#endif
}`;
const OV=SK+`out vec2 vu;out vec3 vP;uniform float width;uniform vec2 res;void main(){vec3 P,N;skin(P,N);vu=uv;vP=P;vec4 c=projectionMatrix*viewMatrix*vec4(P,1);vec3 n=mat3(viewMatrix)*N;vec2 d=(projectionMatrix*vec4(n,0)).xy;d/=max(length(d*vec2(res.x/res.y,1.)),1e-4);float w=width*(nrm.w>3.5?0.:nrm.w>1.5?1.:.85);float px=min(w*2.6*c.w*.36,w*7.)*2./900.;px=clamp(px,0.,c.w*.008);c.xy+=d*px;c.z+=(nrm.w>.5&&nrm.w<1.5?.0022:.0004)*c.w;gl_Position=c;}`;
const OF=`precision highp float;in vec2 vu;in vec3 vP;out vec4 o;uniform sampler2D map;uniform vec3 fogC,cameraPosition,lineC,flash,inkA,inkB;uniform vec2 fog;uniform float diss,flashA,ink,alphaT;
void main(){vec4 t=texture(map,vu);if(t.a<alphaT||diss>.05)discard;vec3 c=t.rgb*t.rgb*vec3(.38,.27,.34)+lineC;c=mix(c,flash,flashA);if(ink>.5)c=ink>1.5?inkB:inkA;float z=length(vP-cameraPosition);c=mix(c,fogC,smoothstep(fog.x,fog.y,z)*.85);o=vec4(c,1);}`;
const GF=`precision highp float;in vec2 vu;in vec3 vN,vP;flat in float vk;out vec4 o;uniform vec3 cameraPosition,aura;uniform float ghost;void main(){float f=1.-abs(dot(normalize(vN),normalize(cameraPosition-vP)));o=vec4(aura*(.35+1.3*f*f),1.)*ghost;}`;
const SV=SK+`uniform mat4 modelViewMatrix;void main(){vec3 P,N;skin(P,N);gl_Position=projectionMatrix*viewMatrix*vec4(P,1);}`;
const SF=`precision highp float;out vec4 o;void main(){o=vec4(1);}`;
const raw=o=>new T.RawShaderMaterial({glslVersion:T.GLSL3,...o});
export const RES={value:new T.Vector2(1280,720)};
export class CharView{constructor(A,map,rig,scene,opt={}){this.A=A;this.rig=rig;const U=this.u={map:{value:map},bones:{value:rig.tex},headC:{value:new T.Vector3()},headF:{value:new T.Vector3(0,0,1)},flash:{value:new T.Color(1,1,1)},flashA:{value:0},shadow:{value:0},diss:{value:0},aura:{value:new T.Color(.3,.7,1)},auraA:{value:0},lineC:{value:new T.Color(.05,.02,.05)},alphaT:{value:.5},...LIGHT};
 const bd=g=>({mn:{value:g.userData.mn},sz:{value:g.userData.sz}});const M={mt:{value:A.mtex},mrows:{value:A.mrows},mw:{value:new T.Vector4()},me:{value:[0,0,0,0]}};this.mw=M.mw.value;this.me=M.me.value;
 const mk=(g,m,ro)=>{const s=new T.Mesh(g,m);s.frustumCulled=false;s.renderOrder=ro;s.matrixAutoUpdate=false;scene.add(s);return s};this.meshes=[];
 const mm=raw({vertexShader:VS,fragmentShader:FS,uniforms:{...U,...bd(A.main)},side:T.DoubleSide,defines:{OPAQUE:1}});const fm=raw({vertexShader:VS,fragmentShader:FS,uniforms:{...U,...bd(A.face),...M,alphaT:{value:.1}},defines:{MORPH:1,OPAQUE:1},side:T.DoubleSide});const ft=raw({vertexShader:VS,fragmentShader:FS,uniforms:{...U,...bd(A.face),...M,alphaT:{value:.02}},defines:{MORPH:1,OVER:1},transparent:true,depthWrite:false,side:T.DoubleSide});
 const om=raw({vertexShader:OV,fragmentShader:OF,uniforms:{...U,...bd(A.main),width:{value:1},res:RES},side:T.BackSide}),of=raw({vertexShader:OV,fragmentShader:OF,uniforms:{...U,...bd(A.face),...M,width:{value:1},res:RES,alphaT:{value:.1}},side:T.BackSide,defines:{MORPH:1}});
 const main=mk(opt.low?A.low:A.main,mm,0),face=mk(A.face,fm,0),fT=mk(A.faceT,ft,5),o1=mk(A.low,om,1),o2=mk(A.face,of,1);this.meshes=[main,face,fT,o1,o2];this.outl=[o1,o2];this.mainMesh=main;
 const sm=raw({vertexShader:SV,fragmentShader:SF,uniforms:{bones:U.bones,...bd(A.main)},side:T.DoubleSide});main.castShadow=true;main.customDepthMaterial=sm;}
 expr(o){// {angry:.8,blink:1}
  let i=0;const c=['x','y','z','w'];for(const k in o){if(i>3||!(o[k]>.001))continue;const e=this.A.exp.indexOf(k);if(e<0)continue;this.me[i]=e;this.mw[c[i++]]=o[k]}for(;i<4;i++)this.mw[c[i]]=0}
 sync(){const r=this.rig,h=r.A.hb[5];r.local('head',0,.06,0,this.u.headC.value);const a={};r.local('head',0,.06,1,a);this.u.headF.value.set(a.x,a.y,a.z).sub(this.u.headC.value).normalize()}
 set visible(v){for(const m of this.meshes)m.visible=v}
 lod(low){this.mainMesh.geometry=low?this.A.low:this.A.main}}
// after-images: frozen copies of the bone texture drawn additively
export class Ghosts{constructor(scene,n=10){this.scene=scene;this.l=[];this.n=n;this.i=0}
 add(cv,col,life=.28,amt=.7){if(!this.n)return;let g=this.l[this.i];const A=cv.A;if(!g||g.A!==A){if(g){this.scene.remove(g.m);g.tex.dispose();g.m.material.dispose()}const d=new Float32Array(A.nb*12);const tex=new T.DataTexture(d,3,A.nb,T.RGBAFormat,T.FloatType);const mat=raw({vertexShader:VS,fragmentShader:GF,uniforms:{bones:{value:tex},mn:{value:A.main.userData.mn},sz:{value:A.main.userData.sz},headC:{value:new T.Vector3()},headF:{value:new T.Vector3()},aura:{value:new T.Color()},ghost:{value:0}},transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendEquation:T.AddEquation});const m=new T.Mesh(A.low,mat);m.frustumCulled=false;m.renderOrder=6;this.scene.add(m);g=this.l[this.i]={A,m,tex,d}}
  g.d.set(cv.rig.mat);g.tex.needsUpdate=true;g.m.material.uniforms.aura.value.set(col);g.t=g.life=life;g.amt=amt;g.m.visible=true;this.i=(this.i+1)%this.n}
 step(dt){for(const g of this.l)if(g&&g.t>0){g.t-=dt;g.m.material.uniforms.ghost.value=Math.max(0,g.t/g.life)*g.amt;if(g.t<=0)g.m.visible=false}}}
