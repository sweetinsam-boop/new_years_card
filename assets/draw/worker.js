// painter.js가 부르는 일꾼: 넘겨받은 캔버스에 Scene으로 그린다
self.window=self;let scene=null,urls=null,next=null;
const reply=(id,work)=>Promise.resolve().then(work).then(value=>postMessage({id,value}),e=>postMessage({id,error:String(e&&e.message||e)}));
const paint=()=>{const {t,areas}=next;next=null;scene.draw(t,areas);postMessage({k:'drawn',bytes:scene.textures?scene.memory().합:0})};
const act={
  canvas({canvas}){scene=new Scene(canvas,name=>urls.paint[name.slice(6,7)]);scene.onlost=()=>postMessage({k:'lost'})},
  load:({id,side,raw})=>reply(id,()=>scene.load(side,raw).then(()=>scene.M)),
  set:({id,wish,bag,snag})=>reply(id,()=>scene.set(wish,bag,snag).then(()=>scene.pictures.ink)),
  draw(m){scene.quality=m.quality;if(!next)requestAnimationFrame(paint);next=m},
  poke({hit,t}){const P=scene.pictures;P.sun=scene.sunAt(t);if(P.poke(hit,t)&&hit[0]==='fruit')scene.pick(hit[1])},
  age:({d})=>scene.age(d),measure:({id,times})=>reply(id,()=>scene.measure(times)),stop:()=>scene.stop(),lose:()=>scene.lose()};
onmessage=({data:m})=>{
  if(!urls){urls=m;let able=false;try{able=!!(self.requestAnimationFrame&&self.createImageBitmap&&new OffscreenCanvas(8,8).getContext('2d')&&new OffscreenCanvas(8,8).getContext('webgl'));if(able)importScripts(m.pictures,m.scene)}catch{able=false}postMessage(able?'able':'unable');return}
  if(m.view&&scene)scene.view=m.view;act[m.k](m)};
