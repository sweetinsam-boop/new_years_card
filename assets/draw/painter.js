/** 그리기를 다른 줄기(worker)에 맡긴다. 화면을 누르는 일과 소리가 그리기를 기다리지 않게 하려는 것이다.
 *  쓰는 법은 Scene과 같다. 맡길 수 없는 브라우저에서는 이 자리에서 Scene이 바로 그린다 */
class Painter{
  constructor(canvas,path=name=>name){Object.assign(this,{canvas,path,quality:1,wish:0,busy:false,shown:false,last:0,source:null,waiting:new Map,asked:0});this.start=this.hire()}
  /** 일꾼을 부른다. 2초 안에 그릴 수 있다는 답이 없으면 직접 그린다(캔버스는 답을 들은 뒤에 넘긴다) */
  async hire(){const url=n=>new URL(this.path(n),location.href).href;let w=null;
    if(this.canvas.transferControlToOffscreen&&window.Worker)try{w=new Worker(url('worker.js'));const able=await new Promise(ok=>{w.onmessage=e=>ok(e.data==='able');w.onerror=e=>{e.preventDefault();ok(false)};setTimeout(()=>ok(false),2000);w.postMessage({pictures:url('pictures.js'),scene:url('scene.js'),paint:{l:url('paint-l.js'),p:url('paint-p.js')}})});if(!able){w.terminate();w=null}}catch{w=null}
    if(this.over_)return;
    if(w){this.worker=w;w.onmessage=e=>this.hear(e.data);w.onerror=e=>{e.preventDefault();this.fail()};const c=this.canvas.transferControlToOffscreen();w.postMessage({k:'canvas',canvas:c},[c]);return}
    const s=this.inner=new Scene(this.canvas,this.path);s.onlost=()=>this.fail();for(const k of ['tap','over','areas','calm','age','measure','stop','memory'])this[k]=(...a)=>s[k](...a);this.draw=(...a)=>{s.quality=this.quality;return s.draw(...a)}}
  fail(){if(this.lost)return;this.lost=true;for(const {no} of this.waiting.values())no(new Error('그리기가 끊김'));this.waiting.clear();this.onlost&&this.onlost()}
  hear(m){if(m.k==='drawn'){this.busy=false;this.shown=true;this.last=performance.now();this.bytes=m.bytes}else if(m.k==='lost')this.fail();else{const w=this.waiting.get(m.id);this.waiting.delete(m.id);if(w)m.error?w.no(new Error(m.error)):w.ok(m.value)}}
  view(){return(this.canvas.clientWidth||0)*devicePixelRatio}
  ask(k,data){return new Promise((ok,no)=>{const id=++this.asked;this.waiting.set(id,{ok,no});this.worker.postMessage({k,id,view:this.view(),...data})})}
  load(side){if(this.side===side)return this.ready;this.side=side;const mine=this.ready=this.start.then(()=>this.source?this.source(side):null).then(raw=>this.inner?this.inner.load(side,raw):this.ask('load',{side,raw}).then(M=>{if(this.side===side)this.M=M}));mine.catch(()=>{if(this.ready===mine)this.side=''});return mine}
  async set(wish,bag,snag){await this.ready;if(this.inner)return this.inner.set(wish,bag,snag);const P=this.pictures=new Pictures(this.M,this.side==='p',bag,snag);this.wish=0;const ink=await this.ask('set',{wish,bag,snag});if(P!==this.pictures)return;P.ink=ink;P.drop=true;this.wish=wish+1}
  /** 그려 달라고 보낸다. 앞서 보낸 것이 화면에 나온 뒤부터 true */
  draw(t,areas=null){if(!this.wish||this.lost)return false;if(performance.now()-this.last>400)this.shown=false;this.last=performance.now();this.busy=true;this.worker.postMessage({k:'draw',t,areas,quality:this.quality,view:this.view()});return this.shown}
  tap(x,y,t,pad){const hit=this.over(x,y,t,pad);if(!hit||!this.pictures.poke(hit,t))return null;this.worker.postMessage({k:'poke',hit,t});return hit}
  age(d){this.pictures&&this.pictures.age(d);this.worker.postMessage({k:'age',d})}
  measure(times){return this.start.then(()=>this.inner?this.inner.measure(times):this.ask('measure',{times}))}
  stop(){this.worker&&this.worker.postMessage({k:'stop'})}
  memory(){return{합:this.bytes||0}}
  lose(){this.over_=true;this.onlost=null;if(this.inner)this.inner.lose();if(this.worker)this.worker.terminate()}
}
for(const k of ['sunAt','over','areas','calm'])Painter.prototype[k]=Scene.prototype[k];
