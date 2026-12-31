// The car: its shape as smooth surfaces, and the cloud of masses and links the physics runs on.
// Car space: x forward, y up, z to the car's right, ground at y=0, origin midway between the axles. Metres, kilograms, newtons.
(self=>{
const cs=p=>{const n=p.length,m=[];p=p.slice().sort((a,b)=>a[0]-b[0]);for(let i=0;i<n;i++){const s=(a,b)=>(p[b][1]-p[a][1])/(p[b][0]-p[a][0]);if(!i)m[i]=s(0,1);else if(i==n-1)m[i]=s(n-2,n-1);else{const a=s(i-1,i),b=s(i,i+1);m[i]=a*b<=0?0:2*a*b/(a+b)}}
 return x=>{if(x<=p[0][0])return p[0][1]+m[0]*(x-p[0][0]);if(x>=p[n-1][0])return p[n-1][1]+m[n-1]*(x-p[n-1][0]);let i=0;while(x>p[i+1][0])i++;const h=p[i+1][0]-p[i][0],t=(x-p[i][0])/h,t2=t*t,t3=t2*t;return(2*t3-3*t2+1)*p[i][1]+(t3-2*t2+t)*h*m[i]+(-2*t3+3*t2)*p[i+1][1]+(t3-t2)*h*m[i+1]}};
const L=(a,b,t)=>a+(b-a)*t,L3=(a,b,t)=>[L(a[0],b[0],t),L(a[1],b[1],t),L(a[2],b[2],t)],cl=(x,a,b)=>x<a?a:x>b?b:x,ss=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const FX=1.36,RX=-1.36,WR=.33,ARCH=.385;
// ---- surfaces
const prof=cs([[.15,.80],[.21,.868],[.30,.884],[.46,.896],[.60,.914],[.64,.915],[.74,.902],[.86,.882],[.96,.852],[1.05,.82]]);
const xF=cs([[.15,2.09],[.24,2.19],[.40,2.225],[.56,2.215],[.68,2.17],[.80,2.05]]),xR=cs([[.15,-2.22],[.28,-2.345],[.46,-2.385],[.62,-2.38],[.80,-2.345],[1.02,-2.31]]);
const FN=4.4,FM=2.3,X0=.75,RN=5.5,RM=2.3,XR0=-.85;
const flare=(x,y)=>{let f=0;for(const c of[FX,RX]){const d=Math.hypot(x-c,y-WR);f+=.02*Math.exp(-(((d-ARCH-.015)/.06)**2))*(y>.24?1:0)}return f};
const taper=(x,y)=>x>X0?Math.pow(Math.max(1-Math.pow(cl((x-X0)/(xF(y)-X0),0,1),FN),0),1/FM):x<XR0?Math.pow(Math.max(1-Math.pow(cl((x-XR0)/(xR(y)-XR0),0,1),RN),0),1/RM):1;
const W=(x,y)=>prof(y)*taper(x,y)+flare(x,y);
const mkTheta=(n,m,x0,xe,xEnd)=>{const pt=t=>[x0+(xe-x0)*Math.pow(Math.cos(t),2/n),.9*Math.pow(Math.sin(t),2/m)],T=[[0,0]];let l=0,p=pt(0),tEnd=Math.acos(Math.pow((xEnd-x0)/(xe-x0),n/2));for(let i=1;i<=400;i++){const t=tEnd*Math.pow(i/400,1.4),q=pt(t);l+=Math.hypot(q[0]-p[0],q[1]-p[1]);T.push([l,t]);p=q}return s=>{const a=Math.abs(s)*l;let i=0,j=400;while(j-i>1){const k=i+j>>1;T[k][0]>a?j=k:i=k}return L(T[i][1],T[j][1],(a-T[i][0])/(T[j][0]-T[i][0]))}};
const thF=mkTheta(FN,FM,X0,2.2,1.752),thR=mkTheta(RN,RM,XR0,-2.37,-1.76);
const nose=(s,y,o=0)=>{const t=thF(s),x=X0+(xF(y)-X0)*Math.pow(Math.cos(t),2/FN),z=prof(y)*Math.pow(Math.sin(t),2/FM);const c=Math.pow(Math.cos(t),2-2/FN),n=Math.pow(Math.sin(t)+1e-9,2-2/FM),l=Math.hypot(c/1.45,n/.9)+1e-6;return[x+o*(c/1.45)/l,y,(z+flare(x,y)+o*(n/.9)/l)*Math.sign(s||1)]};
const tail=(s,y,o=0)=>{const t=thR(s),x=XR0+(xR(y)-XR0)*Math.pow(Math.cos(t),2/RN),z=prof(y)*Math.pow(Math.sin(t),2/RM);const c=Math.pow(Math.cos(t),2-2/RN),n=Math.pow(Math.sin(t)+1e-9,2-2/RM),l=Math.hypot(c/1.5,n/.9)+1e-6;return[x-o*(c/1.5)/l,y,(z+flare(x,y)+o*(n/.9)/l)*Math.sign(s||1)]};
const ySh=cs([[2.1,.735],[1.8,.805],[1.4,.872],[.95,.928],[0,.952],[-1,.985],[-1.7,1.008],[-2.3,.995]]);
const hc=cs([[2.12,.765],[1.9,.842],[1.5,.918],[.98,.975]]),deck=cs([[-1.55,1.062],[-1.9,1.066],[-2.2,1.07],[-2.33,1.078]]);
const rr=x=>.085;
const topY=(x,z)=>{z=Math.abs(z);const zs=W(x,ySh(x)-rr(x))-rr(x),c=x>0?hc(x):deck(x),q=cl(z/zs,0,1);return c-(c-ySh(x))*Math.pow(q,2.6)+(x>.9?.011*Math.exp(-(((q-.70)/.10)**2))*ss(2.15,1.7,x):0)};
// outer skin at station x: from inboard edge zin, over the shoulder, down to yb; t runs 0..1 by length
const sec=(x,zin,yb,t)=>{const r=rr(x),ys=ySh(x),wz=W(x,ys-r),zs=wz-r,a=Math.max(zs-zin,0),b=r*1.5708,a0=zin>zs?Math.asin(cl((zin-zs)/r,0,1))*r:0,bb=b-a0,c=Math.max(ys-r-yb,0);let l=t*(a+bb+c);if(l<a){const z=zin+l;return[x,topY(x,z),z]}l-=a;if(l<bb){const q=(l+a0)/r;return[x,ys-r+r*Math.cos(q),zs+r*Math.sin(q)]}l-=bb;const y=ys-r-l;return[x,y,W(x,y)]};
const roofC=cs([[.2,1.388],[-.12,1.428],[-.5,1.44],[-.8,1.425],[-1.08,1.383]]);
const roof=(x,z)=>roofC(x)-.05*Math.pow(Math.abs(z)/.57,2.6);
const beltZ=x=>W(x,ySh(x)-rr(x))-.03,beltY=x=>ySh(x)-.022,winTop=x=>roofC(x)-.088;
const G=(x,y)=>{const y0=beltY(x),t=(y-y0)/(winTop(x)-y0);return L(beltZ(x)-.012,.588,t)+.022*Math.sin(Math.PI*cl(t,0,1))};
const wsB=u=>[.99-.17*u*u,.962-.022*u*u,.735*u],wsT=u=>[.17-.05*u*u,1.385-.035*u*u,.538*u];
const ws=(u,v,o=0)=>{const p=L3(wsB(u),wsT(u),v),b=.03*Math.sin(Math.PI*v)+o;return[p[0]+b*.5,p[1]+b*.85,p[2]]};
const rgB=u=>[-1.665+.075*u*u,1.056-.012*u*u,.655*u],rgT=u=>[-1.07+.06*u*u,1.382-.038*u*u,.535*u];
const rg=(u,v,o=0)=>{const p=L3(rgB(u),rgT(u),v),b=.028*Math.sin(Math.PI*v)+o;return[p[0]-b*.45,p[1]+b*.88,p[2]]};
const aF=v=>L(.80,.155,v),cR=v=>L(-1.20,-.93,v);// front and rear edges of the side windows by height
const win=(x0,x1)=>(u,v,o=0)=>{const x=L(x0(v),x1(v),u),y=L(beltY(x),winTop(x),v);return[x,y,G(x,y)+o]};
const arcY=(x,c,r=ARCH)=>Math.abs(x-c)<r?WR+Math.sqrt(r*r-(x-c)**2):0;
const hoodZ=x=>L(.625,.735,ss(2.05,1,x)),hoodX=z=>2.065-.13*Math.pow(Math.abs(z)/.62,2.2);
const g=.0035;// panel gap
const lidZ=.655;
const mkP=(sp={})=>{const P={},xB=sp.xB??-.10,two=sp.xB!=null;// patches: fn(u,v) with u,v in 0..1 (z>=0 side unless sym). wrap: full width
P.hood=(u,v)=>{const s=u*2-1,xb=.985-.16*s*s,z1=hoodZ(1),x=L(xb+g,hoodX(s*.62)-g,v),z=s*(hoodZ(x)-g);return[x,topY(x,z)+(v<.04?-.004:0),z]};
P.fender=(u,v)=>{let x=L(.925-g*0,1.80-g,u);if(Math.abs(x-(FX-ARCH))<.012)x=FX-ARCH+(x<FX-ARCH?-.001:.001);if(Math.abs(x-(FX+ARCH))<.012)x=FX+ARCH+(x>FX+ARCH?.001:-.001);const yb=Math.max(arcY(x,FX),x<FX?.205:x>1.745?.66:.2),zi=x<.985?L(.775,hoodZ(x),ss(.93,.99,x)):hoodZ(x);return sec(x,zi+g,x>1.745?.62:yb,v)};
P.fdoor=(u,v)=>{const x=L(xB+g,.925-2*g,u);return sec(x,beltZ(x)-.012,.215,v)};
const rdE=y=>sp.bed?-1.03:Math.max(-1.03,y<.77?-1.36+Math.sqrt(Math.max(.437**2-(y-.33)**2,0)):-9);
P.rdoor=(u,v)=>{let x=L(-1.03,xB-g,u),p=sec(x,beltZ(x)-.012,.215,v);const e=rdE(p[1])+g;x=L(e,xB-g,u);const y=p[1];p=sec(x,beltZ(x)-.012,.215,v);return p};
P.quarter=(u,v)=>{const xx=-1.76,k=u<.62?u/.62:1;let x=u<.62?L(-.936,xx,k):0;if(u<.62){if(Math.abs(x-(RX+ARCH))<.014)x=RX+ARCH+(x>RX+ARCH?.001:-.001);if(Math.abs(x-(RX-ARCH))<.014)x=RX-ARCH+(x<RX-ARCH?-.001:.001);const zi=x>-1.2?beltZ(x)-.012:L(beltZ(-1.2)-.012,lidZ+g,ss(-1.2,-1.60,x)),yb=x<RX-ARCH?.635:arcY(x,RX)||.215;let p=sec(x,zi,yb,v);const e=rdE(p[1])-g;if(x>e){const y=p[1];p=[e,y,W(e,y)];if(y>ySh(e)-.085)p=sec(e,zi,.215,cl((ySh(e)+.02-y)/.86*0+v,0,1))}return p}
 // round the rear corner, ending on the side edge of the trunk lid
 const zE=lidZ+g,sE=y=>{let a=0,b=1;for(let i=0;i<16;i++){const m=(a+b)/2;tail(m,y)[2]<zE?a=m:b=m}return b},xe=XR0+(xR(1.03)-XR0)*Math.pow(1-Math.pow(cl(zE/prof(1.03),0,.98),RM),1/RN),q=(u-.62)/.38,at=y=>tail(L(1,sE(y),q),y),yB=ySh(L(xx,xe,q))-.085;
 if(v<.32){const xa=L(xx,xe,q),t=v/.32,a=[xa,q<.02?topY(xa,zE):L(deck(xa),1.003,.95)+.014*ss(xe+.2,xe,xa),zE],b=at(yB),m=[L(a[0],b[0],.6),L(a[1],b[1],.12),L(a[2],b[2],.85)];return L3(L3(a,m,t),L3(m,b,t),t)}return at(L(yB,.635,(v-.32)/.68))};
P.fbumper=(u,v)=>{const s=u*2-1,a=Math.abs(s),sg=Math.sign(s)||1;const y0=.165;if(v<.78)return nose(s,L(y0,.655,v/.78));const b=nose(s,.655);let e;const sc=.70;if(a<sc){const z=a/sc*.62,x=hoodX(z);e=[x,topY(x,z),z*sg]}else{const q=(a-sc)/(1-sc),xq=L(hoodX(.62),1.80,cl(q/.35,0,1)),zq=hoodZ(xq)+g*.5,p=q<.35?[xq,topY(xq,zq),zq]:sec(1.80,hoodZ(1.80),.655,(q-.35)/.65);e=[p[0],p[1],p[2]*sg]}
 const t=(v-.78)/.22,m=[L(b[0],e[0],.25)+.012*(1-a),L(b[1],e[1],.72),L(b[2],e[2],.4)];return L3(L3(b,m,t),L3(m,e,t),t)};
P.rbumper=(u,v)=>tail(u*2-1,L(.17,.63,v));
P.trunk=(u,v)=>{const s=u*2-1;const z=s*(lidZ-g);const xe=XR0+(xR(1.03)-XR0)*Math.pow(1-Math.pow(cl(Math.abs(z)/prof(1.03),0,.98),RM),1/RN);if(v<.6){const x=L(-1.70,xe,v/.6);return[x,L(deck(x),1.003,Math.pow(Math.abs(z)/lidZ,2.6)*.95)+.014*ss(xe+.2,xe,x),z]}const y=L(1.078+.014-.075*Math.pow(Math.abs(s),2.6)*.95,.64,(v-.6)/.4),t=(v-.6)/.4;let xx=xR(y);const q=cl(Math.abs(z)/prof(y),0,.98);xx=XR0+(xx-XR0)*Math.pow(1-Math.pow(q,RM),1/RN);return[xx+ .012*ss(.2,0,t)*0,y,z]};
P.roof=(u,v)=>{const s=u*2-1,x=L(.17-.05*s*s,-1.07+.06*s*s,v),z=s*.57;return[x,roof(x,z),z]};
P.rail=(u,v)=>{const x=L(.13,-1.02,u),a=[x,roof(x,.57),.57],b=[x,winTop(x),G(x,winTop(x))],m=[x,a[1]-.012,b[2]];return L3(L3(a,m,v),L3(m,b,v),v)};
P.apillar=(u,v)=>{const a=ws(1,v),x=aF(v),b=[x,L(beltY(x),winTop(x),v),0];b[2]=G(x,b[1]);const p=L3(a,b,u);p[2]+=.012*Math.sin(Math.PI*u);p[1]+=.006*Math.sin(Math.PI*u);return p};
P.cpillar=(u,v)=>{const xa=cR(v),a=[xa,L(beltY(xa),winTop(xa),v),0];a[2]=G(a[0],a[1]);const b=rg(1,v),p=L3(a,b,u),x=L(-1.2,-1.60,u),q=sec(x,x>-1.2?beltZ(x):L(beltZ(-1.2)-.012,lidZ,ss(-1.2,-1.60,x)),.8,0),w=(1-v)**2,o=L3(a,b,u),B0=[cR(0),beltY(cR(0)),0];B0[2]=G(B0[0],B0[1]);const r=L3(B0,rg(1,0),u);for(let i=0;i<3;i++)p[i]+=(q[i]-r[i])*w;p[2]+=.014*Math.sin(Math.PI*u)*v;return p};
P.sill=(u,v)=>{const x=L(-.97,.97,u),y=L(.212,.16,v);return[x,y,W(x,y)-.004]};
P.ws=(u,v)=>ws(u*2-1,v);P.rg=(u,v)=>rg(u*2-1,v);
P.fwin=win(()=>xB+.025,aF);P.rwin=win(cR,()=>xB-.075);P.bpost=(u,v)=>win(()=>xB-.08,()=>xB+.03)(u,v,.004);
if(sp.bed)bedP(P,sp);return P};
const P=mkP();
const sym=new Set(['hood','fbumper','rbumper','trunk','roof','ws','rg']);
// ---- physics layout
const Z={crush1:[20e3,4.2e3,.45],crush2:[24e3,5e3,.45],rail:[32e3,7e3,.4],cage:[95e3,75e3,.3],floor:[42e3,30e3,.35],front:[14e3,3e3,.4],sheet:[11e3,3e3,.26],panel:[7e3,2e3,.17],door:[13e3,6e3,.22],plastic:[2.6e3,1.3e3,.32],block:[4e5,4e5,.2],arm:[62e3,55e3,.08],cool:[5e3,2.2e3,.3],seat:[14e3,11e3,.4],box:[15e4,12e4,.3],pack:[14e4,12e4,.10]};
// ---- the cars. Each has its own frame (see FRAME below) under its own shape. Wheel arches stay round and the driver's space is never stretched.
// px: where points along the car end up, [drawing board, real]. hx: the same for everything above the belt line. yt: heights by station.
const zone=(f,RXr,r,z0,z1)=>[[2.225,1.36+f],[1.86,1.86],[z0,z0],[z1,z1+RXr+1.36],[-1.80,RXr-.44],[-2.385,RXr-r]];
const COMP={panel:[2.8e3,1.6e3,.014],sheet:[6e3,5e3,.02],door:[6e3,4.6e3,.02],plastic:[1.7e3,1.0e3,.016]};// carbon skins: stiff, then they shatter
const BODY={
 sedan:{name:'Sedan',mass:1522,cd:.64,frame:'uni',about:'Steel shell, engine lengthways between two crush rails'},
 compact:{name:'Compact',mass:1190,sn:.80,sm:.45,st:.42,kz:.955,kr:1.10,hatch:1,dr:-.012,hu:.03,cd:.66,frame:'twin',eng:'trans',rear:'twist',about:'Steel shell, sideways engine, two short crush paths stacked one over the other, a beam axle at the back'},
 suv:{name:'SUV',mass:2060,sn:.92,sm:1.35,st:.72,kz:1.06,kr:1.15,hatch:1,hx:[[2.4,2.4],[-.5,-.5],[-.93,-1.52],[-1.07,-1.78],[-1.28,-1.96],[-1.665,-2.20],[-2.10,-2.25],[-2.40,-2.37]],yt:[[-.9,[[0,0],[.5,.5],[1,1],[1.3,1.3],[1.6,1.6]]],[-1.35,[[0,0],[.5,.5],[.95,.95],[1.0,.995],[1.078,1.01],[1.30,1.28],[1.6,1.6]]]],dr:.045,dl:.085,hu:.10,cd:.88,frame:'ladder',rear:'live',ek:1.2,about:'Body sits on rubber mounts on a separate ladder frame, solid rear axle'},
 sport:{name:'Sport',mass:1610,sn:1.22,sm:.62,st:.86,kz:1.035,kr:.88,dl:-.018,hu:-.035,xB:-.42,cd:.61,frame:'space',about:'Aluminum tubes and cast corners, a strong center tunnel, bonded skins'},
 pickup:{name:'Pickup',mass:2250,px:[[2.225,2.25],[1.86,1.86],[-1.21,-1.21],[-1.30,-2.05],[-1.76,-2.56],[-1.80,-2.60],[-2.385,-3.09]],hx:[[2.4,2.4],[.99,1.0],[.17,.33],[-.14,-.03],[-.5,-.5],[-.93,-.90],[-1.07,-1.02],[-1.28,-1.06],[-1.665,-1.13],[-2.4,-1.2]],RXr:-2.14,hatch:1,kz:1.06,kr:1,dr:.065,dl:.09,box:.75,sit:.05,
  tt:[[2.2,.985],[1.8,1.02],[1.4,1.035],[.95,1.045],[0,1.05],[-1,1.06],[-2.4,1.06]],cd:.98,frame:'ladder',rear:'live',bed:{x0:-1.20,x1:-3.02,y1:1.25,yb:.755,fy:.74},ek:1.3,about:'Ladder frame, cab and bed bolted on separately, solid rear axle'},
 van:{name:'Van',mass:1950,px:zone(.76,-1.90,.98,-.6,-.86),hx:[[2.4,2.4],[2.06,2.02],[.99,1.14],[.17,.42],[-.14,.02],[-.5,-.52],[-.93,-1.85],[-1.07,-2.10],[-1.28,-2.16],[-1.665,-2.27],[-2.10,-2.30],[-2.40,-2.36]],hatch:1,kz:1.05,kr:1,dr:.02,dl:.012,hu:.10,yt:[[-.9,[[0,0],[.86,.86],[.95,1.03],[1.10,1.24],[1.30,1.60],[1.352,1.68],[1.385,1.80],[1.44,1.92],[1.6,2.08]]],[-1.35,[[0,0],[.86,.86],[.95,1.03],[1.0,1.085],[1.078,1.11],[1.30,1.58],[1.352,1.68],[1.385,1.80],[1.44,1.92],[1.6,2.08]]]],sqF:.03,sqR:.10,cd:1.25,frame:'hoop',eng:'trans',rear:'twist',roofX:[.15,-.14,-.55,-.70,-.83,-.95],about:'Tall steel box: ribs like hoops, long floor rails, nothing across the middle'},
 muscle:{name:'Muscle car',mass:1720,px:zone(.99,-1.49,1.26,-.5,-.86),hx:[[2.4,2.4],[1.2,1.2],[.99,.94],[.17,.10],[-.5,-.5],[-.93,-.93],[-1.07,-1.04],[-1.28,-1.22],[-1.665,-1.56],[-1.9,-1.88],[-2.4,-2.4]],hatch:1,notch:1,kz:1.05,kr:.90,dl:-.005,dr:.01,hu:.03,sqF:.09,sqR:.05,xB:-.42,cd:.86,frame:'perim',ek:1.4,rear:'live',nobag:1,about:'1970s style: a stiff frame that bows out round the cabin, no crush zones, no airbag, lap belt only'},
 city:{name:'City car',mass:960,px:zone(.60,-.90,.50,-.42,-.97),hx:[[2.4,2.4],[.99,1.10],[.17,.25],[-.42,-.42],[-.93,-1.36],[-1.07,-1.60],[-1.28,-1.70],[-1.665,-1.80],[-2.1,-2.1],[-2.4,-2.39]],hatch:1,RXr:-.90,kz:.90,kr:1.32,dr:-.03,dl:.075,hu:.10,xB:-.42,cd:.62,frame:'cell',eng:'rear',ek:.62,rear:'twist',z:{crush1:[12e3,2.2e3,.45],crush2:[14e3,2.8e3,.45],rail:[22e3,4.6e3,.4]},about:'Rear engine and a rigid steel cell round two seats, almost nothing to crush in front of it'},
 electric:{name:'Electric',mass:1985,px:zone(.80,-1.56,.92,-.6,-.86),hx:[[2.4,2.4],[2.06,2.04],[.99,1.10],[.17,.30],[-.14,-.08],[-.5,-.5],[-.93,-1.05],[-1.07,-1.30],[-1.28,-1.52],[-1.665,-1.92],[-2.1,-2.12],[-2.40,-2.40]],hatch:1,notch:1,kz:1.035,kr:1.02,dr:.015,dl:.055,hu:.02,cd:.56,frame:'skate',eng:'ev',ek:.75,about:'A 480 kg battery case bolted between deep aluminum sills, motor at the back, empty nose that is all crush zone'},
 gt:{name:'GT racer',mass:1290,px:zone(.93,-1.35,1.12,-.6,-.86),hx:[[2.4,2.4],[.99,1.06],[.17,.12],[-.14,-.14],[-.5,-.46],[-.93,-.62],[-1.07,-.70],[-1.28,-1.05],[-1.665,-1.72],[-1.9,-1.94],[-2.4,-2.4]],hatch:1,notch:1,kz:1.115,kr:1,dr:.013,dl:-.013,hu:0,xB:-.42,abs:1,
  yt:[[2.15,[[0,-.03],[.15,.075],[.40,.255],[.56,.36],[.655,.43],[.735,.485],[.80,.53],[1.1,.70],[1.6,1.1]]],[1.80,[[0,-.05],[.15,.075],[.655,.58],[.715,.625],[.805,.68],[.88,.665],[1.1,.76],[1.6,1.1]]],[1.36,[[0,0],[.15,.10],[.60,.60],[.715,.715],[.80,.765],[.872,.795],[.94,.76],[1.1,.83],[1.6,1.12]]],[.95,[[0,-.12],[.20,.065],[.36,.20],[.60,.46],[.80,.64],[.93,.735],[.975,.745],[1.385,.98],[1.44,1.01],[1.6,1.1]]],[-.6,[[0,-.12],[.20,.065],[.36,.20],[.60,.46],[.80,.67],[.95,.765],[1.056,.80],[1.352,.955],[1.385,.985],[1.44,1.028],[1.6,1.1]]],[-1.0,[[0,-.06],[.20,.10],[.60,.60],[.715,.715],[.90,.83],[1.0,.87],[1.352,.95],[1.385,.97],[1.44,1.012],[1.6,1.1]]],[-1.36,[[0,0],[.15,.10],[.60,.60],[.715,.715],[.90,.835],[1.0,.88],[1.06,.86],[1.38,.96],[1.6,1.1]]],[-1.9,[[0,0],[.17,.16],[.63,.62],[.80,.74],[1.0,.845],[1.08,.85],[1.6,1.1]]],[-2.35,[[0,.02],[.17,.20],[.63,.62],[.80,.74],[1.0,.83],[1.10,.86],[1.6,1.1]]]],
  zy:[[.9,1],[1.0,.97],[1.385,.90],[1.6,.9]],pose:{rec:.46,dy:-.268,leg:.60},cd:.98,frame:'tub',eng:'mid',nobag:1,harness:1,brittle:1,z:COMP,about:'Carbon tub with a steel cage inside, aluminum crash boxes at both ends, engine bolted behind the driver as part of the structure, carbon skins that shatter'}};
// how each car answers the wheel: steering give (degrees at 1 g) and how grip is shared front to rear, so each washes wide before it spins, as road cars are set up to do. Estimates
for(const[k,sc,uf,ur]of[['sedan',1.2,1,1.05],['compact',1.3,.97,1.03],['suv',1.8,.97,1.03],['sport',.8,1,1.05],['pickup',2.2,.94,1.06],['van',2,.97,1.03],['muscle',2.2,.93,1.05],['city',1.8,.95,1.06],['electric',1.2,.97,1.03],['gt',.4,1,1.02]])Object.assign(BODY[k],{sc,uf,ur});
BODY.suv.ay=BODY.pickup.ay=-.12; // rear axle links set low, so the tail can rise and the nose dip under braking
const HX=[[-.5,-.5],[-.93,-1.42],[-1.07,-1.66],[-1.28,-1.86],[-1.665,-2.085],[-2.10,-2.17],[-2.40,-2.39]];
const pl=t=>{t=t.slice().sort((a,b)=>a[0]-b[0]);return x=>{let i=0;while(i<t.length-2&&x>t[i+1][0])i++;const a=t[i],b=t[i+1];return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])}};
const tp=x=>x>-.85?1:Math.pow(Math.max(.02,1-Math.pow(cl((-x-.85)/1.51,0,1),5.5)),1/2.3);
function mkWarp(q){const sn=q.sn||1,sm=q.sm||1,st=q.st||1,kz=q.kz||1,kr=q.kr||1,h=q.hatch||0,dr=q.dr||0,lift=dr+(q.dl||0),D=-.26*(sm-1);
 const px=q.px?pl(q.px):x=>x>1.86?1.86+(x-1.86)*sn:x>-.6?x:x>-.86?-.6+(x+.6)*sm:x>-1.86?x+D:-1.86+D+(x+1.86)*st,rx=q.RXr??px(RX),px2=x=>x>0?x:x+rx-RX;
 const hx=q.hx?pl(q.hx):x=>x>-.5?x:hx0(x),hx0=pl(HX),yt=q.yt&&q.yt.map(([x,t])=>[x,cs(t)]).sort((a,b)=>a[0]-b[0]),zy=q.zy&&cs(q.zy),tt=q.tt&&cs(q.tt),ps=q.pose;
 const Yt=(x,y)=>{if(yt.length<2||x<=yt[0][0])return yt[0][1](y);for(let i=1;i<yt.length;i++)if(x<=yt[i][0]){const a=yt[i-1],b=yt[i];return L(a[1](y),b[1](y),ss(0,1,(x-a[0])/(b[0]-a[0])))}return yt[yt.length-1][1](y)};
 const f=(x,y,z,kind)=>{
  if(kind==1){let X=x,Y=y;if(ps){const a=ps.rec*ss(.42,.60,y)*(1-.68*ss(.05,.38,x)),ux=x+.09,uy=(y-.49)*(1-(1-ps.leg)*ss(0,.3,x)*(1-ss(.60,.80,y))),c=Math.cos(a),s=Math.sin(a);X=-.09+ux*c-uy*s;Y=.49+ux*s+uy*c+ps.dy;return[X,Y,z+(kz-1)*-.37+(ps.dz||0)]}return[X,Y+lift+(q.sit||0)*ss(.22,.34,y),z+(kz-1)*-.37]}
  if(kind==2)return[px2(x),y+dr,z*kz];
  let X=x,Y=q.abs?y:y+lift+(y>.95?(y-.95)*(kr-1):0)+(q.hu||0)*ss(.68,.82,y)*ss(.95,1.35,x)*(1-.35*ss(1.7,2.2,x));if(tt&&kind!=4){const s=ySh(x),k=s-.085,c=L(1.26,.8,ss(.8,1.1,x)),t=tt(x),lo=x>.6?.685-.385*ss(.37,.55,Math.abs(x-FX)):.35;Y+=(y>k?t+(y-s)*c:y+(t-.085*c-k)*ss(lo,k,y))-y}
  if(yt)Y=q.abs?Yt(x,y):Y-y+Yt(x,y);
  // the arch rides with the wheel, the rest of the body with the floor
  if(q.dl>0&&Math.abs(z)>.45)for(const c of[FX,RX]){const d=Math.hypot(x-c,y-WR),b=1-ss(ARCH+.01,ARCH+.34,d);if(b>0&&!(q.bed&&c<0))Y-=q.dl*b*ss(.45,.60,Math.abs(z))*ss(-.05,.12,y-WR+.12)}
  if(h){const w=h*ss(.90,1.03,y);X=L(x,hx(x),w);if(!q.bed&&!q.notch&&X<-1){z*=L(1,cl(tp(X)/tp(x),q.tk??.80,1),w);X+=w*(q.tq??.08)*ss(-1.75,-2.25,X)*z*z/.43}}
  // a truck's face: flat, upright and square at the corners
  if(q.box){const a=Math.abs(z),w=ss(1.79,1.97,x)*ss(.72,.96,Math.pow(cl((x-X0)/(xF(y)-X0),0,1),FN)+Math.pow(a/prof(y),FM));X+=q.box*(xF(y)-x)*w+.10*ss(.62,.79,y)*ss(1.80,2.04,x);z*=1+.15*w*ss(.3,.75,a)}
  if(q.sqF)X+=q.sqF*(z*z/.72)*ss(1.75,2.1,x);if(q.sqR)X-=q.sqR*(z*z/.72)*ss(-1.85,-2.2,x);
  let ex=0;if(dr&&Math.abs(z)>.5)for(const c of[FX,RX]){const ux=x-c,uy=y-WR,d=Math.hypot(ux,uy);if(d>.2&&d<ARCH+.24&&!(q.bed&&c<0)){const e=dr*ss(.2,.34,d)*(1-ss(ARCH,ARCH+.24,d))/d;ex+=ux*e;Y+=Math.max(uy,0)*e}}
  return[px(X)+ex,Y,z*kz*(zy?zy(y):1)]};f.px=px;f.px2=px2;f.lift=lift;f.dr=dr;f.kz=kz;f.rx=rx;return f}
// pickup bed and tailgate, drawn at real size behind the cab
function bedP(P,sp){const lf=(sp.dr||0)+(sp.dl||0),kz=sp.kz,B=sp.bed,xr=sp.RXr,dr=sp.dr||0,ra=ARCH+dr,cy=WR+dr,zg=.70*kz,top=B.y1,rc=.045;
 const zo=(x,y)=>{const d=Math.hypot(x-xr,y-cy);return prof(cl(y-lf,.3,.93))*kz+.02*Math.exp(-(((d-ra-.015)/.06)**2))};
 P.quarter=(u,v)=>{const c=u>.9?(u-.9)/.1:0,x1=B.x1+rc;let x=L(B.x0,x1,Math.min(u/.9,1));for(const e of[xr+ra,xr-ra])if(Math.abs(x-e)<.016)x=e;const yb=Math.abs(x-xr)<ra?cy+Math.sqrt(ra*ra-(x-xr)**2):x>xr?.34:B.yb;
  const t=cl(v/.16,0,1),y=v<.16?top-.028*Math.pow(t,3):L(top-.028,yb,(v-.16)/.84);let z=zo(x,y),X=x;if(c>0){const a=Math.min(c/.4,1)*Math.PI/2;X=x1-rc*Math.sin(a);z-=rc*(1-Math.cos(a));if(c>.4)z=L(z,zg,(c-.4)/.6)}if(v<.16)z=L(zg,z,Math.min(1,t*1.25)-.25*t*(1-t)*0);return[X,y,z]};P.quarter.abs=1;
 const rd=P.rdoor;P.rdoor=(u,v)=>{const p=rd(u,v);p[2]-=flare(p[0],p[1]);return p};
 P.trunk=(u,v)=>{const z=(u*2-1)*(zg-.008);if(v<.1)return[L(B.x1+.075,B.x1,v/.1),top-.012,z];const t=(v-.1)/.9;return[B.x1-.006*Math.sin(Math.PI*t),L(top-.012,B.yb+.012,t),z]};P.trunk.abs=1}
const PF=1.105,PR=1.143;const rank=['plastic','cool','panel','sheet','door','seat','front','crush1','crush2','rail','floor','cage','box','pack','block'];
// where the engine and gearbox sit, from the lengthways layout
const ENGP={front:null,trans:(x,y,z)=>[1.40+z*.85,y,.16+(x-1.26)*.95],mid:(x,y,z)=>[x-2.17,y,z],rear:(x,y,z)=>[-1.42+z*.8,.33+(y-.30)*.62,(x-1.0)*.62],ev:(x,y,z)=>[-1.36+(z+.02)*.8,.33+(y-.52)*.5,(x-.95)*.52]};
const pcache={};
function build(opt={}){
 const key=BODY[opt.body]?opt.body:'sedan',bd=BODY[key],P=pcache[key]||(pcache[key]=mkP(bd)),warp=mkWarp(bd),ZZ={...Z,...(bd.z||{})},fr=bd.frame,lad=fr=='ladder'||fr=='perim',two=bd.xB!=null,bed=bd.bed,xB=bd.xB??-.10,et=bd.eng||'front',tub=fr=='tub',tailgate=bd.hatch&&!bd.notch&&!bed;
 const N=[],N0=[],AB=[],B=[],T=[],itri=[],E=new Set(),parts={},named={},grp={},patchNodes={},FM=[];
 const add=(part,x,y,z,m,o={})=>{const i=N.length,p=o.abs?[x,y,z]:warp(x,y,z,o.k??(part=='dummy'||part=='seat'?1:part=='engine'?4:0));N0.push([x,y,z]);AB.push(o.abs?1:0);N.push({x:p[0],y:p[1],z:p[2],m,part,zn:o.z||'sheet',col:o.col??3,rad:o.rad||0});(parts[part]||(parts[part]=[])).push(i);if(o.n)named[o.n]=i;return i};
 const pair=(part,x,y,z,m,o={})=>[add(part,x,y,z,m,{...o,n:o.n&&o.n+'R'}),add(part,x,y,-z,m,{...o,n:o.n&&o.n+'L'})];
 const RL=(a,b)=>{const p=N[a],q=N[b];return Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)},dist=(a,b)=>{if(AB[a]||AB[b])return RL(a,b);const p=N0[a],q=N0[b];return Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])};
 const beam=(a,b,zn,o={})=>{const l=RL(a,b),z=ZZ[zn]||zn;const i=B.length;B.push({a,b,L:o.type==3&&o.g!='bag'?Math.min(o.L??l,l*.995):o.L??l,k:o.k||0,d:o.d||0,ft:(o.ft??z[0]),fc:(o.fc??z[1]),eb:o.eb??z[2],lo:o.lo||0,hi:o.hi||(bd.z&&bd.brittle&&z===bd.z[zn]&&!o.type?-1:9),type:o.type||1,g:o.g||0,kf:o.kf||1});if(o.g)(grp[o.g]||(grp[o.g]=[])).push(i);if(o.fm)FM.push([a,b,...o.fm]);return i};
 const near=(list,r,zf,o={})=>{for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){const a=list[i],b=list[j],l=dist(a,b);if(l<r&&l>.02){const p=N0[a],q=N0[b],zn=rank.indexOf(N[a].zn)<rank.indexOf(N[b].zn)?N[a].zn:N[b].zn;if(!zf||zf({x:p[0],y:p[1],z:p[2],part:N[a].part},{x:q[0],y:q[1],z:q[2],part:N[b].part},l))beam(a,b,zn,o)}}};
 const link=(A,Bl,r,n,zn,o={})=>{for(const a of A)Bl.map(b=>[dist(a,b),b]).filter(e=>e[0]<r).sort((x,y)=>x[0]-y[0]).slice(0,n).forEach(e=>beam(a,e[1],zn,o))};
 const tris=(id,nu,nv)=>{for(let j=0;j<nv-1;j++)for(let i=0;i<nu-1;i++){const a=id[j*nu+i],b=id[j*nu+i+1],c=id[(j+1)*nu+i],d=id[(j+1)*nu+i+1];T.push([a,b,d],[a,d,c])}};
 // a grid of nodes on a patch; side: 1 right, -1 left
 const grid=(part,name,nu,nv,m,zn,side=1,o={})=>{const id=[],ab=P[name].abs;for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const u=o.us?o.us[i]:i/(nu-1),v=o.vs?o.vs[j]:j/(nv-1),p=P[name](u,v);id.push(add(part,p[0],p[1],p[2]*side,m,{z:zn,abs:ab}))}tris(id,nu,nv);patchNodes[name+(sym.has(name)?'':side>0?'R':'L')]=id;return id};
 const bx=xB-.02;// centre pillar
 // ---- FRAME, first half: the masses that carry the car
 const b='body';
 // a box rail as a chain of upper and lower corners down each side; cross members tie the two sides together
 const chain=(part,st,m)=>st.map(([x,yl,yu,z,zn,n])=>({u:pair(part,x,yu,z,m,{abs:1,z:zn,n:n&&n+'u'}),l:pair(part,x,yl,z,m,{abs:1,z:zn,n:n&&n+'l'})}));
 const RX_=warp.rx,lf=warp.lift;let rails=null;
 if(lad){const per=fr=='perim',c=per?'rail':'crush1',X=warp.px,y0=per?.40:.46,y1=y0+(per?.12:.14),zf=per?.42:.445,zm=per?.70:.47,yl=per?.17:.27,yu=per?.28:.39,xe=bed?-2.98:warp.px(-2.27),yr=per?.40:.52;
  const st=[[X(2.05),y0,y1,zf,c,'raila'],[X(1.80),y0,y1,zf,per?'rail':'crush2','railb'],[1.55,y0,y1,zf,'rail','railc'],[1.28,y0,y1,zf,'box','raild'],[1.05,y0-(per?.03:.045),y1-(per?.03:.045),zf+(per?.03:0),'box','raile'],[.74,L(y0,yl,.68),L(y1,yu,.68),per?.56:zm,'box'],[.40,yl,yu,zm,'box'],[0,yl,yu,zm,'box'],[-.42,yl,yu,zm,'box'],[-.84,yl,yu,zm,'box']];
  if(bed)st.push([-1.25,yl+.03,yu+.03,zm,'box']);st.push([RX_+.42,L(yl,yr,.6),L(yu,yr+.12,.6),per?.56:zm,'box'],[RX_+.12,yr+.02,yr+.14,per?.50:zm,'box'],[RX_-.18,yr+.02,yr+.14,per?.50:zm,'box'],[RX_-.45,yr-.01,yr+.11,per?.50:zm,per?'rail':'crush2']);if(xe<RX_-.65)st.push([xe,yr-.02,yr+.10,per?.50:zm,per?'rail':'crush1']);rails=chain('frame',st,3)}
 else{const R=bd.rail||{twin:{x:[2.05,1.80,1.55,1.28,1.05],y:[.42,.58],z:.47},space:{x:[2.05,1.80,1.55,1.28,1.05],y:[.40,.56],z:.50},tub:{x:[2.08,1.86,1.62,1.32,1.05],y:[.27,.51],z:.33},cell:{x:[2.05,1.84,1.60,1.30,1.06],y:[.42,.58],z:.50}}[fr]||{x:[2.05,1.80,1.55,1.28,1.05],y:[.42,.56],z:.47};
  R.x.forEach((x,i)=>{for(const y of R.y)pair(b,x,y,R.z,2.4,{z:['crush1','crush2','rail','rail','rail'][i],n:'rail'+'abcde'[i]+(y>.5?'u':'l')})})}
 for(const z of[0,.42,.64]){const f=z?pair:add,X=2.045-.10*(z/.64)**2;f(b,X-.03,.76-.01*(z/.64)**2,z,1.5,{z:'front',n:'tie'+z});f(b,X-.02,.30,z,1.3,{z:'front'})}
 for(const[x,y,z]of[[1.72,.78,.70],[1.42,.83,.71],[1.12,.87,.73]])pair(b,x,y,z,1.8,{z:'front',n:'shot'+x});
 for(const y of[.24,.56,.90])for(const z of[0,.38,.72]){const f=z?pair:add;f(b,.90+(y<.3?-.12:0),y,z,3,{z:y>.8?'cage':'floor',n:'fw'+y+'_'+z})}
 pair(b,.88,.30,.82,2.6,{z:'cage',n:'hingeLo'});pair(b,.90,.58,.845,2.4,{z:'cage'});pair(b,.90,.89,.80,2.4,{z:'cage',n:'apil0'});
 for(const x of[.42,.02,-.40,-.82]){add(b,x,.33,0,5.5,{z:'floor',n:'tun'+x});pair(b,x,.21,.40,5.5,{z:'floor',n:'fl'+x});pair(b,x,.20,.80,3.6,{z:'cage',n:'rock'+x});pair(b,x,.36,.80,2.4,{z:'cage',n:'rocku'+x})}
 pair(b,bx,.66,.815,2.2,{z:'cage',n:'bpilm'});pair(b,bx-.005,.95,.77,2.2,{z:'cage',n:'bpil'});pair(b,bx-.01,1.18,.665,1.8,{z:'cage',n:'bpilh'});
 pair(b,.52,1.13,.655,1.7,{z:'cage',n:'apil1'});
 const roofX=bd.roofX||[.15,-.14,-.55,-.95];
 for(const x of roofX)for(const z of[0,.30,.575]){const f=z?pair:add;f(b,x+(z?0:.02),roof(x,z)-(z>.5?.02:.012),z,z>.5?2:1.3,{z:z>.5?'cage':'sheet',n:'roof'+x+'_'+z})}
 for(const z of[0,.38,.70]){const f=z?pair:add;f(b,-1.10,.42,z,3,{z:'floor',n:'bh'+z});f(b,-1.18,.76,z,2.4,{z:'cage',n:'bhu'+z});f(b,-1.60,1.02,z*.92,2.2,{z:'front',n:'shelf'+z})}
 pair(b,-1.02,.92,.80,2.2,{z:'cage',n:'cpil'});pair(b,-1.28,1.18,.60,1.8,{z:'cage',n:'cpilh'});
 if(!lad)for(const x of[-1.12,-1.45,-1.75,-2.02,-2.24])for(const y of[.42,.55])pair(b,x,y,.48,2.4,{z:x<-2.2?'crush1':x<-2?'crush2':'rail',n:'rr'+x+(y>.5?'u':'l')});
 if(!bed){for(const x of[-1.55,-1.9,-2.22]){add(b,x,lad?.60:.40,0,2.6,{z:'front'});if(lad)pair(b,x,.60,.46,2.4,{z:'front'})}
  for(const y of[.66,.93])for(const z of[0,.38,.63]){const f=z?pair:add;f(b,-2.24,y,z,1.4,{z:'front',n:'rp'+y+'_'+z})}
  pair(b,-1.42,.80,.60,2.6,{z:'front',n:'rtow'});pair(b,-1.72,.80,.62,1.6,{z:'front'})}
 // tall box: hoops at every rib
 const ribs=[];if(fr=='hoop')for(const x of[-.70,-.83])ribs.push([...pair(b,x,1.18,.63,1.6,{z:'cage'}),...pair(b,x,.92,.79,1.6,{z:'cage'})]);
 const shell=parts.body.slice(),frame=parts.frame||[],ch=lad?frame:shell;
 for(const s of[1,-1]){const q=grid(bed?'bed':b,'quarter',6,4,1.05,'sheet',s,{us:bed?[0,.25,.475,.70,.89,1]:[0,.2,.45,.62,.8,1],vs:bed?[0,.16,.55,1]:[0,.3,.62,1]});if(!bed)link(q,shell,.55,5,'sheet')}
 const cross=(p,q,l)=>!(p.z*q.z<0&&Math.abs(p.z)>.35&&Math.abs(q.z)>.35);
 near(shell,.60,cross);near(patchNodes.quarterR,.62);near(patchNodes.quarterL,.62);
 // ---- FRAME, second half: the members between them
 const nm=(...l)=>l.map(k=>named[k]),fnd=(x,y,z)=>{let k=-1,d=9;for(const i of shell){const p=N0[i],e=Math.hypot(p[0]-x,p[1]-y,p[2]-z);if(e<d){d=e;k=i}}return k};
 const kc={ladder:.85,perim:.62,space:1.0,cell:1.25,tub:1.5,hoop:.95,skate:1.05,twin:1}[fr]||1;// how strong the cabin ring is
 const mb=(a,c,f,kf=6,o={})=>{const i=typeof a=='string'?named[a]:a,j=typeof c=='string'?named[c]:c;return i!=null&&j!=null&&i!=j?beam(i,j,[f*1.15,f,o.eb??.3],{kf,...o}):-1};
 const LR=['L','R'],fmS=[.035,.05];
 {const br=(a,c,f)=>beam(named[a],named[c],[f,f*.8,.6]);for(const n of['bpil','apil0'])br(n+'L',n+'R',9e3);for(const n of['a','b','c','d'])for(const e of['u','l'])br('rail'+n+e+'L','rail'+n+e+'R',n=='a'?22e3:9e3);
 for(const s of LR){br('bpil'+s,'tun0.02',9e3);br('roof-0.14_0.575'+s,'tun0.02',7e3);br('raila'+'u'+s,'tie0',8e3)}}
 if(!lad)for(const s of LR)for(const a of['rail'+'el'+s,'rail'+'eu'+s,'raildl'+s])for(const c of['fl0.42'+s,'rock0.42'+s,'hingeLo'+s,'tun0.42','fw0.24_0.38'+s,'rocku0.42'+s])beam(named[a],named[c],[16e4,14e4,.3],{kf:7}); // rails run on under the floor
 for(const s of LR){for(const c of['fl0.42'+s,'tun0.42','rock0.42'+s])for(const a of['fw0.56_0.38'+s,'fw0.56_0','fw0.56_0.72'+s])beam(named[a],named[c],[9e4*kc,7e4*kc,.3],{kf:4});const kf=lad?.5:kc;for(const x of[['0.42','0.02'],['0.02','-0.4'],['-0.4','-0.82']])for(const k of['fl','rock','rocku'])beam(named[k+x[0]+s],named[k+x[1]+s],[16e4*kf,14e4*kf,.3],{kf:7})}
 for(const s of LR){const ap=named['apil0'+s],bp=named['bpil'+s];for(const c of['rock0.42','rocku0.42','rock0.02','hingeLo'])beam(ap,named[c+s],[11e4*kc,9e4*kc,.3],{kf:5});for(const c of two?['rock-0.82','rock-0.4','rock0.02','rocku-0.4']:['rock0.42','rock0.02','rock-0.4','rocku0.02'])beam(bp,named[c+s],[9e4*kc,7e4*kc,.3],{kf:4});for(const a of['fw0.9_0','fw0.9_0.38'+s])for(const c of['tun0.42','fl0.42'+s])beam(named[a],named[c],[7e4*kc,5e4*kc,.3],{kf:3});const mid=named['apil1'+s];beam(ap,mid,[9e4*kc,8e4*kc,.3],{kf:4});beam(mid,named['roof0.15_0.575'+s],[9e4*kc,8e4*kc,.3],{kf:4});beam(mid,named['rocku0.42'+s],[2e4,1.5e4,.4],{kf:2})} // pillars and door ring
 // the shelf under the rear window is a box section, so it can't flap
 {const sh=named.shelf0;for(const q of['bhu0','bhu0.38R','bhu0.38L','cpilhR','cpilhL'])mb(sh,q,18e3,2,{});
  const rx3=roofX.slice(0,-1);for(const x of rx3)for(const[p,q]of[['0','0.575L'],['0','0.575R'],['0.3L','0.575R'],['0.3R','0.575L'],['0.3L','0.3R'],['0.575L','0.575R']])beam(named['roof'+x+'_'+p],named['roof'+x+'_'+q],[26e3,17e3,.3],{kf:3});
  // roof bows: each has depth, so the skin over it can crease but not billow
  {let pk=null;roofX.forEach((x,i)=>{const kn=add(b,x,roof(x,0)-.085,0,1.6,{z:'front',n:'bow'+x}),R=z=>named['roof'+x+'_'+z],f=[34e3,24e3,.3];for(const z of['0','0.3L','0.3R','0.575L','0.575R'])beam(kn,R(z),f,{kf:3});for(const j of[i-1,i+1])if(roofX[j]!=null)for(const z of['0','0.3L','0.3R'])beam(kn,named['roof'+roofX[j]+'_'+z],[24e3,15e3,.3],{kf:2});if(pk!=null)beam(pk,kn,[24e3,15e3,.3],{kf:2});pk=kn;if(roofX[i+1]==null&&bd.hatch)for(const[p,q]of[['0.575L','0.575R'],['0.575L','0'],['0','0.575R'],['0.575L','0.3R'],['0.3L','0.575R']]){beam(R(p),R(q),[6e4,4.5e4,.3],{kf:4});if(p=='0.575L'&&q=='0')for(const z of['0.575L','0.575R','0.3L','0.3R'])beam(kn,R(z),[5e4,4e4,.3],{kf:4})}})}
  // glued-in glass holds up the front and back edges of the roof until it breaks
  for(const z of[0,.3,-.3])for(const t of[0,.35,-.35])if(Math.abs(z-t)<.4){const n='_'+(z?'0.3'+(z>0?'R':'L'):'0');if(!tailgate)beam(named['roof-0.95'+n],fnd(-1.6,1.02,t),[9e3,8e3,.05],{kf:2,g:'glassR'});beam(named['roof0.15'+n],fnd(.90,.90,t*1.1),[3e3,1.2e3,.05],{kf:2,g:'glassF'})}}
 // roof rails, pillars and rear shell: main members plus the diagonals that keep a frame square
 for(const s of LR){const g=s=='R'?1:-1,at=(x,y,z)=>{let k=-1,d=9;for(const i of shell){const p=N0[i];if(p[2]*g<0&&z)continue;const e=Math.hypot(p[0]-x,p[1]-y,p[2]-z*g);if(e<d){d=e;k=i}}return k},n=k=>named[k+s];
  const A0=n('apil0'),A1=n('apil1'),R0=n('roof0.15_0.575'),R1=n('roof-0.14_0.575'),R2=n('roof-0.55_0.575'),R3=n('roof-0.95_0.575'),C1=n('cpilh'),C2=n('shelf0.7'),Q=n('cpil'),B2=n('bpil'),B3=n('bpilh'),K=['0.42','0.02','-0.4','-0.82'].map(x=>n('rock'+x)),Ku=['0.42','0.02','-0.4','-0.82'].map(x=>n('rocku'+x)),RR=lad?[]:['rr-1.12l','rr-1.12u','rr-1.45l','rr-1.45u'].map(n),TW=bed?n('bhu0.7'):n('rtow'),BH=n('bhu0.7');
  const m=(a,b,f,kf=6)=>a!=null&&b!=null&&a!=b&&beam(a,b,[f*1.15*kc,f*kc,.3],{kf}),top=two?[[R2,B3],[R1,B3]]:[[R1,B3]];const RM=roofX.slice(2).map(x=>n('roof'+x+'_0.575'));
  for(const[a,b]of[[A0,A1],[A1,R0],[R0,R1],[R1,R2],...RM.slice(1).map((r,i)=>[RM[i],r]),[R3,C1],[C1,C2],[R3,Q],[C1,Q],...top,[B3,B2],[Q,K[3]],[Q,Ku[3]],[Q,TW],[C2,TW],[C2,BH]])m(a,b,(a==A0||a==A1||a==R0)?17e4:12e4,a==A0||a==A1||a==R0?8:6);
  for(const[a,b]of[[B2,R0],[B2,R2],[B2,A1],[A1,R1],[R2,Q],[R2,C1],[B3,R0],[B3,R2],[Q,B2],[R3,C2]])m(a,b,6.5e4,4);m(B2,A0,14e4,7);m(n('bpilm'),n('hingeLo'),9e4,5);m(n('hingeLo'),K[1],12e4,5);
  for(const[a,b]of[[K[0],K[2]],[K[1],K[3]],[Ku[0],Ku[2]],[Ku[1],Ku[3]],[K[0],Ku[1]],[K[1],Ku[2]],[K[2],Ku[3]],[Ku[0],K[1]],[Ku[1],K[2]],[Ku[2],K[3]]])m(a,b,9e4,4);
  if(!lad)for(const r of RR.slice(0,2))for(const b of[K[3],Ku[3],n('fl-0.82'),n('bh0.38'),K[2]])m(r,b,11e4,5);m(BH,K[3],8e4);m(BH,RR[1],8e4);m(BH,RR[3],6e4);m(TW,RR[3],6e4);m(TW,RR[1],6e4);m(BH,Q,9e4);
  for(const[a,b]of[[A0,A1],[A1,R0],[R0,R1],[R1,R2],...RM.slice(1).map((r,i)=>[RM[i],r]),[R3,C1],[C1,Q],[K[0],K[1]],[K[1],K[2]],[K[2],K[3]],[n('hingeLo'),K[0]],[n('hingeLo'),A0],[B2,B3],[B3,two?R2:R1],[B2,n('bpilm')],[n('bpilm'),Ku[two?2:1]],[Q,Ku[3]]])FM.push([a,b,.034,.05,1])}
 for(const[a,b]of[['tun0.42','tun-0.4'],['tun0.02','tun-0.82'],['fl0.42L','fl-0.4L'],['fl0.42R','fl-0.4R'],['fl0.02L','fl-0.82L'],['fl0.02R','fl-0.82R'],['tun-0.82','bh0']])beam(named[a],named[b],[9e4*kc,8e4*kc,.3],{kf:4});
 for(const x of roofX)for(const[p,q]of[['0.575L','0.3L'],['0.3L','0'],['0','0.3R'],['0.3R','0.575R']])FM.push([named['roof'+x+'_'+p],named['roof'+x+'_'+q],.018,.05,1]);
 const fmRail=(l,w,h)=>{for(let i=1;i<l.length;i++)if(l[i-1]!=null&&l[i]!=null)FM.push([l[i-1],l[i],w,h])};
 if(!lad)for(const s of LR)for(const e of['u','l']){fmRail('abcde'.split('').map(c=>named['rail'+c+e+s]).concat(e=='l'?[named['fl0.42'+s],named['fl0.02'+s],named['fl-0.4'+s],named['fl-0.82'+s]]:[]),.055,.045);fmRail(['-1.12','-1.45','-1.75','-2.02','-2.24'].map(x=>named['rr'+x+e+s]),.055,.045)}
 if(!lad)for(const s of[0,1])for(const a of tub?['c','d','e']:['d','e'])for(const k of['fw0.9_0.38','fw0.9_0.72','fw0.56_0.38','fw0.56_0.72']){const i=named['rail'+a+'u'+(s?'L':'R')],c=named[k+(s?'L':'R')];beam(i,c,[4e4,4e4,1],{type:3,L:RL(i,c)*(tub?.97:.92),fc:tub?1.2e5:3e4,k:4e5})}
 // -- ladder and perimeter frames: two rails, cross members, rubber body mounts
 if(lad){const per=fr=='perim',f=per?9.2e4:12.5e4,n=rails.length;for(const s of[0,1])for(let i=0;i<n;i++){const a=rails[i],c=rails[i+1],e=rails[i+2],cr=x=>/crush|rail/.test(N[x].zn);beam(a.u[s],a.l[s],'floor',{kf:3});if(c)for(const[p,q]of[[a.u,c.u],[a.l,c.l],[a.u,c.l],[a.l,c.u]]){const w=cr(p[s])?ZZ[N[p[s]].zn]:null;w?beam(p[s],q[s],[w[0]*(per?2.6:2.5),w[1]*(per?3.2:bd.fc||4.4),w[2]],{kf:3}):mb(p[s],q[s],f*(i>2&&i<6?1.7:1)*((p==a.u)==(q==c.u)?1:.5),(p==a.u)==(q==c.u)?7:3);if((p==a.u)==(q==c.u))FM.push([p[s],q[s],.07,.05])}if(c)FM.push([a.u[s],c.l[s],.012,.05]);if(e)for(const k of['u','l'])cr(a[k][s])?beam(a[k][s],e[k][s],[2.4e4,1.0e4,.4],{kf:2}):mb(a[k][s],e[k][s],f*(i>1&&i<6?1.1:.45),4)}
  const seat=(l,s,f)=>{for(const a of l)for(const k of['fw0.9_0.38','fw0.9_0.72','fw0.56_0.38','fw0.56_0.72']){const c=named[k+(s?'L':'R')];beam(a,c,[f,f,1],{type:3,L:RL(a,c)*.92,fc:f,k:4e5})}};
  const X=per?[0,3,4,9,10,n-3,n-1]:[0,1,3,5,6,8,9,...Array.from({length:n-10},(_,i)=>10+i)];for(const i of X)for(const k of['u','l']){mb(rails[i][k][0],rails[i][k][1],i<2?2.4e4:7e4,4);if(k=='l'||i)FM.push([rails[i][k][0],rails[i][k][1],.05,.05])}
  for(let i=per?3:0;i<n-1;i++)for(const k of['u','l'])for(const s of[0,1])mb(rails[i][k][s],rails[i+1][k][1-s],per?1.1e4:1.8e4,2);
  // a gusset fills the bend under the firewall, where these frames like to fold
  if(bed)for(const s of[0,1])for(let i=7;i<12;i++){const f=1.1e5;mb(rails[i].u[s],rails[i+2].l[s],f,4);mb(rails[i].l[s],rails[i+2].u[s],f,4);mb(rails[i].u[s],rails[i+2].u[s],f,4);mb(rails[i].l[s],rails[i+2].l[s],f,4)} // boxed kick-up over the back axle
  if(!per)for(const s of[0,1]){mb(rails[3].u[s],rails[5].l[s],f*.9,4);mb(rails[4].u[s],rails[6].l[s],f*.9,4);mb(rails[4].l[s],rails[6].u[s],f*.9,4);for(const k of['fw0.24_0.38','fl0.42'])for(const j of[4,5])mb(rails[j].u[s],k+(s?'L':'R'),6e4,3)}
  // the cab sits over the rails: a rail folding upward comes up against the firewall and the foot well instead of going past them
  if(!per)for(const s of[0,1])seat([3,4,5].map(j=>rails[j].u[s]),s,6e4)
  // body mounts: rubber bushes and one bolt each, they tear if the body wants to go on without the frame
  const ml=[named['fw0.24_0.38R'],named['fw0.24_0.38L']];const mt=per?[[4,.62],[6,.5],[8,.5],[9,.5]]:[[5,.6],[6,.5],[7,.5],[8,.5],[9,.55]];
  for(const[i,r]of mt)for(const s of[0,1])link([rails[i].u[s],rails[i].l[s]],shell.filter(k=>N0[k][2]*(s?-1:1)>.1&&N0[k][1]<.5),r,4,per?[30e3,26e3,.16]:[46e3,42e3,.14],{g:'bmount',kf:3});
  if(!bed)for(let i=per?10:10;i<n;i++)for(const s of[0,1])link([rails[i].u[s]],shell.filter(k=>N0[k][0]<-.95&&N0[k][2]*(s?-1:1)>-.05),.62,4,[18e3,15e3,.2],{g:'bmount',kf:1.5});
  for(const s of LR){beam(named['railau'+s],named['tie0.42'+s],'front');beam(named['railbu'+s],named['tie0.42'+s],'front');beam(named['railbu'+s],named['shot1.72'+s],'front');beam(named['railcu'+s],named['shot1.42'+s],[14e3,6e3,.4]);beam(named['raildu'+s],named['shot1.42'+s],[14e3,6e3,.4]);beam(named['raileu'+s],named['shot1.12'+s],[14e3,8e3,.4])}
  for(const s of[0,1])link([rails[0].l[s],rails[1].l[s]],shell.filter(k=>N0[k][0]>1.8&&N0[k][1]<.5),.6,2,'front')}
 // -- twin path: an upper rail over the wheel and a lower one through the subframe, both short
 if(fr=='twin'||fr=='cell'||fr=='hoop'){for(const s of LR){const lo=[[1.98,.24,.40],[1.62,.23,.42],[1.25,.22,.42],[.92,.22,.41]].map(([x,y,z],i)=>add(b,x,y,s=='R'?z:-z,2,{z:i?'rail':'crush2',n:'sub'+i+s}));for(let i=0;i<3;i++)beam(lo[i],lo[i+1],[3.4e4,(i?1.9e4:1.1e4)*(fr=='cell'?.45:1),.45],{kf:3,fm:[.045,.035]});link(lo,shell,.46,4,[14e3,6e3,.4]);mb(lo[3],'fl0.42'+s,7e4);mb(lo[3],'fw0.24_0.38'+s,7e4);
   const up=['shot1.72','shot1.42','shot1.12','apil0'].map(k=>named[k+s]);for(let i=0;i<3;i++)beam(up[i],up[i+1],[4e4,[1.3e4,2e4,3.4e4][i]*(fr=='cell'?.55:1),.4],{kf:3,fm:[.035,.05,1]});beam(named['tie0.64'+s],up[0],[2e4,.8e4,.4],{fm:[.03,.04,1]})}
  for(let i=0;i<4;i++)beam(named['sub'+i+'L'],named['sub'+i+'R'],[2.4e4,1.4e4,.4],{kf:2,fm:[.045,.035]})}
 // -- rigid cell: thick rings front and rear, a crossbar behind the seats
 if(fr=='cell'){for(const s of LR){for(const[a,c]of[['hingeLo','apil0'],['hingeLo','rocku0.42'],['apil0','rocku0.02'],['cpil','rocku-0.4'],['cpil','roof-0.55_0.575'],['bpil','roof-0.55_0.575'],['cpilh','roof-0.55_0.575']])mb(a+s,c+s,15e4,7,{fm:[.045,.06,1]});mb('bhu0.7'+s,'bpil'+s,12e4);mb('fw0.9_0.38'+s,'apil0'+s,12e4,6,{fm:[.04,.06,1]})}mb('cpilL','cpilR',9e4,6,{fm:[.04,.06,1]});mb('fw0.9_0.38L','fw0.9_0.38R',11e4,6,{fm:[.04,.06,1]});mb('bhu0.38L','bhu0.38R',11e4,6,{fm:[.05,.07]});for(const s of LR)mb('bhu0.38'+s,'bhu0.7'+s,11e4,6,{fm:[.05,.07]})}
 // -- hoops: each rib is a ring over the load bay, joined only by thin roof and side sheet
 if(fr=='hoop'){ribs.forEach((r,i)=>{const x=[-.70,-.83][i];LR.forEach((s,j)=>{const hi=r[s=='R'?0:1],lo=r[s=='R'?2:3];mb('roof'+x+'_0.575'+s,hi,7e4,4,{fm:[.04,.05,1]});mb(hi,lo,7e4,4,{fm:[.04,.05,1]});mb(lo,i?'rocku-0.82'+s:'rocku-0.4'+s,7e4,4,{fm:[.04,.05,1]});mb(lo,'bpil'+s,2e4,2);mb(lo,'cpil'+s,3e4,2);mb(hi,'cpilh'+s,2e4,2);mb(hi,'roof-0.55_0.575'+s,2.6e4,2);mb(hi,'roof-0.95_0.575'+s,2.6e4,2)})});for(const s of LR){mb('cpil'+s,'cpilh'+s,7e4,4,{fm:[.04,.05,1]});mb('cpilh'+s,'shelf0.7'+s,6e4,4,{fm:[.04,.05,1]});for(const e of['l','u']){mb('rr-1.12'+e+s,'rr-1.45'+e+s,8e4,5);mb('rr-1.45'+e+s,'rr-1.75'+e+s,8e4,5)}}}
 // -- space frame: straight tubes corner to corner. Strong for its weight, and the joints crack before they bend
 if(fr=='space'){const t=[.040,.040];for(const s of LR){for(const[a,c,f]of[['shot1.42','raildu',5e4],['shot1.42','railcu',4e4],['shot1.42','fw0.9_0.72',7e4],['shot1.42','fw0.56_0.72',6e4],['shot1.12','fw0.9_0.72',7e4],['shot1.42','shot1.12',7e4],['shot1.72','shot1.42',2.4e4],['shot1.72','railbu',1.6e4],['raildu','fw0.9_0.38',5e4],['raileu','fw0.56_0.38',9e4]])mb(a+s,c+s,f,4,{eb:.14,fm:t});for(const x of[['fw0.24_0.38'+s,'tun0.42'],['tun0.42','fl0.02'+s]])mb(x[0],x[1],1.1e5,5,{eb:.16,fm:t});mb('fw0.9_0','shot1.42'+s,5e4,3,{eb:.14,fm:t});mb('rtow'+s,'bhu0.38'+s,7e4,4,{eb:.14,fm:t});mb('rtow'+s,'shelf0.7'+s,7e4,4,{eb:.14,fm:t});mb('rtow'+s,'rr-1.75u'+s,5e4,4,{eb:.14,fm:t})}
  mb('rtowL','rtowR',5e4,3,{eb:.14,fm:t});for(const[a,c]of[['tun0.42','tun0.02'],['tun0.02','tun-0.4'],['tun-0.4','tun-0.82'],['tun-0.82','bh0'],['fw0.56_0','tun0.42']])mb(a,c,14e4,7,{eb:.18,fm:[.09,.11]})}
 // -- carbon tub, steel cage, aluminum boxes at both ends
 if(tub){const cg={eb:.25,fm:[.022,.022]},hp={};for(const s of LR){const z=s=='R'?1:-1,h=(k,x,y,q,m=2.6)=>hp[k+s]=add(b,x,y,z*q,m,{z:'cage',n:'cage'+k+s});h('a',-.70,.34,.60);h('b',-.66,.86,.58);h('c',-.56,1.30,.47);h('d',.74,.40,.66);h('e',.70,.90,.62);h('f',.17,1.31,.47)}
  const M=(a,c,f=1.5e5)=>mb(hp[a]??a,hp[c]??c,f,7,cg);for(const s of LR){for(const[a,c]of[['a','b'],['b','c'],['d','e'],['e','f'],['f','c'],['e','a'],['d','b'],['e','b']])M(a+s,c+s);link([hp['a'+s],hp['d'+s]],shell.filter(i=>N0[i][1]<.5),.55,6,[16e4,14e4,.25],{kf:4});link([hp['c'+s],hp['f'+s]],shell.filter(i=>N0[i][1]>1.2),.42,3,[2e4,1.6e4,.2]);link([hp['e'+s],hp['b'+s]],shell.filter(i=>N0[i][1]>.5&&N0[i][1]<1.2),.5,4,[7e4,6e4,.2],{kf:3});M('c'+s,named['rr-1.45u'+s],1.1e5);M('b'+s,named['rr-1.12u'+s],1.2e5);M('d'+s,named['raileu'+s],1.3e5);M('e'+s,named['raildu'+s],1.0e5)}
  for(const k of['a','b','c','e','f'])M(k+'L',k+'R');M('cL','fR',1e5);M('fL','cR',1e5);M('aL','cR',1.1e5);M('aR','cL',1.1e5);
  for(const s of LR){for(const e of['u','l'])for(const[p,q]of[['c','d'],['d','e']])mb('rail'+p+e+s,'rail'+q+e+s,1.2e5,6,{eb:.2});for(const[a,c]of[['shot1.42','raildu'],['shot1.42','railcu'],['shot1.42','fw0.9_0.38'],['shot1.12','fw0.9_0.72']])mb(a+s,c+s,6e4,4,{eb:.15,fm:[.03,.03]});for(const e of['u','l'])for(const[p,q]of[['-1.12','-1.45'],['-1.45','-1.75']])mb('rr'+p+e+s,'rr'+q+e+s,1.2e5,6,{eb:.2});for(const e of['u','l'])mb('bh0.38'+s,'rr-1.12'+e+s,1.4e5,6)}
  // crash box: a carbon and aluminum block that grinds away at a steady push
  for(const e of['u','l']){for(const[p,q]of[['a','b'],['b','c']]){for(const s of LR)beam(named['rail'+p+e+s],named['rail'+q+e+s],[6e4,p=='a'?5.2e4:8e4,.5],{kf:3});}beam(named['raila'+e+'L'],named['railb'+e+'R'],[2e4,1.2e4,.4]);beam(named['raila'+e+'R'],named['railb'+e+'L'],[2e4,1.2e4,.4])}}
 // -- battery floor: a stiff case bolted between the sills
 if(fr=='skate'){const X=[.58,.18,-.22,-.62,-1.02],id=[];for(const x of X)for(const z of[-.56,0,.56])id.push(add('pack',warp.px(x),.205,z,32,{abs:1,z:'pack'}));for(let i=0;i<5;i++)for(let j=0;j<3;j++){const a=id[i*3+j];if(j<2)mb(a,id[i*3+j+1],1.2e5,5,{eb:.10,fm:[.05,.05]});if(i<4){mb(a,id[(i+1)*3+j],1.3e5,5,{eb:.10,fm:[.05,.05]});if(j<2)mb(a,id[(i+1)*3+j+1],9e4,4,{eb:.10});if(j)mb(a,id[(i+1)*3+j-1],9e4,4,{eb:.10})}}
  link(id,shell.filter(k=>N0[k][1]<.5&&N0[k][0]>-1.2),.46,5,[3.2e4,2.8e4,.2],{g:'packm',kf:2});for(const s of LR){for(const x of['0.42','0.02','-0.4','-0.82'])mb('rock'+x+s,'rocku'+x+s,1.4e5,7);for(const[p,q]of[['a','b'],['b','c'],['c','d']])for(const e of['u','l'])beam(named['rail'+p+e+s],named['rail'+q+e+s],[7e4,{a:3e4,b:5e4,c:6.6e4}[p],.45],{kf:4});for(const[a,c]of[['shot1.72','shot1.42'],['shot1.42','shot1.12'],['shot1.12','apil0']])beam(named[a+s],named[c+s],[4e4,2.4e4,.4],{kf:3,fm:[.035,.05,1]});mb('raild'+'u'+s,'fw0.56_0.38'+s,9e4,5);mb('raildl'+s,'fw0.24_0.38'+s,9e4,5);for(const e of['u','l'])beam(named['railb'+e+s],named['raild'+e+s],[4e4,2.4e4,.45],{kf:4});for(const f of['fw0.56_0.38','fw0.56_0','fw0.56_0.72','fw0.24_0.38'])for(const c of['tun0.42','rocku0.42'+s,'fl0.42'+s,'rocku0.02'+s,'tun0.02','apil0'+s])beam(named[f+(f=='fw0.56_0'?'':s)],named[c],[16e4,14e4,.3],{kf:7});}}
 // roof and glass collision skin from existing nodes
 {const q=[];for(const x of roofX)for(const z of['0.575L','0.3L','0','0.3R','0.575R'])q.push(named['roof'+x+'_'+z]);tris(q,5,roofX.length);patchNodes.roof=q;const r0=q.slice(0,5),r1=q.slice(-5);
  tris([...nm('fw0.9_0.72L','fw0.9_0.38L','fw0.9_0','fw0.9_0.38R','fw0.9_0.72R'),...r0],5,2);tris([...nm('shelf0.7L','shelf0.38L','shelf0','shelf0.38R','shelf0.7R'),...r1],5,2);
  for(const s of LR){tris(nm('apil0'+s,'bpil'+s,'roof0.15_0.575'+s,'roof-0.14_0.575'+s),2,2);tris(nm('bpil'+s,'cpil'+s,'roof-0.14_0.575'+s,'roof-0.95_0.575'+s),2,2);tris(nm('rocku0.42'+s,'rocku0.02'+s,'rocku-0.4'+s,'rocku-0.82'+s,'rock0.42'+s,'rock0.02'+s,'rock-0.4'+s,'rock-0.82'+s),4,2);T.push(nm('cpil'+s,'shelf0.7'+s,'cpilh'+s),nm('cpilh'+s,'shelf0.7'+s,'roof-0.95_0.575'+s))}
  const fl=[];for(const x of['0.42','0.02','-0.4','-0.82'])fl.push(...nm('rock'+x+'L','fl'+x+'L','tun'+x,'fl'+x+'R','rock'+x+'R'));tris(fl,5,4)}
 // -- the bed: its own box, bolted to the frame
 if(bed){const X=[bed.x0-.02,-1.68,-2.14,-2.58,bed.x1+.05],id=[];for(const x of X){const r=[-.80,-.42,0,.42,.80].map(z=>add('bed',x,bed.fy,z,2.6,{abs:1,z:'front'}));id.push(...r)}tris(id,5,5);const bw=[];for(const z of[-.72,-.36,0,.36,.72])bw.push(add('bed',X[0],bed.y1-.03,z,opt.bwm||4,{abs:1,z:'front'}));tris([...id.slice(0,5),...bw],5,2);
  near(id.concat(bw,patchNodes.quarterL,patchNodes.quarterR),.62,(p,q)=>Math.abs(p.z-q.z)<.6);for(let j=0;j<5;j++)for(let i=0;i<4;i++)mb(id[i*5+j],id[i*5+j+5],3.4e4,3);for(let i=0;i<5;i++)for(let j=0;j<4;j++)mb(id[i*5+j],id[i*5+j+1],2.6e4,2,{fm:[.02,.05]});for(let i=0;i<4;i++)for(let j=0;j<4;j++)mb(id[i*5+j],id[i*5+j+6],1.6e4,2);
  for(const s of LR){const q=patchNodes['quarter'+s];for(let i=0;i<5;i++)mb(q[i],q[i+1],2.2e4,3);for(let i=0;i<6;i++)link([q[i]],id,.75,3,[14e3,7e3,.35])}
  link(id.filter(i=>Math.abs(N[i].z)>.3&&Math.abs(N[i].z)<.6),frame.filter(i=>N[i].y>.3),.5,4,[opt.bm||5e4,opt.bm||4.5e4,.25],{g:'bedm',kf:3});link(bw,id,1.25,opt.bd||6,[6e4,5.5e4,.3],{kf:4});{const b0=B.length;link(bw.concat(id.slice(0,5)),shell.filter(i=>N[i].x<-.9),.6,opt.bn||3,[opt.bf||8e4,opt.bf||8e4,1],{type:3,k:0,kf:4,fc:opt.bf||8e4,g:'bedgap'});for(let i=b0;i<B.length;i++)B[i].L-=opt.bL??.03}if(!opt.nobr)for(const s of LR){const rl=frame.filter(i=>N[i].x<(opt.r0||-1.6)&&N[i].x>(opt.r1||-2.4)&&(s=='R'?N[i].z>0:N[i].z<0));for(const t of['cpil','bhu0.7','rock-0.82','bh0.7'])for(const i of rl)beam(named[t+s],i,[opt.br||4.5e4,opt.br||4e4,.3],{kf:opt.bk||3,lo:opt.bl||.012,hi:16000})}}
 // -- bolt-on panels: own nodes, held by joints that can fail
 {const h=grid('hood','hood',5,5,.62,'panel'),inn=[];for(const[u,v]of[[.2,.2],[.8,.2],[.5,.45],[.25,.75],[.75,.75]]){const p=P.hood(u,v);inn.push(add('hood',p[0],p[1]-.045,p[2],.6,{z:'panel'}))}near(h.concat(inn),.62);
  for(const[i,s]of[[0,-1],[4,1]])link([h[i],h[i+5]],shell,.45,3,opt.hg||[2.5e4,2e4,.6],{g:'hinge'+s});link([h[22]],shell,.35,4,[7e3,5e3,.2],{g:'latch'});link([h[20],h[24],h[0],h[4],h[2],h[10],h[14]],shell,.42,3,'panel',{type:3,ft:3e3,fc:opt.hp||2.5e3})}
 for(const s of[1,-1]){const S=s>0?'R':'L',f=grid('fender'+S,'fender',5,4,.62,'panel',s,{us:[0,.2,.5,.82,1],vs:[0,.3,.6,1]});near(f,.6);link(f,shell,.48,3,[5e3,3e3,.2],{g:'fend'+S})}
 {const f=grid('fbumper','fbumper',9,4,.52,'plastic',1,{us:[0,.10,.22,.36,.5,.64,.78,.90,1],vs:[0,.36,.7,.97]});near(f,.62);const hv=fr=='perim'?2.6:1;
  const bar=[];for(const z of[-.62,-.32,0,.32,.62])bar.push(add('bar',2.13-.12*(z/.62)**2,lad&&fr!='perim'?.53-lf:.49,z,1.9*hv,{z:'rail'}));near(bar,.68,null,{ft:75e3*hv,fc:48e3*hv});for(const s of LR)for(const e of['u','l'])link([bar[s=='R'?3:1],bar[s=='R'?4:0]],[named['raila'+e+s],named['railb'+e+s]],.55,2,[40e3,16e3,.35],{g:'bar'+s});for(let i=0;i<4;i++)FM.push([bar[i],bar[i+1],.05,.09,1]);
  near(bar.concat(f),.42,(p,q)=>p.part!=q.part,{ft:2.2e3,fc:1.6e3,eb:.45,g:'fbmount'});link(f.filter((_,i)=>i%9<1||i%9>7||i>=27),shell.concat(parts.fenderL,parts.fenderR),.4,2,[1.6e3,1.2e3,.3],{g:'fbmount'});
  for(let i=0;i<4;i++)E.add(bar[i]*4096+bar[i+1])}
 {const f=grid('rbumper','rbumper',7,3,.62,'plastic',1,{us:[0,.13,.3,.5,.7,.87,1]});near(f,.7,bed?null:null);link(f,bed?frame.concat(parts.bed):shell,bed?.62:.55,3,[2.4e3,1.7e3,.35],{g:'rbmount'});
  const bar=[];for(const z of[-.6,0,.6])bar.push(add('rbar',-2.31+.06*(z/.6)**2,lad&&!bed?.52:.49,z,1.9,{z:'rail'}));near(bar,1.3,null,{ft:60e3,fc:40e3});link(bar,lad?frame.filter(i=>N[i].x<RX_-.3):shell,lad?.95:.62,6,[45e3,26e3,.35],{g:'rbar'});for(let i=0;i<2;i++)FM.push([bar[i],bar[i+1],.05,.08,1]);if(bed)link(f,bar,.7,2,[4e3,3e3,.35],{g:'rbmount'});else{link(f,bar,.85,2,[5e3,7e3,.35],{kf:2});for(const a of f){const p=N0[a];if(p[1]<.36)link([a],shell.filter(i=>N0[i][0]>p[0]+.12&&N0[i][1]<.62),.95,2,[3e3,11e3,.35],{kf:2})}}}/* the skin lies on its beam, so it can't sail past it */
 {const f=grid('trunk','trunk',5,5,.75,'panel',1,{vs:[0,.3,.58,.78,1]}),inn=[];for(const[u,v]of bed?[.04,.35,.65,.96].flatMap(u=>[.13,.52,.95].map(v=>[u,v])):[[.25,.15],[.75,.15],[.25,.45],[.75,.45],[.5,.8]]){const p=P.trunk(u,v);inn.push(add('trunk',bed?p[0]+.06:p[0]+(v>.6?.05:0),bed?p[1]:p[1]-(v>.6?0:.05),p[2],.7,{z:'panel',abs:bed?1:0}))}near(f.concat(inn),bed?.80:.62,null,bed?{ft:7e4,fc:5.5e4,kf:1.6}:{}); // a truck's tailgate is a closed steel box: it dents, but it stays a flat plate
  if(tailgate){// a real tailgate: the glass is part of it and it hangs from the roof
   const w=[];for(const v of[.12,.55,.95])for(const u of v>.9?[-.9,0,.9]:[-.94,.94]){const p=rg(u,v);w.push(add('trunk',p[0],p[1],p[2],.9,{z:'panel'}))}near(w,1.35,null,{ft:14e3,fc:10e3,kf:1.5});for(const a of w.slice(0,4))for(const c of [f[0],f[4],f[10],f[14]])beam(a,c,[14e3,10e3,.25],{kf:1.5});near(w.concat(f.slice(0,10)),.62,(p,q)=>1);link(w.slice(-3),nm('roof-0.95_0','roof-0.95_0.3L','roof-0.95_0.3R','roof-0.95_0.575L','roof-0.95_0.575R'),.6,3,[24e3,20e3,.25],{g:'thinge',kf:2.5});link(w.slice(0,4),nm('cpilhL','cpilhR','shelf0.7L','shelf0.7R'),.5,1,'panel',{type:3,ft:3e3,fc:2.5e3});link([f[22]],shell,.4,4,[24e3,20e3,.25],{g:'tlatch',kf:2.5});link([f[10],f[14],f[20],f[24]],shell,.42,3,'panel',{type:3,ft:3e3,fc:2.5e3})}
  else if(bed){const hb=parts.bed.slice(-60);link([f[20],f[21],f[23],f[24]],parts.bed.filter(i=>N[i].x<bed.x1+.2&&N[i].y<.95),.5,3,[2.4e4,2e4,.25],{g:'thinge'});link([f[0],f[4],f[5],f[9]],[...patchNodes.quarterL,...patchNodes.quarterR].filter(i=>N[i].x<bed.x1+.3&&N[i].y>.9),.45,2,[1.6e4,1.4e4,.2],{g:'tlatch'})}
  else{link([f[0],f[4],f[1],f[3]],shell,.4,3,[8e3,6e3,.25],{g:'thinge'});link([f[22]],shell,.4,4,[7e3,5e3,.2],{g:'tlatch'});link([f[10],f[14],f[20],f[24]],shell,.42,3,'panel',{type:3,ft:3e3,fc:2.5e3})}}
 // a lid lies on the frame of its opening all the way round: it can be pulled off, but not thrown in through the hole
 if(tailgate){const t=parts.trunk,f=t.slice(0,25),n=t.slice(25,30),S=[24e3,24e3,.3];for(const[a,b]of[[f[10],f[14]],[f[10],f[12]],[f[12],f[14]],[n[2],n[3]],[n[2],f[10]],[n[3],f[14]],[n[2],f[12]],[n[3],f[12]],[n[2],f[0]],[n[3],f[4]],[n[2],f[2]],[n[3],f[2]],[f[0],f[4]],[f[0],f[2]],[f[2],f[4]]])beam(a,b,S,{kf:2.5})}
 if(!bed)for(const a of parts.trunk){const p=N0[a],lip=tailgate?Math.abs(p[2])>.5||p[1]<.72:Math.abs(p[2])>.42||p[0]<-2.05;if(!lip)continue;link([a],shell.filter(i=>N0[i][0]>p[0]+.05&&Math.abs(N0[i][2])>.35),.75,3,tailgate?[9e3,34e3,.3]:[7e3,20e3,.3],{g:'tlip',kf:2.5})}
 for(const s of[1,-1])for(const n of['fdoor','rdoor']){const S=s>0?'R':'L',part=n+S,fix=two&&n=='rdoor',f=grid(part,n,4,4,fix?.8:1.0,fix?'sheet':'door',s,{vs:[.02,.36,.68,1]}),inn=[];
  for(const[u,v]of[[.12,.15],[.88,.15],[.12,.55],[.5,.45],[.88,.55],[.12,.92],[.88,.92]]){const p=P[n](u,v);inn.push(add(part,p[0],p[1],(p[2]-.085)*s,fix?.7:1.35*(two?1.35:1),{z:fix?'sheet':'door',col:1}))}
  const w=P[n=='fdoor'?'fwin':'rwin'],top=[];for(const[u,v]of n=='fdoor'?[[0,1],[.5,1],[1,.97],[1,.5]]:[[0,1],[.5,1],[1,1],[0,.5]]){const p=w(u,v);top.push(add(part,p[0],p[1],(p[2]+.0)*s,.45,{z:'panel',col:1}))}
  near(f.concat(inn,top),.60);for(const t of top)for(const i of inn){const l=dist(t,i);if(l>.6&&l<.95)beam(t,i,[7e3,4e3,.25],{kf:2})}const all=f.concat(inn);
  if(fix){link(all.concat(top),shell,.42,4,'sheet');continue}
  const x0=n=='fdoor'?.7:xB-.2,x1=n=='fdoor'?xB+.15:-.75,fr_=all.filter(i=>N0[i][0]>x0),bk=all.filter(i=>N0[i][0]<x1),wk=fr=='perim'?.42:1;
  link(fr_.filter(i=>N0[i][2]*s<.82&&N0[i][1]<.9),shell,.34,3,[30e3,28e3,.25],{g:'dh_'+part,kf:2});link(bk.filter(i=>inn.includes(i)&&N0[i][1]<.86),shell,.45,4,[24e3*wk,21e3*wk,.22],{g:'dl_'+part,kf:2.5});link(f.concat(top),shell,.32,2,[8e3,3e3,.2],{type:3,kf:.5});
  if(fr!='perim'&&fr!='tub')beam(inn[2],inn[4],[3e4,2.4e4,.25],{kf:2,fm:[.03,.05,1]})}
 // -- drivetrain masses
 let fe_=0;
 {const e=[],ep=ENGP[et],sc=bd.ek||1,E_=(x,y,z,m)=>{const p=ep?ep(x,y,z):[x,y,z],k=et=='mid'||et=='rear'||et=='ev';return add('engine',p[0]-(k?0:0),p[1]-(et=='mid'?.05:0),p[2],m*sc,{z:'block',k:k?2:0})};
  for(const x of[1.53,1.26,.99])for(const y of[.30,.74])for(const z of[-.19,.19])e.push(E_(x,y,z,13.5));near(e,1.2,null,{});const gb=[E_(.62,.36,.12,17),E_(.62,.36,-.12,17),E_(.38,.40,0,15)];near(gb.concat(e.slice(8)),.9,(p,q)=>gb.length&&1);
  const eA=e.slice().sort((a,c)=>N[c].x-N[a].x),eF=eA.slice(0,4),eB=eA.slice(-4),fe=et=='front'||et=='trans';fe_=fe;named.eng0=eF[0];
  const rl=ch.filter(i=>/rail|crush|box/.test(N[i].zn)),lk=(A,r,n,z,g)=>{for(const a of A)rl.map(q=>[RL(a,q),q]).filter(q=>q[0]<r).sort((p,q)=>p[0]-q[0]).slice(0,n).forEach(q=>beam(a,q[1],z,{g}))};
  if(tub){link(e.filter((_,i)=>i<4),shell.filter(i=>N0[i][0]<-.6&&N0[i][0]>-1.2),.85,9,[14e4,13e4,.2],{g:'emount',kf:5});link(gb.concat(e.slice(8)),shell.filter(i=>/rail/.test(N[i].zn)&&N0[i][0]<-1),.75,5,[7e4,6e4,.2],{g:'gmount',kf:3})}
  else if(fe){lk(et=='trans'?[...e.slice(0,2),...e.slice(8)].concat(gb.slice(0,2)):[e[4],e[5],e[6],e[7]],.55,4,[15e3,13e3,.3],'emount');et=='trans'?lk(gb,.5,3,[12e3,10e3,.35],'gmount'):link(gb.slice().reverse(),lad?frame.concat(nm('tun0.42','fl0.42L','fl0.42R')):shell,lad?.62:.45,3,[12e3,10e3,.35],{g:'gmount'})}
  else{lk(e,.62,2,[12e3,10e3,.3],'emount');lk(gb,.6,3,[12e3,10e3,.35],'gmount')}
  if(fe)for(const a of eB)for(const z of[0,.38])for(const y of[.24,.56,.9])for(const s of z?LR:[''])beam(a,named['fw'+y+'_'+z+s],[4e4,9e4,1],{type:3,L:et=='trans'?.18:.26,fc:fr=='perim'?4e3:2.2e3,k:1e5});
  // straps under the floor: a gearbox shoved back slides along the tunnel, it can't stand up under the car
  if(et=='front'&&!opt.nogs)for(const a of gb)for(const t of['tun0.02','fl0.02L','fl0.02R'])beam(a,named[t],[5e4,1,9],{type:4,k:2e5,d:600,L:Math.max(RL(a,named[t])+.03,opt.gs||.40)});
  // past that the block is hard against the bulkhead, and the cabin holds it
  if(fe&&!opt.noes)for(const a of eB.concat(gb))for(const z of[0,.38])for(const y of[.24,.56,.9])for(const s of z?LR:[''])beam(a,named['fw'+y+'_'+z+s],[4e4,9e4,1],{type:3,L:opt.eL||.19,fc:opt.ef||1.6e4,k:3e5});
  else for(const a of eF)for(const s of LR)for(const k of['bh0.38'+s,'bhu0.38'+s])beam(a,named[k],[4e4,9e4,1],{type:3,L:.12,fc:9e3,k:2e5});
  const r=[];for(const y of[.34,.70])for(const z of[-.34,0,.34])r.push(add('radiator',1.95,y,z,1.9,{z:'cool'}));near(r,.8);link(r,shell,.42,fr=='perim'?4:3,fr=='perim'?[1.2e4,1e4,.3]:[4e3,3e3,.3],{g:'rmount'});
  if(fe){for(const a of r)for(const c of eF)beam(a,c,[4e4,9e4,1],{type:3,L:Math.hypot(.06,N[a].y-N[c].y,N[a].z-N[c].z),fc:7e3,k:3e5});for(const i of parts.bar)for(const a of eF)beam(i,a,[4e4,9e4,1],{type:3,L:Math.hypot(.10,N[a].y-N[i].y,N[a].z-N[i].z),fc:1.1e4,k:4e5})}
  else for(const i of parts.rbar)for(const a of eB)beam(i,a,[4e4,9e4,1],{type:3,L:Math.hypot(.10,N[a].y-N[i].y,N[a].z-N[i].z),fc:1.1e4,k:4e5});
  if(et=='front'&&bd.rear!='live'){const dfn=[add('diff',RX+.02,.36,.10,14,{z:'block',k:2}),add('diff',RX+.02,.36,-.10,14,{z:'block',k:2}),add('diff',RX+.02,.46,0,8,{z:'block',k:2})];near(dfn,1);link(dfn,shell,.6,5,[4e4,4e4,.3],{g:'dmount'})}
  const bt=add('battery',1.10,.72,.52,17,{z:'cool'});link([bt],shell,.55,6,[8e3,7e3,.3],{g:'batt'});
  if(fr=='skate')parts.tank=parts.pack.slice();else{const tz=tub?.22:.30,tk=[add('tank',tub?-.90:-1.0,.33,tz,22,{z:'cool'}),add('tank',tub?-.90:-1.0,.33,-tz,22,{z:'cool'})];link(tk,lad?frame.concat(shell):shell,.6,8,[2e4,2e4,.3],{g:'tank'})}}
 // -- suspension
 const wheels=[];const S=opt.setup||{},ZS=bd.zs||bd.mass/1522;const st={kf:34e3,kr:35e3,df:2300,dr:2300,arbF:17e3*ZS,arbR:13e3*ZS,...S};
 for(const f of[1,0]){const type=f?'arms':bd.rear||'arms',ax=[];for(const s of[-1,1]){const x=f?FX:RX,q=(f?'F':'R')+(s>0?'R':'L'),o={z:'block',col:1,k:2},mm=f?8.6:8.2;const n=(k,dx,y,z,m=mm,oo=o)=>add(k[0]=='u'?'up'+q:lad&&k[0]=='p'?'frame':'body',x+dx,y,z*s,m,{k:2,...oo,n:k+q});
  const A=n('uA',0,WR,.69),Bn=n('uB',0,WR,.87,mm,{z:'block',col:3,rad:0,k:2}),Lo=n('uL',.008,.195,.735),U=n('uU',f?-.022:-.004,.53,.685),Tn=n('uT',f?-.135:-.135,.27,.70);
  const sb={z:'floor',col:1,k:2};near([A,Bn,Lo,U,Tn],1,null,{ft:3e5,fc:3e5});const arm=(a,c,k=3,z='arm')=>beam(a,c,z,{g:'arm'+q,kf:k});let tie,SP,pk;const ty=.86+(lad?0:warp.lift-warp.dr)*(bd.abs?0:1)-(tub?.12:0);
  SP=n('pSP',f?-.03:-.05,ty,.575,3,sb);const bz=f?[4e4,1.3e4,.4]:[5e4,2.4e4,.35];
  if(type=='arms'){const LF=n('pLF',.15,.215,.37,5,sb),LR_=n('pLR',-.21,.215,.37,5,sb),UF=n('pUF',.11,.565,.47,4,sb),UR=n('pUR',-.13,.555,.47,4,sb),RK=n('pRK',-.15,.285,.36,5,sb);pk=[LF,LR_,UF,UR,RK,SP];
   arm(LF,Lo);arm(LR_,Lo);arm(UF,U);arm(UR,U);tie=beam(RK,Tn,'arm',{g:'tie'+q,ft:26e3,fc:21e3,kf:3})}
  else if(type=='live'){const h=bed?.12:.05,LF=n('pLF',bed?.62:.50,.23+h*.4+(bd.ay||0),.47,5,sb),LR_=n('pLR',bed?-.60:-.46,.26+h*.6+(bd.ay||0),.49,4,sb),UF=n('pUF',.42,.50+h*.4+(bd.ay||0),.44,4,sb);pk=[LF,LR_,UF,SP];
   arm(LF,Lo,3,[7e4,5e4,.08]);beam(LR_,Lo,[4e4,3e4,.10],{g:'arm'+q,k:3e4,d:700});// leaf spring: pushes from the front eye, trails from the shackle
   ax.push({A,Bn,Lo,U,Tn,UF,q})}
  else{const LF=n('pLF',.44,.31,.56,5,sb);pk=[LF,SP];arm(LF,Lo,3);arm(LF,U,3);tie=beam(LF,Tn,'arm',{g:'tie'+q,ft:4e4,fc:3.4e4,kf:3});ax.push({A,Lo,U,LF,Tn,q})}
  const cl_=ch.filter(i=>lad?1:1);link(pk,tub&&!f?cl_.concat(parts.engine.slice(8)):cl_,.66,11,bz);near(pk,.75,null,{ft:5e4,fc:f?2.4e4:4e4});
  if(lad)link([SP],ch,.62,8,[6e4,4e4,.3],{kf:2});
  const sl=RL(Lo,SP),k=f?st.kf:st.kr;const spr=beam(Lo,SP,[f?opt.sft||3e5:9e4,9e4,9],{type:2,k,d:f?st.df:st.dr,L:sl+(f?3950:3800)/k,lo:sl-.085,hi:sl+.085,g:'spr'+q});
  // the wheel cannot pass through the firewall, sill or rails
  const wx=warp.px2(x),wy=WR+warp.dr,wz=.78*s*warp.kz;for(const i of shell.concat(frame)){const p=N[i],d=Math.hypot(p.x-wx,p.y-wy,p.z-wz);if(Math.abs(p.z-wz)<.36&&d>.36&&d<.95&&p.y<(opt.khy||.7)+warp.lift&&!(p.y>.7+warp.lift&&N0[i][0]>1.2))for(const h of[A,Bn]){const e=RL(i,h),r=wy;beam(h,i,[4e4,6e4,1],{type:3,L:p.y>wy+.08?Math.min(r-.001,e-.10):Math.min(r,e-.02),fc:f&&N0[i][0]<.95&&N0[i][0]>.2&&!opt.nowh?(opt.wfc||4.5e4):9e3,k:3e5})}}
  // a front wheel shoved back jams its tire against the hinge pillar and the sill
  if(f)for(const k of['hingeLo','rock0.42','rocku0.42','fw0.24_0.72','fw0.56_0.72'])for(const h of[A,Lo,U]){const c_=named[k+(s>0?'R':'L')];if(c_!=null)beam(h,c_,[9e4,9e4,1],{type:3,L:Math.min(.42,RL(h,c_)*.90),fc:9e4,k:6e5})}
  wheels.push({q,A,B:Bn,U,L:Lo,T:Tn,tie,spr,side:s,front:f,x:wx,z:wz,fix:type!='arms'})}
  if(lad){const e=f?'F':'R',l=named['pSP'+e+'L'],r=named['pSP'+e+'R'];beam(l,r,[1.2e5,1e5,.25],{kf:3});for(const[a,o]of[[l,1],[r,-1]])link([a],ch.filter(i=>N[i].z*o>0),1.35,4,[6e4,4e4,.3],{kf:2})} // the spring towers brace each other across the frame, or they fold inward
  if(type=='live'){const c=[add('axle',RX+.14,.36,.10,13,{z:'block',k:2}),add('axle',RX+.14,.36,-.10,13,{z:'block',k:2}),add('axle',RX-.02,.51,0,11,{z:'block',k:2}),add('axle',RX-.15,.34,0,11,{z:'block',k:2})];near(c,1);
   for(const h of ax){const w=wheels.find(w=>w.q==h.q),s=w.side>0?0:1;for(const p of[h.A,h.Lo,h.U,h.Tn])for(const d of c)if(p!=h.Tn||d!=c[s])beam(p,d,[2.6e5,2.6e5,.12],{kf:3});beam(h.UF,c[2],'arm',{g:'arm'+h.q,kf:3});beam(h.UF,c[s],'arm',{g:'arm'+h.q,kf:3});w.tie=beam(h.Tn,c[s],[2.6e5,2.6e5,.12],{g:'tie'+h.q,kf:3});FM.push([h.A,c[s],.045,.045],[h.UF,c[2],.02,.02])}}
  if(type=='twist'){const[a,c]=ax,X=(p,q,g,k=3)=>beam(p,q,[6e4,5e4,.10],{g,kf:k,fm:[.03,.05]});X(a.Lo,c.Lo,'beam');X(a.U,c.U,'beam',1);X(a.Tn,c.Tn,'beam',3);for(const[p,q]of[[a,c],[c,a]])for(const k of['A','U','Lo','Tn'])beam(p[k],q.LF,[6e4,5e4,.10],{g:'arm'+p.q,kf:k=='Tn'?3:2});FM.splice(-2,2);FM.push([a.LF,a.Lo,.03,.05],[c.LF,c.Lo,.03,.05])}}
 for(const f of['F','R']){const l=[];for(const s of LR)for(const k of['pLF','pLR','pUF','pUR','pRK'])if(named[k+f+s]!=null)l.push(named[k+f+s]);near(l,1.12,(p,q)=>p.z*q.z<0,{ft:4e4,fc:f=='F'?1.6e4:2.6e4})} // subframe cross members
 // -- seat, wheel and the jointed test dummy in the driver's place
 const dz=-.37,sx=opt.seat||0;let dum=null;{const seat=[];for(const[x,y]of[[-.12,.36],[.26,.41],[-.27,.62],[-.36,.92],[-.40,1.24]])for(const z of[-.20,.20])seat.push(add('seat',x+sx,y,dz+z,y>1?1.2:2.4,{z:'seat',col:0}));near(seat,.85,null,{ft:9e3,fc:8e3});link(seat.slice(0,6),shell,.55,5,[16e3,14e3,.4],{g:'seat'});
  const sw=add('body',.40,.86,dz,3,{z:'front',col:0,n:'wheelhub',k:1});const swT=add('body',.35,1.12,dz,.7,{z:'front',col:0,n:'wheeltop',k:1});beam(swT,sw,'cage',{k:2e6,d:300});const rim=[-.17,.17].map(z=>add('body',.375,1.0,dz+z,.6,{z:'front',col:0,k:1}));for(const r of rim)for(const q of[sw,swT])beam(r,q,'cage',{k:1e6,d:200});beam(rim[0],rim[1],'cage',{k:1e6,d:200});link([sw,swT],shell.filter(i=>N0[i][0]>.7),.95,7,fr=='perim'?[16e3,13e3,.6]:[5e3,3.2e3,.6]);const dash=[-.72,-.38,0,.38].map(z=>add('body',.62,.80,z*.95,2,{z:'front',col:0}));link(dash.concat(),shell.filter(i=>N0[i][0]>.38),.7,7,[8e3,6e3,.5]);near(dash.concat(sw),.6,null,{ft:5e3,fc:4e3});
  if(opt.dummy!==0){const D={},n=(k,x,y,z,m,r=0)=>{if(!/^(ha|an|to)/.test(k)){const f=/^(kn|el)/.test(k)?.5:1;x+=sx*f;if(k[0]=='k')y+=sx*.35}const i=D[k]=add('dummy',x,y,dz+z,m,{z:'block',col:r?5:0,rad:r,n:'d_'+k});return i};
   n('pelR',-.09,.49,.09,7,.10);n('pelL',-.09,.49,-.09,7,.10);n('spL',-.13,.60,0,6,.10);n('spM',-.18,.76,0,6,.10);n('spU',-.22,.94,0,6,.10);n('st',-.05,.86,0,2.4,.04);n('shR',-.19,.98,.18,2.6,.07);n('shL',-.19,.98,-.18,2.6,.07);n('nk',-.20,1.06,0,1.4);n('hdB',-.17,1.13,0,1.2);n('hdT',-.14,1.27,0,1.1,.05);n('hdF',-.06,1.19,0,1.1,.03);n('hdR',-.14,1.19,.075,.6,.02);n('hdL',-.14,1.19,-.075,.6,.02);n('jaw',-.075,1.105,0,.6,.025);
   n('elR',-.01,.76,.24,1.9,.045);n('elL',-.01,.76,-.24,1.9,.045);n('haR',.27,.88,.165,.9,.03);n('haL',.27,.88,-.165,.9,.03);n('knR',.33,.60,.11,6.5,.06);n('knL',.33,.60,-.13,6.5,.06);n('anR',.62,.31,.10,3.2,.05);n('anL',.58,.31,-.14,3.2,.05);n('toR',.72,.35,.10,1,.03);n('toL',.71,.35,-.14,1,.03);
   n('sHead',-.135,1.20,0,.9);n('sCh',-.13,.88,0,.7);n('sChR',-.12,.86,.07,.7);n('sChL',-.12,.86,-.07,.7);n('sAb',-.07,.68,.05,1.2);n('sAbL',-.07,.67,-.06,.7);
   const j=(a,c,k,f=3e4,o={})=>beam(D[a],D[c],[f,f,2],{k,d:o.d||90,...o}),stiff=(l,k=3e5)=>{for(let i=0;i<l.length;i++)for(let e=i+1;e<l.length;e++)j(l[i],l[e],k,1e5,{d:140})};
   stiff(['pelR','pelL','spL'],6e5);stiff(['hdB','hdT','hdF','hdR','hdL'],4e5);stiff(['spU','shR','shL','nk'],3e5);
   j('spL','spM',5e5);j('spM','spU',5e5);for(const p of['pelR','pelL'])j(p,'spM',6e4,3e3,{d:500});for(const p of['shR','shL'])j(p,'spM',9e4,4e3,{d:500});j('spL','spU',4e4,2.4e3,{d:500});for(const k of['knR','knL']){j('spU',k,9e3,260,{d:200});j('spM',k,6e3,260,{d:160})}
   for(const p of['spU','spM','shR','shL','nk'])j(p,'st',2.6e4,4e3,{d:260});
   const nkb=j('nk','hdB',3e5);const jw=[j('jaw','hdB',1.4e5),j('jaw','hdF',1.4e5),j('jaw','hdR',1e5),j('jaw','hdL',1e5)];for(const p of['shR','shL','spU'])j(p,'hdB',9e3,900,{d:60});for(const p of['spU','st'])j(p,'hdF',2.5e3,420,{d:35});j('spM','hdT',2.5e3,420,{d:35});
   const lim={};for(const s of['R','L']){j('sh'+s,'el'+s,3e5);j('el'+s,'ha'+s,2.5e5);D['fem'+s]=j('pel'+s,'kn'+s,8e5,1e6);D['tib'+s]=j('kn'+s,'an'+s,8e5,1e6);j('an'+s,'to'+s,2e5);j('kn'+s,'to'+s,6e3,400,{d:40});const o=s=='R'?'L':'R';j('pel'+o,'kn'+s,2.2e4,700,{d:120});j('spL','kn'+s,8e3,450,{d:120});j('pel'+s,'an'+s,2.5e3,220,{d:60});j('spU','el'+s,1.2e3,120,{d:30});j('sh'+s,'ha'+s,1.2e3,120,{d:30});j('kn'+s,'an'+o,1e3,110,{d:30});
    beam(D['ha'+s],sw,[260,260,.9],{k:1.2e4,d:40,eb:.35,g:'grip'});}
   // what the head and trunk can hit
   for(const p of['hdF','hdT','jaw'])beam(D[p],swT,[1,1,1],{type:3,k:9e4,d:120,fc:2.2e3,L:.09});beam(D.st,sw,[1,1,1],{type:3,k:1.5e5,d:300,fc:fr=='perim'?2.2e4:1.0e4,L:.13});
   // cabin surfaces he can touch, each with its own softness, facing him
   const quad=(q,nu,k)=>{const nv=q.length/nu;for(let j=0;j<nv-1;j++)for(let i=0;i<nu-1;i++){const a=q[j*nu+i],b=q[j*nu+i+1],c=q[(j+1)*nu+i],e=q[(j+1)*nu+i+1];for(const t of[[a,b,e],[a,e,c]]){const[p,r,w]=t.map(i=>N[i]),ux=r.x-p.x,uy=r.y-p.y,uz=r.z-p.z,vx=w.x-p.x,vy=w.y-p.y,vz=w.z-p.z,nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const f=nx*(-.1-p.x)+ny*(.85-p.y)+nz*(dz-p.z);itri.push(f>0?[...t,k]:[t[0],t[2],t[1],k])}}};
   const di=parts.fdoorL.filter(i=>N[i].col==1);
   quad(nm('fw0.24_0','fw0.24_0.38L','fw0.24_0.72L','tun0.42','fl0.42L','rock0.42L','tun0.02','fl0.02L','rock0.02L','tun-0.4','fl-0.4L','rock-0.4L'),3,3e5);
   quad(nm('fw0.56_0','fw0.56_0.38L','fw0.56_0.72L','fw0.24_0','fw0.24_0.38L','fw0.24_0.72L'),3,2.5e5);
   quad([dash[2],dash[1],dash[0],...nm('fw0.56_0','fw0.56_0.38L','fw0.56_0.72L')],3,fr=='perim'?4.5e4:1.1e5);quad([dash[2],dash[1],dash[0],...nm('fw0.9_0','fw0.9_0.38L','fw0.9_0.72L')],3,fr=='perim'?4.5e4:1.1e5);
   quad(nm('fw0.9_0','fw0.9_0.38L','fw0.9_0.72L','roof0.15_0','roof0.15_0.3L','roof0.15_0.575L'),3,4e4);quad(nm('roof0.15_0','roof0.15_0.3L','roof0.15_0.575L','roof-0.14_0','roof-0.14_0.3L','roof-0.14_0.575L','roof-0.55_0','roof-0.55_0.3L','roof-0.55_0.575L'),3,5e4);
   quad([seat[0],seat[1],seat[2],seat[3]],2,3.2e4);quad([seat[0],seat[1],seat[4],seat[5],seat[6],seat[7],seat[8],seat[9]],2,3e4);
   quad([di[0],di[1],di[2],di[4],di[5],di[6]],2,9e4);quad([di[5],di[6],...nm('roof-0.14_0.575L','roof0.15_0.575L')],2,7e4);quad([...nm('bpilL','roof-0.14_0.575L','rocku-0.4L','roof-0.55_0.575L')],2,1.5e5);
   // three-point belt with a 4.5 kN load limiter, and an airbag that only exists once it fires
   const bl=(a,c,sl,g,f=4e3)=>beam(a,c,[f,1,9],{type:4,k:9e4,d:900,L:Math.hypot(N[a].x-N[c].x,N[a].y-N[c].y,N[a].z-N[c].z)+sl,g});const bk=named['tun-0.4'];if(bd.harness){// six-point race harness: both shoulders to the cage, no load limiter
    for(const p of['shL','shR','st']){bl(D[p],named.cagebL,.01,'belt',9e3);bl(D[p],named.cagebR,.01,'belt',9e3)}bl(D.spL,bk,.01,'belt',9e3);for(const p of['pelR','pelL'])bl(D[p],named['fl0.02L'],.02,'lap',9e3)}else if(fr!='perim'){bl(D.st,named.bpilL,.02,'belt');bl(D.shL,named.bpilL,.02,'belt');bl(D.st,bk,.02,'belt');bl(D.spL,bk,.03,'belt',5e3)}for(const p of['pelR','pelL']){bl(D[p],named['rock-0.4L'],.015,'lap',9e3);bl(D[p],bk,.015,'lap',9e3)}
   for(const[p,L_]of[['hdF',.36],['hdT',.40],['st',.33],['hdR',.38],['hdL',.38],['shR',.36],['shL',.36],['jaw',.36]]){const h=/^[hj]/.test(p);for(const c of h?rim:[sw])beam(D[p],c,[1,1,1],{type:3,k:h?4.8e3:8e3,d:h?50:80,fc:h?(p=='jaw'?280:340):1000,L:.01,eb:L_+(h?.04:0),g:'bag'})}
   for(const p of['hdF','jaw'])for(const c of rim)beam(D[p],c,[1,1,1],{type:3,k:4e4,d:80,fc:9e2,L:.07});
   // loose masses inside the head and trunk: they slosh on soft mounts and we log the push on each
   const slosh=(k,l,kk)=>{for(const p of l)beam(D[k],D[p],[2e4,2e4,3],{k:kk,d:Math.sqrt(kk*.8)*.35,g:'slosh'})};slosh('sHead',['hdB','hdT','hdF','hdR','hdL'],2.6e4);slosh('sCh',['spU','spM','st','shR','shL'],9e3);slosh('sChR',['spU','spM','st','shR'],5e3);slosh('sChL',['spU','spM','st','shL'],5e3);slosh('sAb',['spL','spM','pelR','st'],6e3);slosh('sAbL',['spL','spM','pelL','st'],4e3);
   D.loads={neck:nkb,femR:D.femR,femL:D.femL,tibR:D.tibR,tibL:D.tibL,jaw0:jw[0],jaw1:jw[1],jaw2:jw[2],jaw3:jw[3]};dum=D}}
 // heavier cars are built from thicker steel
 const zs=bd.zs||bd.mass/1522;for(const q of B){const dy=N[q.a].part=='dummy'||N[q.b].part=='dummy';if(q.type==1){if(!dy&&q.ft<2.5e5){q.ft*=zs;q.fc*=zs}}else if(q.type==2){q.k*=zs;q.d*=zs}}
 {const fx=p=>/^up/.test(p.part)||p.part=='axle'||p.part=='pack',S=N.reduce((a,p)=>a+(p.part=='dummy'||fx(p)?0:p.m),0),F0=N.reduce((a,p)=>a+(fx(p)?p.m:0),0),k=((opt.mass||bd.mass)-F0)/S;for(const p of N)if(p.part!='dummy'&&!fx(p))p.m*=k;
  // springs carry what actually sits on each axle
  const M=N.reduce((a,p)=>a+p.m,0),cx=N.reduce((a,p)=>a+p.m*p.x,0)/M,xf=wheels[0].x,xr=wheels[2].x,ax=bd.rear=='live'?430:0,F=M*9.81*(cx-xr)/(xf-xr)/2-410,R=M*9.81/2-820-F-ax*0;for(const w of wheels){const q=B[w.spr],kk=N[q.a],up=N[q.b],inc=RL(q.a,q.b)/Math.max(.1,up.y-kk.y),pre=w.front?F*PF*(opt.pf||bd.pl?.[0]||1):(R-ax*.5)*PR*(opt.pr||bd.pl?.[1]||1);q.L=RL(q.a,q.b)+pre/q.k}
  build.dbg=[F,R]}
 // sheet metal can't shrink in its own plane: past a few percent a short strip of it refuses, and the panel has to buckle out instead
 if(!bd.brittle){const PN=/^(hood|fender[LR]|trunk|[fr]door[LR]|quarter[LR])$/;for(const q of B)if(q.type==1&&q.L<(opt.lkL||.46)&&N[q.a].part==N[q.b].part&&PN.test(N[q.a].part)&&!(bed&&N[q.a].part=='trunk')){q.lo=opt.lk??.07;q.aux=opt.lkK||120}}
 // windshield frame: each pillar's middle is tied across to the header and the cowl, so it can't bow out sideways
 if(!opt.nows&&!bd.brittle)for(const s of['L','R'])for(const t of['roof0.15_0.3'+s,'fw0.9_0.38'+s,'fw0.9_0','roof0.15_0'])if(named['apil1'+s]!=null&&named[t]!=null)beam(named['apil1'+s],named[t],[(opt.wf||4e4)*1.1,opt.wf||4e4,.3],{kf:3,lo:opt.wl||.02,hi:12000});
 // the back doors, latched, keep the rear of the cabin square
 if(!opt.nodg&&!bd.brittle)for(const s of['L','R'])for(const[a,c]of[['cpil','rock-0.4'],['cpil','rocku-0.4'],['bpil','rock-0.82'],['bpil','rocku-0.82'],...(two?[['bpil','rock0.42'],['bpil','rocku0.42'],['apil0','rock-0.4']]:[])])if(named[a+s]!=null&&named[c+s]!=null)beam(named[a+s],named[c+s],[(opt.dg||4e4)*1.1*kc,(opt.dg||4e4)*kc,.3],{kf:3});
 // the bulkhead's middle is braced to the pillars and the tunnel, so an engine shoved back stops there
 if(fe_&&(lad||opt.fball)&&!opt.nofb)for(const y of['0.56','0.9'])for(const z of['_0','_0.38R','_0.38L']){const f=opt.fb||1.2e5,a=named['fw'+y+z];for(const t of['tun0.02','fl0.02R','fl0.02L','apil0R','apil0L','hingeLoR','hingeLoL','rocku0.02R','rocku0.02L'])if(!(z.endsWith('R')&&t.endsWith('L')||z.endsWith('L')&&t.endsWith('R')))beam(a,named[t],[f*1.1,f,.3],{kf:opt.fk||6,lo:opt.fl||.03,hi:16000})}
 // the driver's cell: its long members give a little, then harden fast, so the nose has to do the crushing
 if(!opt.nocell){const C=opt.cl??.012,K=opt.clK??16000,ok=p=>p.part=='body'||p.part=='frame'||p.part=='pack';B.forEach(q=>{if(q.type!=1||q.g||q.fc<(opt.clF??2.4e4)||q.hi<0)return;const a=N0[q.a],c=N0[q.b];if(!ok(N[q.a])||!ok(N[q.b])||(Math.abs(a[2]-c[2])>.5*q.L&&!(Math.min(a[0],c[0])>.7&&Math.max(a[0],c[0])<.95&&!opt.nofw)))return;
  const x1=Math.max(a[0],c[0]),x0=Math.min(a[0],c[0]);if(x1>.95||x0<(bed&&N[q.a].part=='frame'&&N[q.b].part=='frame'?opt.clF2??-2.7:opt.clB??-1.3))return;q.lo=x1>.6?C*2.5:C;q.hi=K})}
// -- stable stiffness: as stiff as the time step allows for the masses at each end
 const dt=opt.dt||1/3000,cnt=N.map(()=>0);for(const q of B)if(q.type==1&&!q.k){cnt[q.a]+=q.kf;cnt[q.b]+=q.kf}
 for(const q of B){const a=N[q.a],c=N[q.b],m=Math.min(a.m,c.m);if(!q.k){const lim=.6/(dt*dt)*Math.min(a.m/cnt[q.a],c.m/cnt[q.b])*q.kf;q.k=Math.min(lim,q.kf>3&&q.ft>5e4?1e9:Math.max(q.ft,q.fc)/.002/Math.max(q.L,.1));if(q.type==3)q.k=Math.min(q.k*.4,2e5)}if(!q.d)q.d=Math.min((q.ft>3.3e4?.3:.11)*Math.sqrt(q.k*m),.10*m/dt/8)}
 {const Sk=N.map(()=>0),Sd=N.map(()=>0);for(const q of B){if(q.type==2)continue;const f=q.type==3?.5:1;for(const i of[q.a,q.b]){Sk[i]+=q.k*f*dt*dt/N[i].m;Sd[i]+=q.d*f*dt/N[i].m}}for(const q of B)if(q.type!=2){q.k*=Math.min(1,.8/Sk[q.a],.8/Sk[q.b]);q.d*=Math.min(1,.16/Sd[q.a],.16/Sd[q.b])}}
 // outward facing collision triangles
 const tri=[];for(const[a,c,d]of T){const p=N[a],q=N[c],r=N[d],ux=q.x-p.x,uy=q.y-p.y,uz=q.z-p.z,vx=r.x-p.x,vy=r.y-p.y,vz=r.z-p.z,nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,mx=(p.x+q.x+r.x)/3,my=(p.y+q.y+r.y)/3-.62,mz=(p.z+q.z+r.z)/3;if(Math.hypot(nx,ny,nz)<1e-5)continue;const X=Math.abs(mx)>1.5?(mx-Math.sign(mx)*1.4):0;nx*X+ny*my+nz*mz>0?tri.push(a,c,d):tri.push(a,d,c)}
 for(let i=0;i<tri.length;i+=3)for(const[a,c]of[[0,1],[1,2],[2,0]]){const p=tri[i+a],q=tri[i+c];E.add(Math.min(p,q)*4096+Math.max(p,q))}
 // the hood rests on the engine when it's pushed down, so a hard hit throws it up over the block instead of down through it
 if(et=='front'||et=='trans'){const e=[2,3,6,7,10,11].map(i=>parts.engine[i]);for(const h of parts.hood)if(Math.abs(N[h].z)<.62)for(const q of e)beam(h,q,[3e3,opt.he||7e3,.3],{type:3,L:opt.hL||.34,k:3e5,d:300})}
 for(const s of LR)for(const e of['u','l'])for(let i=0;i<4;i++)E.add(named['rail'+'abcd'[i]+e+s]*4096+named['rail'+'bcde'[i]+e+s]);{const e=parts.engine;for(let i=0;i<12;i++)for(let j=i+1;j<12;j++)E.add(e[i]*4096+e[j])}for(const w of wheels)E.add(w.A*4096+w.B);
 // neighbours used to work out how each bit of panel has turned
 const nb=N.map((p,i)=>{const same=parts[p.part].filter(j=>j!=i);return same.map(j=>[Math.hypot(N[j].x-p.x,N[j].y-p.y,N[j].z-p.z),j]).sort((a,c)=>a[0]-c[0]).slice(0,9).map(e=>e[1])});
 const M=N.reduce((a,p)=>a+p.m,0),cg=['x','y','z'].map(k=>N.reduce((a,p)=>a+p.m*p[k],0)/M);
 return{N,B,N0,AB,warp,P,sp:bd,frame:FM,body:key,r:WR+warp.dr,wb:wheels[0].x-wheels[2].x,front:Math.max(...N.map(p=>p.x)),back:Math.min(...N.map(p=>p.x)),half:Math.max(...N.map(p=>Math.abs(p.z))),tri,itri,edges:[...E].map(e=>[e>>12,e&4095]),parts,named,grp,wheels,patchNodes,dum,M,cg,nb,st,dz}}
self.CAR={Z,BODY,ENGP,P,mkP,sym,build,nose,tail,W,topY,sec,ws,rg,win,G,FX,RX,WR,ARCH,cs,L,L3,cl,ss,roof,beltY,beltZ,winTop,aF,cR,hoodZ,hoodX,prof,xR,xF,ySh,lidZ,arcY};
})(typeof self=='undefined'?globalThis:self);
