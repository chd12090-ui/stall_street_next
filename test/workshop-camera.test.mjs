import assert from 'node:assert/strict';
import test from 'node:test';
import {FIELD_WIDTH} from '../src/game/rhythm/motion.js';
import {projectSceneArea, workshopCamera, workshopCatAreas} from '../src/game/rhythm/stage.js';

test('a compact HUD and the doorway keep the artwork at its original scale and the worker reachable', () => {
  for (const [width,height,fieldBottom,hudBottom,doorTop] of [
    [390,773,652,103,349],
    [360,649,528,103,291],
    [375,596,475,103,291],
    [320,501,392,103,279],
    [375,464,355,66,242],
  ]) {
    const door = {left:width-60,top:doorTop,bottom:doorTop+66};
    const view = workshopCamera(width,height,fieldBottom,hudBottom,door);
    const withoutDoor = workshopCamera(width,height,fieldBottom,hudBottom);
    assert.equal(view.width,FIELD_WIDTH);
    assert.equal(view.height,withoutDoor.height);
    assert.equal(view.y,withoutDoor.y);
    assert.equal(view.x,withoutDoor.x);
    assert.ok((view.y+105)*height/view.height<=fieldBottom-8);

    const area = workshopCatAreas.worker;
    const worker = projectSceneArea({...area,x:area.x+(view.workerOffset??0)},view,width,height);
    const x = worker.left+worker.width/2;
    const y = worker.top+worker.height/2;
    assert.ok(x<door.left || y<door.top || y>door.bottom);
  }
});

test('shortening the workshop moves the conveyor continuously through intermediate heights', () => {
  let previousBottom;
  for(let height=495;height<=780;height++){
    const width=360,doorTop=Math.max(291,height*.45);
    const door={left:width-60,top:doorTop,bottom:doorTop+66};
    const view=workshopCamera(width,height,height-121,103,door);
    assert.equal(view.x,0);
    const beltBottom=(view.y+105)*height/view.height;
    if(previousBottom!==undefined)assert.ok(Math.abs(beltBottom-previousBottom)<4);
    assert.ok(height-103-beltBottom<100,'excess floor below the conveyor at '+height);
    previousBottom=beltBottom;
  }
});
