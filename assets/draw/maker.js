/** 그림과 소리를 셈할 일꾼들을 부리고, 셈한 것을 이 기기에 적어 두었다가 다음에 다시 쓴다. 셈법은 studio.js에 있다 */
class Maker{
  constructor(url,most){Object.assign(this,{url,most,queue:[],busy:new Set,idle:[],asked:0,kept:new Map,spent:{}})}
  /** 일을 맡긴다. 차례대로 most명까지 나란히 한다 */
  ask(job,...args){return new Promise((ok,no)=>{if(this.closed)return no(new Error('그만둠'));this.queue.push({id:++this.asked,job,args,ok,no});this.pump()})}
  pump(){while(this.queue.length&&(this.idle.length||this.busy.size<this.most)){const task=this.queue.shift();let w=this.idle.pop();try{w=w||new Worker(this.url())}catch(e){task.no(e);continue}this.busy.add(w);w.task=task;const from=performance.now(),done=f=>{this.busy.delete(w);w.task=null;f();if(this.queue.length&&!this.closed){this.idle.push(w);this.pump()}else w.terminate()};
      w.onmessage=({data})=>done(()=>{this.spent[task.job]=performance.now()-from;data.error?task.no(new Error(data.error)):task.ok(data.value)});w.onerror=e=>{e.preventDefault&&e.preventDefault();done(()=>task.no(new Error('일꾼이 멈춤')))};w.postMessage({id:task.id,job:task.job,args:task.args})}
    if(!this.queue.length)for(const w of this.idle.splice(0))w.terminate()}
  /** 하던 일을 모두 그만둔다 */
  close(){this.closed=true;for(const t of this.queue.splice(0))t.no(new Error('그만둠'));for(const w of [...this.busy,...this.idle]){w.terminate();w.task&&w.task.no(new Error('그만둠'))}this.busy.clear();this.idle=[]}
  /** 한 번 셈한 것은 같은 이름으로 다시 셈하지 않는다. store면 기기에도 적어 둔다 */
  once(name,make,store=true){if(!this.kept.has(name)){const p=(store?Maker.read(name):Promise.resolve()).then(v=>{if(v!==undefined){this.found=true;return v}return make().then(v=>{if(store)Maker.write(name,v);return v})});this.kept.set(name,p);p.catch(()=>this.kept.delete(name))}return this.kept.get(name)}
  /** 한지 한 장. 표지와 재료 셋이 같이 쓴다 */
  paper(side){return this.once('paper-'+side,()=>this.ask('paper',side==='p'),false)}
  /** 재료 한 벌(가로 'l', 세로 'p') */
  paint(side){const port=side==='p';return this.once('paint-'+side,()=>this.paper(side).then(made=>Promise.all(['back','air','front'].map(k=>this.ask(k,port,made)))).then(([back,air,front])=>plate({back,air,front})))}
  cover(side){return this.once('cover-'+side,()=>this.paper(side).then(made=>this.ask('cover',side==='p',made)))}
  seals(){return this.once('seals',()=>Promise.all([this.ask('seal','열기',3),this.ask('seal','닫기',4)]))}
  calls(){return this.once('calls',()=>this.ask('calls'))}
  /** 곡 하나: 도장 판, 복주머니 판, 되풀이할 판의 주소. 곡이 바뀌면 앞의 것을 버린다 */
  song(name){return this.once('song-'+name,()=>this.ask('song',name).then(o=>Object.fromEntries(Object.entries(o).map(([k,b])=>[k,URL.createObjectURL(new Blob([b],{type:'audio/wav'}))]))),false)}
  forget(name){const p=this.kept.get('song-'+name);this.kept.delete('song-'+name);p&&p.then(o=>Object.values(o).forEach(u=>URL.revokeObjectURL(u)),()=>{})}
}
/** 기기에 적어 두기(IndexedDB). 안 되는 곳에서는 조용히 넘어간다 */
Maker.VERSION=1;   // 셈법을 바꾸면 올린다: 적어 둔 옛 그림을 버린다
Maker.open=()=>Maker.db=Maker.db||new Promise((ok,no)=>{const q=indexedDB.open('새해연하장',Maker.VERSION);q.onupgradeneeded=()=>{for(const n of [...q.result.objectStoreNames])q.result.deleteObjectStore(n);q.result.createObjectStore('made')};q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error);q.onblocked=()=>no(new Error('막힘'))});
Maker.read=async name=>{try{const db=await Promise.race([Maker.open(),new Promise((_,no)=>setTimeout(no,800))]);return await new Promise(ok=>{const q=db.transaction('made').objectStore('made').get(name);q.onsuccess=()=>ok(q.result);q.onerror=()=>ok(undefined)})}catch{return undefined}};
Maker.write=async(name,v)=>{try{(await Maker.open()).transaction('made','readwrite').objectStore('made').put(v,name)}catch{}};
/** 세 갈래를 한 벌로 합친다 */
function plate({back:{back,grain},front:{front,solid,skin,fruitY,drop,bares},air:{M,mixes,fu,greet,wishes}}){for(let i=0,j=0;i<solid.length;i++,j+=4){grain[j+1]=solid[i];if(skin[i]>grain[j+2])grain[j+2]=skin[i]}M.fruitY=fruitY;M.roofY=M.H>M.W?fruitY:566;return{M,mixes,back,front,grain,fu,greet,drop,bares,wishes}}
