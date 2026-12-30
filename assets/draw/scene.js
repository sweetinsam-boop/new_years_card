// 수묵담채를 GPU로 그린다. 재료 그림에는 '물감의 농도'와 '물이 닿는 시각'만 있고, 번지고 고이고 마르는 모습은 셰이더가 매 장 계산한다
// 빠르게 그리려고: 재료를 네 칸씩 묶어 읽고, 때마다 필요한 계산만 하는 셰이더로 갈아타며, 움직이는 그림은 달라진 자리만 보낸다
const VERTEX='attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
/** 옮겨 담기: 그림을 다른 그림의 한 칸(채널)에 그대로 옮긴다 */
const COPY_VERTEX='attribute vec2 a;varying vec2 v;uniform vec4 part;void main(){v=part.xy+(a*.5+.5)*part.zw;gl_Position=vec4(a,0.,1.);}';
const COPY='precision highp float;varying vec2 v;uniform sampler2D from;uniform float gray;void main(){vec4 c=texture2D(from,v);gl_FragColor=mix(c,c.rrrr,gray);}';
/** 눈송이 하나가 네모 하나: a는 네모 귀퉁이, b는 (자리, 떨어지는 빠르기, 흔들림), z는 멀고 가까움 */
const FLAKE_VERTEX=M=>`precision highp float;attribute vec2 a;attribute vec4 b;attribute float z;uniform float t,flurry;varying vec2 v;varying vec4 flake;
void main(){float r=1.2+2.1*z;vec2 c=vec2(mod(b.x*${M.W}.+sin(t*.7+b.w*9.)*20.+t*8.,${M.W+20}.),mod(b.y*${M.H}.+(26.+46.*b.z)*t,${M.H+20}.))-10.;flake=vec4(c,r,(.55+.4*z)*flurry*.9);v=(c+a*(r+3.))/vec2(${M.W}.,${M.H}.);gl_Position=vec4(v.x*2.-1.,1.-v.y*2.,0.,1.);}`;
// 원래 한 장에 이어 붙어 있는 재료 16칸의 차례와, 함께 읽히는 것끼리 묶은 네 그림
const TILES=['night','nA','wA','dawn','hot','gold','gA','haloN','sunN','fine','blot','lit','glow','warmG','warmB','warmA'];
const MIX=[['fine','blot','lit','warmA'],['night','nA','glow','sunN'],['wA','dawn','hot','gold'],['haloN','gA','warmG','warmB']];
// 때마다 쓰는 셰이더: 밤, 새벽, 해돋이, 아침부터 끝까지. 다 번져서 결과가 같아진 계산은 뒤로 갈수록 빠진다
const PARTS=[['night',0],['dawn',6],['rise',13.4],['day',16]],SETTLED=34,partAt=t=>PARTS.filter(p=>t>=p[1]).pop()[0];
const BOXES=6;   // 층마다 셰이더에 알려 주는, 그림이 있는 네모의 수
const fragment=(M,part,flake=false)=>{const f=x=>{const s=String(x);return /[.e]/.test(s)?s:s+'.'},v2=a=>`vec2(${a.map(f)})`,v4=a=>`vec4(${a.map(f)})`;const port=M.H>M.W,at=PARTS.findIndex(p=>p[0]===part),dark=at<3,rise=at>1,day=at>2,when=(ok,s)=>ok?s:'';
  const tile=(n,m)=>{const i=MIX.findIndex(g=>g.includes(n));return`(${f(M.R[n][0])}+${m||'m'+i}.${'rgba'[MIX[i].indexOf(n)]}*${f(M.R[n][1]-M.R[n][0])})`};
return `precision highp float;varying vec2 v;
uniform sampler2D mix0T,mix1T,mix2T,mix3T,backT,frontT,grainT,ridgeT,fuT,behindT,inFrontT,greetT,wish1T,wish2T;
uniform float t,stamp,lamp;uniform vec2 sun,moon;uniform float flare,veil;uniform vec3 shine;uniform vec4 win,edge,behindBox[${BOXES}],frontBox[${BOXES}];
${when(flake,'varying vec4 flake;uniform float scale;')}
const vec2 S=${v2([M.W,M.H])};const float SR=${f(M.SR)},MR=${port?'36.':'33.'};
// 색 계산은 휴대폰 GPU가 두 배 빨리 하는 16비트(mediump)로, 자리와 때는 32비트로 한다
const mediump vec3 INK=vec3(1.,.95,.86),INDIGO=vec3(1.18,.80,.40),ROSE=vec3(.10,.66,.46),OCHRE=vec3(.07,.26,.62),CINN=vec3(.07,1.25,1.30),ORANGE=vec3(.02,.66,1.35),BROWN=vec3(.45,.85,1.05);
float st(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}
float sm(float x){return st(0.,1.,x);}
float bump(float x){return exp(-x*x);}
// 물이 닿은 뒤: 스며들고, 물길 끝에 고여 짙어졌다가, 마르며 옅어진다
float wash(float u,float w,float rim,float wet){return sm(u/w)*(1.+rim*bump((u-w*.75)/(w*.55))+wet*exp(-max(u,0.)/1.3));}
bool within(vec4 b,vec2 p){return p.x>b.x&&p.y>b.y&&p.x<b.z&&p.y<b.w;}
bool anyOf(vec4 b[${BOXES}],vec2 p){return ${Array.from({length:BOXES},(_,i)=>`within(b[${i}],p)`).join('||')};}
void lay(inout mediump vec3 acc,sampler2D s,vec2 u,float fineN,float blotN,float gran,float snowy,bool here){
  mediump vec4 c=vec4(0.),b=vec4(0.);
  if(here){u=((u*S-win.xy)+(vec2(fineN,blotN)-.5)*2.6)/win.zw;c=texture2D(s,u);vec2 e=5./win.zw;b=.25*(texture2D(s,u+e)+texture2D(s,u-e)+texture2D(s,u+vec2(e.x,-e.y))+texture2D(s,u+vec2(-e.x,e.y)));}
  ${when(flake,'c.rgb*=1.-snowy;c.a+=snowy*(1.-c.a);')}
  if(b.a+c.a<.004)return;mediump vec3 d=c.a>.004?c.rgb/c.a:vec3(0.),q=b.a>.004?b.rgb/b.a:vec3(0.);d=d*d*2.4*c.a;q=q*q*2.4*b.a;
  acc=acc*(1.-.94*c.a)+d*gran*(.80+.42*blotN)+q*(1.-c.a)*st(.40,.65,fineN)*.22;}
// 붓글씨: 글자가 번져 나오고, 글 뒤에는 종이빛이 옅게 깔린다
void letters(inout mediump vec3 acc,sampler2D s,vec4 box,vec2 p,float u,float fade,float dark,float light,float s0){
  vec2 q=(p-box.xy)/box.zw;if(q.x<0.||q.y<0.||q.x>1.||q.y>1.||u<=0.||fade<=0.)return;q.x=clamp(q.x,.002,.998);
  vec3 m=texture2D(s,q).rgb;float a=m.g*2.2;
  acc*=1.-light*m.b*sm((u-a+.1)/.6)*fade;mediump vec3 k=INK*m.r*dark*wash(u-a,.33,.45,.2)*fade;if(s0>=0.){float w=bump((q.x+.22*q.y-s0*1.5+.12)/.13);k=mix(k,OCHRE*k.r*1.05+ORANGE*k.r*.12,w);}acc+=k;}
void main(){
  vec2 p=v*S;vec4 m0=texture2D(mix0T,v),m2=texture2D(mix2T,v),${when(dark,'m1=texture2D(mix1T,v),')}${when(rise,'m3=texture2D(mix3T,v),')}grain=texture2D(grainT,v),back=texture2D(backT,v),tree=texture2D(frontT,v);
  float F=${tile('fine')},B=${tile('blot')},snowy=0.;
  ${when(flake,'snowy=flake.w*clamp((flake.z-length(p+(vec2(F,B)-.5)*2.6-flake.xy))*scale+.5,0.,1.);if(snowy<=0.)discard;')}
  float g=grain.r*1.1+.5,both=grain.b,up=step(p.y,p.x<${f(M.roofX)}?${f(M.roofY)}:${f(M.fruitY)}),fruit=both*up,snow=both-fruit,solid=grain.g,lt=${tile('lit')};
  mediump vec3 acc=vec3(0.);
  float washed=${tile('wA')};
  // 밤: 번져 들어왔다가 해 쪽에서 물이 번지며 씻긴다. 달과 눈은 종이를 비워 둔다
  ${when(dark,`{
    float u=t-${tile('nA')},f=sm(u/.9)*(1.+.55*bump((u-.7)/.38)),w=t-washed,k=(1.-sm(w/2.2))*(1.+.75*bump((w+.25)/.34)*step(6.,t));
    float N=${tile('night')}*f*k*g*(1.-.5*snow)*(1.-.8*lt*st(1.8,2.8,t))*(1.-.62*fruit*st(5.4,6.8,t))*(1.-.45*${tile('glow')}*st(2.,3.,t));
    vec2 d=p-moon;float r=length(d);
    if(r<190.){vec2 o=fract((d+vec2(260.,240.))/S);vec4 o3=texture2D(mix3T,o),o1=texture2D(mix1T,o);float n1=${tile('haloN','o3')},n2=${tile('sunN','o1')},e=r*(1.+.48*(n1-.5)+.16*(n2-.5))+(F-.5)*5.,fade=1.-st(150.,186.,r);
      N*=(1.-((1.-st(20.,120.,e))*.44+(1.-st(70.,128.,e))*.14)*(.75+.5*n2)*fade)*(1.+bump((e-122.)/19.)*(.05+.26*st(.35,.75,n1))*fade);}
    r+=(F-.5)*2.4;float moonlit=st(-2.2,2.2,-d.x*.80+d.y*.60+2.)*(1.-st(MR-2.,MR+1.5,r));N*=(1.-.93*moonlit)*(1.-.16*(1.-st(MR-2.,MR+2.,r)));
    acc+=N*(INDIGO*.92+INK*.20)+vec3(0.,.07,.30)*moonlit*f*k;}`)}
  // 새벽빛과 아침빛
  ${when(at>0,`{float u=t-(washed-.35+.5*(B-.5)),f=sm(u/1.4)*(1.+.45*bump((u-1.)/.5));acc+=${tile('dawn')}*g*f*(1.-.8*st(16.,22.,t))*(1.-.55*snow)*(ROSE*(.80+.15*${tile('hot')})+ORANGE*(.12+.42*${tile('hot')}));}`)}
  ${when(rise,`if(t>14.)acc+=${tile('gold')}*g*sm((t-${tile('gA')})/1.8)*(OCHRE*.70+ORANGE*.09)*(1.-.4*snow);
  // 해: 진사 한 방울이 산 너머에서 번져 오른다
  {vec2 d=p-sun;float r=length(d),q=st(13.4,16.5,t);if(r<3.2*(70.+120.*q)){float ridge=${f(M.ridgeLow)}+texture2D(ridgeT,vec2(v.x,.5)).r*${f(M.ridgeSpan)},vis=1.-st(-3.,4.,p.y-ridge+(F-.5)*3.),u=t-stamp,R=SR*(u>0.?1.-.07*exp(-u*7.)*cos(u*20.):1.),e=r/R*(1.+.07*(${tile('sunN','texture2D(mix1T,v)')}-.5)*2.);
    float disc=(1.-st(.95,1.05,e+(F-.5)*.05))*(.80+.25*e*e+.21*bump((e-.94)/.05))*st(13.6,14.6,t),bleed=bump(r/(70.+120.*q))*(.35+.9*${tile('haloN')})*.36*q*(1.-.35*st(18.,23.,t)),D=(disc*vis+bleed*(1.-disc)*(.45+.55*vis))*g;
    if(u>0.){vec2 z=d/(2.*SR)+.5;float ch=(z.x>0.&&z.y>0.&&z.x<1.&&z.y<1.)?texture2D(fuT,z).r:0.;D=D*(1.-.96*ch*(.86+.14*st(.2,.4,F)))+.40*bump((e-1.)/.035)*(.4+.9*F)*(1.-.5*sm(u/1.5))*g;}
    acc*=1.-.85*disc*vis;acc+=D*(CINN*.80+ORANGE*.45);
    if(u>-.5&&u<.6){float h=u<0.?1.-pow(sm((u+.5)/.5),2.):sm((u-.10)/.5),ed=.04+.45*h;acc+=(1.-st(1.-ed,1.+ed,length(d-vec2(46.,64.)*h)/(SR*(1.04+.75*h))))*.62*pow(1.-h,1.2)*(INK*.55+BROWN*.75);}}}`)}
  // 해를 누르면 잠깐 밝아지며 둘레로 빛살이 번진다
  ${when(rise,`if(flare>0.){vec2 d=p-sun;float r=length(d)/SR,a=atan(d.y,d.x),far=1.-st(2.4,3.4,r),ray=pow(.5+.5*cos(a*9.+t*1.6),5.)*st(1.05,1.35,r)*(1.-st(1.5,2.9,r+(F-.5)*.35));acc*=1.-flare*far*(.62*exp(-r*r*.42)+.50*ray);acc=mix(acc,vec3(.0,.10+.16*r*r,.42+.4*r*r)+.10*acc,flare*(1.-st(.9,1.08,r+(F-.5)*.06))*.85);}`)}
  // 창에 켠 불
  acc.g+=lt*.20*lamp;acc.b+=lt*.95*lamp${when(at<2,`+${tile('glow')}*.20*lamp*step(t,12.)`)};
  // 산과 마을, 아침 햇살을 받은 산등성이
  acc+=back.rgb*back.rgb*${f(M.DB)}${when(dark,`*wash(t-back.a*${f(M.TB)},.55,.45,.24)`)};
  ${when(rise,`if(t>14.)acc+=vec3(${tile('warmG')}*.18,${tile('warmG')},${tile('warmB')})*wash(t-${tile('warmA')},1.2,.3,.22);`)}
  lay(acc,behindT,v,F,B,g,0.,anyOf(behindBox,p));
  // 감나무
  ${dark?`float tf=tree.a*${f(M.TF)};acc*=(1.-.72*st(1.2,3.,t)*solid)*(1.-.80*fruit*sm((t-tf)/.35));`:'acc*=(1.-.72*solid)*(1.-.80*fruit);'}
  acc+=tree.rgb*tree.rgb*${f(M.DF)}${when(dark,'*wash(t-tf,.40,.40,.24)')};
  ${when(at===1||at===2,`letters(acc,wish1T,${v4(M.wish)},p,t-10.9,1.-sm((t-15.2)/.8),1.5,.5,shine.x);`)}${when(day,`letters(acc,wish2T,${v4(M.wish)},p,t-16.4,1.-sm((t-22.8)/.8),1.5,.5,shine.y);letters(acc,greetT,${v4(M.greet)},p,t-24.,1.,1.75,.12,shine.z);`)}
  lay(acc,inFrontT,v,F,B,g,snowy,anyOf(frontBox,p));
  mediump vec3 paper=vec3(.962,.940,.890)*(1.+.115*(g-1.)+.012*(B-.5));
  // 영상 위에 겹칠 때는 자리의 가장자리를 부드럽게 푼다(화면 끝에 닿은 쪽은 그대로)
  vec2 lo=mix(smoothstep(vec2(0.),vec2(12.),p-edge.xy),vec2(1.),step(edge.xy,vec2(0.))),hi=mix(smoothstep(vec2(0.),vec2(12.),edge.xy+edge.zw-p),vec2(1.),step(S,edge.xy+edge.zw));float al=veil*lo.x*lo.y*hi.x*hi.y;
  gl_FragColor=vec4(paper*exp(-max(acc,-.03))*al,al);}`};

// read: 그린 것을 곧 읽어 올 종이. GPU를 거치지 않아 읽을 때 기다리지 않는다
const sheet=(w,h,read=false)=>{const c=typeof document==='undefined'?new OffscreenCanvas(w,h):document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d',{willReadFrequently:read})};
/** 네모 둘을 함께 감싼 네모와, 네모의 넓이 */
const hull=(a,b)=>[min(a[0],b[0]),min(a[1],b[1]),max(a[2],b[2]),max(a[3],b[3])],area=b=>max(0,b[2]-b[0])*max(0,b[3]-b[1]);
/** 합쳐도 거의 넓어지지 않는 네모끼리 합치고, 그래도 most개보다 많으면 덜 넓어지는 것부터 합친다 */
function gather(boxes,most,slack=1.1){const L=boxes.map(b=>b.slice());for(;;){let best=1/0,at=null;for(let i=0;i<L.length;i++)for(let j=0;j<i;j++){const u=area(hull(L[i],L[j])),own=area(L[i])+area(L[j]),cost=u-own*slack;if(cost<best){best=cost;at=[i,j]}}
  if(!at||best>0&&L.length<=most)return L;const [i,j]=at;L[j]=hull(L[i],L[j]);L.splice(i,1)}}

/** 셈한 숫자를 그림 종이에 옮긴다 */
const plain=({w,h,data})=>{const g=sheet(w,h);g.putImageData(new ImageData(new Uint8ClampedArray(data.buffer,data.byteOffset,data.length),w,h),0,0);return g.canvas};
/** 글자 그림(왼쪽 3분의 1이 농도)에서 먹이 있는 자리와 그 둘레를 찾는다 */
function points(m,[x,y,w,h]){const q=6,W=Math.ceil(w/q),H=Math.ceil(h/q),g=sheet(W,H,true),own=m.data&&plain(m);g.drawImage(own||m,0,0,own?m.w:m.width/3,own?m.h:m.height,0,0,W,H);const d=g.getImageData(0,0,W,H).data,all=[],r=random(5);
  for(let j=0;j<H;j++)for(let i=0;i<W;i++)if(d[(j*W+i)*4]>110)all.push([x+(i+.5)*q,y+(j+.5)*q]);if(!all.length)return{box:null,points:[]};
  const xs=all.map(a=>a[0]),ys=all.map(a=>a[1]),X=Math.min(...xs),Y=Math.min(...ys);return{box:[X,Y,Math.max(...xs)-X,Math.max(...ys)-Y],points:Array.from({length:22},()=>all[r()*all.length|0].map((a,k)=>a+(r()-.5)*(k?40:46)).concat(r(),r()))}}
// 종이 크기의 가짓수를 줄여 자주 다시 쓰게, 길이를 64의 배수로 맞춘다
const fit=(a,b,most)=>{const n=min(most,Math.ceil((b-a)/64)*64),from=min(a,most-n);return[from,from+n]};
/** 움직이는 그림 한 층. 같은 크기의 그림 두 장을 번갈아 고쳐, GPU가 아직 읽고 있는 그림을 건드리지 않는다 */
class Layer{
  constructor(scene,name){Object.assign(this,{scene,name,pen:new Pen,sheets:new Map,w:0,h:0,pages:[],now:0,boxes:[]})}
  /** 그림에서 달라진 자리만 새로 칠해 보낸다 */
  sync(w,h){const {scene,pen:{g:tape},name}=this,{gl,M}=scene,sx=w/M.W,sy=h/M.H,slots=tape.slots.filter(o=>o.boxes.length);
    if(this.w!==w||this.h!==h){this.w=w;this.h=h;this.pages=[0,1].map(i=>({seen:new Map,texture:scene.blank(name+i,w,h)}))}
    const stale=page=>{const L=[],seen=new Map;for(const o of slots){seen.set(o.name,o);const old=page.seen.get(o.name);if(old&&old.hash===o.hash)continue;L.push(...o.boxes);if(old)L.push(...old.boxes)}for(const [n,o] of page.seen)if(!seen.has(n))L.push(...o.boxes);return L};
    let dirty=stale(this.pages[this.now]);if(dirty.length){this.now^=1;const page=this.pages[this.now];dirty=stale(page);page.seen=new Map(slots.map(o=>[o.name,{hash:o.hash,boxes:o.boxes}]));
      const G=32,cells=dirty.map(b=>[max(0,floor(b[0]*sx/G)*G),max(0,floor(b[1]*sy/G)*G),min(w,Math.ceil(b[2]*sx/G)*G),min(h,Math.ceil(b[3]*sy/G)*G)]).filter(b=>b[2]>b[0]&&b[3]>b[1]);
      gl.activeTexture(gl.TEXTURE0+UNIT[name]);gl.bindTexture(gl.TEXTURE_2D,page.texture);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
      // 네모가 많으면 보내는 횟수와 거듭 칠하는 일이 늘고, 크면 보내는 양이 는다. 겹치는 것끼리만 합쳐 여덟 안쪽으로 줄인다
      for(const b of gather(cells,8,1.1)){const [x0,x1]=fit(b[0],b[2],w),[y0,y1]=fit(b[1],b[3],h),g=this.sheet(x1-x0,y1-y0);tape.play(g,sx,sy,x0,y0,[x0/sx,y0/sy,x1/sx,y1/sy]);gl.texSubImage2D(gl.TEXTURE_2D,0,x0,y0,gl.RGBA,gl.UNSIGNED_BYTE,g.canvas)}
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);this.boxes=gather(slots.flatMap(o=>o.boxes),BOXES)}
    gl.activeTexture(gl.TEXTURE0+UNIT[name]);gl.bindTexture(gl.TEXTURE_2D,this.pages[this.now].texture)}
  /** 영상 위에 겹칠 때: window 자리만 따로 칠해 보낸다 */
  crop(k,[x,y,w,h]){const {gl}=this.scene,W=Math.ceil(w*k),H=Math.ceil(h*k),g=this.sheet(W,H),sx=W/w,sy=H/h;this.pen.g.play(g,sx,sy,x*sx,y*sy,[x,y,x+w,y+h]);
    gl.activeTexture(gl.TEXTURE0+UNIT.spare);this.part=this.part||this.scene.texture(gl.LINEAR);this.scene.bind(UNIT[this.name],this.part);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,g.canvas);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)}
  /** 빈 종이. 크기별로 스물네 장까지 다시 쓴다 */
  sheet(w,h){const key=w+'x'+h,S=this.sheets;let g=S.get(key);if(g){S.delete(key);g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,h)}else{if(S.size>23)S.delete(S.keys().next().value);g=sheet(w,h)}S.set(key,g);return g}
}

// 텍스처를 꽂아 두는 자리. 14는 옮겨 담을 때와 다 그린 배경을 읽을 때 쓴다
const UNIT=Object.fromEntries(['mix0','mix1','mix2','mix3','back','front','grain','ridge','fu','greet','wish1','wish2','behind','inFront','spare'].map((n,i)=>[n,i]));
/** 그림을 받아 화면에 그리는 무대. load()로 재료를 받고 set()으로 덕담을 고른 뒤 draw(초)로 한 장을 그린다 */
class Scene{
  constructor(canvas,path=name=>name){this.canvas=canvas;this.path=path;this.gl=null;this.quality=1}
  static supported(){try{const g=document.createElement('canvas').getContext('webgl');if(!g)return false;const ok=g.getParameter(g.MAX_TEXTURE_IMAGE_UNITS)>=15&&g.getParameter(g.MAX_TEXTURE_SIZE)>=3200&&g.getShaderPrecisionFormat(g.FRAGMENT_SHADER,g.HIGH_FLOAT).precision>=23;const l=g.getExtension('WEBGL_lose_context');l&&l.loseContext();return ok}catch{return false}}
  start(){const gl=this.gl=this.canvas.getContext('webgl',{alpha:true,antialias:false,depth:false,stencil:false,powerPreference:'high-performance'});if(!gl)throw new Error('webgl');
    this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true;this.onlost&&this.onlost()});
    this.screen=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.screen);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.DITHER);
    this.frame=gl.createFramebuffer();this.copier=this.finish(this.compile(COPY_VERTEX,COPY),['from','part','gray']);gl.uniform1i(this.copier.u.from,UNIT.spare)}
  /** 컴파일을 맡겨 두고, 결과는 finish에서 한꺼번에 묻는다(그 사이 브라우저가 나란히 처리한다) */
  compile(vertex,source){const gl=this.gl,p=gl.createProgram(),shaders=[[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,source]].map(([k,s])=>{const o=gl.createShader(k);gl.shaderSource(o,s);gl.compileShader(o);gl.attachShader(p,o);return o});['a','b','z'].forEach((n,i)=>gl.bindAttribLocation(p,i,n));gl.linkProgram(p);return{p,shaders}}
  finish({p,shaders},names){const gl=this.gl;if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(shaders.map(o=>gl.getShaderInfoLog(o)).join('')+gl.getProgramInfoLog(p));shaders.forEach(o=>gl.deleteShader(o));gl.useProgram(p);return{p,u:Object.fromEntries(names.map(n=>[n,gl.getUniformLocation(p,n)]))}}
  bind(unit,texture){const gl=this.gl;gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,texture)}
  texture(filter){const gl=this.gl,o=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,o);for(const [k,v] of [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,filter],[gl.TEXTURE_MAG_FILTER,filter]])gl.texParameteri(gl.TEXTURE_2D,k,v);return o}
  /** 비어 있는 그림을 만든다. 같은 이름의 옛 그림은 지운다 */
  blank(name,w,h,filter=this.gl.LINEAR){const gl=this.gl,T=this.textures;if(T[name])gl.deleteTexture(T[name].tex);gl.activeTexture(gl.TEXTURE0+UNIT.spare);const tex=this.texture(filter);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);T[name]={tex,w,h,size:w*h*4};return tex}
  /** 그림 image를 name의 한 칸들에 옮겨 담는다. jobs: [name, 칸(rgba), image에서 읽을 자리(0~1)] */
  pour(image,jobs){const gl=this.gl,{p,u}=this.copier;this.bind(UNIT.spare,null);const tex=this.texture(gl.NEAREST);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);gl.useProgram(p);gl.disable(gl.BLEND);gl.disable(gl.SCISSOR_TEST);
    for(const [name,channels,part] of jobs){const o=this.textures[name];this.target(o);gl.uniform1f(u.gray,channels==='rgb'?0:1);gl.uniform4f(u.part,...part||[0,0,1,1]);gl.colorMask(...[...'rgba'].map(c=>channels.includes(c)));gl.drawArrays(gl.TRIANGLES,0,3)}
    gl.colorMask(true,true,true,true);this.target(null);gl.deleteTexture(tex)}
  /** 그려 넣을 곳을 고른다. 없으면 화면 */
  target(o){const gl=this.gl;gl.bindFramebuffer(gl.FRAMEBUFFER,o?this.frame:null);if(o)gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,o.tex,0);gl.viewport(0,0,o?o.w:this.canvas.width,o?o.h:this.canvas.height)}
  image(name){const src=window.PAINT[this.side].pictures[name];
    if(typeof document==='undefined'){const [head,body]=src.split(','),s=atob(body);return createImageBitmap(new Blob([Uint8Array.from(s,c=>c.charCodeAt(0))],{type:head.slice(5,head.indexOf(';'))}),{colorSpaceConversion:'none'})}
    return new Promise((ok,no)=>{const m=new Image;m.onload=()=>m.decode?m.decode().then(()=>ok(m),()=>ok(m)):ok(m);m.onerror=()=>no(new Error(name));m.src=src})}
  materials(side){const have=()=>window.PAINT&&window.PAINT[side]&&window.PAINT[side].places,url=this.path(`paint-${side}.js`);return new Promise((ok,no)=>{if(have())return ok(have());const fail=()=>{this.side='';no(new Error('재료를 받지 못함'))};
    if(typeof document==='undefined'){try{importScripts(url);ok(have())}catch{fail()}return}
    const s=document.createElement('script');s.onload=()=>ok(have());s.onerror=()=>{s.remove();fail()};s.src=url;document.head.append(s)})}
  /** 방향('l' 가로, 'p' 세로)의 재료를 받는다. raw는 이 기기가 셈한 재료이고, 없으면 구워 둔 그림 파일을 받는다 */
  load(side,raw=null){if(this.side===side)return this.ready;this.side=side;return this.ready=this.fetch(side,raw)}
  async fetch(side,raw){const M=raw?raw.M:await this.materials(side),lo=Math.min(...M.ridge),hi=Math.max(...M.ridge);M.ridgeLow=lo;M.ridgeSpan=hi-lo;
    const names=['mix','gran','hide','snow','back','tb','front','tf','fu','greet'],files=raw||Object.fromEntries((await Promise.all(names.map(n=>this.image(n)))).map((m,i)=>[names[i],m]));
    if(this.side!==side)return this.ready;this.raw=raw;const wide=m=>raw?m.w:m.width,high=m=>raw?m.h:m.height;
    if(!this.gl)this.start();const gl=this.gl,{W,H}=M;for(const o of Object.values(this.textures||{}))gl.deleteTexture(o.tex);this.textures={};this.M=M;this.wish=0;
    for(let i=0;i<4;i++)this.blank('mix'+i,W/2,H/2);for(const n of ['back','front','grain'])this.blank(n,W,H);this.blank('fu',wide(files.fu),high(files.fu));this.blank('greet',raw?files.greet.w:files.greet.width/3,high(files.greet));for(const n of ['wish1','wish2'])this.blank(n,M.wish[2],M.wish[3]);
    if(raw){raw.mixes.forEach((m,i)=>this.put('mix'+i,m));for(const n of ['back','front','grain'])this.put(n,raw[n]);this.put('fu',raw.fu.data)}else{this.pour(files.mix,TILES.map((n,i)=>{const at=MIX.findIndex(g=>g.includes(n));return['mix'+at,'rgba'[MIX[at].indexOf(n)],[i%4/4,floor(i/4)/4,1/4,1/4]]}));
    for(const [n,to,c] of [['gran','grain','r'],['hide','grain','g'],['snow','grain','b'],['back','back','rgb'],['tb','back','a'],['front','front','rgb'],['tf','front','a'],['fu','fu','rgb']])this.pour(files[n],[[to,c]])}this.thirds(files.greet,'greet');
    this.bind(UNIT.ridge,null);const ridge=this.texture(gl.LINEAR);gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,M.ridge.length,1,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,Uint8Array.from(M.ridge,y=>Math.round((y-lo)/(hi-lo)*255)));this.textures.ridge={tex:ridge,size:M.ridge.length};
    for(const o of Object.values(this.programs||{}))gl.deleteProgram(o.p);const jobs=[...PARTS.map(([n])=>[n,this.compile(VERTEX,fragment(M,n))]),...['night','dawn'].map(n=>[n+'Flakes',this.compile(FLAKE_VERTEX(M),fragment(M,n,true))])];
    this.programs=Object.fromEntries(jobs.map(([n,o])=>[n,this.finish(o,['t','stamp','lamp','sun','moon','flare','veil','shine','win','edge','behindBox','frontBox','flurry','scale'])]));
    for(const {p} of Object.values(this.programs)){gl.useProgram(p);for(const n in UNIT)gl.uniform1i(gl.getUniformLocation(p,n+'T'),UNIT[n])}
    this.behind=new Layer(this,'behind');this.front=new Layer(this,'inFront');this.still=null;if(raw)raw.mixes=raw.back=null;this.size();for(const n of ['behind','inFront'])this.blank(n+'0',1,1);this.warm()}
  /** 셈한 숫자를 그대로 넘긴다 */
  put(name,data){const gl=this.gl,o=this.textures[name];this.bind(UNIT.spare,o.tex);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,o.w,o.h,gl.RGBA,gl.UNSIGNED_BYTE,data)}
  /** 세 칸이 나란한 글자 그림을 한 그림의 빨강, 초록, 파랑에 겹쳐 담는다 */
  thirds(image,name){if(image.data)return this.put(name,image.data);this.pour(image,[0,1,2].map(i=>[name,'rgb'[i],[i/3,0,1/3,1]]))}
  /** 셰이더를 한 점씩 미리 써 본다. 처음 쓰는 순간의 멈칫거림이 표지에서 끝나게 */
  warm(){const gl=this.gl;for(const n in UNIT)this.bind(UNIT[n],(this.textures[n]||this.textures[n+'0']||this.textures.fu).tex);gl.enable(gl.SCISSOR_TEST);gl.scissor(0,0,1,1);for(const {p} of Object.values(this.programs)){gl.useProgram(p);gl.drawArrays(gl.TRIANGLES,0,3)}gl.disable(gl.SCISSOR_TEST)}
  /** 화면에 보이는 크기에 맞춰 그릴 크기를 정한다(재료 그림보다 크게는 그리지 않는다) */
  size(){const {M,canvas}=this;if(!M)return;const w=Math.max(320,Math.min(M.W,Math.round((this.view||(canvas.clientWidth||M.W)*devicePixelRatio)*this.quality))),h=Math.round(w*M.H/M.W);if(canvas.width===w&&canvas.height===h)return;
    canvas.width=w;canvas.height=h;this.still=null}
  /** 이번에 보여 줄 덕담(0부터)과 끝 장면. 덕담 글씨만 새로 받는다 */
  async set(wish,bag,snag=false){this.asked=wish;await this.ready;const M=this.M,side=this.side;this.pictures=new Pictures(M,side==='p',bag,snag);this.still=null;const P=this.pictures;
    // 감을 땄던 자리를 되돌리고, 감 그림과 글자 자리를 준비한다
    const raw=this.raw,[drop,greet]=raw?[plain(raw.drop),raw.greet]:await Promise.all(['drop','greet'].map(n=>this.image(n)));if(this.side!==side||this.pictures!==P)return;P.drop=drop;P.ink[2]=points(greet,M.greet);for(const k of this.picked||[])await this.pick(k);this.picked=new Set;
    const two=raw?raw.wishes[wish]:await Promise.all(['a','b'].map(k=>this.image(wish+1+k)));if(this.side!==side||this.asked!==wish||this.pictures!==P)return;two.forEach((m,i)=>P.ink[i]=points(m,M.wish));if(this.wish!==wish+1)two.forEach((m,i)=>this.thirds(m,`wish${i+1}`));this.wish=wish+1}
  sunAt(t){const M=this.M,k=1-(1-clamp((t-14.2)/7.6))**1.75;return[mix(M.SUN0[0],M.SUN1[0],k),mix(M.SUN0[1],M.SUN1[1],k)]}
  /** 화면의 (x,y)(0~1)를 누른다. 반응한 것의 이름과 번호를 돌려준다. pad는 손가락 여유(0~1, 너비 기준) */
  tap(x,y,t,pad){const P=this.pictures,hit=this.over(x,y,t,pad);if(!hit||!P.poke(hit,t))return null;if(hit[0]==='fruit')this.pick(hit[1]);return hit}
  over(x,y,t,pad){const {pictures:P,M}=this;if(!P||!P.drop||!this.wish||this.lost)return null;P.sun=this.sunAt(t);return P.find(x*M.W,y*M.H,t,pad*M.W)}
  areas(t){const P=this.pictures;if(!P||!this.wish||this.lost)return[];P.sun=this.sunAt(t);return P.areas(t)}
  age(d){this.pictures&&this.pictures.age(d)}
  calm(t){return this.pictures.calm(t)}
  /** 감이 달려 있던 자리를 빈 가지로 바꾼다. 따지 않은 감이면 원래대로 되돌린다 */
  async pick(k){if(this.raw)return this.pickRaw(k);const P=this.pictures,M=this.M,gl=this.gl,names=['front','bare','tf','gran','hide','snow'],files=await Promise.all(names.map(n=>this.image(n)));if(P!==this.pictures||this.lost)return;if(k in P.touch.fruit)this.picked.add(k);
    const [x,y,R]=M.fruits[k],s=R+14,X=Math.max(0,Math.floor(x-s)),Y=Math.max(0,Math.floor(y-s-10)),w=Math.min(M.W,Math.ceil(x+s))-X,h=Math.ceil(y+s)-Y,read=(name,own,fill)=>{const g=sheet(w,h,true);g.drawImage(files[names.indexOf(name)],-X,-Y);
      if(fill)for(const n in P.touch.fruit){const [a,b,q]=M.fruits[n];g.save();g.beginPath();g.arc(a-X,b-Y,q+own,0,7);g.clip();fill(g);g.restore()}return g.getImageData(0,0,w,h).data};
    const send=(name,[r,G,b,a],color)=>{const o=new Uint8Array(w*h*4);for(let i=0;i<o.length;i+=4){o[i]=r[i];o[i+1]=G[i+(color?1:0)];o[i+2]=b[i+(color?2:0)];o[i+3]=a?a[i]:255}this.bind(UNIT[name],this.textures[name].tex);gl.texSubImage2D(gl.TEXTURE_2D,0,X,Y,w,h,gl.RGBA,gl.UNSIGNED_BYTE,o)};
    const front=read('front',12,g=>g.drawImage(files[1],-X,-Y));send('front',[front,front,front,read('tf')],true);send('grain',[read('gran'),read('hide'),read('snow',4,g=>{g.fillStyle='#000';g.fillRect(0,0,w,h)})]);this.still=null}
  /** 셈한 재료에서: 딴 감이 달려 있던 자리마다 빈 가지 조각을 덮어 넘긴다 */
  pickRaw(k){const {M,gl,raw}=this,P=this.pictures;if(this.lost)return;if(k in P.touch.fruit)this.picked.add(k);const {x:X,y:Y,w,h}=raw.bares[k],send=(name,o)=>{this.bind(UNIT[name],this.textures[name].tex);gl.texSubImage2D(gl.TEXTURE_2D,0,X,Y,w,h,gl.RGBA,gl.UNSIGNED_BYTE,o)},cut=a=>{const o=new Uint8Array(w*h*4);for(let v=0;v<h;v++)o.set(a.subarray(((Y+v)*M.W+X)*4,((Y+v)*M.W+X+w)*4),v*w*4);return o},front=cut(raw.front),grain=cut(raw.grain);
    for(const n in P.touch.fruit){const [a,b,q]=M.fruits[n],s=raw.bares[n];for(let v=0;v<h;v++)for(let u=0;u<w;u++){const d=Math.hypot(X+u-a,Y+v-b),i=(v*w+u)*4,x=X+u-s.x,y=Y+v-s.y;if(d<q+4)grain[i+2]=0;if(d<q+12&&x>=0&&y>=0&&x<s.w&&y<s.h)front.set(s.data.subarray((y*s.w+x)*3,(y*s.w+x)*3+3),i)}}send('front',front);send('grain',grain);this.still=null}
  /** 눈송이 네모들. 한 번만 보내 두고 자리는 셰이더가 때로 셈한다 */
  flakes(){const gl=this.gl,d=[];for(const [x,y,v,h,z] of this.pictures.flakes)for(const [i,j] of [[-1,-1],[1,-1],[-1,1],[-1,1],[1,-1],[1,1]])d.push(i,j,x,y,v,h,z);const o=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,o);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.STATIC_DRAW);return o}
  /** areas가 없으면 화면 전체를, 있으면 그 자리들만 투명한 바탕 위에 그린다(영상 위에 겹칠 때) */
  draw(t,areas=null){const {gl,M,pictures:P}=this;if(!P||!this.wish||this.lost)return false;this.size();const port=M.H>M.W,sun=P.sun=this.sunAt(t),d=40+980*clamp(t/30),T=P.touch,W=this.canvas.width,H=this.canvas.height,k=W/M.W,c=t-T.sun[0],part=partAt(t),flurry=P.flurry(t);
    const now={t,stamp:Math.min(P.STAMP,t+70),lamp:(smooth(1.9,2.8,t)*(1-smooth(3.4,4,t))+smooth(6,6.6,t)*(1-.7*smooth(17,21,t)))*(.95+.05*sin(t*7)*sin(t*2.3)),sun,moon:port?[60+d*.92,1210-1.18*d+.00060*d*d]:[150+d,664-1.28*d+.00066*d*d],flare:c>=0?smooth(0,.16,c)*(1-smooth(.55,FLARE,c)):0,shine:T.text.map(a=>t-a<SHINE?t-a:-1),veil:1,win:[0,0,M.W,M.H],edge:[0,0,M.W,M.H],flurry,scale:k};
    P.draw(this.behind.pen,this.front.pen,t,sun);for(const n of ['mix0','mix1','mix2','mix3','back','front','grain','ridge','fu','greet','wish1','wish2'])this.bind(UNIT[n],this.textures[n].tex);this.target(null);
    if(areas){gl.disable(gl.SCISSOR_TEST);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.enable(gl.SCISSOR_TEST);now.behindBox=now.frontBox=this.boxes([[-1e4,-1e4,1e4,1e4]]);
      for(const [x,y,w,h,veil] of areas){const x0=Math.max(0,x),y0=Math.max(0,y),x1=Math.min(M.W,x+w),y1=Math.min(M.H,y+h);if(x1-x0<2||y1-y0<2)continue;now.win=[x0-8,y0-8,x1-x0+16,y1-y0+16];now.edge=[x0,y0,x1-x0,y1-y0];now.veil=veil;this.behind.crop(k,now.win);this.front.crop(k,now.win);this.scissor([x0,y0,x1,y1],k);this.paint(part,now)}return true}
    const L=Math.ceil(M.H*k);this.behind.sync(W,L);this.front.sync(W,L);now.behindBox=this.boxes(this.behind.boxes);now.frontBox=this.boxes(this.front.boxes);gl.disable(gl.BLEND);gl.disable(gl.SCISSOR_TEST);
    if(t<SETTLED){this.paint(part,now);return true}
    // 배경이 다 번졌으면 한 번 그려 둔 배경을 깔고, 움직이는 것이 있는 자리만 새로 그린다
    if(!this.still){this.blank('still',W,H,gl.NEAREST);this.still=this.textures.still;this.target(this.still);this.paint(part,{...now,flare:0,shine:[-1,-1,-1],behindBox:this.boxes([]),frontBox:this.boxes([])});this.target(null)}
    this.bind(UNIT.spare,this.still.tex);gl.useProgram(this.copier.p);gl.uniform1f(this.copier.u.gray,0);gl.uniform4f(this.copier.u.part,0,0,1,1);gl.drawArrays(gl.TRIANGLES,0,3);
    const live=[...this.behind.boxes,...this.front.boxes,M.H>M.W?[120,1262,574,1312]:[326,647,778,697]].map(b=>[b[0]-9,b[1]-9,b[2]+9,b[3]+9]),R=M.SR*3.5;if(now.flare>0)live.push([sun[0]-R,sun[1]-R,sun[0]+R,sun[1]+R]);if(now.shine[2]>=0){const [x,y,w,h]=M.greet;live.push([x,y,x+w,y+h])}
    gl.enable(gl.SCISSOR_TEST);for(const b of gather(live,8)){this.scissor(b,k);this.paint(part,now)}gl.disable(gl.SCISSOR_TEST);return true}
  /** 네모들을 셰이더에 넘길 숫자로 편다. 번짐이 밖으로 나가는 만큼 넓힌다 */
  boxes(L){const o=new Float32Array(BOXES*4);L.forEach((b,i)=>o.set([b[0]-8,b[1]-8,b[2]+8,b[3]+8],i*4));return o}
  scissor([x0,y0,x1,y1],k){const X=Math.floor(x0*k),Y=Math.floor((this.M.H-y1)*k);this.gl.scissor(X,Y,Math.ceil((x1-x0)*k)+1,Math.ceil((y1-y0)*k)+1)}
  paint(part,now){const gl=this.gl,send=({p,u})=>{gl.useProgram(p);for(const n in now){const x=now[n],at=u[n];if(!at)continue;if(typeof x==='number')gl.uniform1f(at,x);else if(x instanceof Float32Array)gl.uniform4fv(at,x);else gl[`uniform${x.length}f`](at,...x)}};
    send(this.programs[part]);gl.drawArrays(gl.TRIANGLES,0,3);if(!(now.flurry>0))return;
    this.flurry=this.flurry||this.flakes();gl.bindBuffer(gl.ARRAY_BUFFER,this.flurry);for(const [i,n,at] of [[0,2,0],[1,4,2],[2,1,6]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,28,at*4)}
    send(this.programs[part+'Flakes']);gl.drawArrays(gl.TRIANGLES,0,this.pictures.flakes.length*6);gl.disableVertexAttribArray(1);gl.disableVertexAttribArray(2);gl.bindBuffer(gl.ARRAY_BUFFER,this.screen);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0)}
  /** 한 장 그리는 시간(1/1000초)을 잰다. 끝난 것을 확인하려고 한 점을 읽는다. stop()을 부르면 그만둔다 */
  async measure(times){const px=new Uint8Array(4),gl=this.gl,ms=[];this.halt=false;for(const t of times){await new Promise(requestAnimationFrame);if(this.halt||this.lost)return null;const from=performance.now();this.draw(t);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);ms.push(performance.now()-from);if(ms.length>2&&ms[ms.length-1]>150)break}return ms}
  stop(){this.halt=true}
  lose(){const x=this.gl&&this.gl.getExtension('WEBGL_lose_context');x&&x.loseContext()}
  /** 그림에 쓰는 메모리(바이트): 텍스처와 화면 앞뒤 두 장 */
  memory(){return{합:Object.values(this.textures).reduce((a,o)=>a+o.size,0)+this.canvas.width*this.canvas.height*8}}
}
