// 움직이는 그림: 까치, 아이들, 연, 복주머니, 눈. 캔버스에 '물감의 농도'로 그려 셰이더에 넘긴다
// 색은 빛을 빨아들이는 양(빨강, 초록, 파랑)이고, 겹치면 셰이더에서 수채처럼 짙어진다
const DENSITY_MAX=2.4;
const mixColor=(...p)=>{const o=[0,0,0];for(let i=0;i<p.length;i+=2)for(let k=0;k<3;k++)o[k]+=p[i][k]*p[i+1];return o};
const INK=[1,.95,.86],INDIGO=[1.18,.80,.40],ROSE=[.10,.66,.46],OCHRE=[.07,.26,.62],CINN=[.07,1.25,1.30],ORANGE=[.02,.66,1.35],GREEN=[.95,.35,.80],BLUE=[1.15,.55,.18],BROWN=[.45,.85,1.05];
const DARK=[1,.9215,.7912],WING=mixColor(INDIGO,.55,INK,.45),PALE=mixColor(INDIGO,.5,INK,.5),SKIN=[.03,.20,.36],SOFT=mixColor(INDIGO,.6,INK,.4);
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
const {sin,cos,abs,floor,exp,max,min,PI}=Math;
const random=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};

// 건드렸을 때 움직이는 시간(초)
const CAW=1.25,LAUGH=1.6,BAA=1.15,FLARE=1.7,SHINE=1.5,GOLD=[.05,.34,1.05];
/** 까치가 '깍' 할 때마다 부리가 벌어진다(소리와 같은 박자) */
const CAWS=[.06,.27,.62,.83],cawing=c=>max(0,...CAWS.map(a=>c>a?1-smooth(.07,.17,c-a):0));

// 아래 까치가 쪼아 먹는 감의 번호와 쪼는 때. 그 감이 먼저 떨어지면 LOOK초 동안 빈 가지를 갸웃갸웃 살핀다
const TASTY=5,PECKS=[11.3,12.35,13.4],PECKED=13.82,LOOK=2.9,pecking=(q,when=PECKS)=>max(...when.map(a=>smooth(a-.24,a,q)*(1-smooth(a+.10,a+.42,q))));

/** 붓질을 바로 칠하지 않고 적어 둔다. 지난 장과 달라진 그림만 골라 그 자리만 칠하려는 것이다. 이름은 캔버스의 2D 붓과 같다 */
const [SAVE,RESTORE,MOVE,ROTATE,SCALE,BEGIN,TO,LINE,CURVE,ARC,CLOSE,FILL,HOLLOW,STROKE,PAINT_,PEN_,WIDTH,ALPHA,PUFF,IMAGE,ERASE]=Array.from({length:21},(_,i)=>i);
class Tape{
  constructor(){this.n=[];this.images=[];this.slots=[]}
  reset(){this.n.length=this.images.length=this.slots.length=0;this.stack=[];this.m=[1,0,0,1,0,0];this.thin=false}
  slot(name){this.now={name,from:this.n.length,to:this.n.length,hash:7,boxes:[],box:null};this.slots.push(this.now);this.m=[1,0,0,1,0,0];this.stack.length=0}
  add(...a){let h=this.now.hash;for(const x of a){this.n.push(x);h=Math.imul(h^(x*1024|0),16777619)}this.now.hash=h^h>>>13;this.now.to=this.n.length}
  /** 붓이 닿은 자리를 넓힌다 */
  touch(x,y,r=0){const m=this.m,X=m[0]*x+m[2]*y+m[4],Y=m[1]*x+m[3]*y+m[5],w=r&&r*(abs(m[0])+abs(m[2]))+2.5||2.5,h=r&&r*(abs(m[1])+abs(m[3]))+2.5||2.5,b=this.now.box;
    if(b){b[0]=min(b[0],X-w);b[1]=min(b[1],Y-h);b[2]=max(b[2],X+w);b[3]=max(b[3],Y+h)}else this.now.boxes.push(this.now.box=[X-w,Y-h,X+w,Y+h])}
  /** 긴 연줄처럼 가는 선은 자리를 토막 내어 적는다 */
  strip(p,k=2){for(let i=0;i<p.length-1;i+=k){this.now.box=null;for(let j=i;j<=min(i+k,p.length-1);j++)this.touch(p[j][0],p[j][1],2)}this.now.box=null}
  save(){this.stack.push(this.m);this.add(SAVE)}
  restore(){this.m=this.stack.pop();this.add(RESTORE)}
  translate(x,y){const [a,b,c,d,e,f]=this.m;this.m=[a,b,c,d,a*x+c*y+e,b*x+d*y+f];this.add(MOVE,x,y)}
  rotate(r){const [a,b,c,d,e,f]=this.m,C=cos(r),S=sin(r);this.m=[a*C+c*S,b*C+d*S,c*C-a*S,d*C-b*S,e,f];this.add(ROTATE,r)}
  scale(x,y){const [a,b,c,d,e,f]=this.m;this.m=[a*x,b*x,c*y,d*y,e,f];this.add(SCALE,x,y)}
  beginPath(){this.add(BEGIN)}
  moveTo(x,y){this.thin||this.touch(x,y);this.add(TO,x,y)}
  lineTo(x,y){this.thin||this.touch(x,y);this.add(LINE,x,y)}
  bezierCurveTo(a,b,c,d,x,y){this.touch(a,b);this.touch(c,d);this.touch(x,y);this.add(CURVE,a,b,c,d,x,y)}
  arc(x,y,r){this.touch(x,y,r);this.add(ARC,x,y,r)}
  closePath(){this.add(CLOSE)}
  fill(rule){this.add(rule?HOLLOW:FILL)}
  stroke(){this.add(STROKE)}
  color(r,g,b,a){return[r,g,b,a]}
  set fillStyle(c){this.add(PAINT_,...c)}
  set strokeStyle(c){this.add(PEN_,...c)}
  set lineWidth(w){this.add(WIDTH,w)}
  set globalAlpha(a){this.add(ALPHA,a)}
  erasing(on){this.add(ERASE,on?1:0)}
  puff(x,y,rx,ry,a){this.touch(x-rx,y-ry);this.touch(x+rx,y+ry);this.add(PUFF,x,y,rx,ry,a)}
  drawImage(image,...a){this.touch(a[4],a[5]);this.touch(a[4]+a[6],a[5]);this.touch(a[4],a[5]+a[7]);this.touch(a[4]+a[6],a[5]+a[7]);this.images.push(image);this.add(IMAGE,this.images.length-1,...a)}
  /** 적어 둔 붓질 가운데 window [x0,y0,x1,y1]에 닿는 그림을 g에 칠한다. sx,sy는 배율, (x,y)는 g의 왼쪽 위가 놓이는 자리(점) */
  play(g,sx,sy,x,y,window){const n=this.n,ink=(i)=>`rgba(${n[i]},${n[i+1]},${n[i+2]},${n[i+3]})`;
    for(const o of this.slots){if(!o.boxes.some(b=>b[2]>window[0]&&b[0]<window[2]&&b[3]>window[1]&&b[1]<window[3]))continue;g.setTransform(sx,0,0,sy,-x,-y);g.globalAlpha=1;
      for(let i=o.from;i<o.to;)switch(n[i++]){
        case SAVE:g.save();break;case RESTORE:g.restore();break;case MOVE:g.translate(n[i],n[i+1]);i+=2;break;case ROTATE:g.rotate(n[i++]);break;case SCALE:g.scale(n[i],n[i+1]);i+=2;break;
        case BEGIN:g.beginPath();break;case TO:g.moveTo(n[i],n[i+1]);i+=2;break;case LINE:g.lineTo(n[i],n[i+1]);i+=2;break;case CURVE:g.bezierCurveTo(n[i],n[i+1],n[i+2],n[i+3],n[i+4],n[i+5]);i+=6;break;case ARC:g.arc(n[i],n[i+1],n[i+2],0,7);i+=3;break;case CLOSE:g.closePath();break;
        case FILL:g.fill();break;case HOLLOW:g.fill('evenodd');break;case STROKE:g.stroke();break;case PAINT_:g.fillStyle=ink(i);i+=4;break;case PEN_:g.strokeStyle=ink(i);i+=4;break;case WIDTH:g.lineWidth=n[i++];break;case ALPHA:g.globalAlpha=n[i++];break;
        case PUFF:{const a=n[i+4],s=g.createRadialGradient(0,0,0,0,0,1);g.save();g.translate(n[i],n[i+1]);g.scale(n[i+2],n[i+3]);for(const [k,v] of [[0,1],[.35,.8],[.7,.3],[1,0]])s.addColorStop(k,`rgba(0,0,0,${v*a})`);g.fillStyle=s;g.fillRect(-1,-1,2,2);g.restore();i+=5;break}
        case ERASE:g.globalCompositeOperation=n[i++]?'destination-out':'source-over';break;
        case IMAGE:g.drawImage(this.images[n[i]],...n.slice(i+1,i+9));i+=9;break}}}
}

/** 붓: 점들을 부드럽게 이어 칠하거나, 가운데가 굵은 먹선을 긋는다 */
class Pen{
  constructor(){this.g=new Tape()}
  /** 여기부터는 이름이 name인 그림. 그림마다 지난번과 같은지 따로 본다 */
  slot(name){this.g.slot(name)}
  style(c,d,a=1){const v=c.map(x=>Math.round(Math.sqrt(min(1,max(0,x*d)/DENSITY_MAX))*255));return this.g.color(v[0],v[1],v[2],a)}
  push(x=0,y=0,r=0,sx=1,sy=sx){const g=this.g;g.save();g.translate(x,y);if(r)g.rotate(r);if(sx!==1||sy!==1)g.scale(sx,sy)}
  pop(){this.g.restore()}
  path(p,closed=true,curved=true){const g=this.g,n=p.length;g.beginPath();g.moveTo(p[0][0],p[0][1]);
    for(let i=0;i<(closed?n:n-1);i++){const at=j=>closed?p[(j+n)%n]:p[clamp(j,0,n-1)],a=at(i-1),b=at(i),c=at(i+1),d=at(i+2);
      curved?g.bezierCurveTo(b[0]+(c[0]-a[0])/6,b[1]+(c[1]-a[1])/6,c[0]-(d[0]-b[0])/6,c[1]-(d[1]-b[1])/6,c[0],c[1]):g.lineTo(c[0],c[1])}}
  fill(p,c,d,curved=true){this.path(p,true,curved);this.g.fillStyle=this.style(c,d);this.g.fill()}
  /** 밑그림을 가리지 않고 얹히는 묽은 물 */
  wash(p,c,d){this.path(p);this.g.fillStyle=this.style(c,d/.4,.4);this.g.fill()}
  dot(x,y,r,c,d){const g=this.g;g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=this.style(c,d);g.fill()}
  line(p,w,d=1.1,c=INK,curved=true,thin=false){const q=[],n=p.length;
    if(n<3||!curved){for(let i=0;i<n-1;i++)for(let k=0;k<4;k++)q.push([mix(p[i][0],p[i+1][0],k/4),mix(p[i][1],p[i+1][1],k/4)])}
    else for(let i=0;i<n-1;i++){const a=p[max(0,i-1)],b=p[i],e=p[i+1],f=p[min(n-1,i+2)];for(let k=0;k<5;k++){const t=k/5,v=j=>.5*(2*b[j]+(e[j]-a[j])*t+(2*a[j]-5*b[j]+4*e[j]-f[j])*t*t+(3*b[j]-3*e[j]+f[j]-a[j])*t*t*t);q.push([v(0),v(1)])}}
    q.push(p[n-1]);const L=[],R=[],m=q.length;
    for(let i=0;i<m;i++){const a=q[max(0,i-1)],b=q[min(m-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,h=.5*w*(.55+.75*sin(PI*min(1,i/(m-1)*.9+.12))),x=-(b[1]-a[1])/l*h,y=(b[0]-a[0])/l*h;L.push([q[i][0]+x,q[i][1]+y]);R.push([q[i][0]-x,q[i][1]-y])}
    const g=this.g;if(g.thin=thin)g.strip(q);g.beginPath();L.forEach((v,i)=>i?g.lineTo(v[0],v[1]):g.moveTo(v[0],v[1]));for(let i=m-1;i>=0;i--)g.lineTo(R[i][0],R[i][1]);g.closePath();g.thin=false;g.fillStyle=this.style(c,d);g.fill()}
  /** p 안쪽을 지워 배경이 다시 보이게 한다 */
  erase(p){const g=this.g;g.erasing(true);this.path(p,true,false);g.fillStyle=g.color(0,0,0,1);g.fill();g.erasing(false)}
  /** 눈가루처럼 가장자리가 스러지는 흰 덩이 */
  puff(x,y,rx,ry,a){this.g.puff(x,y,rx,ry,a)}
}

// 가끔 바람이 불어 연 하나가 감나무에 걸린다: 바람이 이는 때와 걸리는 때(초). 영상이 29.99초에 멈추므로 그 전에 끝난다
const GUST=27.9,SNAG=28.95;
// 30초(ON) 뒤로는 한 바퀴 LOOP초짜리 움직임이 끝없이 되풀이된다. 흔들림의 빠르기가 모두 0.1의 배수라 20π초마다 처음 모습과 꼭 맞물린다
const ON=30,LOOP=20*PI,HOPS=26/LOOP,GRAZES=13/LOOP;
// 바람이 인 뒤로: 걸리는 때, 줄을 당기기 시작하는 때, 빠져나오는 때, 제자리로 돌아온 때(초). BLOW는 한 바퀴 안에서 바람이 이는 때
const STUCK=1.05,TUG=3.65,FREE=7.45,HOME=10.05,BLOW=34;
/** 한 바퀴 안에서 지난 시간 */
const turnAt=t=>(t-ON)%LOOP;
// 한 바퀴 안에서 아래 까치가 감을 쪼는 때
const MEALS=[12,13.05,14.1,24,25.05,26.1,50,51.05,52.1];
/** 한 장면의 움직이는 그림을 그린다. M은 재료 파일에 적힌 자리들, port는 세로 화면 여부, bag은 복주머니 장면 여부, snag는 연이 걸리는지 */
class Pictures{
  constructor(M,port,bag,snag){Object.assign(this,{M,port,bag,snag});this.caught=port?[548,104,1.32]:[1190,76,1.22];this.touch={fruit:{},bird:[-9,-9],kid:[-9,-9,-9],sheep:Array(7).fill(-9),sun:[-9],text:[-9,-9,-9],which:0,stars:[],box:[0,0,1]};this.sun=M.SUN1;this.ink=[{},{},{}];const W=this.W=M.W;this.STAMP=bag?1e5:26;this.HIT=bag?26:1e5;
    [this.PX,this.PY,this.PS]=port?[628,1424,1]:[690,776,1.05];
    this.kids=[{t:18,d:3.3,x0:1670,x1:1040,y:782,s:.92},{t:18.8,d:3.1,x0:1670,x1:1200,y:792,s:.96},{t:19.7,d:3.6,x0:1660,x1:888,y:790,s:.73}];
    this.kites=[{up:[20,24.6],home:[566,88],s:.84},{up:[20.8,25.4],home:[772,76],s:.84}];
    if(port){const x=bag?[288,456,134]:[330,520,170];this.kids.forEach((o,i)=>Object.assign(o,{x0:W+70,x1:x[i],y:[1404,1416,1411][i],s:[1.05,1.09,.85][i]}));this.kites.forEach((o,i)=>Object.assign(o,{home:[[150,150],[352,118]][i],s:1}))}
    // 막내와 새끼 양 둘이 서로 쫓으며 도는 동그라미 [가운데 x, y, 반지름 x, y]. 양떼 일곱: 큰 양 넷, 새끼 양 셋(ring은 동그라미에서 막내보다 앞선 각도, by는 곁에서 함께 뛰는 아이)
    this.ring=port?[205,1492,122,24]:[868,826,94,15];this.kids[2].y=this.ring[1]+this.ring[3];this.kids[2].x1=this.ring[0];
    const at=port?bag?[[385,1385],[62,1390],[474,1512],[212,1384]]:[[425,1385],[628,1396],[500,1518],[655,1480]]:[[1120,767],[1284,790],[556,768],[446,803]];
    // 되풀이 구간에서 큰 양 넷이 다니는 길 [떠나는 때, 닿는 때, x, y]. 4번째 뒤에 1이 있으면 담을 뛰어넘는다. B는 담 뒤의 땅
    const B=this.back=port?1349:733,G=port?1388:768;this.walks=port?bag?
      [[[16,18.5,425,1392],[20,23,385,1385],[38.6,40,350,G],[40,41.1,220,B,1],[41.1,45,60,B],[48,54,470,B],[54,55.1,350,G,1],[55.1,56.5,385,1385]],[[27,30,104,1394],[33,36,62,1390]],[[20,24,400,1530],[45,50,474,1512]],[[5,6.2,262,G],[6.2,7.3,390,B,1],[7.3,13,560,B],[15,20.5,250,B],[20.5,21.6,130,G,1],[23,25,212,1384]]]:
      [[[14,17,452,1390],[20,23,425,1385],[38.6,40,400,G],[40,41.1,270,B,1],[41.1,45,90,B],[48,54,560,B],[54,55.1,440,G,1],[55.1,56,425,1385]],[[5,6.2,585,G],[6.2,7.3,455,B,1],[7.3,14,90,B],[17,18.1,215,G,1],[18.6,26,628,1396]],[[20,24,415,1530],[45,50,500,1518]],[[30,33,600,1496],[52,56,655,1480]]]:
      [[[14,17,1094,770],[20,23,1120,767],[38.4,39.6,1150,G],[39.6,40.7,1285,B,1],[40.7,45,1500,B],[48,53,1240,B],[53,54.1,1105,G,1],[54.1,55,1120,767]],[[20,23,1250,794],[46,50,1284,790]],[[5,6.2,505,G],[6.2,7.3,370,B,1],[7.3,13,130,B],[17,25.5,905,B],[25.5,26.6,775,G,1],[26.6,31,556,768]],[[8.4,10.4,530,774],[10.8,11.9,395,B,1],[11.9,16,200,B],[19.5,20.6,335,G,1],[21,25,446,803]]];
    this.flock=[{t:18.5,d:3.5,horn:1,calm:port},{t:19.3,d:3.4,calm:1},{t:19.2,d:5.4,turn:1},{t:19.8,d:5.6}].map((o,i)=>({...o,x1:at[i][0],y:at[i][1],k:.9})).concat({t:18.3,d:3.4,by:0,x1:this.kids[0].x1+(port?64:-58),y:this.kids[0].y+15,k:.56},{t:19.4,d:3.6,ring:1.2,k:.56},{t:20.1,d:3.5,ring:-1.05,k:.52});
    this.birds=[{t:8.7,d:1.75,p:M.PERCH,s:port?1.12:1,dy:270},{t:16.5,d:1.5,p:M.PER2,s:port?1:.86,dy:190}];
    const r=random(3);this.flakes=Array.from({length:150},()=>[r(),r(),r(),r(),r()]);
    const q=random(17);this.spatter=Array.from({length:22},()=>[q()*6.28,1.10+.42*q()**2,1+2.6*q()**2]);
    const h=random(26);this.splash=Array.from({length:74},(_,i)=>{const a=(i%2?-1:1)*(.12+.88*h());return{a,v:(230+470*h())*(1.15-.45*abs(a)),k:150+280*h(),r:2.4+6.2*h()**2,g:-12+28*h(),w:.05*h()}});
    this.clumps=[0,1].map(n=>{const c=random(44+n);return Array.from({length:46},()=>{const dx=(c()*2-1)*105;return{dx,r:1.6+5.2*c()**2.2,t:abs(dx)/520+c()*.28,k:dx*(.1+.4*c()),V:300+130*c(),L:.75+.5*c(),b:[0,1,2].map(()=>[(c()+c()-1)*.9,(c()+c()-1)*.8,.45+.35*c()]).concat([[0,0,1]])}})})}

  bird(p,x,y,{flap=null,peck=0,look=0,r=0,s=1,tail=0,caw=0}={}){p.push(x,y,r,s);
    if(flap===null){for(const X of [-9,5]){p.line([[X+2,-24],[X,-9],[X-1,0]],2.6,1.5,DARK);p.line([[X-8,3],[X-1,0],[X+7,3]],2.2,1.5,DARK,false)}p.push(0,-7,-peck*.72)}
    else{p.push(0,0);this.wing(p,16,-36,flap,.35,.8)}
    p.push(34,-30,.30+tail);p.fill([[0,-7],[60,-6],[100,-3],[102,3],[60,5],[0,6]],DARK,1.75);p.fill([[16,-3],[60,-3],[92,-1],[60,1],[16,1]],mixColor(BLUE,.7,INK,.6),1);p.pop();
    p.fill([[-44,-32],[-34,-54],[-8,-60],[20,-50],[44,-30],[22,-20],[-8,-10],[-34,-16]],DARK,1.8);
    p.fill([[-32,-20],[-18,-28],[6,-26],[20,-20],[-4,-9],[-24,-10]],PALE,.10);
    if(flap===null){p.push(-26,-56,.10);p.fill([[2,14],[16,3],[42,6],[76,24],[48,28],[18,28]],WING,1.55);p.fill([[5,13],[16,5],[32,8],[26,15],[12,18]],PALE,.08);p.line([[20,24],[46,24],[74,24]],2,1.9,DARK);p.pop()}
    p.push(-32,-50,-peck*.85+look);if(caw>.05){p.fill([[-22,-14],[-48,-4.5-9*caw],[-22,-5]],DARK,2,false);p.fill([[-22,-6],[-44,-1+9*caw],[-22,1]],DARK,2,false);for(const a of [-.5,0,.5])p.line([[-58-6*caw,-4+a*34],[-70-10*caw,-4+a*52]],2.6,1.3*caw)}else p.fill([[-22,-14],[-48,-4.5],[-22,0]],DARK,2,false);p.fill([[-29,-8],[-22,-21],[-6,-24],[10,-12],[12,8],[-10,8],[-26,2]],DARK,1.85);p.dot(-17,-11,2.5,PALE,.05);p.dot(-17.4,-11,1.4,DARK,2);p.pop();
    p.pop();if(flap!==null)this.wing(p,0,-42,flap,.12,1);p.pop()}
  wing(p,x,y,flap,r,a){p.push(x,y,r,1,flap);
    p.fill([[-26,0],[-38,-46],[-36,-92],[-26,-88],[-18,-94],[-8,-84],[2,-84],[10,-70],[18,-66],[24,-44],[32,-2]],DARK,1.6*a);
    for(let i=0;i<5;i++)p.fill([[-22+i*9,-10],[-27+i*9,-44+i*3],[-24+i*9,-74+i*8],[-19+i*9,-44+i*3]],PALE,.10);
    p.fill([[-20,0],[-10,-30],[18,-26],[32,0]],WING,1.4*a);p.pop()}
  /** 까치 n이 머무는 동안 [날아드는 때, 떠나는 때]. 도장에 놀라 떠난 까치는 잠시 뒤 돌아오고, 연이 나무에 걸릴 때 또 놀라 날아갔다가 돌아온다 */
  stay(n,t){const b=this.birds[n],bag=this.bag,scare=BLOW+STUCK+.05+.3*n,L=[[b.t,bag?ON+scare:this.STAMP+.06+.08*n]],k=floor((t-ON)/LOOP);
    for(const j of [k-1,k])if(j>=0){const o=ON+j*LOOP;if(!bag)L.push([o+4+3.5*n,o+scare]);L.push([o+43+2.5*n,o+(bag?LOOP+scare:57+1.5*n)])}
    return L.filter(a=>a[0]<=t).pop()||null}
  /** 까치 n이 가지에 앉아 있는가 */
  perched(n,t){const a=this.stay(n,t);return!!a&&t>a[0]+this.birds[n].d&&t<a[1]}
  /** 도장 소리에 움찔 뛰어오른 뒤 오른쪽으로 돌아서 날아간다. 세로 화면의 아래 까치는 인사말을 피해 낮게 난다 */
  flee(p,v,b,n){const {port,W}=this,[X,Y]=b.p,low=port&&n===0,sc=b.s;
    const C=low?[[X,Y],[X+130,Y+120],[X+430,Y+90],[W+260,Y+10]]:port?[[X,Y],[X+120,Y-150],[X+420,Y-250],[W+260,Y-420]]:[[X,Y],[X+90,Y-150],[X+(n?260:330),Y-(n?260:150)],[W+240,n?-150:40]];
    p.slot('bird'+n);let k=max(0,(v-(low?.12:.24))/(n?1.6:1.75));k=k<1?k**1.35:1+(k-1)*1.6;
    if(k<1.02){const B=i=>(1-k)**3*C[0][i]+3*(1-k)**2*k*C[1][i]+3*(1-k)*k*k*C[2][i]+k**3*C[3][i],x=B(0),y=B(1),jolt=v<.34?(low?-6:20)*sin(PI*clamp(v/.34)):0,f=mix(1,-1,smooth(.17,.36,v)),flap=v>.05?(.30+.95*sin(v*25-1.2))*(low?mix(.42,.80,smooth(.2,.7,v)):1):.1;
      p.push(x,y-jolt,0,abs(f)>.06?f:.06,1);this.bird(p,0,0,{flap,r:low?-.22*smooth(.1,.3,v)+.34*smooth(.5,1.2,v):.10+.24*smooth(.2,.6,v)*(1-.6*smooth(.5,1,k)),look:v<.3?.18:0,s:sc});p.pop();
      const e=1-clamp(v/.55);if(e>0&&e<1&&!low)for(const a of [-.95,-.45,.05]){const R=(80+16*(1-e))*.62,x0=x-34*sc,y0=y-52*sc;p.line([[x0+sin(a)*R,y0-cos(a)*R],[x0+sin(a)*(R+17),y0-cos(a)*(R+17)]],3,1.2*min(1,e*2.4))}}
    p.slot('feather'+n);for(let j=0;j<2;j++){const w=v-.22-.16*j,a=1-smooth(2.6,3.6,w);if(w<=0||a<=0)continue;const h=(14+30*j)*sc,x=X+26-44*j+(low?120:0)+sin(w*2.6+j*2+n)*24,y=Y-h+w*(46+9*j);
      p.g.globalAlpha=a;p.push(x,y,cos(w*2.6+j*2+n)*.75+.3,sc);p.fill([[-13,0],[-4,-4.5],[9,-3],[15,0],[8,3],[-4,3.5]],j?WING:DARK,1.35);p.line([[-17,1],[13,0]],1.1,.9,DARK);p.pop();p.g.globalAlpha=1}}
  drawBirds(p,t,q){const {W}=this;
    this.birds.forEach((b,n)=>{const at=this.stay(n,t);if(!at)return;if(t>at[1]){if(t<at[1]+3.9)this.flee(p,t-at[1],b,n);return}p.slot('bird'+n);const [X,Y]=b.p,c=t-this.touch.bird[n];let u=(q-at[0])/b.d;
      if(u<1){u=max(0,u);const e=1-(1-u)**1.7;this.bird(p,mix(W+90,X,e),mix(Y-b.dy,Y,e)-sin(PI*u)*40+14*sin(u*9)*(1-u),{flap:.25+.85*sin(q*(19-5*u)),r:mix(.02,-.18,u),s:b.s})}
      else if(c>=0&&c<CAW){const up=smooth(0,.16,c)*(1-smooth(CAW-.22,CAW,c)),beat=cawing(c);
        this.bird(p,X,Y-up*(16+7*sin(c*21)),{flap:.16+up*(.42+.62*sin(c*34)),look:.20*up,caw:beat,s:b.s,r:.05*up*sin(c*17)})}
      else{const on=t>ON,gone=TASTY in this.touch.fruit;let peck=n?0:on?pecking(turnAt(t),MEALS)*(gone?.45:1):pecking(q)*(c>=CAW?smooth(0,.3,c-CAW):1),look=n||q<10.9?.30*sin(floor(q*1.8)*2.1):q>14.5?-.08+.15*(floor(q*.9)%2):-.08;
        if(on&&gone&&!n)look+=.3*sin(floor(q*1.5)*2.4);const lost=n||on?null:this.missing(),v=lost===null?-1:q-lost;
        if(v>=0){const e=smooth(0,.25,v)*(1-smooth(LOOK-.3,LOOK,v)),down=smooth(.05,.4,v)*(1-smooth(.95,1.15,v))+.8*smooth(1.55,1.8,v)*(1-smooth(2.15,2.4,v)),tilt=.30*smooth(1,1.2,v)*(1-smooth(1.5,1.65,v))+.24*smooth(2.25,2.45,v);
          peck=pecking(min(q,this.touch.fruit[TASTY]))*(1-smooth(0,.3,v))*(lost>10.95?1:0)+.36*down*e;look=mix(look,-.08+tilt+.10*down*(floor(v*5)%2?1:-1),e)}
        this.bird(p,X,Y,{peck,look,s:b.s,tail:floor(q*1.1)%3===0?.05*sin(q*7):0})}})}

  /** 쪼아 먹을 감이 먼저 떨어졌으면 까치가 빈 가지를 살피기 시작하는 때, 아니면 null */
  missing(){const at=this.touch.fruit[TASTY];return at<PECKED?max(10.95,at):null}

  /** 밤눈이 가지에 쌓였다가, 까치가 차고 오르면 그 자리의 눈이 쏟아진다 */
  drawBranchSnow(p,t){const g=smooth(3.2,8.2,t);if(!g)return;const {M,STAMP}=this,night=1-smooth(9,14.5,t);
    M.caps.forEach(([a,y,z],k)=>{p.slot('snow'+k);const b=this.birds[1-k].p,v=t-STAMP-.10-.08*(1-k);
      const h=z.map((h,i)=>{const d=abs(a+i*4-b[0]-8);return h*g*(1-.94*(1-smooth(70,125,d))*smooth(0,.16,v-d/520))}),at=(f,G)=>y.map((Y,i)=>[a+i*4,f(Y,h[i])]).concat(y.map((Y,i)=>[a+i*4,G(Y,h[i])]).reverse()),low=(Y,h)=>Y+min(h*.45,4);
      p.fill(at((Y,h)=>Y-h,low),INDIGO,.02+.20*night,false);
      for(const k of [.55,.40,.22]){p.path(at((Y,h)=>Y-h*k,low),true,false);p.g.fillStyle=p.style(SOFT,.30+.25*night,.42);p.g.fill()}
      const c=p.g;c.lineWidth=1.1;c.strokeStyle=p.style(SOFT,.8,.62);c.beginPath();let on=false;h.forEach((h,i)=>{if(h<1.2){on=false;return}on?c.lineTo(a+i*4,y[i]-h):c.moveTo(a+i*4,y[i]-h);on=true});c.stroke()});
    this.birds.forEach((b,n)=>{const v=t-STAMP-.10-.08*n;if(v<=0||v>2.2)return;p.slot('shed'+n);const [a,y]=M.caps[1-n],[X,Y]=b.p,life=this.port&&n===0?.55:1,f=smooth(0,.25,v)*(1-smooth(.3*life,1.4*life,v));
      if(f>0)p.puff(X+8,Y+20+230*v*v/(.35+v),88+44*v,38+100*min(v,1),.42*f);
      for(const o of this.clumps[n]){const c=v-o.t,L=o.L*life;if(c<=0||c>=L)continue;const x=X+8+o.dx+o.k*c,y0=y[clamp(floor((X+8+o.dx-a)/4),0,y.length-1)]-4+o.V*(c-.28*(1-exp(-c/.28))),r=o.r*(1-(c/L)**3);if(r<.7)continue;
        for(const [e,d] of [[1.1,.42],[0,0]])for(const [i,j,s] of o.b)p.dot(x+i*r,y0+j*r,r*s+e,PALE,d)}})}
  /** 연을 밀고 가는 바람에 위 가지의 눈이 날리고, 연이 걸릴 때 한 움큼 떨어진다 */
  drawGust(p,t){const at=this.windy(t);if(at===null||at>FREE+1.2)return;p.slot('gust');const [a,y]=this.M.caps[0],[X,Y]=this.caught,h=random(71),hitAt=at<TUG?STUCK:FREE;
    for(let i=0;i<46;i++){const hit=i>27,x0=X+(hit?h()*110-55:h()*300-190),t0=hit?hitAt+h()*.12:-.35+h()*1.1,L=.6+.5*h(),r=(1.5+3.4*h()**2),k=h(),c=at-t0;if(c<=0||c>=L)continue;
      const y0=hit?Y+10-40*h():y[clamp(floor((x0-a)/4),0,y.length-1)]-5,x=x0+(hit?30*(k-.3):120+110*k)*c,z=r*(1-(c/L)**3);if(z<.6)continue;const Q=y0+(hit?40*c+320*c*c:-26*c+90*c*c);p.dot(x,Q,z+1,PALE,.42);p.dot(x,Q,z,PALE,0)}}
  /** 첫 눈발이 보이는 세기(0~1). 눈송이는 셰이더가 점 150개로 그린다 */
  flurry(t){return smooth(.8,2,t)*(1-smooth(6.5,9,t))}

  /** 눈밭에서 앞쪽(y가 큰 쪽)일수록 커지는 정도. 아이 크기 1에 맞춘 값 */
  scaleAt(y){return this.port?.00333*(y-1089):.004*(y-552)}
  /** 돌담 윗줄의 높이(scene_seal.py의 top과 같다) */
  wallTop(x){return(this.port?1326:711)+5*sin(x*.013)+3*sin(x*.041)}
  /** 오른쪽 밖에서 뛰어 들어오는 동안 간 정도 */
  come(o,q){const u=clamp((q-o.t)/o.d);return[u,u<.7?u*1.18:mix(.826,1,1-(1-(u-.7)/.3)**2)]}
  /** 막내와 새끼 양들의 술래잡기: [돈 각도, 뛰는 정도]. 두 바퀴 돌고 잠깐 쉰다. 복주머니가 떨어지면 놀라 멈췄다가 다시 뛴다 */
  chase(q){if(q>ON)q=ON+(q-ON)*6*11.2/LOOP;const k=this.kids[2],T0=k.t+k.d+.1,rise=v=>v>0?v-.5*(1-exp(-v/.5)):0,v=q-this.HIT-2.1,w=max(0,min(q,this.HIT)-T0)+rise(v),on=q<this.HIT?1:v>0?1-exp(-v/.5):0,LAP=8.6,E=.09,c=min(1,(w%(LAP+2.6))/LAP);
    const go=c<E?c*c/2/E:c>1-E?1-E-(1-c)**2/2/E:c-E/2,speed=min(1,c/E,(1-c)/E);return[4*PI*go/(1-E),w>0?speed*on:0]}
  /** 동그라미 위의 자리 [x, y, 보는 쪽] */
  round(a,go=1){const [X,Y,A,B]=this.ring,b=PI/2+a,f=clamp(-sin(b)*5,-1,1);return[X+A*cos(b),Y+B*sin(b),!go||abs(f)<.35?(f<0?-1:1)*(go?.35:1):f]}
  /** 아이 i가 그때 있는 자리 */
  kidAt(i,q){const o=this.kids[i],[u,e]=this.come(o,q);let x=mix(o.x0,o.x1,e),y=o.y,s=o.s,f=-1,run=u>0&&u<1?1-smooth(.86,1,u):0,ph=x*.085;
    if(i===2){if(u>=1){const [a,go]=this.chase(q);[x,y,f]=this.round(a,go);run=go;ph=a*this.ring[2]*.085}s=.77*this.scaleAt(y)}
    return{...o,u,x,y,s,f,run,ph}}
  /** 되풀이 구간에서 큰 양 n이 있는 자리. 돌아다니지 않을 때는 idle이 1 */
  stroll(n,t){const o=this.flock[n],p=turnAt(t),L=this.walks[n],home=o.turn?1:-1;let x=o.x1,y=o.y,f=home,since=9,until=9,behind=false,run=0,hop=0,tilt=0,ph=0,from=home,turned=9;
    for(const [a,b,X,Y,over] of L){if(p<a){until=a-p;break}const u=min(1,(p-a)/(b-a)),dir=X>x?1:-1,E=over?0:.15,e=E?(u<E?u*u/2/E:u>1-E?1-E-(1-u)**2/2/E:u-E/2)/(1-E):u,far=abs(X-x),into=Y<y;if(dir!==f){from=f;turned=p-a;f=dir}
      if(u<1){ph=(x+(X-x)*e)*.1;run=over?0:min(1,u/E,(1-u)/E)*(far/(b-a)>55?1:.55);if(over){hop=4*u*(1-u)*(this.port?66:56);tilt=-.34*cos(PI*u);behind=into?u>.5:u<.5}else behind=Y===this.back;x=mix(x,X,e);y=mix(y,Y,e);since=0;until=0;break}
      x=X;y=Y;behind=Y===this.back;since=p-b}
    if(p>L[L.length-1][1]+.8&&f!==home){from=f;f=home;turned=p-L[L.length-1][1]-.8}
    const w=turned<.3?mix(from,f,smooth(0,.3,turned)):f;return{x,y,f:abs(w)<.35?(w<0?-.35:.35):w,behind,run,hop,tilt,ph,idle:behind?0:min(smooth(0,.8,since),smooth(0,.6,until))}}
  /** 양 n이 그때 있는 자리와 몸짓 */
  sheepAt(n,q,t=q){const o=this.flock[n],[u,e]=this.come(o,q),lamb=n>3,up=u>=1;let [x1,y]=[o.x1,o.y],f=-1,run=u>0&&u<1?1-smooth(.88,1,u):0,x,ph,hop=0,graze=0;
    if(o.ring){[x1,y]=this.round(o.ring);if(up){const [a,go]=this.chase(q);[x1,y,f]=this.round(a+o.ring,go);run=go;ph=a*this.ring[2]*.1;hop=max(0,sin(q*6+n*2))*11*max(0,1-go*3)}}
    x=mix(this.W+90,x1,e);ph=ph??x*.1;
    if(up&&!lamb){const w=(q*GRAZES+n*.37)%1;graze=o.calm?0:smooth(.04,.10,w)*(1-smooth(.62,.68,w))*smooth(0,.6,q-o.t-o.d);if(o.turn)f=mix(-1,1,smooth(.1,.4,q-o.t-o.d)),f=abs(f)<.2?.2:f}
    if(up&&o.by===0){const c=q*HOPS%1;x+=15*sin(q*1.3);hop=c<.5?abs(sin(q*5.2))*17:0;f=this.port?-1:1}
    let behind=false,tilt=0;if(t>ON&&!lamb){const w=this.stroll(n,q);x=w.x;y=w.y;f=w.f;run=w.run;ph=w.run?w.ph:ph;hop=w.hop/(o.k*this.scaleAt(y));behind=w.behind;tilt=w.tilt;graze*=w.idle}
    const v=t-this.HIT-.05-abs(x-this.PX)/2200,c=t-this.touch.sheep[n],baa=c>=0&&c<BAA?smooth(0,.12,c)*(1-smooth(BAA-.3,BAA,c)):0;
    if(v>0&&v<.44)hop+=(lamb?46:34)*4*(v/.44)*(1-v/.44);if(v>0&&v<2.2)graze=0;
    return{...o,lamb,n,u,x,y,behind,tilt,s:o.k*this.scaleAt(y),f,run,ph,hop:hop+abs(sin(c*13))*12*baa*(c<.5?1:.35),graze:graze*(1-baa),baa,wow:v>0&&v<1.6}}
  /** 양: 몽글몽글한 털은 종이빛을 남기고, 먹선과 묽은 먹 그늘로 부푼 모양을 잡는다. (0,0)은 발 디딘 자리, 오른쪽을 본다 */
  drawSheep(p,o,q){const {lamb,run,ph,graze,baa}=o,WOOL=mixColor(OCHRE,.8,INK,.05),FACE=mixColor(BROWN,.45,INK,.55),L=lamb?27:23,B=-L-23;
    p.push(o.x,o.y,0,o.f*o.s,o.s);p.push(0,-o.hop-abs(sin(ph*.5))*(lamb?11:6)*run,.09*sin(ph)*run+(o.tilt||0));
    const leg=(x,a,d)=>{p.push(x,-L-3,a);p.fill([[-3.8,-4],[3.8,-4],[2.3,L-5],[3.8,L+3],[-2.8,L+3],[-2.3,L-5]],FACE,d);p.pop()},air=min(1,o.hop/14)*.45,W=sin(ph)*.75*run;
    leg(-24,W-.25*run+air,1);leg(9,-W-air,1);
    p.push(-36,B-4,.5+.25*sin(q*5+o.n)*(run||baa?1:.3));p.fill([[2,-6],[-9,-4],[-13,4],[-8,10],[1,6]],WOOL,.12);p.line([[2,-6],[-9,-4],[-13,4],[-8,10],[1,6]],1.7,.9);p.pop();
    const wool=Array.from({length:20},(_,i)=>{const a=i*PI/10,k=i%2?1.07:.93;return[cos(a)*39*k-1,B+sin(a)*(lamb?21:25)*k]});
    p.fill(wool,WOOL,.10);p.wash([[-35,B+3],[-12,B+9],[14,B+9],[35,B+2],[27,B+19],[0,B+25],[-27,B+19]],INDIGO,.26);p.wash([[-26,B-13],[2,B-19],[22,B-12],[0,B-6]],OCHRE,.16);
    for(const [x,y,r] of [[-20,-5,6],[-3,-11,6.5],[13,-3,6],[-8,6,6],[24,-12,5],[-28,8,4.5],[8,12,5]])p.line([[x-r,y+B],[x-r*.4,y+B-r*.8],[x+r*.6,y+B-r*.5],[x+r*.6,y+B+r*.4],[x-r*.1,y+B+r*.3]],1.3,.55,mixColor(INK,.7,BROWN,.3));
    p.line([...wool,wool[0]],1.8,1);leg(-13,-W-.1*run-air,1.25);leg(21,W+.2*run+air,1.25);
    // 머리: 풀을 뜯을 때는 목을 숙인다
    const hx=mix(39,42,graze),hy=mix(B-17,-10,graze)+1.2*sin(q*9)*(graze>.9?1:0),z=lamb?1.12:1;
    p.fill([[22,B-16],[hx-6,hy-9],[hx+4,hy+3],[hx-6,hy+12],[24,B+14]],WOOL,.12);p.line([[24,B+12],[mix(30,34,graze),mix(B+4,B+20,graze)],[hx-5,hy+11]],1.5,.8);
    p.push(hx,hy,mix(.12,.85,graze)-.38*baa,z);p.fill([[-9,-3],[-17,-8],[-22,-3],[-16,3],[-8,2]],FACE,1.05);
    if(baa>.05)p.fill([[4,5],[15,8+7*baa],[9,13+6*baa],[0,9]],FACE,1.1);
    p.fill([[-9,-9],[2,-11],[13,-3],[19,5],[16,10],[8,10],[-4,8],[-11,2]],FACE,1.05);
    if(baa>.3)p.fill([[7,10],[15,10],[11,12+5*baa]],CINN,.7);
    p.fill([[-12,-5],[-13,-13],[-5,-18],[4,-16],[8,-9],[2,-6],[-5,-3]],WOOL,.09);p.line([[-12,-4],[-14,-12],[-6,-18],[4,-16],[8,-9],[2,-6],[-4,-3]],1.5,.9);
    if(o.horn){p.line([[-3,-9],[-13,-14],[-20,-6],[-15,4],[-7,3],[-8,-3]],5.4,.95,mixColor(OCHRE,.8,BROWN,.45));p.line([[-3,-12],[-14,-17],[-23,-6],[-16,7],[-5,5]],1.2,.9)}
    if(baa>.3)p.line([[2,-4],[5,-6.5],[8,-3.6]],1.6,.02,PALE);else{p.dot(5,-2.5,o.wow?3.4:2.5,PALE,.02);p.dot(5.6,-2.3,o.wow?1.5:1.4,DARK,2)}
    p.dot(16.5,5,1.2,DARK,2);p.pop();p.pop();p.pop()}

  drawKid(p,o,q,i,f,arm,t){const {hop,wow,joy,run,ph}=o,girl=i===1,up=o.u>=1,top=[mixColor(BLUE,.75,INDIGO,.3),[.02,.28,1.25],mixColor(GREEN,.75)][i],low=[mixColor(OCHRE,.5),[.07,1.1875,1.17],mixColor(INDIGO,.4,ROSE,.6)][i],hat=[INDIGO,mixColor(ROSE,1.2,INK,.35),CINN][i];
    const jump=i===2&&up?max(0,sin(q*6.5))*14*(sin(q*2)>0?1:.25)*(1-run):i===0&&up&&!wow&&q*HOPS%1>=.5?abs(sin(q*5.2))*11:0;
    p.push(o.x,o.y,0,f*o.s,o.s);p.push(0,-abs(sin(ph))*5*run-jump-hop,.10*run-(up?.04:0)+o.sway);
    const leg=(x,r)=>{p.push(x,-36,r);p.fill([[-6,0],[6,0],[6,20],[4,30],[-4,30],[-7,14]],girl?mixColor(OCHRE,.4):low,.65);p.fill([[-4,29],[5,29],[12,34],[11,37],[-5,37]],DARK,1.3);p.line([[-6,2],[-7,14],[-4,29]],1.4,.95);p.line([[6,2],[6,18],[4,29]],1.4,.95);p.pop()};
    const armAt=(x,r)=>{p.push(x,-68,r);p.fill([[-6,-2],[5,-2],[7,16],[5,29],[-5,29],[-7,14]],top,.85);p.dot(0,32,4.4,SKIN,.9);p.line([[-6,0],[-7,15],[-5,29],[5,29]],1.4,1);p.line([[6,0],[7,16],[5,29]],1.4,1);p.pop()};
    const L=sin(ph)*.78*run,air=min(1,hop/14);leg(-5,L+.04+.42*air);const chasing=i===2&&up&&run>.3&&!wow;armAt(-7,chasing?-1.25+.2*sin(ph):i===2?up&&!wow?2.5+.35*sin(q*9):wow?2.35+.2*sin(t*22):arm+.25:arm+.25);leg(5,-L-.04-.42*air);
    if(girl){p.fill([[-10,-56],[10,-56],[24,-34],[29,-18],[0,-13],[-29,-18],[-24,-34]],low,.85);p.line([[-10,-56],[-24,-36],[-29,-18],[0,-13],[29,-18],[24,-36],[10,-56]],1.6,1.05);for(const a of [-14,-5,5,14])p.line([[a*.5,-52],[a,-34],[a*1.35,-17]],1.1,.7,mixColor(CINN,.6,INK,.6))}
    const h=girl?-48:-28,m=(h-70)/2,tie=girl?CINN:INDIGO;p.fill([[-10,-75],[0,-77],[10,-75],[17,m],[18,h],[0,h+4],[-18,h],[-17,m]],top,.88);p.line([[-10,-75],[-17,m],[-18,h],[0,h+4],[18,h],[17,m],[10,-75]],1.6,1.1);
    p.line([[-8,-75],[5,-62],[6,(h-60)/2]],3.2,.10,PALE);p.line([[5,-62],[1,-46]],2.6,1,tie);p.line([[5,-62],[11,-47]],2.4,1,tie);
    p.push(1,-76,-.16*(up&&!wow?1:0)+.05*sin(q*2+i));p.fill([[-19,-18],[-14,-34],[2,-39],[17,-31],[20,-16],[12,-1],[-4,1],[-16,-6]],DARK,1.6);
    if(girl){p.line([[-15,-14],[-24,0],[-21,16]],5,1.6,DARK);p.dot(-21,17,3,CINN,1.1)}
    p.fill([[-9,-20],[4,-29],[17,-22],[19,-12],[11,0],[-2,1],[-10,-8]],SKIN,.75);p.dot(-3,-7,4.2,[.05,.5,.62],.9);p.dot(15,-7,3.2,[.05,.5,.62],.9);
    if(wow){for(const X of [2,14]){p.dot(X,-14,4.6,DARK,1.6);p.dot(X,-14,3.6,SKIN,0);p.dot(X+.6,-13.6,2.1,DARK,2)}p.fill([[4.6,-5],[8.5,-8.4],[12.4,-5],[11.6,1.5],[8.5,3.4],[5.4,1.5]],mixColor(CINN,.7,INK,.7),1.5);p.line([[-3,-21],[1,-23.5],[5,-22.5]],1.7,1.3);p.line([[11,-22.5],[15,-23],[18,-20]],1.7,1.3)}
    else if(joy){for(const X of [3,13])p.line([[X-3.2,-12.5],[X,-15.8],[X+3.2,-12.5]],1.9,1.6,DARK);p.fill([[3.6,-7.5],[13.4,-7.5],[12,-2],[8.5,.4],[5,-2]],mixColor(CINN,.8,INK,.5),1.4)}
    else{p.dot(3,-14,1.9,DARK,1.9);p.dot(13,-14,1.9,DARK,1.9);p.line(o.sad?[[5,-3.6],[8.5,-6.4],[12,-3.6]]:[[5,-7],[8.5,-4.5],[12,-7]],1.5,1.2,mixColor(CINN,.6,INK,.6));if(o.sad){p.line([[-1,-19],[3,-21]],1.6,1.2);p.line([[12,-21],[16,-19]],1.6,1.2)}}
    p.push(0,-min(9,hop*.34),.10*min(1,hop/20));p.fill([[-20,-18],[-15,-38],[3,-43],[19,-32],[20,-23],[4,-29],[-9,-21],[-11,-8],[-19,-9]],hat,1);p.line([[19,-21],[5,-27],[-7,-19],[-10,-6]],3.6,1.7,DARK);p.line([[20,-24],[4,-31],[-10,-22],[-12,-9]],2.2,.8,OCHRE);p.dot(0,-44,4.4,hat,1.25);p.line([[-19,-9],[-20,-20],[-15,-38],[3,-43],[19,-32],[20,-24]],1.6,1.05);p.pop();
    if(o.ray>0)for(const a of [-.75,-.05,.65]){const e=62+10*(1-o.ray);p.line([[sin(a)*e,-14-cos(a)*e*.86],[sin(a)*(e+15),-14-cos(a)*(e+15)*.86]],3,1.25*min(1,o.ray*2.2))}
    p.pop();armAt(5,chasing?-1.6-.2*sin(ph):i===2?up?wow?-2.2+.2*sin(t*22+1):-2.5-.35*sin(q*9+1):-L*1.2-.4:arm);p.pop();p.pop()}
  /** 바람이 인 뒤로 지난 시간(-0.4초부터 연이 제자리로 돌아올 때까지), 그 밖에는 null. 처음 30초 안의 바람은 snag일 때만, 그 뒤로는 바퀴마다 한 번 */
  windy(t){let g=t-GUST;if(!this.snag||g<-.4||g>HOME){if(t<ON)return null;g=turnAt(t)-BLOW}return g<-.4||g>HOME?null:g}
  /** 줄을 당기는 힘(0~1). 네 번 당긴다 */
  pull(g){return g===null||g<TUG||g>FREE?0:max(0,sin((g-TUG)*2*PI/.95))}
  /** 다 떠오른 연의 [x, y, 기울기, 크기, 나무 쪽으로 간 정도(0~1), 바람]. o는 연을 잡은 아이 */
  kiteAt(i,o,t,q){const k=this.kites[i],wind=sin(t*.8)*.6+sin(t*1.3+1.3)*.4,e=smooth(k.up[0],k.up[1],t),w=e*(1-e)*4,sw=.35+.65*e;
    let x=mix(o.x+112,k.home[0]+wind*15+sin(t*1.3+i*2)*12,e)+sin(t*3+i)*20*w,y=mix(o.y-92+sin(o.ph)*8,k.home[1]+sin(t*1.9+i)*8,e**.85),r=(sin(t*2.7+i*1.7)*.10+wind*.08)*sw-.08+(1-e)*.5,s=mix(.80,k.s,e);
    const at=this.windy(t);if(at===null)return[x,y,r,s,0,0];const g=smooth(-.4,.2,at)*(1-smooth(STUCK,STUCK+.7,at));
    if(i===0)return[x+(this.port?42:64)*g,y-12*g+sin(t*17)*3*g,r+.34*g+sin(t*15)*.05*g,s,0,g];
    // 감나무는 앞에 있으니, 연은 나무 쪽으로 밀려가며 가까워지는 만큼 커진다. 빠져나오면 툭 떨어졌다가 바람을 타고 제자리로 오른다
    const [X,Y,S]=this.caught,m=clamp(at/STUCK),v=at-STUCK,out=smooth(0,HOME-FREE-.1,at-FREE),a=m*m*(1.6-.6*m)*(1-out),jolt=v>0?exp(-v*4.5)*sin(v*27):0,tug=this.pull(at),fall=at>FREE?sin(PI*out):0;
    return[mix(x,X,a)+jolt*7-tug*5,mix(y,Y,a)-sin(PI*m)*22+abs(jolt)*5+tug*9+fall*(this.port?90:62),mix(r,.52+.035*sin(t*2.3)+.02*sin(t*5.1),a)+sin(m*PI*3)*.34*sin(PI*m)+jolt*.22-tug*.12+fall*.45*sin(t*8),mix(s,S,a),a,g]}
  drawKids(p,t,q){if(t<18)return;const {W,HIT,PX}=this,S=this.kids.map((_,i)=>{const o=this.kidAt(i,q),{x,u}=o,v=t-HIT-.03-abs(x-PX)/2600,c=t-this.touch.kid[i],ha=c>=0&&c<LAUGH&&(v<=0||t-c>=HIT)?smooth(0,.12,c)*(1-smooth(LAUGH-.3,LAUGH,c)):0,bob=abs(sin(c*18))*ha;
      const at=i===1?this.windy(t):null,c1=at===null?-1:at-STUCK,lost=c1>0&&at<FREE,gasp=lost&&c1<.85&&!ha,tug=this.pull(at),glad=at!==null&&at>=FREE?1-smooth(HOME-.5,HOME,at):0;
      return{...o,sad:lost&&!ha,tug,sway:.05*ha*sin(c*18)+(lost&&c1>.85?.035*sin(c1*5):0)-.16*tug,hop:abs(sin(t*6))*15*glad+bob*(i===2?20:8)+(lost&&c1<.4?16*sin(PI*c1/.4):0)+(v>0&&v<.46?128*(v/.46)*(1-v/.46):v>=.46&&v<.70?32*((v-.46)/.24)*(1-(v-.46)/.24):0),wow:v>0&&v<2&&!ha||gasp,joy:v>=2&&!lost||ha>0||i!==1&&u>=1||glad>0,ray:max(v>0?1-v/.95:0,lost?1-c1/.95:0,ha*.55),f:i===2&&!(v>0&&v<2.05)?o.f:PX>x&&i<2?mix(-1,1,smooth(.04,.34,v)):i===2?(PX>x?1:-1):-1}}),flock=this.flock.map((_,n)=>this.sheepAt(n,q,t)).filter(o=>o.u>0);
    for(const o of flock)if(o.behind){p.slot('sheep'+o.n);this.drawSheep(p,o,q);const l=o.x-80*o.s,h=o.x+80*o.s,E=[];for(let x=l;x<h+8;x+=8)E.push([min(x,h),this.wallTop(min(x,h))]);p.erase([...E,[h,o.y+24],[l,o.y+24]])}
    for(const [i,o] of S.entries()){if(o.u<=0)continue;p.slot('track'+i);p.g.globalAlpha=.9;const y=i===2?this.kids[2].y:o.y,to=i===2&&o.u>=1?this.kids[2].x1:o.x;for(let x=W,k=0;x>to+8;x-=22,k++)p.dot(x,y+(k%2?3:-3),2.8*o.s,INDIGO,.32);p.g.globalAlpha=1;p.wash([[o.x-24,o.y+3],[o.x,o.y-3],[o.x+26,o.y+3],[o.x,o.y+9]],INDIGO,.30)}
    for(const o of flock){p.slot('trail'+o.n);const end=o.ring&&o.u>=1?this.round(o.ring)[0]:o.u>=1?o.x1:o.x,y=o.ring?this.round(o.ring)[1]:this.flock[o.n].y;for(let x=W,k=0;x>end+14;x-=19,k++)if(x<end+240)p.dot(x,y+(k%2?2.5:-2.5),1.9*o.s,INDIGO,.28);
      if(o.behind)continue;p.slot('shade'+o.n);const l=o.s*(1-min(.5,o.hop/90));p.wash([[o.x-40*l,o.y+2],[o.x,o.y-5*l],[o.x+42*l,o.y+2],[o.x,o.y+7*l]],INDIGO,.30)}
    // 동그라미를 따라 밟힌 눈
    {const [a]=S[2].u>=1?this.chase(q):[0],N=34;p.slot('ringed');for(let k=0;k<N&&k/N*2*PI<a+1.2;k++){const [x,y]=this.round(k/N*2*PI);if(a>0)p.dot(x,y+(k%2?3:-3),2.5,INDIGO,.26)}}
    const hand=(o,i)=>{const at=i===1?this.windy(t):null,up=at===null?0:smooth(0,STUCK,at)*(1-smooth(FREE,FREE+1,at)),a=mix(-1.75-.2*sin(q*3+i),-2.05-.12*sin(t*5),up)+.95*o.tug;return[a,o.x+o.f*o.s*(5-33*sin(a)),o.y+o.s*(-68-o.hop-(i===0&&o.u>=1&&!o.wow&&q*HOPS%1>=.5?abs(sin(q*5.2))*11:0)+33*cos(a))]};
    this.kites.forEach((k,i)=>{const o=S[i];if(o.u<=0)return;const [,hx,hy]=hand(o,i),e=smooth(k.up[0],k.up[1],t),[x,y,r,size,m,g]=this.kiteAt(i,o,t,q);
      p.slot('string'+i);p.g.globalAlpha=min(1,(q-o.t)*4);p.line([[hx,hy],[mix(hx,x,.5)+26*e+34*max(m,g),mix(hy,y,.5)+46*(.4+.6*e)],[x,y]],mix(1.25,1.7,m),.75,INK,true,true);p.slot('kite'+i);p.g.globalAlpha=min(1,(q-o.t)*4);p.push(x,y,r,size);const NAVY=mixColor(INDIGO,1,BLUE,.3);
      if(i===0){p.fill([[-32,-41],[32,-41],[32,41],[-32,41]],PALE,.06,false);p.fill([[-32,-41],[32,-41],[32,-29],[-32,-29]],NAVY,.9,false);p.fill([[-32,16],[0,16],[0,41],[-32,41]],CINN,.85,false);p.fill([[0,16],[32,16],[32,41],[0,41]],NAVY,.85,false);p.fill([[-13,-29],[13,-29],[9,-19],[0,-16],[-9,-19]],CINN,.9);p.dot(0,0,10,INK,0);p.line(Array.from({length:12},(_,j)=>[cos(j*.582)*10,sin(j*.582)*10]),1.8,1.1);
        for(const l of [[[-32,-41],[32,-41]],[[32,-41],[32,41]],[[32,41],[-32,41]],[[-32,41],[-32,-41]]])p.line(l,1.8,1.05,INK,false);for(const l of [[[-32,-41],[-8,-10]],[[32,-41],[8,-10]],[[-8,10],[-32,41]],[[8,10],[32,41]]])p.line(l,1.1,.6,BROWN,false)}
      else{p.line(Array.from({length:12},(_,j)=>{const v=j/11;return[sin(t*4.4-v*6)*13*v*(1-.5*m)+((1-e)*70+95*g)*v+m*(1-g)*46*v,34+v*mix(mix(34,112,e),70,g)]}),7,.75,CINN);p.fill([[0,-38],[40,0],[0,36],[-40,0]],PALE,.06,false);p.fill([[0,-38],[18,-20],[-18,-20]],ORANGE,.9,false);p.fill([[40,0],[20,-18],[20,18]],CINN,.85,false);p.fill([[-40,0],[-20,-18],[-20,18]],GREEN,.85,false);p.dot(0,2,9,INDIGO,1);
        for(const l of [[[0,-38],[40,0]],[[40,0],[0,36]],[[0,36],[-40,0]],[[-40,0],[0,-38]],[[0,-38],[0,36]]])p.line(l,1.7,1.05,INK,false)}
      p.pop();p.g.globalAlpha=1});
    // 멀리 있는 것부터: 아이들, 양떼, 복주머니를 눈밭의 앞뒤 차례로 그린다
    const all=[...S.map((o,i)=>[o.y,()=>one(o,i)]),...flock.filter(o=>!o.behind).map(o=>[o.y,()=>{p.slot('sheep'+o.n);this.drawSheep(p,o,q)}])];if(this.bag)all.push([this.PY,()=>this.drawPouch(p,t)]);
    const one=(o,i)=>{if(o.u<=0)return;const [a,hx,hy]=hand(o,i);p.slot('kid'+i);this.drawKid(p,o,q,i,o.f,a,t);if(i<2){p.push(hx,hy,t<this.kites[i].up[1]?q*3:0);p.line([[-11,0],[11,0]],3,1.1,BROWN,false);p.fill([[-6,-7],[6,-7],[6,7],[-6,7]],OCHRE,1,false);p.pop()}};
    for(const [,f] of all.sort((a,b)=>a[0]-b[0]))f()}

  /** 떨어지는 감. 떨어지는 동안은 앞에, 눈밭에 박힌 뒤에는 가로 그림에서만 아이들 뒤에 그린다. picture는 감 그림을 이어 붙인 띠 */
  drawFruit(p,t,landed,near){for(const [k,at] of Object.entries(this.touch.fruit)){const o=this.fall(+k,t-at),{x,r,R,v,k:size}=o,u=(t-this.HIT)/.3,y=o.y-(0);if((v>=0)!==landed||landed&&this.near(k)!==near)continue;p.slot((landed?'landed':'fruit')+k);
      const hit=v>=0,d=hit?exp(-v*9)*cos(v*24):0;p.push(x,y+(hit?R:0),0,1+.16*d,1-.20*d);p.push(0,hit?-R:0,r,size,size);if(hit&&v>.02)p.wash([[-1.3,.95],[0,.72],[1.3,.95],[0,1.15]].map(([a,b])=>[a*R/size,b*R/size]),INDIGO,.22);p.g.drawImage(this.drop,k*76,0,76,76,-38,-38,76,76);p.pop();p.pop();
      if(!hit)continue;const c=smooth(0,.1,v);p.fill([[x-R*1.5,y+R*1.02],[x-R*1.02,y+R*.62*c+R*(1-c)],[x-R*.35,y+R*.80],[x+R*.4,y+R*.76],[x+R*1.05,y+R*.58*c+R*(1-c)],[x+R*1.5,y+R*1.02],[x,y+R*1.22]],PALE,.05);p.line([[x-R*1.5,y+R*1.02],[x-R*1.02,y+R*.62*c+R*(1-c)],[x-R*.35,y+R*.80],[x+R*.4,y+R*.76],[x+R*1.05,y+R*.58*c+R*(1-c)],[x+R*1.5,y+R*1.02]],1.5,.55*c,PALE);
      const f=max(0,1-v/.6);if(f>0)p.puff(x,y+R*.5,(34+70*v)*1.2*size,(16+40*v)*1.1*size,.8*f);const h=random(90+ +k);for(let i=0;i<14;i++){const a=h()*2-1,V=(120+190*h())*Math.sqrt(size),z=(1.4+2.6*h())*Math.sqrt(size),T=2*V/1300;if(v<T)p.dot(x+a*(R+150*v*size),y+R-V*v+650*v*v,z,PALE,i%3?.05:.45)}}}
  /** 복주머니 앞쪽 눈밭에 떨어지는 감인가. 주머니보다 앞에 그리고, 주머니가 떨어질 때 함께 튀어 오른다 */
  near(k){return this.bag&&abs(this.M.fruits[k][0]-this.PX)<130}
  /** 따고 v초 뒤 감의 자리. v>=0이면 땅에 닿은 뒤 지난 시간. k는 크기: 가로 그림은 눈밭이 아이들 발치에서 끝나, 떨어지며 멀어져 아이들에 맞는 크기가 되고,
   *  세로 그림은 앞쪽 눈밭에 자리가 있어 아이들보다 한참 앞에 떨어진다 */
  fall(k,s){const [x,y0,q]=this.M.fruits[k],K=1,R=q*K,ground=this.M.H-R*.95-(k*7%5)*(this.port?9:6),SHAKE=.13,g=1500,T=Math.sqrt(2*(ground-y0)/g),u=max(0,s-SHAKE),v=u-T,turn=(k%2?1:-1)*.9;
    return v<0?{x:x+(s<SHAKE?sin(s*60)*2.5:0),y:y0+.5*g*u*u,r:turn*(u/T)**1.5*.55,R:q,k:mix(1,K,(u/T)**2),v}:{x,y:ground,r:turn*(.55+.25*smooth(0,.25,v)),R,k:K,v}}
  /** 글자가 반짝인다: 빛이 지나가는 자리를 따라 글자 위에 별이 돋는다 */
  drawStars(p,t){const c=t-this.touch.text[this.touch.which];if(!(c>=0&&c<SHINE))return;p.slot('stars');const [bx,,bw]=this.touch.box;for(const [x,y,h,z] of this.touch.stars){const u=(c-.10-.85*(x-bx)/bw-h*.18)/.5;if(u<=0||u>=1)continue;const R=(15+17*z)*sin(PI*u),q=R*.16,a=h*.5+u*.5;p.push(x,y,a);const P=[];for(let i=0;i<8;i++){const l=i%2?q:R,b=i*PI/4;P.push([cos(b)*l,sin(b)*l])}
      p.path(P.map(([a,b])=>[a*1.25+Math.sign(a)*1.2,b*1.25+Math.sign(b)*1.2]),true,false);p.g.fillStyle=p.style(GOLD,.95,.95);p.g.fill();p.path(P,true,false);p.g.fillStyle=p.style(PALE,0);p.g.fill();p.pop()}}

  /** (x,y)에서 가장 가까운 것을 고른다. pad는 손가락 크기만큼 넓힌 여유. 아직 없거나 날아간 것은 빠진다 */
  find(x,y,t,pad){const L=[],add=(kind,n,cx,cy,rx,ry)=>{const d=Math.hypot((x-cx)/(rx+pad*.5),(y-cy)/(ry+pad*.5));if(d<1||(rx<pad&&Math.hypot(x-cx,y-cy)<pad))L.push([d,kind,n])},{touch:T,W}=this,q=floor(t*12+1e-6)/12;
    if(t>7.4)this.M.fruits.forEach(([fx,fy,R],k)=>{if(!(k in T.fruit))add('fruit',k,fx,fy,R,R)});
    this.birds.forEach((b,n)=>{if(this.perched(n,t))add('bird',n,b.p[0]+8*b.s,b.p[1]-34*b.s,72*b.s,38*b.s)});
    this.kids.forEach((_,i)=>{const {u,x,y,s}=this.kidAt(i,q);if(u>0&&x<W)add('kid',i,x,y-56*s,34*s,64*s)});
    this.flock.forEach((_,n)=>{const {u,x,y,s,hop,behind}=this.sheepAt(n,q,t);if(u>0&&x<W&&!behind)add('sheep',n,x,y-(42+hop)*s,50*s,40*s)});
    if(t>16)add('sun',0,...this.sun,this.M.SR,this.M.SR);
    if(L.length)return L.sort((a,b)=>a[0]-b[0])[0].slice(1);
    const n=[[11.2,15.4],[16.7,23],[24.3,1e5]].findIndex(([a,b])=>t>a&&t<b),box=n<0?null:this.ink[n].box;return box&&x>box[0]-pad*.4&&x<box[0]+box[2]+pad*.4&&y>box[1]-pad*.4&&y<box[1]+box[3]+pad*.4?['text',n]:null}
  /** 건드린다. 같은 것이 아직 움직이는 중이면 false */
  poke([kind,n],t){const T=this.touch;
    if(kind==='fruit'){T.fruit[n]=t;return true}
    if(kind==='text'){if(t-T.text[n]<SHINE*.8)return false;T.text[n]=t;T.which=n;T.box=this.ink[n].box;T.stars=this.ink[n].points;return true}
    const again={bird:CAW,kid:LAUGH*.75,sheep:BAA*.8,sun:1.1}[kind];if(t-T[kind][n]<again)return false;T[kind][n]=t;return true}
  /** 되풀이 영상이 처음으로 돌아가면, 때가 줄어든 만큼(LOOP) 건드린 때도 앞당긴다. 처음 30초에 걸렸던 연은 지난 일이 된다 */
  age(d){if(d>=LOOP)this.snag=false;const T=this.touch;for(const k in T.fruit)T.fruit[k]-=d;for(const n of ['bird','kid','sheep','sun','text'])T[n]=T[n].map(a=>a-d)}
  /** 마지막으로 건드린 뒤 움직임이 모두 가라앉았는가 */
  calm(t){const T=this.touch;return t-max(...Object.values(T.fruit),...T.bird,...T.kid,...T.sheep,...T.sun,...T.text)>4}
  /** 영상 위에 겹쳐 그릴 자리들 [x,y,너비,높이,진하기]. 비어 있으면 겹쳐 그릴 것이 없다 */
  areas(t){const T=this.touch,o=[],add=(x0,y0,x1,y1,a=1)=>a>0&&o.push([x0,y0,x1-x0,y1-y0,a]),span=(at,len,e=.12)=>{const c=t-at;return c>=0&&c<len+e?min(1,(len+e-c)/e):0};
    const n=T.text.findIndex(at=>t-at>=0&&t-at<SHINE+.1);if(n>=0){const [x,y,w,h]=this.ink[n].box;add(x-34,y-34,x+w+34,y+h+34,min(1,(t-T.text[n])/.1)*span(T.text[n],SHINE))}
    {const a=span(T.sun[0],FLARE),R=this.M.SR*3.6,[x,y]=this.sun;if(a)add(x-R,y-R,x+R,y+R,a)}
    this.birds.forEach((b,n)=>{const [x,y]=b.p,s=b.s;const m=n?null:this.missing();add(x-125*s,y-190*s,x+165*s,y+32*s,t>ON?this.perched(n,t)?max(span(T.bird[n],CAW+.3),!n&&TASTY in T.fruit?1:0):0:t<this.STAMP?max(span(T.bird[n],CAW+.3),m===null?0:span(m,LOOK)):0)});
    const q=floor(t*12+1e-6)/12;this.kids.forEach((_,i)=>{const {x,y,s}=this.kidAt(i,q);add(x-92*s,y-215*s,x+92*s,y+18,span(T.kid[i],LAUGH))});
    this.flock.forEach((_,n)=>{const {x,y,s}=this.sheepAt(n,q,t);add(x-82*s,y-150*s,x+82*s,y+16,span(T.sheep[n],BAA))});
    if(this.snag&&t>GUST-.4&&t<GUST+HOME){const both=t<SNAG+.75||t>GUST+FREE-.1,k=this.kids[both?0:1],girl=this.kids[1],x=min(k.x1-72*k.s,this.kites[both?0:1].home[0]-82);add(x,-20,max(girl.x1+72*girl.s,this.caught[0]+(t<SNAG+1.7?200:75)),girl.y+18)}
    for(const [k,at] of Object.entries(T.fruit)){const [x,y,R]=this.M.fruits[k],f=this.fall(+k,t-at),y1=f.y+f.R*(f.v>=0?1:f.k);add(x-R-26,y-R-30,x+R+26,y+R+26);if(t>at)add(f.x-(f.v>=0?R*1.5+22+60*max(0,1-f.v):R+16),f.y-(f.v>=0?R+22+40*max(0,1-f.v):R+16),f.x+(f.v>=0?R*1.5+22+60*max(0,1-f.v):R+16),y1+(f.v>=0?26:16))}
    return o}

  /** 하늘에서 떨어지는 복주머니와 튀는 눈 */
  drawPouch(p,t){const {PX,PY,PS,M}=this,u=t-this.HIT,FALL=.62;if(u<-FALL)return;
    p.slot('pouch');const e=u<0?1+u/FALL:1,b=u>.10&&u<.40?80*(u-.10)/.30*(1-(u-.10)/.30):0,y=u<0?PY-(1-e*e)*(PY+60*PS):PY+7*PS*smooth(0,.08,u)-b,d=u>=0?exp(-u*7)*cos(u*21):0,sx=u>=0?1+.20*d:.95,sy=u>=0?1-.27*d:1.07,r=u<0?-.20*(1-e):.035*exp(-u*3)*sin(u*17);
    const w=mix(.35,1,e*e);p.wash([[-88*w*PS+PX,PY+5],[PX,PY-6],[PX+88*w*PS,PY+5],[PX,PY+15]],mixColor(INDIGO,1,INK,.3),.42*e*e);
    const RED=[.07,1.25,1.235],GOLD=[.05,.34,1.05],DEEP=mixColor(CINN,.75,INK,.55),sw=.5*sin(t*9)*(u>0?exp(-u*1.6):1),NECK=[[-24,-108],[-50,-130],[-43,-150],[-27,-141],[-13,-154],[0,-143],[14,-154],[27,-141],[44,-149],[50,-129],[24,-108]];
    p.push(PX,y,r,PS*sx,PS*sy);p.fill(NECK,RED,.98);p.line(NECK,2.2,1.1);p.line([[-40,-146],[-26,-137],[-13,-149],[0,-138],[14,-149],[27,-137],[41,-145]],3.2,.8,GOLD);for(const a of [-26,-10,8,25])p.line([[a*.62,-110],[a,-124],[a*1.15,-134]],1.8,.95,DEEP);
    const B=[[-24,-108],[-56,-90],[-76,-54],[-69,-17],[-40,0],[0,3],[40,0],[69,-17],[76,-54],[56,-90],[24,-108]];p.fill(B,RED,.98);p.fill([[-69,-20],[-40,-9],[0,-6],[40,-9],[69,-20],[62,-8],[38,1],[0,4],[-38,1],[-62,-8]],DEEP,.92);
    for(const a of [-1,1]){p.line([[a*20,-105],[a*38,-92],[a*50,-74]],2,.9,DEEP);p.line([[a*9,-106],[a*15,-98],[a*18,-91]],1.8,.85,DEEP)}p.line(B,2.6,1.15);
    const g=p.g;g.beginPath();for(const k of M.glyph){k.forEach(([a,b],i)=>i?g.lineTo(a*88,b*88-49):g.moveTo(a*88,b*88-49));g.closePath()}g.fillStyle=p.style(OCHRE,.05);g.fill('evenodd');
    for(const [a,c] of [[-1,mixColor(BLUE,.85,INDIGO,.2)],[1,GOLD]]){const x=a*62+sw*10;p.line([[a*10,-108],[a*40,-112],[a*58,-98],[x,-70]],3.4,1.05,c);p.push(x,-70,-sw*.35);p.fill([[-5,0],[5,0],[8,28],[0,31],[-8,28]],c,1);for(const k of [-3.5,0,3.5])p.line([[k*.7,4],[k*1.5,27]],1,.8);p.dot(0,-1,5,CINN,1.2);p.pop()}
    p.line([[-27,-107],[0,-103],[27,-107]],6.5,1,GOLD);for(const a of [-1,1]){const q=[[0,-106],[a*17,-118],[a*25,-107],[a*15,-99]];p.fill(q,GOLD,.95);p.line([...q,q[0]],1.4,.9)}p.dot(0,-106,6,CINN,1.25);p.pop();
    if(u<=0)return;const k=smooth(0,.10,u),m=[[-112,9],[-96,-8],[-72,-21],[-46,-10],[-20,-3],[6,-5],[34,-9],[62,-20],[90,-10],[114,9],[60,15],[0,17],[-60,15]];
    p.push(PX,PY+6*PS,0,PS*(.8+.2*k),PS*max(.01,k));p.fill(m,INDIGO,.03);p.line(m.slice(0,10),1.8,.62,PALE);p.line([[-78,-8],[-66,-12],[-54,-5]],1.5,.4,PALE);p.line([[58,-10],[70,-12],[82,-4]],1.5,.4,PALE);p.pop();
    p.slot('splash');const f=max(0,1-u/.85);if(f>0){const g=1-exp(-u*7),ry=(14+62*g)*PS;p.puff(PX,PY-ry*.35,(70+190*g)*PS*1.05,ry*1.05,.9*f**1.3)}
    for(const o of this.splash){const T=2*o.v/1500,q=u-o.w;if(q<=0||q>T+.5)continue;const c=min(q,T),r=o.r*(1-max(0,q-T)/.5);if(r<.8)continue;const x=PX+o.a*60*PS+o.a*o.k*c,y=PY+o.g-o.v*c+750*c*c;p.dot(x,y,r+1.5,PALE,.6);p.dot(x,y,r,PALE,0)}}
  /** 도장이 찍힐 때 튀는 인주 */
  drawSpatter(p,t,x,y){const u=t-this.STAMP;if(u<=0)return;p.slot('spatter');for(const [a,k,r] of this.spatter){const q=(1+(k-1)*smooth(0,.13,u))*this.M.SR;p.dot(x+cos(a)*q,y+sin(a)*q,r,[.05,1.0,1.28],.8*(1-.35*smooth(0,2,u)))}}

  /** 나무 뒤(behind)와 앞(front) 두 장에 나눠 붓질을 적는다 */
  draw(behind,front,t,sun){const q=floor(t*12+1e-6)/12;
    behind.g.reset();this.drawSpatter(behind,t,...sun);this.drawKids(behind,t,q);
    front.g.reset();this.drawBranchSnow(front,t);this.drawGust(front,t);this.drawBirds(front,t,q);this.drawFruit(front,t,true,true);this.drawFruit(front,t,true,false);this.drawFruit(front,t,false);this.drawStars(front,t)}
}
