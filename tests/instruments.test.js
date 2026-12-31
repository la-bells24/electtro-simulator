import test from 'node:test';
import assert from 'node:assert/strict';
import {scaleFor} from '../instruments.js';
import {PARTS} from '../circuit.js';
import {illustration,terminals} from '../art.js';
import {existsSync} from 'node:fs';

test('meter ranges keep a readable lower scale and expand by familiar steps',()=>{
  assert.equal(scaleFor(0,0),15);
  assert.equal(scaleFor(1,.75),1);
  assert.equal(scaleFor(2,9),10);
  assert.equal(scaleFor(0,15),15);
  assert.equal(scaleFor(0,16),20);
  assert.equal(scaleFor(2,48),50);
});

test('meter ranges never fall below the displayed reading',()=>{
  for(const index of [0,1,2]){
    for(const value of [0,.001,.2,1,4,9,15,16,48,99,240]){
      assert.ok(scaleFor(index,value)>=value,`${index} ${value}`);
    }
  }
});

test('all 17 parts have local artwork, with both posts inside the part',()=>{
  assert.equal(Object.keys(PARTS).length,17);
  for(const kind of Object.keys(PARTS)){
    const [left,y]=terminals(kind);
    assert.ok(left>0&&left<.5&&y>0&&y<1,kind);
    for(const tile of [true,false]){
      const drawing=illustration(kind,'test',tile);
      if(kind==='push'){
        assert.match(drawing,/class="push-cap"/);
        assert.match(drawing,/class="push-rim"/);
        for(const [,id] of drawing.matchAll(/url\(#([^)]+)\)/g))assert.ok(drawing.includes('id="'+id+'"'),id);
        continue;
      }
      const images=[...drawing.matchAll(/<image [^>]*href="([^"]+)"/g)];
      assert.ok(images.length,kind);
      for(const [,file] of images)assert.ok(existsSync(new URL('../'+file,import.meta.url)),file);
    }
  }
});
