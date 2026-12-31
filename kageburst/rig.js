// Character assets, skeleton maths, clip playback, foot/hand IK and hair/cloth springs. No engine objects per bone: flat arrays only.
import * as T from './three.module.js';
export const BN=['hips','spine','chest','upperChest','neck','head','leftShoulder','leftUpperArm','leftLowerArm','leftHand','rightShoulder','rightUpperArm','rightLowerArm','rightHand','leftUpperLeg','leftLowerLeg','leftFoot','leftToes','rightUpperLeg','rightLowerLeg','rightFoot','rightToes'];
export const B=Object.fromEntries(BN.map((n,i)=>[n,i]));
export const NB=22,PS=NB*4+3; // pose = 22 quaternions + hips offset (in hip heights)
const b64=s=>{if(typeof Buffer!=='undefined'){const b=Buffer.from(s,'base64');return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}const r=atob(s),a=new Uint8Array(r.length);for(let i=0;i<r.length;i++)a[i]=r.charCodeAt(i);return a.buffer};

// ---- quaternion helpers on arrays
export function qmul(o,oi,a,ai,b,bi){const ax=a[ai],ay=a[ai+1],az=a[ai+2],aw=a[ai+3],bx=b[bi],by=b[bi+1],bz=b[bi+2],bw=b[bi+3];o[oi]=ax*bw+aw*bx+ay*bz-az*by;o[oi+1]=ay*bw+aw*by+az*bx-ax*bz;o[oi+2]=az*bw+aw*bz+ax*by-ay*bx;o[oi+3]=aw*bw-ax*bx-ay*by-az*bz}
export function qrot(o,oi,q,qi,x,y,z){const qx=q[qi],qy=q[qi+1],qz=q[qi+2],qw=q[qi+3];const tx=2*(qy*z-qz*y),ty=2*(qz*x-qx*z),tz=2*(qx*y-qy*x);o[oi]=x+qw*tx+qy*tz-qz*ty;o[oi+1]=y+qw*ty+qz*tx-qx*tz;o[oi+2]=z+qw*tz+qx*ty-qy*tx}
export function qeul(x,y,z,o=[0,0,0,1]){const c1=Math.cos(x/2),c2=Math.cos(y/2),c3=Math.cos(z/2),s1=Math.sin(x/2),s2=Math.sin(y/2),s3=Math.sin(z/2);// YXZ
 o[0]=s1*c2*c3+c1*s2*s3;o[1]=c1*s2*c3-s1*c2*s3;o[2]=c1*c2*s3-s1*s2*c3;o[3]=c1*c2*c3+s1*s2*s3;return o}
function qfrom(o,ax,ay,az,bx,by,bz){// shortest arc, unit inputs
 let w=1+ax*bx+ay*by+az*bz;if(w<1e-5){o[0]=Math.abs(ax)>.9?0:1;o[1]=Math.abs(ax)>.9?1:0;o[2]=0;o[3]=0;return o}let x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx;const l=1/Math.hypot(x,y,z,w);o[0]=x*l;o[1]=y*l;o[2]=z*l;o[3]=w*l;return o}

// ---- clips
export class Clips{constructor(j){this.c={};const buf=b64(j.bin);for(const[k,c]of Object.entries(j.clips))this.c[k]={name:k,n:c.n,d:c.d,s:c.s,q:new Int16Array(buf,c.q,c.n*NB*4),h:new Float32Array(buf.slice(c.h,c.h+c.n*12))}}
 get(n){const c=this.c[n];if(!c)throw Error('no clip '+n);return c}
 sample(n,t,o,loop){const c=typeof n==='string'?this.get(n):n;if(loop){t=((t%c.d)+c.d)%c.d}else t=Math.max(0,Math.min(c.d,t));const f=t/c.d*(c.n-1),i=Math.min(c.n-1,f|0),j=Math.min(c.n-1,i+1),u=f-i,v=1-u,q=c.q;
  for(let b=0;b<NB;b++){const a=(i*NB+b)*4,d=(j*NB+b)*4,k=b*4;const s=q[a]*q[d]+q[a+1]*q[d+1]+q[a+2]*q[d+2]+q[a+3]*q[d+3]<0?-u:u;let x=q[a]*v+q[d]*s,y=q[a+1]*v+q[d+1]*s,z=q[a+2]*v+q[d+2]*s,w=q[a+3]*v+q[d+3]*s;const l=1/Math.hypot(x,y,z,w);o[k]=x*l;o[k+1]=y*l;o[k+2]=z*l;o[k+3]=w*l}
  for(let k=0;k<3;k++)o[NB*4+k]=c.h[i*3+k]*v+c.h[j*3+k]*u;return o}}
export const pose=()=>{const p=new Float32Array(PS);for(let i=0;i<NB;i++)p[i*4+3]=1;p[NB*4+1]=1;return p};
export function blend(o,a,b,w,mask){for(let i=0;i<NB;i++){const u=mask?w*mask[i]:w;if(u<=0){if(o!==a)for(let k=i*4;k<i*4+4;k++)o[k]=a[k];continue}const k=i*4,v=1-u,s=a[k]*b[k]+a[k+1]*b[k+1]+a[k+2]*b[k+2]+a[k+3]*b[k+3]<0?-u:u;const x=a[k]*v+b[k]*s,y=a[k+1]*v+b[k+1]*s,z=a[k+2]*v+b[k+2]*s,q=a[k+3]*v+b[k+3]*s,l=1/(Math.hypot(x,y,z,q)||1);o[k]=x*l;o[k+1]=y*l;o[k+2]=z*l;o[k+3]=q*l}
 const u=mask?w*mask[0]:w;for(let k=NB*4;k<PS;k++)o[k]=a[k]*(1-u)+b[k]*u;return o}
export function mirror(o,a){// swap left/right
 for(let i=0;i<NB;i++){const n=BN[i];const j=n.startsWith('left')?B['right'+n.slice(4)]:n.startsWith('right')?B['left'+n.slice(5)]:i;const k=i*4,m=j*4;TMP[k]=a[m];TMP[k+1]=-a[m+1];TMP[k+2]=-a[m+2];TMP[k+3]=a[m+3]}TMP[NB*4]=-a[NB*4];TMP[NB*4+1]=a[NB*4+1];TMP[NB*4+2]=a[NB*4+2];o.set(TMP);return o}
const TMP=new Float32Array(PS);
export function rotBone(p,b,x,y,z){qeul(x,y,z,Q0);const k=b*4;qmul(p,k,p,k,Q0,0)}
export function rotBonePre(p,b,x,y,z){qeul(x,y,z,Q0);const k=b*4;qmul(p,k,Q0,0,p,k)}
const Q0=[0,0,0,1],Q1=[0,0,0,1],V0=[0,0,0],V1=[0,0,0];

// ---- shared per-model data
export class CharAsset{constructor(j){this.j=j;const buf=b64(j.bin);this.bones=j.bones;this.nb=j.bones.length;this.par=Int16Array.from(j.bones,b=>b.p);this.off=new Float32Array(this.nb*3);this.rest=new Float32Array(this.nb*3);
 j.bones.forEach((b,i)=>{for(let k=0;k<3;k++){this.rest[i*3+k]=b.w[k];this.off[i*3+k]=b.w[k]-(b.p>=0?j.bones[b.p].w[k]:0)}});
 this.map=new Int16Array(this.nb).fill(-1);BN.forEach((n,i)=>{if(j.H[n]!=null)this.map[j.H[n]]=i});this.hb=BN.map(n=>j.H[n]);this.hipY=j.bones[j.H.hips].w[1];
 this.fing=[];for(const s of['left','right'])for(const f of['Thumb','Index','Middle','Ring','Little'])for(const[p,seg]of['Proximal','Intermediate','Distal'].entries()){const b=j.H[s+f+seg];if(b!=null)this.fing.push({b,s:s=='left'?0:1,thumb:f=='Thumb',f,p})}
 this.eyes=[j.H.leftEye,j.H.rightEye];
 const g=(o)=>{const G=new T.BufferGeometry();const at=(K,C,n,norm)=>new T.BufferAttribute(new C(buf,o[K][0],o[K][1]),n,norm);G.setAttribute('position',at('P',Uint16Array,3,true));G.setAttribute('nrm',at('N',Int8Array,4,false));G.setAttribute('uv',at('U',Uint16Array,2,true));G.setAttribute('ji',at('J',Uint8Array,4,false));G.setAttribute('wi',at('W',Uint8Array,4,true));const I=o.big?Uint32Array:Uint16Array;G.setIndex(new T.BufferAttribute(new I(buf,o.I[0],o.I[1]),1));G.userData={mn:new T.Vector3(...o.mn),sz:new T.Vector3(o.mx[0]-o.mn[0],o.mx[1]-o.mn[1],o.mx[2]-o.mn[2])};G.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),50);return G};
 const m=j.parts.main,f=j.parts.face;this.main=g(m);this.low=this.main.clone();this.low.userData=this.main.userData;this.low.boundingSphere=this.main.boundingSphere;this.low.setIndex(new T.BufferAttribute(new Uint16Array(buf,m.L[0],m.L[1]),1));
 this.face=g(f);this.faceT=new T.BufferGeometry();for(const k in this.face.attributes)this.faceT.setAttribute(k,this.face.attributes[k]);this.faceT.userData=this.face.userData;this.faceT.boundingSphere=this.face.boundingSphere;this.faceT.setIndex(new T.BufferAttribute(new Uint16Array(buf,f.T[0],f.T[1]),1));
 // morphs packed into one small float texture: row per expression, xyz per vertex
 this.exp=Object.keys(f.M);const W=1024,rows=Math.ceil(f.n/W),d=new Float32Array(W*rows*this.exp.length*4);this.exp.forEach((k,e)=>{const[o,l,mx]=f.M[k];const a=new Int8Array(buf,o,l);for(let i=0;i<f.n;i++){const q=((e*rows)*W+i)*4;for(let c=0;c<3;c++)d[q+c]=a[i*4+c]/127*mx}});
 this.mtex=new T.DataTexture(d,W,rows*this.exp.length,T.RGBAFormat,T.FloatType);this.mtex.needsUpdate=true;this.mrows=rows;
 // spring chains
 const ch=Array.from({length:this.nb},()=>[]);j.bones.forEach((b,i)=>b.p>=0&&ch[b.p].push(i));this.joints=[];const seen=new Set();
 for(const s of j.spr){const go=(b,d)=>{if(seen.has(b))return;seen.add(b);const c=ch[b][0];let tx,ty,tz;if(c!=null){tx=this.off[c*3];ty=this.off[c*3+1];tz=this.off[c*3+2]}else{const l=.07,o=this.off,L=Math.hypot(o[b*3],o[b*3+1],o[b*3+2])||1;tx=o[b*3]/L*l;ty=o[b*3+1]/L*l;tz=o[b*3+2]/L*l}const L=Math.hypot(tx,ty,tz)||.01;this.joints.push({b,k:s.k,d,x:tx/L,y:ty/L,z:tz/L,l:L});for(const c of ch[b])go(c,d+1)};go(s.b,0)}
 this.joints.sort((a,b)=>a.b-b.b)}}

export class Rig{constructor(A){this.A=A;const n=A.nb;this.lq=new Float32Array(n*4);this.wq=new Float32Array(n*4);this.wp=new Float32Array(n*3);for(let i=0;i<n;i++)this.lq[i*4+3]=1;this.mat=new Float32Array(n*12);this.tex=new T.DataTexture(this.mat,3,n,T.RGBAFormat,T.FloatType);this.tex.magFilter=this.tex.minFilter=T.NearestFilter;this.tex.needsUpdate=true;this.scale=1;this.bs=new Float32Array(n).fill(1);
  this.sp=A.joints.map(()=>({x:0,y:0,z:0,px:0,py:0,pz:0}));this.fresh=true;this.grip=[.5,.5];this.eye=[0,0];this.root={x:0,y:0,z:0,q:[0,0,0,1]};this.legLen=[0,0];this.wind=[0,0,0]}
 // pose -> world. root q rotates about the hips' standing point; px,py,pz = feet position
 solve(p,dt,ik){const A=this.A,{lq,wq,wp}=this,s=this.scale,r=this.root;for(let i=0;i<NB;i++){const b=A.hb[i];if(b==null)continue;const k=b*4,m=i*4;lq[k]=p[m];lq[k+1]=p[m+1];lq[k+2]=p[m+2];lq[k+3]=p[m+3]}
  if(A.hb[B.upperChest]==null){/* chest carries both */}
  for(const f of A.fing){const g=this.grip[f.s],sg=f.s?-1:1;if(f.thumb)qeul(0,sg*-(f.p?.6:.3)*g,sg*(f.p?-.5:-.2)*g*0,Q0);else qeul(0,0,sg*-(f.p==0?1.35:f.p==1?1.75:1.1)*g,Q0);lq.set(Q0,f.b*4)}
  for(const e of A.eyes)if(e!=null){qeul(this.eye[0],this.eye[1],0,Q0);lq.set(Q0,e*4)}
  const h=A.hipY*s,H=NB*4;this.hx=p[H]*h;this.hy=p[H+1]*h;this.hz=p[H+2]*h;
  this.fk(0,A.nb);if(ik)this.ik(ik);if(dt>0||this.fresh)this.springs(Math.min(dt||.016,.034));else this.holdSprings();this.write()}
 fk(){const A=this.A,{lq,wq,wp}=this,par=A.par,off=A.off,s=this.scale,r=this.root;for(let b=0;b<A.nb;b++){const p=par[b],k=b*4,m=b*3;if(p<0){qmul(wq,k,r.q,0,lq,k);qrot(wp,m,r.q,0,this.hx,this.hy-(r.pivot||0),this.hz);wp[m]+=r.x;wp[m+1]+=r.y+(r.pivot||0);wp[m+2]+=r.z}else{const z=s*this.bs[p];qmul(wq,k,wq,p*4,lq,k);qrot(wp,m,wq,p*4,off[m]*z,off[m+1]*z,off[m+2]*z);wp[m]+=wp[p*3];wp[m+1]+=wp[p*3+1];wp[m+2]+=wp[p*3+2]}}}
 // recompute a subtree after changing world rotation of one bone
 sub(b){const A=this.A,{lq,wq,wp}=this,s=this.scale;for(let c=b+1;c<A.nb;c++){let p=A.par[c],in_=false;for(let q=p;q>=0;q=A.par[q])if(q===b){in_=true;break}if(!in_)continue;const z=s*this.bs[p];qmul(wq,c*4,wq,p*4,lq,c*4);qrot(wp,c*3,wq,p*4,A.off[c*3]*z,A.off[c*3+1]*z,A.off[c*3+2]*z);wp[c*3]+=wp[p*3];wp[c*3+1]+=wp[p*3+1];wp[c*3+2]+=wp[p*3+2]}}
 aim(b,c,tx,ty,tz){// rotate bone b so child c points at target
  const{wq,wp}=this;let ax=wp[c*3]-wp[b*3],ay=wp[c*3+1]-wp[b*3+1],az=wp[c*3+2]-wp[b*3+2],bx=tx-wp[b*3],by=ty-wp[b*3+1],bz=tz-wp[b*3+2];const la=1/(Math.hypot(ax,ay,az)||1),lb=1/(Math.hypot(bx,by,bz)||1);qfrom(Q0,ax*la,ay*la,az*la,bx*lb,by*lb,bz*lb);qmul(wq,b*4,Q0,0,wq,b*4)}
 two(a,b,c,tx,ty,tz,px,py,pz,keep){// two-bone IK, pole direction p; keeps end rotation
  const{wq,wp}=this;const d=(i,j)=>Math.hypot(wp[i*3]-wp[j*3],wp[i*3+1]-wp[j*3+1],wp[i*3+2]-wp[j*3+2]);const l1=d(a,b),l2=d(b,c);let dx=tx-wp[a*3],dy=ty-wp[a*3+1],dz=tz-wp[a*3+2],L=Math.hypot(dx,dy,dz)||1e-4;const m=(l1+l2)*.9995;if(L>m){const k=m/L;dx*=k;dy*=k;dz*=k;tx=wp[a*3]+dx;ty=wp[a*3+1]+dy;tz=wp[a*3+2]+dz;L=m}const ux=dx/L,uy=dy/L,uz=dz/L;const x=(l1*l1-l2*l2+L*L)/(2*L),h=Math.sqrt(Math.max(0,l1*l1-x*x));let dt=px*ux+py*uy+pz*uz;px-=dt*ux;py-=dt*uy;pz-=dt*uz;const pl=Math.hypot(px,py,pz)||1;const kx=wp[a*3]+ux*x+px/pl*h,ky=wp[a*3+1]+uy*x+py/pl*h,kz=wp[a*3+2]+uz*x+pz/pl*h;const ew=[wq[c*4],wq[c*4+1],wq[c*4+2],wq[c*4+3]];
  this.aim(a,b,kx,ky,kz);this.sub(a);this.aim(b,c,tx,ty,tz);this.sub(b);if(keep){wq.set(ew,c*4);this.sub(c)}}
 ik(k){const A=this.A,h=A.hb;for(const g of k){const L=g.l;const[a,b,c]=g.leg?(L?[14,15,16]:[18,19,20]):(L?[7,8,9]:[11,12,13]);const ia=h[a],ib=h[b],ic=h[c],{wp}=this;const w=g.w??1;if(w<=0)continue;const tx=wp[ic*3]+(g.x-wp[ic*3])*w,ty=wp[ic*3+1]+(g.y-wp[ic*3+1])*w,tz=wp[ic*3+2]+(g.z-wp[ic*3+2])*w;let px=g.px,py=g.py,pz=g.pz;if(px==null){px=wp[ib*3]-(wp[ia*3]+wp[ic*3])/2;py=wp[ib*3+1]-(wp[ia*3+1]+wp[ic*3+1])/2;pz=wp[ib*3+2]-(wp[ia*3+2]+wp[ic*3+2])/2;if(px*px+py*py+pz*pz<4e-4){qrot(V0,0,this.root.q,0,0,0,g.leg?1:-1);px+=V0[0]*.1;py+=V0[1]*.1;pz+=V0[2]*.1}}this.two(ia,ib,ic,tx,ty,tz,px,py,pz,g.keep!==false)}}
 springs(dt){const A=this.A,{wq,wp,lq}=this,s=this.scale;const f=dt*60;const hd=A.hb[B.head]*3,hr=.095*s,hx=wp[hd],hy=wp[hd+1]+.075*s,hz=wp[hd+2]+.005;const ch=A.hb[B.upperChest]??A.hb[B.chest],cx=wp[ch*3],cy=wp[ch*3+1]+.03*s,cz=wp[ch*3+2];
  // teleport guard
  const ox=this.ox??wp[0],oy=this.oy??wp[1],oz=this.oz??wp[2];const mv=Math.hypot(wp[0]-ox,wp[1]-oy,wp[2]-oz);this.ox=wp[0];this.oy=wp[1];this.oz=wp[2];const jump=mv>2.2;const kx=wp[0]-ox,ky=wp[1]-oy,kz=wp[2]-oz;const carry=mv>.12?1-.12/mv:0;// fast travel drags the hair only so far
  for(let i=0;i<A.joints.length;i++){const J=A.joints[i],o=this.sp[i],b=J.b,p=A.par[b],m=b*3;const z=s*this.bs[p];qrot(wp,m,wq,p*4,A.off[m]*z,A.off[m+1]*z,A.off[m+2]*z);wp[m]+=wp[p*3];wp[m+1]+=wp[p*3+1];wp[m+2]+=wp[p*3+2];const L=J.l*s;
   qrot(V0,0,wq,p*4,J.x,J.y,J.z);const rx=wp[m]+V0[0]*L,ry=wp[m+1]+V0[1]*L,rz=wp[m+2]+V0[2]*L;
   if(this.fresh||jump){o.x=o.px=rx;o.y=o.py=ry;o.z=o.pz=rz}else if(carry){const a=carry;o.x+=kx*a;o.y+=ky*a;o.z+=kz*a;o.px+=kx*a;o.py+=ky*a;o.pz+=kz*a}
   const bust=J.k=='bust',sk=J.k=='skirt';const st=bust?.32:sk?.13:Math.max(.035,.15-.03*J.d),dr=bust?.6:sk?.86:.9,g=bust?0:.0022;const D=Math.pow(dr,f);
   let nx=o.x+(o.x-o.px)*D+(rx-o.x)*(1-Math.pow(1-st,f))+this.wind[0]*dt*dt,ny=o.y+(o.y-o.py)*D+(ry-o.y)*(1-Math.pow(1-st,f))-g*f*s+this.wind[1]*dt*dt,nz=o.z+(o.z-o.pz)*D+(rz-o.z)*(1-Math.pow(1-st,f))+this.wind[2]*dt*dt;
   if(J.k=='hair'){let ex=nx-hx,ey=ny-hy,ez=nz-hz,e=Math.hypot(ex,ey,ez);if(e<hr&&e>1e-4){nx=hx+ex/e*hr;ny=hy+ey/e*hr;nz=hz+ez/e*hr}ex=nx-cx;ey=ny-cy;ez=nz-cz;e=Math.hypot(ex,ey,ez);const r=.115*s;if(e<r&&e>1e-4){nx=cx+ex/e*r;ny=cy+ey/e*r;nz=cz+ez/e*r}}
   else if(sk){for(const l of[B.leftUpperLeg,B.rightUpperLeg]){const a=A.hb[l]*3,c=A.hb[l+1]*3;const vx=wp[c]-wp[a],vy=wp[c+1]-wp[a+1],vz=wp[c+2]-wp[a+2],q=Math.max(0,Math.min(1,((nx-wp[a])*vx+(ny-wp[a+1])*vy+(nz-wp[a+2])*vz)/(vx*vx+vy*vy+vz*vz)));const ex=nx-wp[a]-vx*q,ey=ny-wp[a+1]-vy*q,ez=nz-wp[a+2]-vz*q,e=Math.hypot(ex,ey,ez),r=.088*s;if(e<r&&e>1e-4){const k=(r-e)/e;nx+=ex*k;ny+=ey*k;nz+=ez*k}}}
   let dx=nx-wp[m],dy=ny-wp[m+1],dz=nz-wp[m+2],d=Math.hypot(dx,dy,dz)||1e-4;const lim=bust?.96:sk?.35:.05;const c=(dx*V0[0]+dy*V0[1]+dz*V0[2])/d;if(c<lim){// keep inside a cone round the rest direction
    let sx=dx/d-V0[0]*c,sy=dy/d-V0[1]*c,sz=dz/d-V0[2]*c;const sl=Math.hypot(sx,sy,sz)||1,sn=Math.sqrt(1-lim*lim);dx=V0[0]*lim+sx/sl*sn;dy=V0[1]*lim+sy/sl*sn;dz=V0[2]*lim+sz/sl*sn;d=1}
   dx/=d;dy/=d;dz/=d;o.px=o.x;o.py=o.y;o.pz=o.z;o.x=wp[m]+dx*L;o.y=wp[m+1]+dy*L;o.z=wp[m+2]+dz*L;qfrom(Q0,V0[0],V0[1],V0[2],dx,dy,dz);qmul(wq,b*4,Q0,0,wq,p*4)}
  this.fresh=false}
 holdSprings(){const A=this.A,{wq,wp}=this,s=this.scale;for(let i=0;i<A.joints.length;i++){const J=A.joints[i],o=this.sp[i],b=J.b,p=A.par[b],m=b*3;const z=s*this.bs[p];qrot(wp,m,wq,p*4,A.off[m]*z,A.off[m+1]*z,A.off[m+2]*z);wp[m]+=wp[p*3];wp[m+1]+=wp[p*3+1];wp[m+2]+=wp[p*3+2];qrot(V0,0,wq,p*4,J.x,J.y,J.z);let dx=o.x-wp[m],dy=o.y-wp[m+1],dz=o.z-wp[m+2],d=Math.hypot(dx,dy,dz)||1;qfrom(Q0,V0[0],V0[1],V0[2],dx/d,dy/d,dz/d);qmul(wq,b*4,Q0,0,wq,p*4)}}
 write(){const A=this.A,{wq,wp,mat}=this,R=A.rest;for(let b=0;b<A.nb;b++){const k=b*4,m=b*3,o=b*12,s=this.scale*this.bs[b];const x=wq[k],y=wq[k+1],z=wq[k+2],w=wq[k+3];const a=(1-2*(y*y+z*z))*s,c=2*(x*y-w*z)*s,d=2*(x*z+w*y)*s,e=2*(x*y+w*z)*s,f=(1-2*(x*x+z*z))*s,g=2*(y*z-w*x)*s,h=2*(x*z-w*y)*s,i=2*(y*z+w*x)*s,j=(1-2*(x*x+y*y))*s;const rx=R[m],ry=R[m+1],rz=R[m+2];mat[o]=a;mat[o+1]=c;mat[o+2]=d;mat[o+3]=wp[m]-(a*rx+c*ry+d*rz);mat[o+4]=e;mat[o+5]=f;mat[o+6]=g;mat[o+7]=wp[m+1]-(e*rx+f*ry+g*rz);mat[o+8]=h;mat[o+9]=i;mat[o+10]=j;mat[o+11]=wp[m+2]-(h*rx+i*ry+j*rz)}this.tex.needsUpdate=true}
 pos(n,o={}){const b=typeof n==='number'?this.A.hb[n]:this.A.hb[B[n]];o.x=this.wp[b*3];o.y=this.wp[b*3+1];o.z=this.wp[b*3+2];return o}
 local(n,x,y,z,o={}){const b=this.A.hb[B[n]],s=this.scale;qrot(V1,0,this.wq,b*4,x*s,y*s,z*s);o.x=this.wp[b*3]+V1[0];o.y=this.wp[b*3+1]+V1[1];o.z=this.wp[b*3+2]+V1[2];return o}
}
