// 수묵담채를 GPU로 그린다. 재료 그림에는 '물감의 농도'와 '물이 닿는 시각'만 있고, 번지고 고이고 마르는 모습은 셰이더가 매 장 계산한다
const VERTEX='attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
const TILES=['night','nA','wA','dawn','hot','gold','gA','haloN','sunN','fine','blot','lit','glow','warmG','warmB','warmA'];
const fragment=M=>{const f=x=>{const s=String(x);return /[.e]/.test(s)?s:s+'.'},v2=a=>`vec2(${a.map(f)})`,v4=a=>`vec4(${a.map(f)})`;const half=v2([M.W/2,M.H/2]),port=M.H>M.W;
return `precision highp float;varying vec2 v;
uniform sampler2D mixT,granT,backT,frontT,tbT,tfT,hideT,snowT,ridgeT,fuT,behindT,inFrontT,greetT,wish1T,wish2T;
uniform float t,stamp,lamp;uniform vec2 sun,moon;uniform float ready;
const vec2 S=${v2([M.W,M.H])};const float SR=${f(M.SR)},MR=${port?'36.':'33.'};
const vec3 INK=vec3(1.,.95,.86),INDIGO=vec3(1.18,.80,.40),ROSE=vec3(.10,.66,.46),OCHRE=vec3(.07,.26,.62),CINN=vec3(.07,1.25,1.30),ORANGE=vec3(.02,.66,1.35),BROWN=vec3(.45,.85,1.05);
float st(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}
float sm(float x){return st(0.,1.,x);}
float bump(float x){return exp(-x*x);}
float raw(vec2 u,float i){vec2 h=.5/${half};u=clamp(u,h,1.-h);return texture2D(mixT,(vec2(mod(i,4.),floor(i/4.+.001))+u)/4.).r;}
${TILES.map((n,i)=>`float ${n}(vec2 u){return ${f(M.R[n][0])}+raw(u,${i}.)*${f(M.R[n][1]-M.R[n][0])};}`).join('\n')}
// 물이 닿은 뒤: 스며들고, 물길 끝에 고여 짙어졌다가, 마르며 옅어진다
float wash(float u,float w,float rim,float wet){return sm(u/w)*(1.+rim*bump((u-w*.75)/(w*.55))+wet*exp(-max(u,0.)/1.3));}
vec3 pigment(sampler2D s,vec2 u,float top){vec3 c=texture2D(s,u).rgb;return c*c*top;}
void lay(inout vec3 acc,sampler2D s,vec2 u,float fineN,float blotN,float gran){
  u+=(vec2(fineN,blotN)-.5)*2.6/S;vec4 c=texture2D(s,u);vec2 e=5./S;vec4 b=.25*(texture2D(s,u+e)+texture2D(s,u-e)+texture2D(s,u+vec2(e.x,-e.y))+texture2D(s,u+vec2(-e.x,e.y)));
  if(b.a+c.a<.004)return;vec3 d=c.a>.004?c.rgb/c.a:vec3(0.),q=b.a>.004?b.rgb/b.a:vec3(0.);d=d*d*2.4*c.a;q=q*q*2.4*b.a;
  acc=acc*(1.-.94*c.a)+d*gran*(.80+.42*blotN)+q*(1.-c.a)*st(.40,.65,fineN)*.22;}
// 붓글씨: 글자가 번져 나오고, 글 뒤에는 종이빛이 옅게 깔린다
void letters(inout vec3 acc,sampler2D s,vec4 box,vec2 p,float u,float fade,float dark,float light){
  vec2 q=(p-box.xy)/box.zw;if(q.x<0.||q.y<0.||q.x>1.||q.y>1.||u<=0.||fade<=0.)return;q.x=clamp(q.x,.002,.998)/3.;
  float d=texture2D(s,q).r,a=texture2D(s,q+vec2(1./3.,0.)).r*2.2,g=texture2D(s,q+vec2(2./3.,0.)).r;
  acc*=1.-light*g*sm((u-a+.1)/.6)*fade;acc+=INK*d*dark*wash(u-a,.33,.45,.2)*fade;}
void main(){
  vec2 p=v*S;float g=texture2D(granT,v).r*1.1+.5,F=fine(v),B=blot(v),both=texture2D(snowT,v).r,up=step(p.y,${f(M.fruitY)}),fruit=both*up,snow=both-fruit,solid=texture2D(hideT,v).r,lt=lit(v);
  vec3 acc=vec3(0.);
  // 밤: 번져 들어왔다가 해 쪽에서 물이 번지며 씻긴다. 달과 눈은 종이를 비워 둔다
  float washed=wA(v);
  if(t<16.){
    float u=t-nA(v),f=sm(u/.9)*(1.+.55*bump((u-.7)/.38)),w=t-washed,k=(1.-sm(w/2.2))*(1.+.75*bump((w+.25)/.34)*step(6.,t));
    float N=night(v)*f*k*g*(1.-.5*snow)*(1.-.8*lt*st(1.8,2.8,t))*(1.-.62*fruit*st(5.4,6.8,t))*(1.-.45*glow(v)*st(2.,3.,t));
    vec2 d=p-moon;float r=length(d);
    if(r<190.){vec2 o=fract((d+vec2(260.,240.))/S);float n1=haloN(o),n2=sunN(o),e=r*(1.+.48*(n1-.5)+.16*(n2-.5))+(F-.5)*5.,fade=1.-st(150.,186.,r);
      N*=(1.-((1.-st(20.,120.,e))*.44+(1.-st(70.,128.,e))*.14)*(.75+.5*n2)*fade)*(1.+bump((e-122.)/19.)*(.05+.26*st(.35,.75,n1))*fade);}
    r+=(F-.5)*2.4;float moonlit=st(-2.2,2.2,-d.x*.80+d.y*.60+2.)*(1.-st(MR-2.,MR+1.5,r));N*=(1.-.93*moonlit)*(1.-.16*(1.-st(MR-2.,MR+2.,r)));
    acc+=N*(INDIGO*.92+INK*.20)+vec3(0.,.07,.30)*moonlit*f*k;}
  // 새벽빛과 아침빛
  if(t>6.){float u=t-(washed-.35+.5*(B-.5)),f=sm(u/1.4)*(1.+.45*bump((u-1.)/.5));acc+=dawn(v)*g*f*(1.-.8*st(16.,22.,t))*(1.-.55*snow)*(ROSE*(.80+.15*hot(v))+ORANGE*(.12+.42*hot(v)));}
  if(t>14.)acc+=gold(v)*g*sm((t-gA(v))/1.8)*(OCHRE*.70+ORANGE*.09)*(1.-.4*snow);
  // 해: 진사 한 방울이 산 너머에서 번져 오른다
  if(t>13.4){
    vec2 d=p-sun;float r=length(d),q=st(13.4,16.5,t),ridge=${f(M.ridgeLow)}+texture2D(ridgeT,vec2(v.x,.5)).r*${f(M.ridgeSpan)},vis=1.-st(-3.,4.,p.y-ridge+(F-.5)*3.),u=t-stamp,R=SR*(u>0.?1.-.07*exp(-u*7.)*cos(u*20.):1.),e=r/R*(1.+.07*(sunN(v)-.5)*2.);
    float disc=(1.-st(.95,1.05,e+(F-.5)*.05))*(.80+.25*e*e+.21*bump((e-.94)/.05))*st(13.6,14.6,t),bleed=bump(r/(70.+120.*q))*(.35+.9*haloN(v))*.36*q*(1.-.35*st(18.,23.,t)),D=(disc*vis+bleed*(1.-disc)*(.45+.55*vis))*g;
    if(u>0.){vec2 z=d/(2.*SR)+.5;float ch=(z.x>0.&&z.y>0.&&z.x<1.&&z.y<1.)?texture2D(fuT,z).r:0.;D=D*(1.-.96*ch*(.86+.14*st(.2,.4,F)))+.40*bump((e-1.)/.035)*(.4+.9*F)*(1.-.5*sm(u/1.5))*g;}
    acc*=1.-.85*disc*vis;acc+=D*(CINN*.80+ORANGE*.45);
    if(u>-.5&&u<.6){float h=u<0.?1.-pow(sm((u+.5)/.5),2.):sm((u-.10)/.5),ed=.04+.45*h;acc+=(1.-st(1.-ed,1.+ed,length(d-vec2(46.,64.)*h)/(SR*(1.04+.75*h))))*.62*pow(1.-h,1.2)*(INK*.55+BROWN*.75);}}
  // 창에 켠 불
  acc.g+=lt*.20*lamp;acc.b+=lt*.95*lamp+glow(v)*.20*lamp*step(t,12.);
  // 산과 마을, 아침 햇살을 받은 산등성이
  acc+=pigment(backT,v,${f(M.DB)})*wash(t-texture2D(tbT,v).r*${f(M.TB)},.55,.45,.24);
  if(t>14.)acc+=vec3(warmG(v)*.18,warmG(v),warmB(v))*wash(t-warmA(v),1.2,.3,.22);
  lay(acc,behindT,v,F,B,g);
  // 감나무
  float tf=texture2D(tfT,v).r*${f(M.TF)};acc*=(1.-.72*st(1.2,3.,t)*solid)*(1.-.80*fruit*sm((t-tf)/.35));
  acc+=pigment(frontT,v,${f(M.DF)})*wash(t-tf,.40,.40,.24);
  lay(acc,inFrontT,v,F,B,g);
  letters(acc,wish1T,${v4(M.wish)},p,t-10.9,1.-sm((t-15.2)/.8),1.5,.5);letters(acc,wish2T,${v4(M.wish)},p,t-16.4,1.-sm((t-22.8)/.8),1.5,.5);letters(acc,greetT,${v4(M.greet)},p,t-24.,1.,1.75,.12);
  vec3 paper=vec3(.962,.940,.890)*(1.+.115*(g-1.)+.012*(B-.5));
  gl_FragColor=vec4(paper*exp(-max(acc,-.03)*ready),1.);}`};

/** 그림을 받아 화면에 그리는 무대. open()으로 재료를 받고 draw(초)로 한 장을 그린다 */
class Scene{
  constructor(canvas,path=name=>name){this.canvas=canvas;this.path=path;this.gl=null;this.bytes=0;this.quality=1}
  static supported(){try{const g=document.createElement('canvas').getContext('webgl');if(!g)return false;const ok=g.getParameter(g.MAX_TEXTURE_IMAGE_UNITS)>=15&&g.getParameter(g.MAX_TEXTURE_SIZE)>=3200&&g.getShaderPrecisionFormat(g.FRAGMENT_SHADER,g.HIGH_FLOAT).precision>=23;const l=g.getExtension('WEBGL_lose_context');l&&l.loseContext();return ok}catch{return false}}
  start(){const gl=this.gl=this.canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'});if(!gl)throw new Error('webgl');
    this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true;this.onlost&&this.onlost()});
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.disable(gl.BLEND);gl.disable(gl.DITHER)}
  compile(source){const gl=this.gl,p=gl.createProgram();for(const [k,s] of [[gl.VERTEX_SHADER,VERTEX],[gl.FRAGMENT_SHADER,source]]){const o=gl.createShader(k);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));gl.attachShader(p,o)}
    gl.bindAttribLocation(p,0,'a');gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));return p}
  /** 회색 그림은 한 점에 1바이트, 색 그림은 3바이트만 쓴다 */
  put(name,source,format,w,h){const gl=this.gl,T=this.textures,bytes={[gl.LUMINANCE]:1,[gl.RGB]:3,[gl.RGBA]:4}[format];let o=T[name];if(!o){o=T[name]={unit:Object.keys(T).length,tex:gl.createTexture(),size:0};gl.activeTexture(gl.TEXTURE0+o.unit);gl.bindTexture(gl.TEXTURE_2D,o.tex);for(const [k,v] of [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,k,v)}
    gl.activeTexture(gl.TEXTURE0+o.unit);gl.bindTexture(gl.TEXTURE_2D,o.tex);
    if(source instanceof Uint8Array)gl.texImage2D(gl.TEXTURE_2D,0,format,w,h,0,format,gl.UNSIGNED_BYTE,source);else gl.texImage2D(gl.TEXTURE_2D,0,format,format,gl.UNSIGNED_BYTE,source);
    const size=(w||source.naturalWidth||source.width)*(h||source.naturalHeight||source.height)*bytes;this.bytes+=size-o.size;o.size=size}
  image(name){return new Promise((ok,no)=>{const m=new Image;m.onload=()=>m.decode?m.decode().then(()=>ok(m),()=>ok(m)):ok(m);m.onerror=()=>no(new Error(name));m.src=window.PAINT[this.side].pictures[name]})}
  materials(side){return new Promise((ok,no)=>{if(window.PAINT&&window.PAINT[side])return ok(window.PAINT[side].places);const s=document.createElement('script');s.onload=()=>ok(window.PAINT[side].places);s.onerror=()=>{s.remove();this.side='';no(new Error('재료를 받지 못함'))};s.src=this.path(`paint-${side}.js`);document.head.append(s)})}
  /** 방향('l' 가로, 'p' 세로)의 재료를 받는다 */
  load(side){if(this.side===side)return this.ready;this.side=side;return this.ready=this.fetch(side)}
  async fetch(side){const M=await this.materials(side),lo=Math.min(...M.ridge),hi=Math.max(...M.ridge);M.ridgeLow=lo;M.ridgeSpan=hi-lo;
    const gray=['mix','gran','tb','tf','hide','snow','fu','greet'],color=['back','front'];const files=await Promise.all([...gray,...color].map(n=>this.image(n)));
    if(this.side!==side)return this.ready;
    if(!this.gl)this.start();const gl=this.gl;for(const o of Object.values(this.textures||{}))gl.deleteTexture(o.tex);this.textures={};this.bytes=0;this.M=M;this.wish=0;
    files.forEach((m,i)=>i<gray.length?this.put(gray[i]+'T',m,gl.LUMINANCE):this.put(color[i-gray.length]+'T',m,gl.RGB));
    this.put('ridgeT',Uint8Array.from(M.ridge,y=>Math.round((y-lo)/(hi-lo)*255)),gl.LUMINANCE,M.ridge.length,1);
    if(this.program)gl.deleteProgram(this.program);const p=this.program=this.compile(fragment(M));gl.useProgram(p);this.at=n=>gl.getUniformLocation(p,n);this.u=Object.fromEntries(['t','stamp','lamp','sun','moon','ready'].map(n=>[n,this.at(n)]));
    this.behind=new Pen(document.createElement('canvas'));this.front=new Pen(document.createElement('canvas'));this.size()}
  /** 화면에 보이는 크기에 맞춰 그릴 크기를 정한다(재료 그림보다 크게는 그리지 않는다) */
  size(){const {M,canvas}=this;if(!M)return;const w=Math.max(320,Math.min(M.W,Math.round((canvas.clientWidth||M.W)*(devicePixelRatio||1)*this.quality))),h=Math.round(w*M.H/M.W);if(canvas.width===w&&canvas.height===h&&this.behind.c.width===w)return;
    canvas.width=w;canvas.height=h;for(const p of [this.behind,this.front]){p.c.width=w;p.c.height=h}this.shown={}}
  /** 이번에 보여 줄 덕담(0~6)과 끝 장면. 덕담 글씨만 새로 받는다 */
  async set(wish,bag){this.asked=wish;await this.ready;const M=this.M,side=this.side;this.pictures=new Pictures(M,side==='p',bag);if(this.wish===wish+1)return;const two=await Promise.all(['a','b'].map(k=>this.image(wish+1+k)));if(this.side!==side||this.asked!==wish)return;two.forEach((m,i)=>this.put(`wish${i+1}T`,m,this.gl.LUMINANCE));this.wish=wish+1;this.bound=false}
  draw(t){const {gl,M,pictures:P}=this;if(!P||!this.wish||this.lost)return false;this.size();const port=M.H>M.W,k=1-(1-clamp((t-14.2)/7.6))**1.75,sun=[mix(M.SUN0[0],M.SUN1[0],k),mix(M.SUN0[1],M.SUN1[1],k)],d=40+980*clamp(t/30),moon=port?[60+d*.92,1210-1.18*d+.00060*d*d]:[150+d,664-1.28*d+.00066*d*d];
    P.draw(this.behind,this.front,this.canvas.width/M.W,t,sun);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    for(const n of ['behind','front']){const pen=this[n];if(pen.used||this.shown[n]!==false){this.put(n==='front'?'inFrontT':'behindT',pen.c,gl.RGBA);this.shown[n]=pen.used}}
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    if(!this.bound){for(const [n,o] of Object.entries(this.textures))gl.uniform1i(this.at(n),o.unit);this.bound=true}
    const w=smooth(1.9,2.8,t)*(1-smooth(3.4,4,t))+smooth(6,6.6,t)*(1-.7*smooth(17,21,t)),u=this.u;gl.uniform1f(u.t,t);gl.uniform1f(u.stamp,P.STAMP);gl.uniform1f(u.lamp,w*(.95+.05*sin(t*7)*sin(t*2.3)));gl.uniform2f(u.sun,...sun);gl.uniform2f(u.moon,...moon);gl.uniform1f(u.ready,1);
    gl.viewport(0,0,this.canvas.width,this.canvas.height);gl.drawArrays(gl.TRIANGLES,0,3);return true}
  /** 그림에 쓰는 메모리(바이트): 재료와 움직이는 그림, 화면 앞뒤 두 장, 캔버스 두 장 */
  memory(){const c=this.canvas.width*this.canvas.height*4;return{재료:this.bytes-2*c,움직이는그림:4*c,화면:2*c,합:this.bytes+4*c}}
}
