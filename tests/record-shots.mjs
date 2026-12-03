// Optional visual QA: record the real canvas renderer for offline raster inspection.
// This does not replace a browser screenshot; no adapter code enters game/.
import { writeFileSync, mkdirSync } from 'node:fs';
import { createWorld } from '../game/src/world.js';
import { stageShot } from '../game/src/shots.js';
import { createRenderer } from '../game/src/render.js';

mkdirSync('.qa', { recursive: true });
for (const height of [720, 2400]) for (const scene of ['start','play','end']) {
  const commands=[];
  const context=new Proxy({}, {
    set(target,key,value){target[key]=value;commands.push(['set',key,value]);return true;},
    get(target,key){if(key in target)return target[key];return (...args)=>commands.push([key,...args]);}
  });
  const canvas={clientWidth:1280,clientHeight:height,getContext:()=>context};
  globalThis.window={innerWidth:1280,innerHeight:height,devicePixelRatio:1};
  const world=createWorld(1);stageShot(scene,world);
  createRenderer(canvas).draw(world.state);
  writeFileSync(`.qa/${scene}-${height}.json`,JSON.stringify({width:1280,height,commands}));
}
console.log('Recorded six original renderer scenes in .qa/.');
