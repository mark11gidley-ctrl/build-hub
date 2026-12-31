// The ship's one material: plating, ports, windows, teak, rooms. Damage is a box of voxels fixed to the ship that every
// surface looks itself up in, so a blast bites through shell, decks and cabins alike.
import*as T from'./three.module.min.js';import{U,LIGHT}from'./shade.js';import{hullU}from'./ocean.js';
// A box of voxels sized to the ship: about .8 m a cell on a liner, .25 m on a tug.
export function voxFor(S){const x=S.L+8,y=S.ytop+6,z=Math.max(S.B*1.08+2.4,6);let k=Math.max(.24,Math.min(.8,S.L/170));while((x/k)*(y/k)*(z/k)>1.05e6)k*=1.04;const n=[x/k|0,y/k|0,z/k|0];return{lo:[-x/2,Math.min(-1,-y*.02),-z/2],sz:[x,y,z],n,k:Math.min(1,Math.max(.36,k/.8))}}
export function makeDamage(V){const[a,b,c]=V.n,d=new Uint8Array(a*b*c*4),t=new T.Data3DTexture(d,a,b,c);t.format=T.RGBAFormat;t.minFilter=t.magFilter=T.LinearFilter;t.unpackAlignment=1;t.needsUpdate=true;return t}
const COM=`uniform highp sampler3D uDmg;uniform vec4 uCutX;uniform vec4 uCut;uniform vec3 uLens;uniform vec3 uVlo,uVsz;uniform float uVk;
vec3 vox(vec3 p){return (p-uVlo)/uVsz;}
float jag(vec3 p){p/=uVk;return (sin(p.y*1.7+p.z*.9)*.9+sin(p.y*4.3-p.z*2.1)*.5+sin(p.z*5.1+p.y)*.35)*uVk;}`;
const vs=o=>`precision highp float;precision highp sampler3D;
in vec4 col;out vec3 vL,vP,vN;out vec2 vU;out vec3 vC;flat out int vM;flat out float vI;
${COM}
void main(){vec3 p=position,n=normalize(normal);
#ifdef USE_INSTANCING
 mat4 im=instanceMatrix;vI=im[1][3]>.5?im[1][3]+4096.*im[0][3]:float(gl_InstanceID);im[0][3]=0.;im[1][3]=0.;vec4 lp=im*vec4(p,1.);vL=p;n=normalize(mat3(im)*n);p=lp.xyz;
#else
 vL=p;vI=0.;
#ifndef NODMG
 vec4 d=textureLod(uDmg,vox(p),0.);int m=int(col.a*255.+.5);float k=d.b*4.*uVk;if(m==0||m==2||m==3)p-=n*k;
 // wrung out of shape near a break
 float e=min(uCutX.z>.5?abs(p.x-uCutX.x):99.,uCutX.w>.5?abs(p.x-uCutX.y):99.);float w=exp(-e*.22/uVk);vec3 z9=p/uVk;p+=vec3(0.,sin(z9.z*.7+z9.x)*.7-.5,sin(z9.y*.8+z9.x*.6)*1.1)*w*uVk;
#endif
#endif
 vec4 P=modelMatrix*vec4(p,1.);vP=P.xyz;vN=mat3(modelMatrix)*n;vU=uv;vC=pow(col.rgb,vec3(2.2));vM=int(col.a*255.+.5);gl_Position=projectionMatrix*viewMatrix*P;}`;
const HOLE=`
#ifndef NODMG
 if(vL.x<uCutX.x+(uCutX.z>.5?jag(vL):-9.)||vL.x>uCutX.y+(uCutX.w>.5?jag(vL):9.))discard;
 vec4 dm=texture(uDmg,vox(vL));float hf=dm.r;if(hf>.05){vec3 vq=vL/uVk;vec3 c=vec3(floor(vq.x/2.6+floor(vq.y/1.62)*.5),floor(vq.y/1.62),floor(vq.z/2.2));float pl=hash3(c+3.);float fn=texture(uNoise,vq.xy*.11+vq.z*.07).g;hf+=(pl-.5)*.17+(fn-.5)*.30;if(hf>.5)discard;}
 if(uCut.x>.5&&vL.z*uCut.y>uCut.z&&vL.y<uCut.w)discard;if(uLens.z>1.&&vL.z*uCut.y>.02&&distance(gl_FragCoord.xy,uLens.xy)<uLens.z)discard;
#else
 float hf=0.;vec4 dm=vec4(0.);
#endif
`;
const fs=`precision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;precision highp sampler2DShadow;
uniform highp sampler2DArray uHalf;uniform vec4 uLay;in vec3 vL,vP,vN;in vec2 vU;in vec3 vC;flat in int vM;flat in float vI;out vec4 o;uniform float uClipY;uniform vec4 uHot[4];uniform vec4 uShp,uPort[4],uTank;uniform float uTi,uSty,uTon;uniform vec3 uHu,uBo,uBa;uniform vec4 uStk;uniform sampler2D uName;
${LIGHT}${COM}
float aas(float d,float w){return clamp(.5-d/w,0.,1.);}
// a row of ports: returns glass cover, writes rim
vec2 port(float x,float y,float row,float sp,float r,float fw,float seed,float miss){float i=floor(x/sp),h=hash(vec2(i,row*3.1+seed));if(h<miss)return vec2(0.);float cx=(i+.5+(h-.5)*.35)*sp;float d=length(vec2(x-cx,y-row));return vec2(aas(d-r,fw),aas(d-r*1.38,fw))*vec2(1.,1.);}
vec3 winr(vec2 p,vec2 c,vec2 h,float fw){vec2 q=abs(p-c)-h;float d=max(q.x,q.y);float f=aas(d,fw);float b=max(aas(abs(p.x-c.x)-.035,fw),aas(abs(p.y-c.y-h.y*.42)-.03,fw));float fr=aas(d-.09,fw);return vec3(f*(1.-b),fr,f);}
void main(){if(vP.y<uClipY)discard;${HOLE}
#ifndef NODMG
 if(dm.b>.004&&vM!=0&&vM!=2&&vM!=3&&uLay.x>0.){vec2 q=vec2((vL.x+uLay.y)/uLay.z*192.-.5,vL.y/uLay.w*32.);ivec2 i=ivec2(q);float az=abs(vL.z);if(vL.y<texelFetch(uHalf,ivec3(clamp(i.x,0,191),33,int(uLay.x)-1),0).r-.2){ivec2 c0=clamp(i,ivec2(0),ivec2(190,31));vec2 f=clamp(q-vec2(c0),0.,1.);int l=int(uLay.x)-1;float h=mix(mix(texelFetch(uHalf,ivec3(c0,l),0).r,texelFetch(uHalf,ivec3(c0+ivec2(1,0),l),0).r,f.x),mix(texelFetch(uHalf,ivec3(c0+ivec2(0,1),l),0).r,texelFetch(uHalf,ivec3(c0+ivec2(1,1),l),0).r,f.x),f.y);if(az<h+.05&&az>h-dm.b*6.*uVk-.40)discard;}}
#endif

 vec3 V=normalize(cameraPosition-vP),N=normalize(vN);bool back=dot(N,V)<0.;vec3 G=N;if(back)N=-N;
 float fw=max(length(fwidth(vL))*.75,.004),far=clamp(1.-fw*1.4,0.,1.);vec3 alb=vC;float ro=.6,me=0.,ao=1.;vec3 em=vec3(0.);
 float n1=texture(uNoise,vec2(vL.x*.013,vL.y*.045+vL.z*.021)).r,n2=texture(uNoise,vec2(vL.x*.11,vL.y*.13)+vL.z*.09).g;
 vec3 lamp=vec3(1.,.55,.19)*uLit;float sd=vL.z>0.?1.:2.;vec3 bump=vec3(0.);
 if(vM==18&&uTon>.5&&dot(vP,uTank.xyz)>uTank.w)discard;
 if(vM==0&&uTi<.5){float x=vL.x+uShp.z,y=vL.y,C=vU.y,g=vU.x,D=uShp.y,wl=uShp.w,wd=step(1.5,uSty)*step(uSty,2.5),sb=step(2.5,uSty);
   if(back){alb=mix(vec3(.12,.12,.11),vec3(.20,.13,.07),wd)*(.6+.8*n2);float fs2=mix(.76,.5,wd),fr=aas(abs(fract(x/fs2)-.5)*fs2-.07,fw);alb*=1.-.45*fr;ro=.8;ao=.55;}
   else{wl+=D*.012+(texture(uNoise,vec2(x*.02,.3)).r-.5)*.08;float uw=1.-smoothstep(wl-fw,wl+fw,y);alb=uHu*(.93+.14*n1);ro=mix(.46,.62,wd);
     if(uStk.w>0.){float up=smoothstep(C-uStk.w-fw,C-uStk.w+fw,y);alb=mix(alb,uStk.rgb*(.94+.1*n1),up);alb=mix(alb,uBa,aas(abs(y-(C-uStk.w-.14))-.085,fw));}else if(uBa.x>=0.){float bw=clamp(D*.008,.05,.2);alb=mix(alb,uBa,aas(abs(y-(C-D*.045-bw))-bw,fw));}
     float ln=aas(abs(y-wl-clamp(D*.012,.04,.22))-clamp(D*.010,.03,.2),fw);alb=mix(alb,mix(vec3(.75,.73,.68),vec3(.015),step(.25,uHu.g)),ln*(1.-sb)*(1.-wd)*.8);
     vec3 red=uBo*mix(.75,1.2,n1);red=mix(red,vec3(.050,.062,.032),smoothstep(.52,.80,n2)*.45);alb=mix(alb,red,uw);ro=mix(ro,.72,uw);float scum=exp(-abs(y-wl)*2.6);alb=mix(alb,alb*.5+vec3(.026,.032,.018),scum*.65*(.4+n2));
     float st=wd>.5?.24:clamp(D*.105,.5,2.1),q=g/st,j=floor(q),f=fract(q);float bl=st*mix(4.6,26.,wd),bx=x/bl+mod(j,3.)*.37,bf=abs(fract(bx)-.5)*bl,ph=hash(vec2(floor(bx),j));
     float lap=1.-smoothstep(0.,(uSty<.5?.035:.02)+fw/st,f),butt=aas(bl*.5-bf-.015,fw*1.2);
     alb*=mix(1.,(1.-(wd>.5?.5:uSty<.5?.34:.14)*lap)*(1.-(uSty<.5?.22:.10)*butt),far);alb*=1.+(ph-.5)*mix(.13,.34,wd)*far;
     if(wd<.5){if(uSty<.5)bump.y+=(smoothstep(0.,.05,f)-1.)*.35*far*step(fw,.35);float fr=clamp(D*.045,.35,.9);
       bump.x+=sin(x*6.283/fr)*(uSty>.5?.030:.018)*far+(ph-.5)*.022;bump.y+=(hash(vec2(j,floor(bx)+5.))-.5)*.03;
       if(fw<.03&&uSty<.5){vec2 rv=vec2(fract(x/.115)-.5,(f*st-.09)/.115);float rd=length(vec2(rv.x,fract(rv.y)-.5))*.115,rm=step(f*st,.32)*step(.09,f*st),ri=aas(rd-.02,fw)*rm;alb*=1.+ri*.5;bump+=vec3(rv.x,fract(rv.y)-.5,0.)*ri*1.2;}
       float sr=texture(uNoise,vec2(x*.085,y*.006+.2)).g,rs=smoothstep(.56,.80,sr)*smoothstep(C-D*.5,C-D*.05,y)*(1.-uw);alb=mix(alb,vec3(.13,.055,.026),rs*(sb>.5?.10:uStk.w>0.?.14:.34));
       float rb=smoothstep(.62,.85,texture(uNoise,vec2(x*.035,y*.07+.6)).r+exp(-abs(y-wl)*.5)*.22);alb=mix(alb,vec3(.14,.06,.03),rb*(uStk.w>0.?.07:.35)*(1.-sb));}
     else{alb=mix(alb,alb*vec3(.6,.55,.5),smoothstep(.5,.85,texture(uNoise,vec2(x*.03,y*.4)).g)*.4*(1.-uw));if(uw>.5){float cu=step(.93,fract(x/1.2))+step(.9,fract(g/.36));alb*=1.-.25*min(cu,1.)*far;me=.35;}}
     if(sb>.5&&y>D*.76){float c=1.1,i=floor(x/c);vec2 z=abs(vec2(fract(x/c)-.5,(y-D*.80)/c))*c-vec2(.36,.07);float sl=aas(max(z.x,z.y),fw);alb=mix(alb,vec3(.004),sl*step(.12,x/uShp.x)*step(x/uShp.x,.86)*step(abs(vN.y),.85));}
     vec2 p=vec2(0.);for(int i=0;i<4;i++){vec4 r=uPort[i];if(r.y<=0.)continue;p=max(p,port(x,y,r.x+(C-D)*r.w,r.y,r.z,fw,sd+float(i)*4.,.16));}
     p*=smoothstep(.72,.6,abs(vN.x))*step(.05*uShp.x,x)*step(x,.955*uShp.x)*step(y,C-.35)*step(wl+.5,y);
     float on=step(.28,hash(vec2(floor(x/1.9),floor(y*.37)+sd)));alb=mix(alb,alb*.45+vec3(.05,.045,.03),max(p.y-p.x,0.)*.8);alb=mix(alb,vec3(.02,.025,.028),p.x);ro=mix(ro,.12,p.x);em+=lamp*p.x*on*2.4;
     if(sb<.5&&wd<.5&&D>5.&&(abs(x-.955*uShp.x)<.35||abs(x-.04*uShp.x)<.3)&&y<wl+2.5){float m=fract(y/.61);alb=mix(alb,vec3(.7),step(m,.45)*step(.35,hash(floor(vec2(x*14.,y*9.))))*.8*far);}}
 }else if(vM==0){float x=vL.x+134.5,lf=vU.y-19.7,y=vL.y,C=19.7+lf;float g=vU.x;
   if(back){alb=vec3(.10,.10,.095)*(.6+.8*n2);float fr=aas(abs(fract(x/.76)-.5)*.76-.07,fw);alb*=1.-.45*fr;ro=.8;ao=.55;}
   else{float up=smoothstep(C-.05-fw,C-.05+fw,y);vec3 blk=vec3(.0125,.0135,.0155),wh=vec3(.78,.76,.69);float wl=10.62+(texture(uNoise,vec2(x*.02,.3)).r-.5)*.10;
     alb=mix(blk,wh,up);float band=aas(abs(y-(C-.52))-.085,fw);alb=mix(alb,vec3(.62,.38,.09),band);ro=mix(.42,.55,up);
     // red lead below, with a scummed line where the sea laps it
     float uw=1.-smoothstep(wl-fw,wl+fw,y);vec3 red=mix(vec3(.155,.036,.026),vec3(.21,.055,.038),n1);red=mix(red,vec3(.055,.065,.035),smoothstep(.52,.78,n2)*.5);alb=mix(alb,red,uw);ro=mix(ro,.72,uw);float scum=exp(-abs(y-wl)*2.6);alb=mix(alb,alb*.45+vec3(.03,.035,.02),scum*.7*(.4+n2));
     // lapped strakes, butts and rivets
     float st=1.72,q=g/st,j=floor(q),f=fract(q);float lap=(1.-smoothstep(0.,.035+fw/st,f));float bx=x/8.8+mod(j,3.)*.37,bf=abs(fract(bx)-.5)*8.8;float butt=aas(4.4-bf-.02,fw*1.2);float ph=hash(vec2(floor(bx),j));
     alb*=mix(1.,(1.-.35*lap)*(1.-.22*butt),far);alb*=1.+(ph-.5)*.22*far;bump.y+=(smoothstep(0.,.05,f)-1.)*.35*far*step(fw,.35);
     // oil-canning: the plates pull in slightly between the frames
     bump.x+=sin(x*8.27)*.018*far+(ph-.5)*.022;bump.y+=(hash(vec2(j,floor(bx)+5.))-.5)*.03;
     if(fw<.035){vec2 rv=vec2(fract(x/.115)-.5,(f*st-.09)/.115);float rd=length(vec2(rv.x,fract(rv.y)-.5))*.115;float rm=step(f*st,.32)*step(.09,f*st);float ri=aas(rd-.02,fw)*rm;alb*=1.+ri*.5;bump+=vec3(rv.x,fract(rv.y)-.5,0.)*ri*1.2;}
     // streaks of rust and salt under the scuppers
     float sr=texture(uNoise,vec2(x*.085,y*.006+.2)).g;float rs=smoothstep(.60,.80,sr)*smoothstep(C-8.,C-1.,y)*(1.-up);alb=mix(alb,vec3(.12,.055,.028),rs*.30);alb=mix(alb,vec3(.10,.10,.095),smoothstep(.6,.2,texture(uNoise,vec2(x*.05,y*.012)).r)*.10*(1.-uw)*(1.-up));
     // ports, deck by deck, following the sheer
     float l1=lf;vec2 p=vec2(0.);if(y>11.6&&y<C+2.4){float a=step(24.,x)*step(x,252.);p=max(p,port(x,y,12.75+l1*.3,2.62,.155,fw,sd,.28)*a);p=max(p,port(x,y,15.25+l1*.6,1.95,.175,fw,sd+4.,.18)*step(8.,x)*step(x,262.));p=max(p,port(x,y,18.15+l1*.93,1.84,.19,fw,sd+8.,.14)*step(5.,x)*step(x,264.));p=max(p,port(x,y,C+1.35,2.5,.185,fw,sd+12.,.15)*up);p*=smoothstep(.72,.6,abs(vN.x));}
     float on=step(.24,hash(vec2(floor(x/1.9),floor(y*.37)+sd)));vec3 rim=mix(vec3(.05,.045,.035),vec3(.30,.24,.13),.5);alb=mix(alb,rim*(1.-up*.0),max(p.y-p.x,0.)*.85);alb=mix(alb,vec3(.02,.025,.028),p.x);ro=mix(ro,.12,p.x);em+=lamp*p.x*on*2.6;
     if(y>13.8&&y<17.&&(abs(x-67.8)<1.||abs(x-119.)<1.||abs(x-201.)<1.)){vec2 q=vec2(x-(x<100.?67.8:x<150.?119.:201.),y-15.6-l1*.7);float d=max(abs(q.x)-.95,abs(q.y)-1.2);alb*=1.-.5*aas(abs(d)-.03,fw);}
     // draught marks
     if((abs(x-259.)<.35||abs(x-16.5)<.3)&&y<13.5){float m=fract(y/.61);alb=mix(alb,vec3(.7),step(m,.45)*step(.35,hash(floor(vec2(x*14.,y*9.))))*.8*far);}}
 }else if(vM==2||vM==3||vM==4){float x=vU.x,y=vU.y;alb*=.94+.1*n1;ro=.5;vec3 w=vec3(0.);float id=0.;
   if(vM==2){vec2 p=port(x,y,1.45,2.9,.24,fw,sd,.12);vec2 q=port(x-.8,y,1.45,2.9,.24,fw,sd+3.,.35);p=max(p,q);w=vec3(p.x,p.y,p.x);id=floor(x/2.9);}
   else if(vM==3){float c=7.4,i=floor(x/c),h=hash(vec2(i,sd)),fx=x-i*c;float nn=2.+floor(h*3.99),wd=h>.5?.42:.55;float k=clamp(floor(fx/(c/nn)),0.,nn-1.);w=winr(vec2(fx,y),vec2((k+.5)*c/nn,1.72),vec2(wd,.66),fw);id=i*5.+k;}
   else{float c=2.1,i=floor(x/c),h=hash(vec2(i,floor(vL.y-vU.y+.5)*3.+sd));vec2 q=vec2(x-i*c,y);if(h<.16){float d=max(abs(q.x-1.05)-.42,abs(q.y-1.02)-1.);float dr=aas(d,fw);alb=mix(alb,vec3(.22,.115,.05),dr);alb*=1.-.4*aas(abs(d)-.03,fw);}else if(h<.9)w=winr(q,vec2(1.05,1.72),vec2(.42,.55),fw);id=i+77.;}
   // panel seams, grime below the sills
   float ps=aas(abs(fract(x/5.6)-.5)*5.6-.012,fw);alb*=1.-.16*ps*far;alb*=1.-.12*smoothstep(.55,.85,texture(uNoise,vec2(x*.14,y*.03)).g);
   float on=step(.3,hash(vec2(id,sd+2.)));alb=mix(alb,vec3(.30,.27,.2),w.y*.55);alb=mix(alb,vec3(.018,.022,.026),w.z);alb=mix(alb,vec3(.6,.56,.48),(w.z-w.x)*.9);ro=mix(ro,.08,w.x);em+=lamp*w.x*on*(1.7+hash(vec2(id,1.)));if(back){alb=vC*.8;ao=.6;em+=vC*lamp*.10;}
 }else if(vM==25){// promenade: glazed screens forward, open rail and posts aft, the lit house front standing back in the shade
   float x=vU.x+uShp.z,y=vU.y,fwd=step(118.,x);float sp=mix(2.7,1.62,fwd),f=fract(x/sp)*sp;vec3 W2=alb*(.95+.1*n1);float post=aas(abs(f-.12)-mix(.085,.08,fwd),fw),top2=smoothstep(2.55-fw,2.55+fw,y),low=1.-smoothstep(mix(1.02,1.12,fwd)-fw,mix(1.02,1.12,fwd)+fw,y);float mul=fwd*aas(abs(f-.9)-.03,fw);float solid=clamp(post+top2+low+mul,0.,1.);
   vec3 in2=vec3(.035,.034,.03);float w=aas(abs(fract(x/2.05)-.5)*2.05-.42,fw)*step(1.05,y)*step(y,2.2);in2=mix(in2,vec3(.02,.025,.03),w);float on=step(.35,hash(vec2(floor(x/2.05),sd)));vec3 e2=lamp*(w*on*.9+.10*(1.-w));alb=mix(mix(in2,vec3(.03,.036,.042),fwd),W2,solid);ro=mix(mix(.8,.08,fwd),.5,solid);em+=e2*(1.-solid);alb=mix(alb,vec3(.20,.10,.04),aas(abs(y-1.05)-.06,fw)*(1.-fwd));if(fwd<.5&&y<1.&&low>.5)alb*=1.-.3*aas(abs(fract(x/1.35)-.5)*1.35-.03,fw)*far;
 }else if(vM==26){// balconies: every cabin its own dark recess, glass rail and divider
   float y=mod(vU.y,2.25),x=vU.x,i=floor(x/3.1),f=x-i*3.1,r=floor(vL.y/2.25),h=hash(vec2(i,r+sd*9.));float sl=1.-smoothstep(.14-fw,.14+fw,y),dv=aas(abs(f-1.55)-1.375,fw);vec3 q=vec3(.035,.045,.052);q=mix(q,h<.22?vec3(.30,.20,.09):h<.4?vec3(.12,.16,.18):vec3(.05,.065,.075),aas(abs(f-.95)-.55,fw)*step(y,1.9));q=mix(q,q*.5+vec3(.10,.15,.17),step(y,.95));q=mix(q,vec3(.55),aas(abs(y-.98)-.04,fw));alb=mix(alb,q,dv*(1.-sl));ro=mix(.5,.15,dv);em+=lamp*step(h,.4)*aas(abs(f-.95)-.55,fw)*dv*(1.-sl)*1.3;
 }else if(vM==16){float x=vU.x+vU.y*0.,y=vU.y;vec3 w=winr(vec2(mod(x,1.55),y),vec2(.78,uTi<.5?1.62:vL.y>0.&&abs(vN.x)>.5?1.75:.82),vec2(.64,abs(vN.x)>.5?.6:.62),fw);alb*=.95;alb=mix(alb,vec3(.02,.025,.028),w.x);ro=mix(.5,.07,w.x);em+=lamp*w.x*step(.2,hash(vec2(floor(x/1.55),sd)))*1.5;
 }else if(vM==5||vM==11){vec2 p=vM==5?vL.xz:vL.xz;float b=fract(p.y/.13),pl=hash(vec2(floor(p.y/.13),floor(p.x/6.+hash(vec2(floor(p.y/.13),2.)))));float k=clamp(1.-fw*9.,0.,1.);if(vM==5){alb*=.86+.26*n1;alb*=1.+(pl-.5)*.22*k;alb*=1.-.55*k*aas(min(b,1.-b)*.13-.006,fw);ro=.78;alb=mix(alb,alb*vec3(.62,.6,.58),smoothstep(.5,.75,n2)*.35);}else{alb*=.7+.5*n2;ro=.6;vec2 t=abs(fract(p/.9)-.5);alb*=1.-.25*step(.47,max(t.x,t.y))*k;if(back){alb=vec3(.32,.31,.28);em+=vec3(.3,.26,.2)*lamp*.12;}em+=alb*lamp*.22*(.5+exp(-pow(fract(vL.x/6.)-.5,2.)*18.));}
 }else if(vM==6){float y=vU.y,s=vU.x;alb*=.9+.2*n1;if(uTi>.5&&y>18.6&&vL.y>40.)alb=vec3(.012,.012,.014);float r=fract(y/1.95),b=aas(min(r,1.-r)*1.95-.03,fw);alb*=1.-.35*b*far;bump.y+=(r<.1?-.25:0.)*far;float v=aas(abs(fract(s/3.5+floor(y/1.95)*.5)-.5)*3.5-.015,fw);alb*=1.-.22*v*far;alb=mix(alb,alb*.45,smoothstep(.45,.8,texture(uNoise,vec2(s*.11,y*.012)).g)*.5*smoothstep(3.,14.,y));{float dk=texture(uNoise,vec2(s*.23,y*.02+.3)).r;alb=mix(alb,vec3(.10,.045,.02),smoothstep(.56,.80,dk)*.45);alb*=1.-.25*smoothstep(.4,.7,texture(uNoise,vec2(s*.05,y*.05)).g);}ro=.6;
 }else if(vM==9){float x=vU.x,y=vU.y;alb*=.9+.14*n1;float pn=aas(abs(fract(x/1.15)-.5)*1.15-.02,fw);alb*=1.-.22*pn*far;alb=mix(alb,vec3(.18,.095,.045),step(y,.85)*.55);float h=hash(vec2(floor(x/3.4),floor(vL.y)));float d=max(abs(fract(x/3.4)*3.4-1.7)-.4,abs(y-1.)-1.);if(h>.4)alb=mix(alb,vec3(.16,.08,.04),aas(d,fw));ro=.7;float l=exp(-pow((fract(vL.x/5.)-.5)*5.,2.)*.5)*exp(-max(0.,2.2-y)*.7);em+=alb*lamp*(.20+.9*l);ao=.45;
 }else if(vM==10){alb*=.55+.8*n2;float r=aas(abs(fract((abs(vN.x)>.5?vL.z:vL.x)/.8)-.5)*.8-.04,fw);alb*=1.-.4*r*far;alb=mix(alb,vec3(.10,.045,.02),smoothstep(.55,.8,n1)*.4);ro=.55;me=.35;ao=.5;em+=alb*lamp*.13;
 }else if(vM==12){alb*=.75+.5*texture(uNoise,vL.xz*vec2(.1,.9)+vL.y).g;ro=.62;em+=alb*lamp*.06*step(vL.y,28.)*step(uLit,2.);}
 else if(vM==13){alb*=.8+.3*n2;ro=.3;me=.9;}else if(vM==14){alb*=.8+.3*n2;ro=.9;}else if(vM==15){alb*=.8;ro=.95;ao=.3;}else if(vM==8){float a=aas(abs(fract(atan(vL.z,vL.x)*3.)-.5)*.6-.04,fw);alb=mix(vec3(.16,.20,.21),vec3(.75),a);ro=mix(.08,.5,a);em+=lamp*1.2*(1.-a);}
 else if(vM==17){vec2 q=vL.xz*.04;float c=texture(uNoise,q+vL.y*.03).r,cr=texture(uNoise,vL.xy*.09+vL.z*.05).g;alb=mix(vec3(.62,.74,.82),vec3(.90,.93,.95),smoothstep(-.2,.7,N.y+c-.5));alb=mix(alb,vec3(.20,.45,.55),smoothstep(3.,-4.,vP.y)*.75);alb*=.8+.4*cr;ro=.45;N=normalize(N+(vec3(cr,c,1.-cr)-.5)*.5);em+=vec3(.10,.22,.28)*uAmbU*.6*smoothstep(4.,-2.,vP.y)+alb*uAmbU*.55;}
 else if(vM==18){vec2 q=vP.xz;float a=texture(uNoise,q*.006).r,b=texture(uNoise,q*.07).g,c=texture(uNoise,q*.6).a,sl=smoothstep(.80,.62,N.y),k=floor(vU.x+.5);vec3 sd=mix(vec3(.30,.25,.17),vec3(.44,.38,.27),a),rk=mix(vec3(.13,.13,.13),vec3(.27,.25,.23),b);alb=sd;if(k==1.)alb=vec3(.16,.14,.11);if(k==2.)alb=mix(rk,sd*.7,.15);if(k==3.)alb=vec3(.34,.33,.31)*(1.-.3*step(.47,max(abs(fract(q.x/6.)-.5),abs(fract(q.y/6.)-.5))));if(k==4.)alb=vec3(.80,.86,.90);
   if(vP.y>3.&&k!=3.&&k!=4.){vec3 gr=mix(vec3(.055,.085,.03),vec3(.13,.13,.05),a);alb=mix(alb,gr,smoothstep(3.,9.,vP.y+b*5.));}if(k!=4.)alb=mix(alb,rk,sl);else alb=mix(alb,vec3(.45,.66,.76),sl*.8);alb*=.6+.5*b+.3*c;ro=k==4.?.4:.95;if(k!=3.)N=normalize(N+vec3((texture(uNoise,q*.05+.01).r-texture(uNoise,q*.05).r)*2.4,0.,(texture(uNoise,q*.05+vec2(0.,.01)).r-texture(uNoise,q*.05).r)*2.4));}
 else if(vM==24){float iv=mod(vI,4096.);bool jk=vI>4096.5;float h=hash(vec2(iv,3.)),h2=hash(vec2(iv,9.));vec3 ct=h<.22?vec3(.02,.025,.045):h<.4?vec3(.10,.07,.045):h<.55?vec3(.24,.24,.25):h<.7?vec3(.06,.09,.05):h<.85?vec3(.30,.07,.05):vec3(.55,.52,.45);alb=vU.x<.5?mix(vec3(.55,.36,.26),vec3(.16,.09,.06),h2*h2):vU.x<1.5?mix(ct,vec3(.80,.21,.02),jk?1.:0.):mix(vec3(.03),vec3(.10,.09,.08),h2);if(vL.y>1.66)alb=mix(vec3(.02),vec3(.12,.08,.04),h);ro=.9;}
 else if(vM==19){vec2 q=vU;float t=texture(uName,q).r;if(t<.45)discard;alb=dot(uHu,vec3(.33))>.18?vec3(.02,.022,.025):uStk.w>0.?vec3(.62,.42,.12):vec3(.72,.70,.62);alb*=.85+.3*n1;}
 else if(vM==20){bool en=abs(vN.x)>.7,tp=abs(vN.y)>.7;float cx=floor(vL.x/6.75),cy=floor(vL.y/2.62),cz=floor((vL.z+60.)/2.5);float h=hash3(vec3(floor(cx*(hash(vec2(cz,cy))>.5?.5:1.)),cy,cz)+vec3(.0,2.,5.));
   vec3 c=h<.2?vec3(.30,.05,.035):h<.36?vec3(.03,.10,.20):h<.5?vec3(.42,.40,.36):h<.62?vec3(.34,.13,.02):h<.74?vec3(.03,.15,.10):h<.86?vec3(.12,.13,.14):vec3(.33,.25,.04);float u=en?vL.z+60.:vL.x,v=tp?vL.z+60.:vL.y,uw=en?2.5:6.75,vh=tp?2.5:2.62;vec2 f=vec2(fract(u/uw)*uw,fract(v/vh)*vh);
   float e=min(min(f.x,uw-f.x),min(f.y,vh-f.y));alb=c*(.8+.4*n2);float k=clamp(1.-fw*3.,0.,1.);if(!tp){float r=sin((en?f.x*3.:f.x)*(en?4.2:22.));alb*=1.+r*.10*k;bump.x+=r*.35*k;if(en){alb*=1.-.5*aas(abs(f.x-1.25)-.03,fw);}else if(h>.3&&h<.8&&abs(f.x-3.3)<2.1&&abs(f.y-1.35)<.42)alb=mix(alb,vec3(.6,.6,.57),step(.42,hash(floor(vec2(f.x*2.2,cy+cz*3.))))*.7*far);}
   alb*=1.-.75*aas(e-.06,fw);alb=mix(alb,vec3(.12,.05,.025),smoothstep(.62,.82,texture(uNoise,vec2(u*.3,v*.06)).g)*.4);ro=.6;ao*=.75+.25*smoothstep(.0,.5,e);}
 else if(vM==21){float s=aas(abs(fract(vU.x/1.0)-.5)-.485,fw)*0.+step(.96,fract(vU.x))*far;alb*=(.82+.25*n1)*(1.-.16*s);alb=mix(alb,alb*vec3(.8,.72,.6),smoothstep(.5,.8,n2)*.35);ro=.95;float tl=max(-dot(N,uSun),0.);em+=alb*uSunC*tl*.20*sink(vP.y);}
 else if(vM==22){vec2 q=vL.xz;alb*=.78+.40*n1;vec2 t=abs(fract(q/vec2(7.2,2.4)+vec2(floor(q.y/2.4)*.5,0.))-.5)*vec2(7.2,2.4);float e=min(3.6-t.x,1.2-t.y);alb*=1.-.28*aas(e-.02,fw)*far;alb=mix(alb,vec3(.13,.058,.028),smoothstep(.60,.86,texture(uNoise,q*.05).g*.7+texture(uNoise,q*.23).r*.4)*.55);alb*=.9+.2*texture(uNoise,q*.9).a;ro=mix(.75,.5,n1);}
 else if(vM==23){float c=texture(uNoise,vL.xz*.6).g,d=texture(uNoise,vL.xz*.17).r;alb*=.45+1.1*c;bump+=(texture(uNoise,vL.xz*.4).rgb-.5)*1.6;ro=.95;alb*=.7+.6*d;em+=alb*lamp*.10;}
 if(vM==1||vM==7){alb*=.88+.2*n1;alb=mix(alb,alb*vec3(.75,.55,.4),smoothstep(.62,.85,n2)*.25);if(back&&vM==1)ao=.8;}
 if(uIn>.5&&(uCut.x>.5||uLens.z>1.)&&(vM>=9&&vM<=12||vM==20||vM==23||vM==0&&back)){em+=alb*(uAmbU*(vM==0?1.5:1.05)+vec3(.20,.165,.115));float sc=1.-smoothstep(.0,.16*uVk+fw*3.,abs(vL.z*uCut.y-uCut.z));if(vM!=12&&vM!=20&&vM!=23){alb=mix(alb,vec3(.62,.60,.55),sc*.8);em+=vec3(.62,.60,.55)*uAmbU*sc*.8;}}
 // seen from outside through a hole, the rooms are dark and sooty
#ifdef INNER
 if(uIn<.5){alb*=vec3(.30,.28,.26);em*=.55;ao*=.6;}
#endif
 // what a blast leaves
 float rim=smoothstep(.30,.49,hf);
#ifndef NODMG
 float so=clamp(dm.g*(1.15+.9*(n2-.5)),0.,1.);if(so>.01){alb=mix(alb,vec3(.013,.012,.011),so*.94);ro=mix(ro,.9,so);em*=1.-so;me*=1.-so;}
 if(rim>0.){vec3 bare=vec3(.20,.18,.165)*(.5+n2);alb=mix(alb,mix(bare,vec3(.10,.045,.02),n1),rim*.75);me=mix(me,.6,rim*.6);ro=mix(ro,.5,rim);bump+=(texture(uNoise,vL.xy*.3).rgb-.5)*rim*1.2;em*=1.-rim;}
 if(dm.b>.02&&abs(vN.y)<.7){vec3 e=vec3(1.4,1.2,0.)*uVk;vec2 g=vec2(texture(uDmg,vox(vL+e.xzz)).b-texture(uDmg,vox(vL-e.xzz)).b,texture(uDmg,vox(vL+e.zyz)).b-texture(uDmg,vox(vL-e.zyz)).b);bump.xy+=g*vec2(4./2.8,4./2.4)*1.1;float cr=sin(vL.x*2.3+n1*9.)*sin(vL.y*2.9+n2*6.);bump.xy+=cr*dm.b*.35;}
 float ct=min(uCutX.z>.5?abs(vL.x-uCutX.x):99.,uCutX.w>.5?abs(vL.x-uCutX.y):99.);float cr2=exp(-ct*.5/uVk);alb=mix(alb,vec3(.09,.06,.045)*(.5+n2),cr2*.6);bump+=(texture(uNoise,vL.xy*.12).rgb-.5)*cr2*1.4;
 for(int i=0;i<4;i++){if(uHot[i].w<=0.)continue;float d=distance(vL,uHot[i].xyz);float h=uHot[i].w*max(rim*(.35+n2),so*so*.22)*smoothstep(13.*uVk,3.*uVk,d);em+=vec3(1.,.20,.025)*h*h*7.;}
#endif
 vec3 lx=mat3(viewMatrix)*vec3(0.);float hv=abs(vN.y)>.7?vL.z:vL.y;if(dot(bump,bump)>1e-6){vec3 Tx=normalize(dFdx(vP)*dFdy(hv)-dFdy(vP)*dFdx(hv)+1e-9);vec3 up=normalize(cross(N,Tx));float s=sign(dot(Tx,dFdx(vP))*dFdx(vL.x)+dot(Tx,dFdy(vP))*dFdy(vL.x));Tx*=s==0.?1.:s;up=cross(N,Tx);if((dot(up,dFdx(vP))*dFdx(hv)+dot(up,dFdy(vP))*dFdy(hv))<0.)up=-up;vec3 B2=normalize(N+Tx*bump.x+up*bump.y);if(!any(isnan(B2)))N=B2;}
 // wet from the sea
 float wet=smoothstep(2.2,.0,vP.y)*step(-.5,vP.y);ro=mix(ro,ro*.35,wet*.8);alb*=1.-.35*wet;
 float sh=shadow(vP,abs(dot(G,uSun)));if(dot(N,uSun)<=0.)sh=0.;
 vec3 c=lit(vP,N,V,alb,clamp(ro,.05,1.),me,ao,sh)+em*mix(vec3(1.),sink(vP.y*.15),step(vP.y,0.));
 if(uUnder<.5)c=haze(c,vP);o=vec4(min(c,vec3(60.)),1.);}`;
const dfs=`precision highp float;precision highp sampler3D;in vec3 vL,vP,vN;in vec2 vU;in vec3 vC;flat in int vM;flat in float vI;uniform sampler2D uNoise;${COM}
float hash3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
void main(){${HOLE.replace('if(uCut.x>.5','if(false')}}`;
const lin=(h)=>{const c=new T.Color(h);return new T.Vector3(c.r,c.g,c.b)};
const blank=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1);blank.needsUpdate=true;
export const hotSet=()=>({value:[0,1,2,3].map(()=>new T.Vector4(0,0,0,0))});
// rows of ports: height at midships, spacing, radius, how much of the sheer they follow. All as shares of depth unless metres are natural
const PORTS={liner:[[-1.9,1.9,.19,.95],[-4.7,1.9,.19,.9],[-7.5,2.4,.17,.7],[-10.2,3.4,.15,.5]],destroyer:[[-1.25,2.6,.15,.9]],battle:[[-1.7,3.1,.19,.95],[-4.2,4.4,.18,.8]],ferry:[[-1.6,2.2,.22,.9],[-6.2,3.2,.2,.6]],carrier:[[-7.2,3.6,.18,.6]],breaker:[[-1.7,2.6,.2,.95],[-4.3,3.2,.2,.7]],tug:[[-.75,2.3,.14,.95]],trawler:[[-.7,3.4,.12,.95]],tanker:[],boxes:[],ore:[]};
// what every piece of one ship shares: her colours, her lines, and the box her wounds are kept in
export function shipU(S,V,dmg,lit){const p=S.pal,P=PORTS[S.id]||[],w=S.id==='rig';const u={uHalf:hullU.uHalf,uLay:{value:new T.Vector4()},uVlo:{value:new T.Vector3(...V.lo)},uVsz:{value:new T.Vector3(...V.sz)},uVk:{value:V.k},uDmg:{value:dmg},uHot:hotSet(),uShp:{value:new T.Vector4(S.L,S.D,S.HL,S.WL)},uTi:{value:S.id==='titanic'?1:0},uSty:{value:S.sty||0},uHu:{value:lin(p.hull)},uBo:{value:lin(p.boot)},uBa:{value:p.band?lin(p.band):new T.Vector3(-1,0,0)},uStk:{value:S.strake?new T.Vector4(...lin(p.house),S.strake):new T.Vector4(0,0,0,0)},uPort:{value:[0,1,2,3].map(i=>P[i]?new T.Vector4(S.D+P[i][0],P[i][1],P[i][2],P[i][3]):new T.Vector4(0,0,0,0))},uName:{value:blank},uLit:lit||U.uLit,uCut:{value:new T.Vector4(0,1,0,99)},uLens:U.uLens};
  if(S.name&&typeof document!=='undefined'){const c=document.createElement('canvas');c.width=512;c.height=64;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,512,64);x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';x.font='700 60px "Barlow Condensed","Arial Narrow",sans-serif';const m=x.measureText(S.name).width;x.setTransform(500/m,0,0,1,256,36);x.fillText(S.name,0,0);const t=new T.CanvasTexture(c);t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=4;u.uName.value=t}
  return u}
const base0=()=>({uHalf:hullU.uHalf,uLay:{value:new T.Vector4()},uVlo:{value:new T.Vector3()},uVsz:{value:new T.Vector3(1,1,1)},uVk:{value:1},uDmg:{value:null},uHot:hotSet(),uShp:{value:new T.Vector4(100,10,50,5)},uTi:{value:0},uSty:{value:0},uHu:{value:new T.Vector3()},uBo:{value:new T.Vector3()},uBa:{value:new T.Vector3(-1,0,0)},uStk:{value:new T.Vector4(0,0,0,0)},uPort:{value:[0,1,2,3].map(()=>new T.Vector4())},uName:{value:blank},uCut:{value:new T.Vector4(0,1,0,99)},uLens:U.uLens});
export function hullMats(su,nodmg){const u={...U,...(su||base0()),uCutX:{value:new T.Vector4(-999,999,0,0)}};const def=nodmg?{NODMG:1}:{};
  const m=new T.ShaderMaterial({glslVersion:T.GLSL3,uniforms:u,defines:def,vertexShader:vs(),fragmentShader:fs,side:T.DoubleSide}),i=nodmg?m:new T.ShaderMaterial({glslVersion:T.GLSL3,uniforms:u,defines:{INNER:1},vertexShader:vs(),fragmentShader:fs,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:300}),d=new T.ShaderMaterial({glslVersion:T.GLSL3,uniforms:u,defines:def,vertexShader:vs(),fragmentShader:dfs,side:T.DoubleSide,colorWrite:false});return{m,d,u,i}}
// ropes, rails and stays: ribbons that never get thinner than a pixel, only fainter
export function wireMat(base){return new T.ShaderMaterial({glslVersion:T.GLSL3,transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{...base,uPx:wirePx},vertexShader:`precision highp float;in vec3 a,b;in vec4 wc;out vec3 vC,vL,vP;out float vA;uniform float uPx;void main(){float t=position.x,s=position.y;vL=mix(a,b,t);vec4 P=modelMatrix*vec4(vL,1.);vP=P.xyz;vec3 d=mat3(modelMatrix)*(b-a),v=cameraPosition-P.xyz;float D=length(v);vec3 n=normalize(cross(d,v)+1e-6);float w=wc.a*.255,m=uPx*D;vA=min(1.,w/m);P.xyz+=n*s*max(w,m)*.5;vC=pow(wc.rgb,vec3(2.2));gl_Position=projectionMatrix*viewMatrix*P;}`,
  fragmentShader:`precision highp float;precision highp sampler3D;precision highp sampler2DShadow;in vec3 vC,vL,vP;in float vA;out vec4 o;uniform float uClipY;${LIGHT}${COM}void main(){if(vP.y<uClipY||vL.x<uCutX.x||vL.x>uCutX.y||texture(uDmg,vox(vL)).r>.42)discard;if(uCut.x>.5&&vL.z*uCut.y>uCut.z&&vL.y<uCut.w)discard;vec3 c=vC*(uSunC*.25*shadow(vP,1.)+uAmbU*.8)*sink(vP.y);if(uUnder<.5)c=haze(c,vP);o=vec4(c,vA);}`})}
export const wirePx={value:.001};
