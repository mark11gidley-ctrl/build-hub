// Frame pipeline: scene -> HDR buffer -> bloom pyramid -> one composite pass (grade, speed lines, radial blur, impact frames, vignette)
import * as T from './three.module.js';
const FV=`precision highp float;in vec3 position;out vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0,1);}`;
const mk=(f,u)=>new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:FV,fragmentShader:'precision highp float;in vec2 v;out vec4 o;\n'+f,uniforms:u,depthTest:false,depthWrite:false});
export class Post{constructor(r,w,h,q){this.r=r;this.sc=new T.Scene();this.cam=new T.Camera();const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));this.q=new T.Mesh(g);this.q.frustumCulled=false;this.sc.add(this.q);
 const U=this.u={t:{value:null},b:{value:null},res:{value:new T.Vector2()},time:{value:0},bloom:{value:.55},lines:{value:0},lineC:{value:new T.Color(1,1,1)},blur:{value:0},cen:{value:new T.Vector2(.5,.5)},ca:{value:0},vig:{value:.32},vigC:{value:new T.Color(.05,.02,.1)},sat:{value:1.08},con:{value:1.05},tint:{value:new T.Color(1,1,1)},flash:{value:0},flashC:{value:new T.Color(1,1,1)},ink:{value:0},fade:{value:0},bars:{value:0},gray:{value:0}};
 this.dn=mk(`uniform sampler2D t;uniform vec2 px;uniform float thr;void main(){vec3 c=texture(t,v+px*vec2(-.5,-.5)).rgb+texture(t,v+px*vec2(.5,-.5)).rgb+texture(t,v+px*vec2(-.5,.5)).rgb+texture(t,v+px*vec2(.5,.5)).rgb;c*=.25;if(thr>0.){float m=max(c.r,max(c.g,c.b));c*=smoothstep(thr,thr+.45,m);c=min(c,vec3(6.));}o=vec4(c,1);}`,{t:{value:null},px:{value:new T.Vector2()},thr:{value:0}});
 this.up=mk(`uniform sampler2D t,a;uniform vec2 px;uniform float k;void main(){vec3 c=texture(t,v).rgb*4.;c+=(texture(t,v+px*vec2(1,0)).rgb+texture(t,v-px*vec2(1,0)).rgb+texture(t,v+px*vec2(0,1)).rgb+texture(t,v-px*vec2(0,1)).rgb)*2.;c+=texture(t,v+px).rgb+texture(t,v-px).rgb+texture(t,v+px*vec2(1,-1)).rgb+texture(t,v+px*vec2(-1,1)).rgb;o=vec4(c/16.*k+texture(a,v).rgb,1);}`,{t:{value:null},a:{value:null},px:{value:new T.Vector2()},k:{value:.85}});
 this.co=mk(`uniform sampler2D t,b;uniform vec2 res,cen;uniform float time,bloom,lines,blur,ca,vig,sat,con,flash,ink,fade,bars,gray;uniform vec3 lineC,vigC,tint,flashC;
float h1(float n){return fract(sin(n*91.345)*47453.5);}
void main(){vec2 d=v-cen;vec3 c;
if(blur>.002){c=vec3(0);float w=0.;for(int i=0;i<8;i++){float k=1.-blur*float(i)/8.;c+=texture(t,cen+d*k).rgb;w+=1.;}c/=w;}else c=texture(t,v).rgb;
if(ca>.0005){c.r=mix(c.r,texture(t,v+d*ca).r,.9);c.b=mix(c.b,texture(t,v-d*ca).b,.9);}
c+=texture(b,v).rgb*bloom;
if(ink>.5){float l=dot(c,vec3(.33));vec2 q=(v-cen)*vec2(res.x/res.y,1.);float a=atan(q.y,q.x),r=length(q);float n=floor(a*38.+floor(time*24.)*7.);float s=step(.55,h1(n))*smoothstep(.16+.4*h1(n+3.),.9,r);l=ink>1.5?max(l,s):min(l,1.-s);c=vec3(l);}
if(lines>.003){vec2 q=(v-cen)*vec2(res.x/res.y,1.);float a=atan(q.y,q.x)*30.,r=length(q);float f=floor(time*20.);float n=floor(a),k=fract(a);float s=0.;float hh=h1(n+f*13.);s=step(1.-.42*lines,hh)*smoothstep(.5,.0,abs(k-.5)*(1.4-r*.4));s*=smoothstep(.34+.32*h1(n+f*7.),1.05,r);c=mix(c,lineC,clamp(s*lines*1.15,0.,.9));}
c=(c-.5)*con+.5;float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,sat);c*=tint;c=mix(c,vec3(l)*vec3(.75,.78,.9),gray);
c=c/(1.+max(max(c.r,max(c.g,c.b))-1.,0.)*.55);
float e=length((v-.5)*vec2(1.05,1.));c=mix(c,vigC,smoothstep(.38,.95,e)*vig);c=mix(c,flashC,flash);c*=1.-fade;if(bars>0.&&abs(v.y-.5)>.5-.115*bars)c=vec3(0);
c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5)-.5)/255.;o=vec4(c,1);}`,U);
 this.size(w,h,q)}
 size(w,h,q=this.ql){this.ql=q;for(const t of this.rts||[])t.dispose();const o={type:q.hdr?T.HalfFloatType:T.UnsignedByteType,depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter};this.main=new T.WebGLRenderTarget(w,h,{...o,depthBuffer:true,samples:q.msaa||0});this.rts=[this.main];this.b=[];let a=w>>1,b=h>>1;for(let i=0;i<(q.bloom??5);i++){const t=new T.WebGLRenderTarget(Math.max(2,a),Math.max(2,b),o),s=new T.WebGLRenderTarget(Math.max(2,a),Math.max(2,b),o);this.b.push([t,s]);this.rts.push(t,s);a>>=1;b>>=1}this.u.res.value.set(w,h);this.w=w;this.h=h}
 pass(m,t){this.q.material=m;this.r.setRenderTarget(t);this.r.render(this.sc,this.cam)}
 render(scene,cam){const r=this.r,B=this.b;r.setRenderTarget(this.main);r.clear();r.render(scene,cam);const D=this.dn.uniforms,P=this.up.uniforms;let src=this.main;if(B.length){for(let i=0;i<B.length;i++){D.t.value=src.texture;D.px.value.set(1/src.width,1/src.height);D.thr.value=i?0:this.ql.hdr?.99:.86;this.pass(this.dn,B[i][0]);src=B[i][0]}
  let last=B[B.length-1][0];for(let i=B.length-2;i>=0;i--){P.t.value=last.texture;P.a.value=B[i][0].texture;P.px.value.set(1/last.width,1/last.height);this.pass(this.up,B[i][1]);last=B[i][1]}this.u.b.value=last.texture}
  this.u.t.value=this.main.texture;this.pass(this.co,null)}}
