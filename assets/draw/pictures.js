// 움직이는 그림: 까치, 아이들, 연, 복주머니, 눈. 캔버스에 '물감의 농도'로 그려 셰이더에 넘긴다
// 색은 빛을 빨아들이는 양(빨강, 초록, 파랑)이고, 겹치면 셰이더에서 수채처럼 짙어진다
const DENSITY_MAX=2.4;
const mixColor=(...p)=>{const o=[0,0,0];for(let i=0;i<p.length;i+=2)for(let k=0;k<3;k++)o[k]+=p[i][k]*p[i+1];return o};
const INK=[1,.95,.86],INDIGO=[1.18,.80,.40],ROSE=[.10,.66,.46],OCHRE=[.07,.26,.62],CINN=[.07,1.25,1.30],ORANGE=[.02,.66,1.35],GREEN=[.95,.35,.80],BLUE=[1.15,.55,.18],BROWN=[.45,.85,1.05];
const DARK=[1,.9215,.7912],WING=mixColor(INDIGO,.55,INK,.45),PALE=mixColor(INDIGO,.5,INK,.5),SKIN=[.03,.20,.36],SOFT=mixColor(INDIGO,.6,INK,.4);
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
const {sin,cos,abs,floor,exp,max,min,PI}=Math;
const random=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};

/** 붓: 점들을 부드럽게 이어 칠하거나, 가운데가 굵은 먹선을 긋는다 */
class Pen{
  constructor(canvas){this.c=canvas;this.g=canvas.getContext('2d');this.dirty=false}
  begin(scale){const g=this.g;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,this.c.width,this.c.height);g.setTransform(scale,0,0,scale,0,0);g.globalAlpha=1;this.used=false}
  style(c,d,a=1){this.used=true;const v=c.map(x=>Math.round(Math.sqrt(min(1,max(0,x*d)/DENSITY_MAX))*255));return `rgba(${v[0]},${v[1]},${v[2]},${a})`}
  push(x=0,y=0,r=0,sx=1,sy=sx){const g=this.g;g.save();g.translate(x,y);if(r)g.rotate(r);if(sx!==1||sy!==1)g.scale(sx,sy)}
  pop(){this.g.restore()}
  path(p,closed=true,curved=true){const g=this.g,n=p.length;g.beginPath();g.moveTo(p[0][0],p[0][1]);
    for(let i=0;i<(closed?n:n-1);i++){const at=j=>closed?p[(j+n)%n]:p[clamp(j,0,n-1)],a=at(i-1),b=at(i),c=at(i+1),d=at(i+2);
      curved?g.bezierCurveTo(b[0]+(c[0]-a[0])/6,b[1]+(c[1]-a[1])/6,c[0]-(d[0]-b[0])/6,c[1]-(d[1]-b[1])/6,c[0],c[1]):g.lineTo(c[0],c[1])}}
  fill(p,c,d,curved=true){this.path(p,true,curved);this.g.fillStyle=this.style(c,d);this.g.fill()}
  /** 밑그림을 가리지 않고 얹히는 묽은 물 */
  wash(p,c,d){this.path(p);this.g.fillStyle=this.style(c,d/.4,.4);this.g.fill()}
  dot(x,y,r,c,d){const g=this.g;g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=this.style(c,d);g.fill()}
  line(p,w,d=1.1,c=INK,curved=true){const q=[],n=p.length;
    if(n<3||!curved){for(let i=0;i<n-1;i++)for(let k=0;k<4;k++)q.push([mix(p[i][0],p[i+1][0],k/4),mix(p[i][1],p[i+1][1],k/4)])}
    else for(let i=0;i<n-1;i++){const a=p[max(0,i-1)],b=p[i],e=p[i+1],f=p[min(n-1,i+2)];for(let k=0;k<5;k++){const t=k/5,v=j=>.5*(2*b[j]+(e[j]-a[j])*t+(2*a[j]-5*b[j]+4*e[j]-f[j])*t*t+(3*b[j]-3*e[j]+f[j]-a[j])*t*t*t);q.push([v(0),v(1)])}}
    q.push(p[n-1]);const L=[],R=[],m=q.length;
    for(let i=0;i<m;i++){const a=q[max(0,i-1)],b=q[min(m-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,h=.5*w*(.55+.75*sin(PI*min(1,i/(m-1)*.9+.12))),x=-(b[1]-a[1])/l*h,y=(b[0]-a[0])/l*h;L.push([q[i][0]+x,q[i][1]+y]);R.push([q[i][0]-x,q[i][1]-y])}
    const g=this.g;g.beginPath();L.forEach((v,i)=>i?g.lineTo(v[0],v[1]):g.moveTo(v[0],v[1]));for(let i=m-1;i>=0;i--)g.lineTo(R[i][0],R[i][1]);g.closePath();g.fillStyle=this.style(c,d);g.fill()}
  /** 눈가루처럼 가장자리가 스러지는 흰 덩이 */
  puff(x,y,rx,ry,a){const g=this.g;this.used=true;g.save();g.translate(x,y);g.scale(rx,ry);const s=g.createRadialGradient(0,0,0,0,0,1);for(const [k,v] of [[0,1],[.35,.8],[.7,.3],[1,0]])s.addColorStop(k,`rgba(0,0,0,${v*a})`);g.fillStyle=s;g.fillRect(-1,-1,2,2);g.restore()}
}

/** 한 장면의 움직이는 그림을 그린다. M은 재료 파일에 적힌 자리들, port는 세로 화면 여부, bag은 복주머니 장면 여부 */
class Pictures{
  constructor(M,port,bag){Object.assign(this,{M,port,bag});const W=this.W=M.W;this.STAMP=bag?99:26;this.HIT=bag?26:99;
    [this.PX,this.PY,this.PS]=port?[652,1526,1.05]:[694,872,1.15];
    this.kids=[{t:18,d:3.3,x0:1670,x1:1010,y:878,s:.98},{t:18.8,d:3.1,x0:1670,x1:1190,y:890,s:1.02},{t:19.7,d:3.6,x0:1660,x1:888,y:888,s:.78}];
    this.kites=[{up:[20,24.6],home:[566,88],s:.84},{up:[20.8,25.4],home:[772,76],s:.84}];
    if(port){const x=bag?[288,456,134]:[330,520,170];this.kids.forEach((o,i)=>Object.assign(o,{x0:W+70,x1:x[i],y:[1504,1518,1512][i],s:[1.12,1.16,.90][i]}));this.kites.forEach((o,i)=>Object.assign(o,{home:[[150,150],[352,118]][i],s:1}))}
    this.birds=[{t:8.7,d:1.75,p:M.PERCH,s:port?1.12:1,dy:270},{t:16.5,d:1.5,p:M.PER2,s:port?1:.86,dy:190}];
    const r=random(3);this.flakes=Array.from({length:150},()=>[r(),r(),r(),r(),r()]);
    const q=random(17);this.spatter=Array.from({length:22},()=>[q()*6.28,1.10+.42*q()**2,1+2.6*q()**2]);
    const h=random(26);this.splash=Array.from({length:74},(_,i)=>{const a=(i%2?-1:1)*(.12+.88*h());return{a,v:(230+470*h())*(1.15-.45*abs(a)),k:150+280*h(),r:2.4+6.2*h()**2,g:-12+28*h(),w:.05*h()}});
    this.clumps=[0,1].map(n=>{const c=random(44+n);return Array.from({length:46},()=>{const dx=(c()*2-1)*105;return{dx,r:1.6+5.2*c()**2.2,t:abs(dx)/520+c()*.28,k:dx*(.1+.4*c()),V:300+130*c(),L:.75+.5*c(),b:[0,1,2].map(()=>[(c()+c()-1)*.9,(c()+c()-1)*.8,.45+.35*c()]).concat([[0,0,1]])}})})}

  bird(p,x,y,{flap=null,peck=0,look=0,r=0,s=1,tail=0}={}){p.push(x,y,r,s);
    if(flap===null){for(const X of [-9,5]){p.line([[X+2,-24],[X,-9],[X-1,0]],2.6,1.5,DARK);p.line([[X-8,3],[X-1,0],[X+7,3]],2.2,1.5,DARK,false)}p.push(0,-7,-peck*.72)}
    else{p.push(0,0);this.wing(p,16,-36,flap,.35,.8)}
    p.push(34,-30,.30+tail);p.fill([[0,-7],[60,-6],[100,-3],[102,3],[60,5],[0,6]],DARK,1.75);p.fill([[16,-3],[60,-3],[92,-1],[60,1],[16,1]],mixColor(BLUE,.7,INK,.6),1);p.pop();
    p.fill([[-44,-32],[-34,-54],[-8,-60],[20,-50],[44,-30],[22,-20],[-8,-10],[-34,-16]],DARK,1.8);
    p.fill([[-32,-20],[-18,-28],[6,-26],[20,-20],[-4,-9],[-24,-10]],PALE,.10);
    if(flap===null){p.push(-26,-56,.10);p.fill([[2,14],[16,3],[42,6],[76,24],[48,28],[18,28]],WING,1.55);p.fill([[5,13],[16,5],[32,8],[26,15],[12,18]],PALE,.08);p.line([[20,24],[46,24],[74,24]],2,1.9,DARK);p.pop()}
    p.push(-32,-50,-peck*.85+look);p.fill([[-22,-14],[-48,-4.5],[-22,0]],DARK,2,false);p.fill([[-29,-8],[-22,-21],[-6,-24],[10,-12],[12,8],[-10,8],[-26,2]],DARK,1.85);p.dot(-17,-11,2.5,PALE,.05);p.dot(-17.4,-11,1.4,DARK,2);p.pop();
    p.pop();if(flap!==null)this.wing(p,0,-42,flap,.12,1);p.pop()}
  wing(p,x,y,flap,r,a){p.push(x,y,r,1,flap);
    p.fill([[-26,0],[-38,-46],[-36,-92],[-26,-88],[-18,-94],[-8,-84],[2,-84],[10,-70],[18,-66],[24,-44],[32,-2]],DARK,1.6*a);
    for(let i=0;i<5;i++)p.fill([[-22+i*9,-10],[-27+i*9,-44+i*3],[-24+i*9,-74+i*8],[-19+i*9,-44+i*3]],PALE,.10);
    p.fill([[-20,0],[-10,-30],[18,-26],[32,0]],WING,1.4*a);p.pop()}
  /** 도장 소리에 움찔 뛰어오른 뒤 오른쪽으로 돌아서 날아간다. 세로 화면의 아래 까치는 인사말을 피해 낮게 난다 */
  flee(p,t,b,n){const {port,W}=this,[X,Y]=b.p,v=t-this.STAMP-.06-.08*n,low=port&&n===0,sc=b.s;
    const C=low?[[X,Y],[X+130,Y+120],[X+430,Y+90],[W+260,Y+10]]:port?[[X,Y],[X+120,Y-150],[X+420,Y-250],[W+260,Y-420]]:[[X,Y],[X+90,Y-150],[X+(n?260:330),Y-(n?260:150)],[W+240,n?-150:40]];
    let k=max(0,(v-(low?.12:.24))/(n?1.6:1.75));k=k<1?k**1.35:1+(k-1)*1.6;
    if(k<1.02){const B=i=>(1-k)**3*C[0][i]+3*(1-k)**2*k*C[1][i]+3*(1-k)*k*k*C[2][i]+k**3*C[3][i],x=B(0),y=B(1),jolt=v<.34?(low?-6:20)*sin(PI*clamp(v/.34)):0,f=mix(1,-1,smooth(.17,.36,v)),flap=v>.05?(.30+.95*sin(v*25-1.2))*(low?mix(.42,.80,smooth(.2,.7,v)):1):.1;
      p.push(x,y-jolt,0,abs(f)>.06?f:.06,1);this.bird(p,0,0,{flap,r:low?-.22*smooth(.1,.3,v)+.34*smooth(.5,1.2,v):.10+.24*smooth(.2,.6,v)*(1-.6*smooth(.5,1,k)),look:v<.3?.18:0,s:sc});p.pop();
      const e=1-clamp(v/.55);if(e>0&&e<1&&!low)for(const a of [-.95,-.45,.05]){const R=(80+16*(1-e))*.62,x0=x-34*sc,y0=y-52*sc;p.line([[x0+sin(a)*R,y0-cos(a)*R],[x0+sin(a)*(R+17),y0-cos(a)*(R+17)]],3,1.2*min(1,e*2.4))}}
    for(let j=0;j<2;j++){const w=v-.22-.16*j,a=1-smooth(2.6,3.6,w);if(w<=0||a<=0)continue;const h=(14+30*j)*sc,x=X+26-44*j+(low?120:0)+sin(w*2.6+j*2+n)*24,y=Y-h+w*(46+9*j);
      p.g.globalAlpha=a;p.push(x,y,cos(w*2.6+j*2+n)*.75+.3,sc);p.fill([[-13,0],[-4,-4.5],[9,-3],[15,0],[8,3],[-4,3.5]],j?WING:DARK,1.35);p.line([[-17,1],[13,0]],1.1,.9,DARK);p.pop();p.g.globalAlpha=1}}
  drawBirds(p,t,q){const {STAMP,W}=this;this.birds.forEach((b,n)=>{if(t>STAMP+.06+.08*n)this.flee(p,t,b,n)});
    this.birds.forEach((b,n)=>{if(t<=b.t||t>STAMP+.06+.08*n)return;const [X,Y]=b.p;let u=(q-b.t)/b.d;
      if(u<1){u=max(0,u);const e=1-(1-u)**1.7;this.bird(p,mix(W+90,X,e),mix(Y-b.dy,Y,e)-sin(PI*u)*40+14*sin(u*9)*(1-u),{flap:.25+.85*sin(q*(19-5*u)),r:mix(.02,-.18,u),s:b.s})}
      else{const peck=n?0:max(...[11.3,12.35,13.4].map(a=>smooth(a-.24,a,q)*(1-smooth(a+.10,a+.42,q)))),look=n||q<10.9?.30*sin(floor(q*1.8)*2.1):q>14.5?-.08+.15*(floor(q*.9)%2):-.08;
        this.bird(p,X,Y,{peck,look,s:b.s,tail:floor(q*1.1)%3===0?.05*sin(q*7):0})}})}

  /** 밤눈이 가지에 쌓였다가, 까치가 차고 오르면 그 자리의 눈이 쏟아진다 */
  drawBranchSnow(p,t){const g=smooth(3.2,8.2,t);if(!g)return;const {M,STAMP}=this,night=1-smooth(9,14.5,t);
    M.caps.forEach(([a,y,z],k)=>{const b=this.birds[1-k].p,v=t-STAMP-.10-.08*(1-k);
      const h=z.map((h,i)=>{const d=abs(a+i*4-b[0]-8);return h*g*(1-.94*(1-smooth(70,125,d))*smooth(0,.16,v-d/520))}),at=(f,G)=>y.map((Y,i)=>[a+i*4,f(Y,h[i])]).concat(y.map((Y,i)=>[a+i*4,G(Y,h[i])]).reverse()),low=(Y,h)=>Y+min(h*.45,4);
      p.fill(at((Y,h)=>Y-h,low),INDIGO,.02+.20*night,false);
      for(const k of [.55,.40,.22]){p.path(at((Y,h)=>Y-h*k,low),true,false);p.g.fillStyle=p.style(SOFT,.30+.25*night,.42);p.g.fill()}
      const c=p.g;c.lineWidth=1.1;c.strokeStyle=p.style(SOFT,.8,.62);c.beginPath();let on=false;h.forEach((h,i)=>{if(h<1.2){on=false;return}on?c.lineTo(a+i*4,y[i]-h):c.moveTo(a+i*4,y[i]-h);on=true});c.stroke()});
    this.birds.forEach((b,n)=>{const v=t-STAMP-.10-.08*n;if(v<=0||v>2.2)return;const [a,y]=M.caps[1-n],[X,Y]=b.p,life=this.port&&n===0?.55:1,f=smooth(0,.25,v)*(1-smooth(.3*life,1.4*life,v));
      if(f>0)p.puff(X+8,Y+20+230*v*v/(.35+v),88+44*v,38+100*min(v,1),.42*f);
      for(const o of this.clumps[n]){const c=v-o.t,L=o.L*life;if(c<=0||c>=L)continue;const x=X+8+o.dx+o.k*c,y0=y[clamp(floor((X+8+o.dx-a)/4),0,y.length-1)]-4+o.V*(c-.28*(1-exp(-c/.28))),r=o.r*(1-(c/L)**3);if(r<.7)continue;
        for(const [e,d] of [[1.1,.42],[0,0]])for(const [i,j,s] of o.b)p.dot(x+i*r,y0+j*r,r*s+e,PALE,d)}})}
  drawFlakes(p,t){const f=smooth(.8,2,t)*(1-smooth(6.5,9,t));if(!f)return;const {W}=this,H=this.M.H,g=p.g;p.used=true;for(const [x,y,v,h,z] of this.flakes){g.beginPath();g.arc((x*W+sin(t*.7+h*9)*20+t*8)%(W+20)-10,(y*H+(26+46*v)*t)%(H+20)-10,1.2+2.1*z,0,7);g.fillStyle=`rgba(0,0,0,${(.55+.4*z)*f*.9})`;g.fill()}}

  drawKid(p,o,q,i,f,arm,t){const {hop,wow,joy,run,ph}=o,girl=i===1,up=o.u>=1,top=[mixColor(BLUE,.75,INDIGO,.3),[.02,.28,1.25],mixColor(GREEN,.75)][i],low=[mixColor(OCHRE,.5),[.07,1.1875,1.17],mixColor(INDIGO,.4,ROSE,.6)][i],hat=[INDIGO,mixColor(ROSE,1.2,INK,.35),CINN][i];
    const jump=i===2&&up?max(0,sin(q*6.5))*14*(floor(q/1.6)%2?1:.25):0;
    p.push(o.x,o.y,0,f*o.s,o.s);p.push(0,-abs(sin(ph))*5*run-jump-hop,.10*run-(up?.04:0));
    const leg=(x,r)=>{p.push(x,-36,r);p.fill([[-6,0],[6,0],[6,20],[4,30],[-4,30],[-7,14]],girl?mixColor(OCHRE,.4):low,.65);p.fill([[-4,29],[5,29],[12,34],[11,37],[-5,37]],DARK,1.3);p.line([[-6,2],[-7,14],[-4,29]],1.4,.95);p.line([[6,2],[6,18],[4,29]],1.4,.95);p.pop()};
    const armAt=(x,r)=>{p.push(x,-68,r);p.fill([[-6,-2],[5,-2],[7,16],[5,29],[-5,29],[-7,14]],top,.85);p.dot(0,32,4.4,SKIN,.9);p.line([[-6,0],[-7,15],[-5,29],[5,29]],1.4,1);p.line([[6,0],[7,16],[5,29]],1.4,1);p.pop()};
    const L=sin(ph)*.78*run,air=min(1,hop/14);leg(-5,L+.04+.42*air);armAt(-7,i===2?up&&!wow?2.5+.35*sin(q*9):wow?2.35+.2*sin(t*22):arm+.25:arm+.25);leg(5,-L-.04-.42*air);
    if(girl){p.fill([[-10,-56],[10,-56],[24,-34],[29,-18],[0,-13],[-29,-18],[-24,-34]],low,.85);p.line([[-10,-56],[-24,-36],[-29,-18],[0,-13],[29,-18],[24,-36],[10,-56]],1.6,1.05);for(const a of [-14,-5,5,14])p.line([[a*.5,-52],[a,-34],[a*1.35,-17]],1.1,.7,mixColor(CINN,.6,INK,.6))}
    const h=girl?-48:-28,m=(h-70)/2,tie=girl?CINN:INDIGO;p.fill([[-10,-75],[0,-77],[10,-75],[17,m],[18,h],[0,h+4],[-18,h],[-17,m]],top,.88);p.line([[-10,-75],[-17,m],[-18,h],[0,h+4],[18,h],[17,m],[10,-75]],1.6,1.1);
    p.line([[-8,-75],[5,-62],[6,(h-60)/2]],3.2,.10,PALE);p.line([[5,-62],[1,-46]],2.6,1,tie);p.line([[5,-62],[11,-47]],2.4,1,tie);
    p.push(1,-76,-.16*(up&&!wow?1:0)+.05*sin(q*2+i));p.fill([[-19,-18],[-14,-34],[2,-39],[17,-31],[20,-16],[12,-1],[-4,1],[-16,-6]],DARK,1.6);
    if(girl){p.line([[-15,-14],[-24,0],[-21,16]],5,1.6,DARK);p.dot(-21,17,3,CINN,1.1)}
    p.fill([[-9,-20],[4,-29],[17,-22],[19,-12],[11,0],[-2,1],[-10,-8]],SKIN,.75);p.dot(-3,-7,4.2,[.05,.5,.62],.9);p.dot(15,-7,3.2,[.05,.5,.62],.9);
    if(wow){for(const X of [2,14]){p.dot(X,-14,4.6,DARK,1.6);p.dot(X,-14,3.6,SKIN,0);p.dot(X+.6,-13.6,2.1,DARK,2)}p.fill([[4.6,-5],[8.5,-8.4],[12.4,-5],[11.6,1.5],[8.5,3.4],[5.4,1.5]],mixColor(CINN,.7,INK,.7),1.5);p.line([[-3,-21],[1,-23.5],[5,-22.5]],1.7,1.3);p.line([[11,-22.5],[15,-23],[18,-20]],1.7,1.3)}
    else if(joy){for(const X of [3,13])p.line([[X-3.2,-12.5],[X,-15.8],[X+3.2,-12.5]],1.9,1.6,DARK);p.fill([[3.6,-7.5],[13.4,-7.5],[12,-2],[8.5,.4],[5,-2]],mixColor(CINN,.8,INK,.5),1.4)}
    else{p.dot(3,-14,1.9,DARK,1.9);p.dot(13,-14,1.9,DARK,1.9);p.line([[5,-7],[8.5,-4.5],[12,-7]],1.5,1.2,mixColor(CINN,.6,INK,.6))}
    p.push(0,-min(9,hop*.34),.10*min(1,hop/20));p.fill([[-20,-18],[-15,-38],[3,-43],[19,-32],[20,-23],[4,-29],[-9,-21],[-11,-8],[-19,-9]],hat,1);p.line([[19,-21],[5,-27],[-7,-19],[-10,-6]],3.6,1.7,DARK);p.line([[20,-24],[4,-31],[-10,-22],[-12,-9]],2.2,.8,OCHRE);p.dot(0,-44,4.4,hat,1.25);p.line([[-19,-9],[-20,-20],[-15,-38],[3,-43],[19,-32],[20,-24]],1.6,1.05);p.pop();
    if(o.ray>0)for(const a of [-.75,-.05,.65]){const e=62+10*(1-o.ray);p.line([[sin(a)*e,-14-cos(a)*e*.86],[sin(a)*(e+15),-14-cos(a)*(e+15)*.86]],3,1.25*min(1,o.ray*2.2))}
    p.pop();armAt(5,i===2?up?wow?-2.2+.2*sin(t*22+1):-2.5-.35*sin(q*9+1):-L*1.2-.4:arm);p.pop();p.pop()}
  drawKids(p,t,q){if(t<18)return;const {W,HIT,PX}=this,S=this.kids.map(o=>{const u=clamp((q-o.t)/o.d),e=u<.7?u*1.18:mix(.826,1,1-(1-(u-.7)/.3)**2),x=mix(o.x0,o.x1,e),v=t-HIT-.03-abs(x-PX)/2600;
      return{...o,u,x,run:u>0&&u<1?1-smooth(.86,1,u):0,ph:x*.085,hop:v>0&&v<.46?128*(v/.46)*(1-v/.46):v>=.46&&v<.70?32*((v-.46)/.24)*(1-(v-.46)/.24):0,wow:v>0&&v<2,joy:v>=2,ray:v>0?max(0,1-v/.95):0,f:PX>x?mix(-1,1,smooth(.04,.34,v)):-1}});
    const wind=sin(t*.8)*.6+sin(t*1.35+1.3)*.4;
    for(const o of S){if(o.u<=0)continue;p.g.globalAlpha=.9;for(let x=W,k=0;x>o.x+8;x-=22,k++)p.dot(x,o.y+(k%2?3:-3),2.8*o.s,INDIGO,.32);p.g.globalAlpha=1;p.wash([[o.x-24,o.y+3],[o.x,o.y-3],[o.x+26,o.y+3],[o.x,o.y+9]],INDIGO,.30)}
    const hand=(o,i)=>{const a=-1.75-.2*sin(q*3+i);return[a,o.x+o.f*o.s*(5-33*sin(a)),o.y+o.s*(-68-o.hop+33*cos(a))]};
    this.kites.forEach((k,i)=>{const o=S[i];if(o.u<=0)return;const [,hx,hy]=hand(o,i),e=smooth(k.up[0],k.up[1],t),w=e*(1-e)*4,sw=.35+.65*e,x=mix(o.x+112,k.home[0]+wind*15+sin(t*1.3+i*2)*12,e)+sin(t*3+i)*20*w,y=mix(o.y-92+sin(o.ph)*8,k.home[1]+sin(t*1.9+i)*8,e**.85),r=(sin(t*2.7+i*1.7)*.10+wind*.08)*sw-.08+(1-e)*.5;
      p.g.globalAlpha=min(1,(q-o.t)*4);p.line([[hx,hy],[mix(hx,x,.5)+26*e,mix(hy,y,.5)+46*(.4+.6*e)],[x,y]],1.25,.75);p.push(x,y,r,mix(.80,k.s,e));const NAVY=mixColor(INDIGO,1,BLUE,.3);
      if(i===0){p.fill([[-32,-41],[32,-41],[32,41],[-32,41]],PALE,.06,false);p.fill([[-32,-41],[32,-41],[32,-29],[-32,-29]],NAVY,.9,false);p.fill([[-32,16],[0,16],[0,41],[-32,41]],CINN,.85,false);p.fill([[0,16],[32,16],[32,41],[0,41]],NAVY,.85,false);p.fill([[-13,-29],[13,-29],[9,-19],[0,-16],[-9,-19]],CINN,.9);p.dot(0,0,10,INK,0);p.line(Array.from({length:12},(_,j)=>[cos(j*.582)*10,sin(j*.582)*10]),1.8,1.1);
        for(const l of [[[-32,-41],[32,-41]],[[32,-41],[32,41]],[[32,41],[-32,41]],[[-32,41],[-32,-41]]])p.line(l,1.8,1.05,INK,false);for(const l of [[[-32,-41],[-8,-10]],[[32,-41],[8,-10]],[[-8,10],[-32,41]],[[8,10],[32,41]]])p.line(l,1.1,.6,BROWN,false)}
      else{p.line(Array.from({length:12},(_,j)=>{const v=j/11;return[sin(t*4.4-v*6)*13*v+(1-e)*70*v,34+v*mix(34,112,e)]}),7,.75,CINN);p.fill([[0,-38],[40,0],[0,36],[-40,0]],PALE,.06,false);p.fill([[0,-38],[18,-20],[-18,-20]],ORANGE,.9,false);p.fill([[40,0],[20,-18],[20,18]],CINN,.85,false);p.fill([[-40,0],[-20,-18],[-20,18]],GREEN,.85,false);p.dot(0,2,9,INDIGO,1);
        for(const l of [[[0,-38],[40,0]],[[40,0],[0,36]],[[0,36],[-40,0]],[[-40,0],[0,-38]],[[0,-38],[0,36]]])p.line(l,1.7,1.05,INK,false)}
      p.pop();p.g.globalAlpha=1});
    for(const i of [0,2,1]){const o=S[i];if(o.u<=0)continue;const [a,hx,hy]=hand(o,i);this.drawKid(p,o,q,i,o.f,a,t);if(i<2){p.push(hx,hy,t<this.kites[i].up[1]?q*3:0);p.line([[-11,0],[11,0]],3,1.1,BROWN,false);p.fill([[-6,-7],[6,-7],[6,7],[-6,7]],OCHRE,1,false);p.pop()}}}

  /** 하늘에서 떨어지는 복주머니와 튀는 눈 */
  drawPouch(p,t){const {PX,PY,PS,M}=this,u=t-this.HIT,FALL=.62;if(u<-FALL)return;
    const e=u<0?1+u/FALL:1,b=u>.10&&u<.40?80*(u-.10)/.30*(1-(u-.10)/.30):0,y=u<0?PY-(1-e*e)*(PY+60*PS):PY+7*PS*smooth(0,.08,u)-b,d=u>=0?exp(-u*7)*cos(u*21):0,sx=u>=0?1+.20*d:.95,sy=u>=0?1-.27*d:1.07,r=u<0?-.20*(1-e):.035*exp(-u*3)*sin(u*17);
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
    const f=max(0,1-u/.85);if(f>0){const g=1-exp(-u*7),ry=(14+62*g)*PS;p.puff(PX,PY-ry*.35,(70+190*g)*PS*1.05,ry*1.05,.9*f**1.3)}
    for(const o of this.splash){const T=2*o.v/1500,q=u-o.w;if(q<=0||q>T+.5)continue;const c=min(q,T),r=o.r*(1-max(0,q-T)/.5);if(r<.8)continue;const x=PX+o.a*60*PS+o.a*o.k*c,y=PY+o.g-o.v*c+750*c*c;p.dot(x,y,r+1.5,PALE,.6);p.dot(x,y,r,PALE,0)}}
  /** 도장이 찍힐 때 튀는 인주 */
  drawSpatter(p,t,x,y){const u=t-this.STAMP;if(u<=0)return;for(const [a,k,r] of this.spatter){const q=(1+(k-1)*smooth(0,.13,u))*this.M.SR;p.dot(x+cos(a)*q,y+sin(a)*q,r,[.05,1.0,1.28],.8*(1-.35*smooth(0,2,u)))}}

  /** 나무 뒤(behind)와 앞(front) 두 장에 나눠 그린다 */
  draw(behind,front,scale,t,sun){const q=floor(t*12+1e-6)/12;
    behind.begin(scale);this.drawSpatter(behind,t,...sun);this.drawKids(behind,t,q);if(this.bag)this.drawPouch(behind,t);
    front.begin(scale);this.drawBranchSnow(front,t);this.drawBirds(front,t,q);this.drawFlakes(front,t)}
}
