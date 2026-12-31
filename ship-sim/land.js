'use strict';
// Seabed and coast: 1024 heights three metres apart, each with a ground type.
const GROUND=['Sand','Silt','Rock','Stone','Ice'];
const Land={N:1024,D:3,on:false,name:'',
  init(S){this.S=S;this.h=S.terr;this.m=S.tmat},
  x(i){return(i-512)*3},i(x){return Math.max(0,Math.min(1023,Math.round(x/3+512)))},
  done(){this.S.M.terrdone();this.S.P[24]=this.on?1:0},
  // turn the open sea floor into something you can sculpt
  bake(){if(this.on)return;for(let i=0;i<1024;i++){this.h[i]=this.S.M.floorAt(this.x(i));this.m[i]=0}this.on=true;this.name='My seabed';this.done()},
  off(){this.on=false;this.name='';this.o=null;this.done()},
  make(f,name,o=null){this.o=o;let q=9;const r=()=>(q=q*16807%2147483647)/2147483647;for(let i=0;i<1024;i++){const[h,m]=f(this.x(i),r);this.h[i]=Math.max(-800,Math.min(90,h));this.m[i]=m}this.on=true;this.name=name;this.done()},
  get(){return{name:this.name||'My seabed',h:Array.from(this.h,v=>Math.round(v*10)),m:Array.from(this.m).join('')}},
  set(d){for(let i=0;i<1024;i++){this.h[i]=d.h[i]/10;this.m[i]=+d.m[i]}this.on=true;this.name=d.name;{const p=PLACES.find(p=>p[0]===d.name);this.o=p&&p[3]||null}this.done()},
  scale(k){for(let i=0;i<1024;i++)if(this.h[i]<-2)this.h[i]=Math.max(-800,Math.min(-2,this.h[i]*k));this.done()},
  brush(t,x,y,r,dt){this.bake();const n=Math.ceil(r*2/3),c=this.i(x),h=this.h,m=this.m;y=Math.max(-800,Math.min(90,y));
    for(let k=-n;k<=n;k++){const i=c+k;if(i<0||i>1023)continue;const d=Math.abs(k)*3/r;if(t==='lift'){h[i]+=(y-h[i])*Math.exp(-d*d*1.6)*Math.min(1,dt*7)}else if(d<=1){if(t==='quay'){h[i]=y;m[i]=3}else if(t==='even'){let s=0,w=0;for(let q=-4;q<=4;q++){const j=Math.max(0,Math.min(1023,i+q));s+=h[j];w++}h[i]+=(s/w-h[i])*Math.min(1,dt*9)}else if(t==='reef'){m[i]=2;const g=Math.min(y,(y+h[i])/2+((i*7919)%13-6)*.55);if(g>h[i])h[i]+=(g-h[i])*Math.min(1,dt*5)}else m[i]=t}}this.done()},
  // clear water for a ship of this length and draught, as near the middle as possible
  berth(L,dr){if(!this.on)return{x:0,y:0};const top=a=>{let t=-1e9;for(let x=a-L/2;x<=a+L/2;x+=3)t=Math.max(t,this.S.M.floorAt(x));return t};let best=[0,top(0)];for(let k=0;k<200;k++)for(const s of[1,-1]){const a=s*k*6;if(Math.abs(a)>1200)continue;const t=top(a);if(t<-dr-1)return{x:a,y:0};if(t<best[1])best=[a,t]}return{x:best[0],y:Math.max(0,best[1]+dr+.4),dry:1}}
};
const lerpN=(p,x)=>{for(let i=1;i<p.length;i++)if(x<p[i][0]){const[a,b]=p[i-1],[c,d]=p[i],u=Math.max(0,(x-a)/(c-a)),s=u*u*(3-2*u);return b+(d-b)*s}return p[p.length-1][1]};
const rough=(x,a)=>Math.sin(x*.031)*a+Math.sin(x*.083+1)*a*.5+Math.sin(x*.21+2)*a*.22;
const PLACES=[
  ['Harbor','Quay, breakwater and a dredged channel.',x=>x>222&&x<396?[5,3]:x>=396?[lerpN([[396,5],[560,14],[900,46],[1536,60]],x)+rough(x,1.6),0]:x>-436&&x<-392?[Math.min(4.5,6-Math.abs(x+414)*.33)+rough(x*3,.6),2]:[lerpN([[-1536,-90],[-760,-34],[-440,-19],[222,-17]],x)+rough(x,.35),x>-390?1:0]],
  ['Reef','Rock teeth just under the surface.',x=>{const r=Math.abs(x-300)<72||Math.abs(x+520)<48;return r?[-4-Math.abs(Math.sin(x*.093))*9-Math.max(0,Math.abs(x-300)<72?Math.abs(x-300)-40:0)*.6,2]:[-46+rough(x,2.2),0]}],
  ['Fjord','Deep water between cliffs.',x=>x<-300||x>340?[lerpN(x<0?[[-1536,88],[-520,80],[-360,46],[-300,-60]]:[[340,-70],[392,38],[560,78],[1536,88]],x)+rough(x,5),2]:[lerpN([[-300,-60],[-215,-190],[230,-200],[340,-70]],x)+rough(x,2.4),Math.abs(x)<190?1:2]],
  ['Mud flats','Soft and shallow. Ships stick.',x=>[lerpN([[-1536,-60],[-700,-26],[-260,-15],[180,-13.5],[420,-7],[760,-1],[1100,3],[1536,7]],x)+rough(x,.5),1]],
  ['Island','A beach that climbs out of deep water.',x=>[lerpN([[-1536,-300],[-800,-160],[-200,-62],[170,-30],[420,-6],[520,1.5],[640,9],[880,52],[1200,30],[1536,-60]],x)+rough(x,x>560?2.6:.5),x>610&&x<1330?2:0]],
  ['The drop','A shelf, then the abyss.',x=>[x<150?-58+rough(x,1.6):lerpN([[150,-58],[250,-240],[330,-420],[470,-600],[1536,-640]],x)+rough(x,x<470?9:3),x>=150&&x<480?2:x>=480?1:0]],
  ['Ice shelf','A frozen cliff in deep water.',x=>x>262?[lerpN([[262,-190],[274,20],[420,27],[1536,34]],x)+rough(x,1),4]:[-210+rough(x,5),1]]
];
