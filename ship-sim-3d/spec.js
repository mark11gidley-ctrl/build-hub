// Turns a ship's plan into a solid: how wide she is at every height, which rooms she is cut into, how thick her plates are.
// Everything downstream (physics, the picture, shells) asks this one description. Axes: x forward from amidships, y up from the keel, z to starboard.
import*as H from'./hull.js';import{FLEET,C,MAT,K}from'./plans.js';import{yardPlan}from'./design3.js';
const cl=(v,a=0,b=1)=>v<a?a:v>b?b:v,PI=Math.PI;
// ef, ea: how much of her length the bow and stern take to narrow. bil: height of the turn of the bilge as a share of the beam. fl: flat of bottom.
// hw: half width of each deckhouse in the plan's order, [half width, centre] when it stands to one side. kn: top speed in knots
const FORM={
 liner:{ef:.30,ea:.29,bil:.11,fl:.80,hw:[99,99,8.8,8.8,8.8,8.8,6.4],kn:25,sty:0,win:[3,25,3,3,3,3,16],gm:1.0},
 ore:{ef:.13,ea:.17,bil:.10,fl:.84,hw:[10.6,9.6,8.4,6.8],kn:14,sty:1,win:[4,4,4,16]},
 destroyer:{ef:.46,ea:.36,bil:.30,fl:.30,hw:[3.7,3.3,2.5,2.8,2.5,2.2,2,2],kn:36,sty:1,win:[2,2,16,1,1,1,1,1],gm:.8},
 battle:{ef:.42,ea:.36,bil:.13,fl:.72,hw:[9.4,5.2,4.4,4.2,2.6,3.6,2.8,4.6,4.6],kn:23,sty:0,win:[2,2,2,16,1,2,1,1,1],gm:2.2},
 schooner:{ef:.20,ea:.30,bil:.36,fl:.22,hw:[],kn:9,sty:2,win:[]},
 sub:{round:1,hw:[[1.05,0]],kn:28,sty:3,win:[1],gm:.35},
 uboat:{round:1,hw:[[1.25,0]],kn:17,sty:3,win:[1],gm:.4},
 tug:{ef:.36,ea:.30,bil:.36,fl:.25,hw:[3.2,2.5],kn:12,sty:1,win:[2,16],gm:.95},
 tanker:{ef:.11,ea:.17,bil:.07,fl:.88,hw:[17,15.5,14,12.5],kn:15,sty:1,win:[4,4,4,16],gm:3},
 ferry:{ef:.26,ea:.10,bil:.12,fl:.76,hw:[99,99,9.4,11.4],kn:19,sty:1,win:[3,3,4,16],gm:1.3},
 boxes:{ef:.30,ea:.22,bil:.12,fl:.80,hw:[14.5,17.9],stack:17.4,kn:24,sty:1,win:[4,16],gm:1.4},
 carrier:{ef:.36,ea:.30,bil:.16,fl:.66,hw:[[2.9,11.4],[2.6,11.4],[2,11.4]],fz:11.4,kn:32,sty:0,win:[2,2,16],gm:1.6},
 clipper:{ef:.32,ea:.36,bil:.42,fl:.16,hw:[2.1,2],kn:15,sty:2,win:[4,4]},
 paddle:{ef:.24,ea:.06,bil:.08,fl:.90,hw:[5.8,5.4,4,1.7],kn:9,sty:2,win:[4,4,4,16],gm:1.6},
 breaker:{ef:.30,ea:.22,bil:.30,fl:.45,hw:[10.6,9.4,8.6,10.8,4.6],kn:18,sty:1,win:[2,4,4,16,1],gm:1.6},
 trawler:{ef:.42,ea:.28,bil:.42,fl:.22,hw:[2.1,1.7],kn:10,sty:1,win:[2,16],gm:.7},
 gasser:{ef:.16,ea:.20,bil:.08,fl:.86,hw:[20,18,21.4],kn:19,sty:1,win:[4,4,16],gm:3.6},
 cars:{ef:.20,ea:.10,bil:.10,fl:.84,hw:[14,4],kn:20,sty:1,win:[16,4],gm:1.1},
 oak:{ef:.17,ea:.26,bil:.42,fl:.20,hw:[],kn:9,sty:2,win:[],gm:1.25},
 heavy:{ef:.10,ea:.07,bil:.06,fl:.90,hw:[25,23,26.5],kn:14,sty:1,win:[4,4,16],gm:21},
 flip:{ef:.34,ea:.03,bil:.45,fl:.18,hw:[3.3],kn:7,sty:1,win:[2],gm:.9},
 cruise:{ef:.20,ea:.09,bil:.10,fl:.82,hw:[99,17,15.4,11.6],kn:22,sty:1,win:[26,26,26,16],gm:1.75},
 stone:{ef:.16,ea:.20,bil:.10,fl:.84,hw:[6.8,6.6,5.6,4.6],kn:10,sty:1,win:[2,4,4,16],gm:.9},
 foil:{ef:.42,ea:.05,bil:.34,fl:.42,hw:[3.3,2.3],kn:36,sty:1,win:[1,16],gm:1.1},
 galley:{ef:.28,ea:.28,bil:.50,fl:.10,hw:[],kn:9,sty:2,win:[],gm:.9},
 ammo:{ef:.20,ea:.20,bil:.12,fl:.80,hw:[7.6,6.8,6.2,7.6,2.6],kn:11,sty:0,win:[2,4,4,16,2],gm:.95},
 missile:{ef:.44,ea:.24,bil:.26,fl:.42,hw:[7.3,6.3,4.6,3.6],kn:32,sty:1,win:[2,2,1,1],gm:1.3},
 raft:{ef:.30,ea:.30,bil:.34,fl:.70,hw:[.8],kn:6,sty:0,win:[1],gm:1.6},
 cat:{ef:.30,ea:.02,bil:.10,fl:.70,hw:[12.2,8.4],kn:41,sty:1,win:[25,16],gm:6,tw:[10.3,2.7,3.9]},
 long:{ef:.44,ea:.44,bil:.55,fl:.08,hw:[],kn:11,sty:2,win:[],gm:.7},
 dredge:{ef:.14,ea:.18,bil:.09,fl:.86,hw:[8.6,8,7.4,8.8,4],kn:13,sty:1,win:[4,4,4,16,2],gm:1.2},
 hover:{ef:.05,ea:.03,bil:.02,fl:.98,hw:[9.8,3.2],kn:60,sty:1,win:[25,16],gm:5},
 pyk:{ef:.10,ea:.05,bil:.05,fl:.94,hw:[[4.4,19],[3.4,19]],kn:7,sty:1,win:[2,16],gm:7},
 rig:{rig:1,hw:[[11,-12],[8.5,14]],kn:4,sty:1,win:[4,4],gm:3.2}};
export const NAMES=[{id:'titanic',name:'RMS Titanic',kind:'Ocean liner, 1912',note:'269 m, as she was: 16 compartments, 29 boilers, 20 boats.'},...FLEET.filter(f=>!['armour','section','ferrycut'].includes(f.id))];
const lineX=(p,y,o)=>{for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=p[i],[d,e]=p[j];if((b>y)!==(e>y))o.push((d-a)*(y-b)/(e-b)+a)}return o},lineY=(p,x,o)=>{for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=p[i],[d,e]=p[j];if((a>x)!==(d>x))o.push((e-b)*(x-a)/(d-a)+b)}return o};
const table=(f,a,b,n)=>{const t=new Float32Array(n+1);for(let i=0;i<=n;i++)t[i]=f(a+(b-a)*i/n);return x=>{const u=cl((x-a)/(b-a))*n,i=Math.min(n-1,u|0),q=u-i;return t[i]*(1-q)+t[i+1]*q}};
const knots=k=>k/1.944;
export const look={paint:null};
export function makeSpec(id){return id==='titanic'?titanic():fromPlan(id)}
// ---- ships somebody drew. The drawing says what she is from the side; how she looks from ahead comes from what she is
export const MINE=new Map();
export function addMine(d){{// pieces that touch nothing are left on the sheet
    const{w,h}=d,A=d.cells.split(''),id=new Int32Array(w*h),sz=[0];for(let i=0;i<w*h;i++)if(A[i]!=='.'&&!id[i]){const q=[i],t=sz.length;let n=0;id[i]=t;while(q.length){const a=q.pop(),x=a%w;n++;for(const b of[x?a-1:-1,x<w-1?a+1:-1,a-w,a+w])if(b>=0&&b<w*h&&A[b]!=='.'&&!id[b]){id[b]=t;q.push(b)}}sz.push(n)}const big=sz.indexOf(Math.max(...sz));d={...d,cells:A.map((c,i)=>id[i]===big?c:'.').join('')}}
  let x0=1e9,x1=-1,y0=1e9,y1=-1;for(let i=0;i<d.cells.length;i++)if(d.cells[i]!=='.'){const x=i%d.w,y=(i/d.w)|0;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}if(x1<0)throw Error('There is nothing on the sheet');
  const w=x1-x0+1,h=y1-y0+1;let c='';for(let y=y0;y<=y1;y++)c+=d.cells.slice(y*d.w+x0,y*d.w+x1+1);const D={...d,w,h:h+1,cells:c+'.'.repeat(w),wl:Math.max(.5,d.wl-y0),walls:d.walls.map(q=>[q[0],q[1]-x0,q[2]-y0,...q.slice(3)]).filter(q=>q[1]>=0&&q[2]>=0&&q[1]<=w&&q[2]<=h),masts:d.masts.map(m=>[m[0]-x0,m[1]-y0,m[2]]),skin:null};
  const low=[...c].filter((k,i)=>k!=='.'&&k!=='h'&&k!=='n'&&((i/w)|0)<D.wl).length;if(low<w*.4)throw Error('Not enough of her is under water. Raise the waterline in Details or draw a deeper hull');
  const id='my'+(MINE.size+1)+'_'+Math.random().toString(36).slice(2,6);MINE.set(id,{id,name:d.name,kind:'Built in your shipyard',note:'',d,make:()=>ownPlan(D)});return id}
function ownPlan(D){const p=yardPlan(D),dx=p.dx,H=p.polys.filter(q=>q.z===1),bx=q=>{let a=1e9,b=-1e9,c=1e9,e=-1e9;for(const[x,y]of q.p){a=Math.min(a,x);b=Math.max(b,x);c=Math.min(c,y);e=Math.max(e,y)}return(b-a)*(e-c)};H.sort((a,b)=>bx(b)-bx(a));
  // upper works come apart into plain blocks, one for each stretch of rows with the same ends
  const rows=(k,z)=>{const o=[];let run=[];for(let y=0;y<D.h;y++){const now=[];for(let x=0;x<D.w;x++){if(D.cells[y*D.w+x]!==k)continue;let e=x;while(e<D.w&&D.cells[y*D.w+e]===k)e++;now.push([x,e]);x=e}const nx=[];for(const[a,b]of now){const r=run.find(r=>Math.abs(r.a-a)<2&&Math.abs(r.b-b)<2&&!r.u);if(r){r.u=1;r.y1=y+1;nx.push(r)}else{const q={a,b,y0:y,y1:y+1,u:1};o.push(q);nx.push(q)}}for(const r of nx)r.u=0;run=nx}return o.filter(r=>r.b>r.a).slice(0,60).map(r=>({z,p:[[r.a*dx,r.y0*dx],[r.b*dx,r.y0*dx],[r.b*dx,r.y1*dx],[r.a*dx,r.y1*dx]]}))};
  const guns=rows('a',6).filter(q=>q.p[1][0]-q.p[0][0]>=2*dx),top=q=>q.p[2][1];p.polys=[...H,...rows('h',2),...rows('n',3),...guns.filter(g=>g.p[2][1]>D.wl*dx)];if(!p.polys.some(q=>q.z===1))throw Error('She has no hull');p.gm=0;p.ammo=guns.length?1:0;p.dry=p.style==='wood'?.4:1;const F=form(D,p);p.form3=F;return p}
function form(D,p){const L=p.L,B=p.beam,n=k=>D.cells.split(k).length-1,all=D.cells.replace(/\./g,'').length,sub=n('p')>all*.35,wood=p.style==='wood',k=D.form&&D.form!=='auto'?D.form:wood?'sail':L/B>8.5?'fine':L/B<4.2?'full':'mid';
  const S={fine:[.42,.34,.20,.55],full:[.13,.18,.09,.86],sail:[.30,.34,.42,.18],flat:[.09,.05,.05,.92],mid:[.28,.25,.12,.78]}[k],hs=p.polys.filter(q=>q.z===2),hi=hs.reduce((a,q)=>Math.max(a,q.p[2][1]),0),lo=hs.reduce((a,q)=>Math.min(a,q.p[0][1]),1e9),en=(n('b')+n('o')*.5)/all,kn=en?cl(7+Math.sqrt(L)*.8+60*en*(k==='fine'?1.6:1)*(k==='flat'?.6:1),6,40):p.masts.length?9:4;
  if(sub)return{round:1,hw:hs.map(()=>[Math.max(.8,B*.12),0]),kn:Math.round(kn*.7),sty:3,win:hs.map(()=>1),gm:.4};
  return{ef:S[0],ea:S[1],bil:S[2],fl:S[3],hw:hs.map(q=>{const u=(q.p[0][1]-lo)/Math.max(1,hi-lo);return u<.05&&hs.length>1&&q.p[1][0]-q.p[0][0]>L*.4?99:B*(.40-.14*u)}),win:hs.map(q=>q.p[2][1]>hi-.1&&hs.length>1?16:p.paint.grey?2:4),kn:Math.round(kn),sty:wood?2:1,gm:Math.max(.5,B*(L<45?.075:.05)),people:Math.round(cl(L*.18+hs.reduce((a,q)=>a+(q.p[1][0]-q.p[0][0])*.25,0),4,130))}}
function chunks(s){s.cuts=[...Array(15)].map((_,i)=>-s.HL+s.L*(i+1)/16);s.chunk=x=>{let c=0;while(c<15&&x>s.cuts[c])c++;return c}}
// ---- the Titanic keeps her own hand-faired lines
function titanic(){const s={id:'titanic',...NAMES[0],L:H.L,HL:H.HL,B:H.B,WL:H.WL,D:22.5,ymax:31.2,ytop:54,half:H.half,inside:H.inside,top:H.sheer,bot:()=>0,stem:H.stem,stern:H.stern,hot:1,kn:23,sty:0,gm:1.15,str:.82,lines:H,vmax:knots(23)};
  s.LV=[0,1.5,3.9,6.3,8.7,11.3,13.9,16.6,19.8,22.5,25.3,28.2,31.2];s.nx=90;s.nz=8;s.edgeW=x=>H.half(x,19.7);
  const comp=x=>{let c=0;while(c<15&&x>H.BH[c])c++;return c},tight=c=>c<6||c>12?7:6;
  s.room=(x,y,z,l)=>{const c=comp(x),sd0=z<0?0:1,mach=c>=4&&c<=11;let zn,sd=sd0;if(l===0)zn=0;else if(mach&&l<=4){zn=1;sd=0}else if(l<=2){zn=1;sd=0}else if(l<=4)zn=2;else zn=l-2;const nm=l===0?'Double bottom':zn===1||zn===2?H.COMP[c]:['F deck','E deck','D deck','C deck','B deck','A deck'][l-5]||'Deckhouse';
    let d=.42;if(zn===0)d=1.9;else if(zn===1)d=c===5?1.75:c===4?1.2:c>=6&&c<=11?1.12:.75;else if(l>8)d=.30;else if(l>6)d=.36;return{key:c*1000+zn*10+sd,c,zn,sd,n:nm,l,d,type:zn===1?(c===5||c===4?C.ENGINE:c>=6&&c<=11?C.BOILER:C.CARGO):C.ROOM,hold:52,x:0}};
  s.link=(d,ra,rb,l)=>d===0?(l>=tight(Math.min(ra.c,rb.c))?{l:.05,r:0}:{l:0,r:ra.zn===1?17.5:12}):d===1?{l:l===0?0:l<6?.006:.014,r:0}:{l:l>=5?.07:l===0?0:.02,r:0};
  s.skin=(d,r,l,up)=>d===1?(up?(l>=9?.02:l>=7?.004:0):0):[0,0,0,0,0,0,.0006,.0012,.005,.03,.4,.05][l]||0;
  s.bh=H.BH.map((x,i)=>({x,n:H.BHNAME[i]}));s.funnels=H.FUN.map(x=>({x,y0:29,y1:52.6,rx:3.7,rz:2.9,rk:3.75,z:0}));s.props=[[-111,4,6],[-111,4,-6],[-112,3.6,0]];s.guns=[];s.mags=[];
  s.cuts=H.BH;s.chunk=x=>comp(x);s.plate=(x,y,z,ny)=>ny>.6?(y>25?10:14):y>19.7?8:24;s.mach=[];for(let c=4;c<12;c++){const a=H.BH[c-1],b=H.BH[c];s.mach.push({k:c<6?'engine':'boiler',n:H.COMP[c],x:(a+b)/2,y:5,z:0,r:c<6?6:5,c})}s.mach.push({k:'dynamo',n:'Dynamos',x:H.BH[2]+6,y:3.5,z:0,r:4,c:3},{k:'prop',n:'Port propeller',x:-111,y:4,z:-6,r:3},{k:'prop',n:'Starboard propeller',x:-111,y:4,z:6,r:3},{k:'rudder',n:'Rudder',x:-122,y:6,z:0,r:4},{k:'radio',n:'Radio room',x:50,y:30,z:0,r:3});
  s.people=140;s.pal={hull:'#1b1d20',boot:'#8a3527',band:'#d1a250',house:'#ebe7dc'};s.crewDecks=[[-72,-46,28.3,3.2],[-31,30,28.3,8.6],[-28,-2,31.3,3],[-126,-105,23.1,5],[98,120,24.4,4],[-100,-90,20.4,6],[82,95,20.6,6]];return s}
// ---- everyone else is lofted from the 2D plan
function fromPlan(id){const f=MINE.get(id)||FLEET.find(q=>q.id===id),p=f.make(),F=p.form3||FORM[id],L=p.L,HL=L/2,B=p.beam,dx=p.dx,W=p.W;
  const z=k=>p.polys.filter(q=>q.z===k).map(q=>q.p.map(([x,y])=>[x-HL,y])),h1=z(1),dk=p.polys.filter(q=>q.z===1),s={id,name:f.name,kind:f.kind,note:f.note,plan:p,form:F,L,HL,B,WL:p.wl,gm:F.gm||p.gm||Math.max(.35,B*(L<45?.07:.042)),str:p.str,wood:p.style==='wood',sub:!!F.round,rig:!!F.rig,oil:!!p.oil,kn:F.kn,vmax:knots(F.kn),sty:F.sty,dry:p.dry||1,people:({liner:110,ore:16,destroyer:46,schooner:14,sub:22,tug:5,battle:80,tanker:22,ferry:90,boxes:18,carrier:120,clipper:22,paddle:40,uboat:16,breaker:30,trawler:5,rig:40,gasser:26,cars:24,oak:130,heavy:24,flip:12,cruise:150,stone:20,foil:22,galley:64,ammo:22,missile:60,raft:20,cat:80,long:26,dredge:18,hover:34,pyk:70})[id]||F.people||20,own:!!p.form3};
  s.strake=id==='liner'?1.5:0;s.hl=p.hl||0;s.foil=id==='foil';s.hover=id==='hover';s.alu=id==='cat'||id==='hover';s.ice=id==='pyk';s.twin=F.tw||null;s.conc=!!p.conc;s.garage=!!p.garage;s.domes=(p.tanks||[]).map(([x,y,r])=>({x:x-HL,y,r}));let Y1=0;for(const q of h1)for(const v of q)Y1=Math.max(Y1,v[1]);s.D=Y1;
  if(id==='ammo')p.ammo=1;if(look.paint&&!p.form3)p.paint={...p.paint,...look.paint};s.pal={hull:p.paint.hull,boot:p.paint.boot,band:p.paint.band,house:p.paint.house,fun:p.paint.fun||p.paint.hull,cap:p.paint.cap||'#15181b',grey:!!p.paint.grey};if(s.pal.grey)for(const k of['hull','house','fun']){const c=s.pal[k];if(/^#[0-9a-f]{6}$/i.test(c))s.pal[k]='#'+[1,3,5].map(i=>Math.round(parseInt(c.slice(i,i+2),16)*.80).toString(16).padStart(2,'0')).join('')}
  if(F.rig){const PZ=[15,28.5],CZ=[16.5,27];s.top=()=>42;s.bot=()=>0;s.stem=()=>HL;s.stern=()=>-HL;s.D=42;const col=[[7.5,18],[33,45],[60,70.5]].map(q=>q.map(v=>v-HL));s.cols=col;s.PZ=PZ;s.CZ=CZ;
    s.half=(x,y)=>Math.abs(x)>HL?0:y<9?PZ[1]:y>=34.5&&y<42?(Math.abs(x)<37.5?27:0):col.some(q=>x>q[0]&&x<q[1])?CZ[1]:0;s.hull=(x,y,zz)=>{const a=Math.abs(zz);if(y<0||y>42||Math.abs(x)>HL)return false;if(y<9)return a>PZ[0]&&a<PZ[1];if(y>=34.5)return Math.abs(x)<37.5&&a<27;return a>CZ[0]&&a<CZ[1]&&col.some(q=>x>q[0]&&x<q[1])}}
  else{const main=h1[0],ext=(y,m)=>{const o=lineX(main,cl(y,.02,Y1-.02),[]);return o.length?(m?Math.max(...o):Math.min(...o)):m?-1e9:1e9},hh=x=>{const o=lineY(main,cl(x,-HL+.02,HL-.02),[]);return o.length?[Math.min(...o),Math.max(...o)]:[0,0]};
    s.stem=table(y=>ext(y,1),0,Y1,120);s.stern=table(y=>ext(y,0),0,Y1,120);s.top=table(x=>hh(x)[1],-HL,HL,Math.min(900,L*4|0));s.bot=table(x=>hh(x)[0],-HL,HL,Math.min(900,L*4|0));
    if(F.round){let rm=0;for(let x=-HL;x<HL;x+=1)rm=Math.max(rm,s.top(x)-s.bot(x));s.half=(x,y)=>{if(Math.abs(x)>=HL)return 0;const a=s.bot(x),b=s.top(x),r=(b-a)/2,c=(a+b)/2;if(r<=0)return 0;const u=(y-c)/r;if(u<-1||u>1)return 0;const flat=u>.62?Math.sqrt(1-.62*.62)*(1-(u-.62)/.38*.45):Math.sqrt(1-u*u);return B/2*Math.pow(r*2/rm,.9)*(u>0?Math.max(Math.sqrt(1-u*u),flat*.98*(u<.97?1:0)):Math.sqrt(1-u*u))}}
    else{const Rb=B*F.bil,dl=y=>cl(y/Y1),Lf=y=>L*F.ef*(1.28-.62*dl(y)),La=y=>L*F.ea*(1.42-.86*dl(y)),qf=y=>1.35-.55*dl(y),qa=y=>1.7-1.15*dl(y);
      s.half=(x,y)=>{if(y>s.top(x))y=s.top(x)-.01;const b=s.bot(x),t=y-b;if(t<-.01)return 0;const xs=s.stem(y),xa=s.stern(y);if(x>=xs||x<=xa)return 0;const bl=t>=Rb?1:F.fl+(1-F.fl)*Math.sqrt(1-(1-t/Rb)**2);const fw=Math.pow(Math.sin(PI/2*cl((xs-x)/Lf(y))),qf(y)),aw=Math.pow(Math.sin(PI/2*cl((x-xa)/La(y))),qa(y));let w=B/2*bl*fw*aw;if(id==='carrier'&&y>16)w=Math.max(w,B/2*cl((y-16)/3)*(x>HL-26?cl((HL-x)/26*.8+.35):1));if(id==='boxes'||id==='ferry'){if(y>12&&x<-HL*.7)w=Math.max(w,B/2*.94*cl((y-12)/3))}return w}}
    // two narrow hulls with daylight between them
    if(s.twin){const h0=s.half,[c,w,ty]=s.twin,tp=(x,y)=>{const xs=s.stem(y),xa=s.stern(y);return x>=xs||x<=xa?0:Math.pow(Math.sin(PI/2*cl((xs-x)/(L*.42))),1.1)*(y<.7?.75+y*.36:1)};s.half=(x,y)=>y<ty?(tp(x,y)>0&&y>=s.bot(x)-.01?c+w*tp(x,y):0):Math.max(h0(x,y),c*.55*cl((HL-x)/9));s.tun=(x,y)=>y<ty?c-w*tp(x,y):0}
    s.hull=(x,y,zz)=>y>s.bot(x)&&y<s.top(x)&&Math.abs(zz)<s.half(x,y)&&(!s.twin||y>=s.twin[2]||Math.abs(zz)>s.tun(x,y))}
  s.edgeW=x=>s.half(x,s.top(x)-.4);
  // deckhouses, turrets and funnels stand on her as blocks
  const box=q=>{const xs=q.map(v=>v[0]),ys=q.map(v=>v[1]);return[Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)]};s.houses=z(2).map((q,i)=>{const b=box(q),st=F.stack&&i>1,w=st?F.stack:F.hw[i]??B*.3,o=Array.isArray(w)?w:[w,0];return{a:b[0],b:b[1],y0:b[2],y1:b[3],w:o[0],z:o[1],win:F.win[i]??4,stack:!!st,i}});
  s.houses=s.houses.filter(h=>!s.domes.some(d=>Math.abs((h.a+h.b)/2-d.x)<1&&h.b-h.a>30));s.houseW=(h,x)=>h.z?h.w:Math.min(h.w,Math.max(.5,s.half(x,Math.min(h.y0,s.top(x))-.3)-(h.w>90?0:.7)));
  s.turrets=z(6).map(q=>{const b=box(q);return{a:b[0],b:b[1],y0:b[2],y1:b[3],w:Math.min(5,(b[1]-b[0])*.42),f:b[0]>-10?1:-1}});
  s.funnels=z(3).map(q=>{const b=box(q),top=q.filter(v=>v[1]>b[3]-.5).map(v=>v[0]),bt=q.filter(v=>v[1]<b[2]+.5).map(v=>v[0]),mid=a=>(Math.min(...a)+Math.max(...a))/2,rx=(Math.max(...bt)-Math.min(...bt))/2;return{x:mid(bt),y0:b[2],y1:b[3],rx,rz:Math.min(rx*.8,(F.fz?1.7:99)),rk:mid(bt)-mid(top),z:F.fz||0}});
  s.masts=p.masts.map(m=>({x:m.x-HL,y:m.y,h:m.h,w:m.w,stay:m.stay.map(([x,y,f=1])=>[x-HL,y,f])}));s.props=p.props.map(([x,y],i)=>[x-HL,y,0]);if(s.props.length>1){const[a,b]=s.props,w=B*.2;s.props=[[a[0],a[1],w],[a[0],a[1],-w]]}
  s.ymax=Math.max(s.D,...s.domes.map(d=>d.y+d.r),...s.houses.map(h=>h.y1),...s.turrets.map(h=>h.y1));s.ytop=p.top+2;
  s.inside=(x,y,zz)=>{if(s.hull(x,y,zz))return true;if(y<s.bot(x)||y>s.ymax)return false;for(const d of s.domes)if((x-d.x)**2+(y-d.y)**2+zz*zz<d.r*d.r)return true;for(const h of s.houses)if(x>h.a&&x<h.b&&y>=h.y0-.3&&y<h.y1&&Math.abs(zz-h.z)<s.houseW(h,x))return true;for(const h of s.turrets)if(x>h.a&&x<h.b&&y>=h.y0-.4&&y<h.y1&&Math.abs(zz)<h.w)return true;return false};
  // ---- rooms: the plan's own compartments, filled in square by square between its decks and bulkheads
  const rid=new Int32Array(W*p.H).fill(-1),R=[],at=(i,j)=>i>=0&&j>=0&&i<W&&j<p.H?p.t[j*W+i]:-1,zn=(i,j)=>p.z[j*W+i];
  const wallH=(i,j)=>p.eh.get(j*W+i)||(zn(i,j-1)!==zn(i,j)?(zn(i,j)===4||zn(i,j-1)===4?MAT.press:MAT.deck):null),wallV=(i,j)=>p.ev.get(j*W+i)||(zn(i-1,j)!==zn(i,j)?(zn(i,j)===4||zn(i-1,j)===4?MAT.press:MAT.house):null);
  for(let j=0;j<p.H;j++)for(let i=0;i<W;i++){if(at(i,j)<0||rid[j*W+i]>=0)continue;const id=R.length,q=[[i,j]],m={n:0,t:new Int32Array(10),y0:1e9,y1:0,x0:1e9,x1:0,z:zn(i,j)};rid[j*W+i]=id;while(q.length){const[a,b]=q.pop();m.n++;m.t[at(a,b)]++;m.y0=Math.min(m.y0,b*dx);m.y1=Math.max(m.y1,(b+1)*dx);m.x0=Math.min(m.x0,(a-1)*dx-HL);m.x1=Math.max(m.x1,a*dx-HL);for(const[c,d,w]of[[a-1,b,()=>wallV(a,b)],[a+1,b,()=>wallV(a+1,b)],[a,b-1,()=>wallH(a,b)],[a,b+1,()=>wallH(a,b+1)]])if(at(c,d)>=0&&rid[d*W+c]<0&&!w()){rid[d*W+c]=id;q.push([c,d])}}
    let ty=0,bd=m.t[0]*.45;for(let k=1;k<9;k++)if(m.t[k]>bd){bd=m.t[k];ty=k}m.type=ty;R.push(m)}
  const pair=new Map();const put=(a,b,m)=>{if(a===b||a<0||b<0)return;const k=Math.min(a,b)*4096+Math.max(a,b),o=pair.get(k)||{l:0,r:1e9,t:0,n:0};o.l+=m.l;o.n++;o.r=Math.min(o.r,m.r);o.t=Math.max(o.t,m.t||0);o.bulk=m.k===K.BULK||m.k===K.HULL;pair.set(k,o)};
  for(let j=1;j<p.H;j++)for(let i=0;i<W;i++)if(at(i,j)>=0&&at(i,j-1)>=0){const m=wallH(i,j);if(m)put(rid[j*W+i],rid[(j-1)*W+i],m)}for(let j=0;j<p.H;j++)for(let i=1;i<W;i++)if(at(i,j)>=0&&at(i-1,j)>=0){const m=wallV(i,j);if(m)put(rid[j*W+i],rid[j*W+i-1],m)}
  // armour: the plan's belts and thick decks
  const belts=[...p.ev].filter(([,m])=>m===MAT.belt).map(([k])=>(k%W-1)*dx-HL),ad=[...p.eh].filter(([,m])=>m===MAT.adeck).map(([k])=>Math.floor(k/W)*dx);const cit=belts.length?{a:Math.min(...belts),b:Math.max(...belts),y:Math.max(...ad)+1.5}:null;s.citadel=cit;
  s.plate=(x,y,zz,ny)=>{if(id==='long')return 28;if(s.wood)return y>s.D?60:s.L>50?160:180;if(s.ice)return y>30?12:420;if(s.alu)return 6;if(id==='raft'&&y<s.D+.1)return ny>.6?26:y>s.WL-1.4?115:12;if(id==='raft'&&s.turrets.some(t=>x>t.a-.3&&x<t.b+.3))return 205;for(const t of s.turrets)if(x>t.a-.5&&x<t.b+.5&&y>t.y0)return ny>.6?110:280;if(y>s.top(x)-.05&&ny<.6)return s.id==='battle'&&y>17?150:8;if(ny>.6)return cit&&x>cit.a&&x<cit.b?38:id==='carrier'?76:L>150?14:9;if(cit&&x>cit.a&&x<cit.b&&y>s.WL-3.4&&y<cit.y)return 320;if(id==='breaker')return y<s.WL+2?38:20;if(s.sub)return 42;return L>150?22:L>80?12:9};
  // names
  let bn=0,hn=0,en=0;[...R].sort((a,b)=>b.x1-a.x1).forEach(m=>{const low=m.y1<=2.4&&!s.sub&&m.type!==3;m.n_=m.z===4?(m.type===2?'Engine room':m.type===3?'Torpedo room':'Compartment'):m.z===6?'Turret':m.type===1?'Boiler room '+ ++bn:m.type===2?'Engine room'+(en++?' '+en:''):m.type===5?'Ballast tank':m.type===3?(s.oil?'Tank '+ ++hn:p.ammo&&m.z===1?'Magazine':id==='ferry'?'Car deck':m.z===2?'Containers':'Hold '+ ++hn):low?'Double bottom':m.z>1?'Superstructure':'Between decks'});
  const DEN=[.24,1.05,1.35,.62,.85,0,1,.05,.3],find=(x,y)=>{const X=x+HL,i=Math.floor(X/dx)+1,j=Math.floor(y/dx);for(let r=0;r<5;r++)for(const[a,b]of r?[[0,-r],[0,r],[-r,0],[r,0],[-r,-r],[r,-r],[-r,r],[r,r]]:[[0,0]])if(at(i+a,j+b)>=0&&p.z[(j+b)*W+i+a]!==3)return rid[(j+b)*W+i+a];return-1};s.find=find;
  s.room=(x,y,zz,l)=>{const r=find(x,y);if(r<0)return null;const m=R[r],hull=m.z===1;let key=r*16,sd=0,ty=m.type,n=m.n_,d=DEN[ty]*(p.load?.[ty]??1);if(m.z===2)d=.15;if(m.z===6)d=2.6;if(m.z===4)d=ty===2?1.3:.62;if(hull&&m.y1<=2.4&&ty===0&&!s.sub)d=1.5;
    if(cit&&hull&&x>cit.a&&x<cit.b&&y<cit.y&&Math.abs(zz)>B/2-4.6){// side protection: a void along each side, cut into lengths
      const g=Math.floor((x-cit.a)/14);key=1e6+g*2+(zz>0?1:0);sd=2;n='Side void';d=.5;ty=0}
    else if(s.rig){key+=zz>0?1:0}
    else if(s.oil&&ty===3){const w=zz<-B*.2?1:zz>B*.2?2:0;key+=w;n+=['',' port',' starboard'][w]}
    else if(hull&&B>=14&&(ty===0||ty===3&&p.ammo)&&m.x1-m.x0<L*.6){key+=zz>0?1:2}
    return{key,c:s.chunk(x),r,zn:m.z,sd,n,l,d,type:ty,hold:m.z===4?310*Math.min(1,p.str):m.z===1?(s.wood?16:s.rig?60:52)*(ty===5?9:1):5,x}};
  s.link=(d,ra,rb,l)=>{if(ra.sd===2||rb.sd===2)return{l:0,r:d===2?60:30};if(ra.r===rb.r)return{l:s.rig?0:s.oil?0:ra.type===3?0:.012,r:s.oil||s.rig?40:0};const o=pair.get(Math.min(ra.r,rb.r)*4096+Math.max(ra.r,rb.r));if(!o)return{l:0,r:20};const q=o.l/o.n;return{l:q>.5?.5:q*(d===1?.35:.5),r:d===0&&o.bulk?o.r:0}};
  s.skin=(d,r,l,up,y)=>{if(r.zn===4)return 0;if(r.type===5&&(s.sub||s.hl)||s.rig&&r.zn===1)return 0;const q=r.zn===1?(d===1?(up?(s.wood?.004:.0012):0):y>s.WL+B*.12&&!s.oil&&!s.rig?.0004:0):r.zn===6?.002:r.zn===2?(up?.008:.02):.01;return q*s.dry};
  // level heights: every deck, with the tall spaces cut finer
  {const H0=s.ymax,st=Math.max(H0/13,L<60?.55:1.3);let Y=[...new Set([...p.eh].filter(([,m])=>m.k!==K.FRAME).map(([k])=>Math.floor(k/W)*dx))].concat(s.D,...s.houses.map(h=>h.y1),...s.turrets.map(h=>h.y1)).filter(y=>y>.3&&y<=H0+.01).sort((a,b)=>a-b);const o=[0];for(const y of Y)if(y-o[o.length-1]>=st*.58)o.push(y);else if(y===H0)o[o.length-1]=y;if(o[o.length-1]<H0-.05)o.push(H0);const q=[0];for(let i=1;i<o.length;i++){const g=o[i]-o[i-1],n=Math.max(1,Math.round(g/(st*1.45)));for(let k=1;k<=n;k++)q.push(o[i-1]+g*k/n)}s.LV=q}
  s.nx=Math.round(cl(L/2.5,30,90));if(s.nx&1)s.nx++;s.nz=F.rig?12:8;chunks(s);
  const seen=new Set;s.bh=[];for(const[k,m]of p.ev)if(m.k===K.BULK){const x=(k%W-1)*dx-HL;if(!seen.has(x)){seen.add(x);s.bh.push({x,n:''})}}s.bh.sort((a,b)=>a.x-b.x);s.bh.forEach((b,i)=>b.n=String(s.bh.length-i));
  s.guns=s.turrets.map(t=>({x:(t.a+t.b)/2+t.f*3,y:t.y1-1.4,z:0,arm:t.y1-t.y0>3.4?'ap':'g127',f:t.f}));if(p.guns)for(const[x,y,a]of p.guns)s.guns.push({x:x-HL,y:y+1.8,z:0,arm:a,f:x>HL?1:-1});
  s.mags=[];s.mach=[];for(const m of R){const x=(m.x0+m.x1)/2,w=m.x1-m.x0,y=Math.min((m.y0+m.y1)/2,m.y0+4),g={x,y,z:0,r:Math.min(w*.5,B*.42,8),n:m.n_};if(m.type===1)s.mach.push({k:'boiler',...g});else if(m.type===2)s.mach.push({k:'engine',...g});else if(m.type===3&&p.ammo&&m.z===1)s.mags.push(g),s.mach.push({k:'mag',...g})}
  for(const[i,d]of s.domes.entries())s.mach.push({k:'cryo',n:`Gas tank ${s.domes.length-i}`,x:d.x,y:d.y-d.r*.2,z:0,r:d.r*.9});if(s.garage)for(let i=0;i<5;i++)s.mach.push({k:'garage',n:`Car deck ${5-i}`,x:-HL+L*(.18+.15*i),y:s.D*.62,z:0,r:Math.min(12,L*.05)});if(id==='missile')s.mach.push({k:'cells',n:'Forward missile cells',x:136-HL,y:9.5,z:0,r:7,fu:16},{k:'cells',n:'After missile cells',x:42-HL,y:9.5,z:0,r:5,fu:8});if(id==='dredge')s.mach.push({k:'doors',n:'After bottom doors',x:51-HL,y:1,z:0,r:9,lo:-99,hi:65-HL},{k:'doors',n:'Forward bottom doors',x:79-HL,y:1,z:0,r:9,lo:65-HL,hi:99});if(s.hover)s.mach.push({k:'lift',n:'Lift fans',x:14-HL,y:3.4,z:0,r:2},...[['After skirt',5],['Skirt amidships',20],['Forward skirt',35.5]].map(([n,x])=>({k:'skirt',n,x:x-HL,y:-.2,z:0,r:9,px:x-HL})));if(s.ice)s.mach.push({k:'cool',n:'Freezing plant',x:78-HL,y:12,z:0,r:8});
  if(s.foil){s.props=[[-14,-1.9,0]];s.mach.push({k:'wing',n:'Forward wing',x:8,y:-1.6,z:0,r:2.4},{k:'wing',n:'After wing',x:-12,y:-1.6,z:0,r:2.4})}s.props.forEach((q,i)=>s.mach.push({k:'prop',n:s.props.length>1?(q[2]<0?'Port propeller':'Starboard propeller'):'Propeller',x:q[0],y:q[1],z:q[2],r:Math.max(1,B*.09)}));if(!s.rig&&id!=='schooner'&&id!=='clipper'&&id!=='oak'&&id!=='flip'&&id!=='long')s.mach.push({k:'rudder',n:'Rudder',x:-HL+L*.03,y:s.WL*.45,z:0,r:Math.max(1,L*.015)});
  // open decks people can stand on
  s.crewDecks=[];{const lv=[...new Set(s.houses.filter(h=>!h.stack).map(h=>h.y1))];const roof=(a,b,y,w,zc=0)=>{if(b-a>2.4)s.crewDecks.push([a,b,y,w,zc])};if(s.rig){roof(-30,8,42,20)}else if(!s.sub){const blk=[...s.houses.filter(h=>h.y0<=s.top(h.a)+1&&!h.z),...s.turrets.map(t=>({a:t.a,b:t.b}))].map(h=>[h.a,h.b]).sort((a,b)=>a[0]-b[0]);let x=-HL+L*.05;for(const[a,b]of[...blk,[HL*.9,HL]]){if(a>x+2)roof(x+1,a-1,null,.8);x=Math.max(x,b)}}
    for(const y of lv){const up=s.houses.filter(h=>Math.abs(h.y1-y)<.3&&!h.stack),ab=s.houses.filter(h=>Math.abs(h.y0-y)<1);for(const h of up){let x=h.a;const c=ab.filter(q=>q.a<h.b&&q.b>h.a).concat(s.funnels.filter(q=>Math.abs(q.y0-y)<3).map(q=>({a:q.x-q.rx-.5,b:q.x+q.rx+.5}))).sort((a,b)=>a.a-b.a);for(const q of[...c,{a:h.b,b:h.b}]){if(q.a>x+2.4)roof(x+.4,q.a-.4,y,Math.min(h.w,B/2)*.85,h.z);x=Math.max(x,q.b)}}}}
  if(id==='long')s.crewDecks=[[-9.6,9.2,2.0,1.25]];
  s.rooms2=R;return s}
