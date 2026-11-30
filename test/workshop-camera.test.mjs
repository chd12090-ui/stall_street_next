import assert from 'node:assert/strict';
import test from 'node:test';
import {FIELD_WIDTH} from '../src/game/rhythm/motion.js';
import {projectSceneArea, workshopCamera, workshopCatAreas} from '../src/game/rhythm/stage.js';

test('a compact HUD and the doorway keep the artwork at its original scale and the worker reachable', () => {
  for (const [width,height,beltLimit,hudBottom,doorTop] of [
    [390,773,568,103,349],
    [360,649,444,103,291],
    [375,596,391,103,291],
    [320,501,308,103,279],
    [375,464,271,66,242],
  ]) {
    const door = {left:width-60,top:doorTop,bottom:doorTop+66};
    const view = workshopCamera(width,height,beltLimit,hudBottom,door);
    const withoutDoor = workshopCamera(width,height,beltLimit,hudBottom);
    assert.equal(view.width,FIELD_WIDTH);
    assert.equal(view.height,withoutDoor.height);

    const worker = projectSceneArea(workshopCatAreas.worker,view,width,height);
    const x = worker.left+worker.width/2;
    const y = worker.top+worker.height/2;
    assert.ok(x<door.left || y<door.top || y>door.bottom);
  }
});
