// No browser dependencies: drive the real boot, renderer, input and storage through
// a finite-coordinate Canvas/DOM harness. Browser captures complement this harness.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBoard, findWord } from '../game/src/world.js';
import { createRandom } from '../game/src/random.js';
import { BEST_KEY } from '../game/src/config.js';

let bootId = 0;
class Target {
  listeners = new Map();
  addEventListener(name, callback) { const list=this.listeners.get(name)||[]; list.push(callback); this.listeners.set(name,list); }
  fire(name, values={}) { for(const callback of this.listeners.get(name)||[]) callback({preventDefault(){},...values}); }
}
async function boot(search='?seed=1', storage=new Map(), viewport={width:1280,height:720}) {
  let queue=[], clock=0;
  const win=new Target(), doc=new Target(), canvas=new Target(), status={textContent:''};
  const context={ labels:[], operations:0 };
  const finite=(...args)=>args.forEach(n=>assert.ok(Number.isFinite(n),`finite coordinate ${n}`));
  for(const method of ['setTransform','fillRect','roundRect','translate','scale','arc','ellipse','moveTo','lineTo','bezierCurveTo','strokeText']) {
    context[method]=(...args)=>{ finite(...(method==='strokeText'?args.slice(1):args)); context.operations++; };
  }
  for(const method of ['beginPath','closePath','fill','stroke','save','restore','setLineDash']) context[method]=()=>{};
  context.fillText=(value,x,y)=>{finite(x,y);context.labels.push(String(value));};
  canvas.getContext=()=>context;
  canvas.getBoundingClientRect=()=>({left:0,top:0,...viewport});
  canvas.focus=canvas.setPointerCapture=()=>{};
  canvas.clientWidth=viewport.width;canvas.clientHeight=viewport.height;
  doc.getElementById=id=>id==='game'?canvas:status; doc.hidden=false;
  const localStorage={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)};
  Object.assign(win,{innerWidth:viewport.width,innerHeight:viewport.height,devicePixelRatio:1});
  Object.assign(globalThis,{window:win,document:doc,location:{search},localStorage,performance:{now:()=>clock},
    requestAnimationFrame:callback=>{queue.push(callback);return queue.length;}});
  await import(`../game/src/main.js?runtime=${++bootId}`);
  function advance(frames=1) { for(let i=0;i<frames;i++) { context.labels=[]; clock+=100; const batch=queue; queue=[]; for(const callback of batch) callback(clock); } }
  function key(code) { win.fire('keydown',{code,repeat:false}); }
  function pointer(name,index) {canvas.fire(name,{pointerId:1,isPrimary:true,button:0,clientX:694+index%6*78+34,clientY:153+Math.floor(index/6)*78+34});}
  function click(x,y){canvas.fire('pointerdown',{pointerId:1,isPrimary:true,button:0,clientX:x,clientY:y});canvas.fire('pointerup',{pointerId:1});}
  return {win,doc,canvas,status,storage,context,advance,key,pointer,click,has:label=>context.labels.includes(label)};
}

test('real main renders title, starts, pauses, resumes, quits, and restarts',async()=>{
  const b=await boot();b.advance();assert.ok(b.has('A little word.'));assert.ok(b.has('LET’S PLAY  →'));
  b.key('Enter');b.advance();assert.ok(b.has('YOUR SCORE'));assert.ok(b.has('2:00')||b.has('1:59'));
  b.key('KeyP');b.advance();assert.ok(b.has('Good words can wait.'));
  b.advance(30);assert.ok(b.has('Good words can wait.'));
  b.key('Escape');b.advance();assert.ok(b.has('YOUR SCORE'));assert.equal(b.has('Good words can wait.'),false);
  b.click(1040,58);b.advance();assert.ok(b.has('Nicely connected.'));assert.ok(b.has('ONE MORE CASCADE  →'));
  b.key('Enter');b.advance();assert.ok(b.has('YOUR SCORE'));assert.equal(b.has('Nicely connected.'),false);
});

test('keyboard finds a real word, celebrates, writes records, and locks hints until first score',async()=>{
  const b=await boot();b.advance();b.key('Enter');b.key('KeyH');assert.match(b.status.textContent,/first word/);
  const path=findWord(createBoard(createRandom(1)),4);
  let cursor=0;
  for(const index of path){
    while(cursor%6!==index%6){const right=cursor%6<index%6;b.key(right?'ArrowRight':'ArrowLeft');cursor+=right?1:-1;}
    while(Math.floor(cursor/6)!==Math.floor(index/6)){const down=cursor<index;b.key(down?'ArrowDown':'ArrowUp');cursor+=down?6:-6;}
    b.key('Enter');
  }
  b.key('Space');b.advance();assert.ok(b.has('FIRST WORD. BIG ENERGY!'));
  assert.match(b.status.textContent,/plus \d+/);
  const record=JSON.parse(b.storage.get(BEST_KEY));assert.ok(record.score>0);assert.equal(record.combo,1);
  b.advance(8);b.key('KeyM');assert.equal(JSON.parse(b.storage.get(BEST_KEY)).muted,true);
});

test('mouse/touch-style drag scores on release and canceled gestures do not submit',async()=>{
  const b=await boot();b.advance();b.key('Enter');
  const path=findWord(createBoard(createRandom(1)),4);
  b.pointer('pointerdown',path[0]);for(const index of path.slice(1))b.pointer('pointermove',index);
  b.pointer('pointerup',path.at(-1));assert.match(b.status.textContent,/plus \d+/);
  b.advance(8);const saved=b.storage.get(BEST_KEY);
  b.pointer('pointerdown',0);b.pointer('pointermove',1);b.canvas.fire('pointercancel');
  assert.equal(b.storage.get(BEST_KEY),saved);
});

test('separate tile clicks keep the path until Submit',async()=>{
  const b=await boot();b.advance();b.key('Enter');b.advance();
  const path=findWord(createBoard(createRandom(1)),4);
  for(const index of path){b.pointer('pointerdown',index);b.pointer('pointerup',index);}
  assert.equal(b.storage.has(BEST_KEY),false);
  b.click(180,528);assert.match(b.status.textContent,/plus \d+/);
});

test('blur and hidden document automatically pause; Endless has no timer',async()=>{
  const b=await boot();b.advance();b.key('ArrowRight');b.key('Enter');b.advance();assert.ok(b.has('ENDLESS'));
  b.win.fire('blur');b.advance();assert.ok(b.has('Good words can wait.'));
  b.key('Enter');b.advance();b.doc.hidden=true;b.doc.fire('visibilitychange');b.advance();assert.ok(b.has('Good words can wait.'));
});

test('malformed and blocked storage cannot prevent a new game',async()=>{
  const storage=new Map([[BEST_KEY,'not JSON']]);const b=await boot('?seed=1',storage);b.advance();b.key('Enter');b.advance();assert.ok(b.has('YOUR SCORE'));
  const c=await boot();globalThis.localStorage.getItem=()=>{throw Error('blocked');};globalThis.localStorage.setItem=()=>{throw Error('blocked');};
  c.advance();c.key('Enter');c.key('KeyM');c.advance();assert.ok(c.has('YOUR SCORE'));
});

test('every screenshot at both sizes paints exactly twice before ready, without NaN coordinates',async()=>{
  for(const height of [720,2400]) for(const scene of ['start','play','end']){
    const b=await boot(`?shot=${scene}&seed=1`,new Map(),{width:1280,height});
    assert.equal(b.win.__shotReady,false);b.advance();assert.equal(b.win.__shotReady,false);
    b.advance();assert.equal(b.win.__shotReady,true);assert.ok(b.context.operations>100);
    assert.ok(b.has(scene==='start'?'A little word.':scene==='play'?'1,240':'Nicely connected.'));
  }
});
