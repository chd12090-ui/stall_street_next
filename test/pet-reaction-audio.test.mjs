import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {muteGame, playPetReactionAudio, preparePetReactionAudio, stopPetReactionAudio} from '../src/game/game-audio.mjs';

test('pet cues preload, keep a late clip intact and cancel on replacement, exit or mute', async t => {
  let now = 1000;
  t.mock.method(performance, 'now', () => now);
  const requests = [];
  t.mock.method(globalThis, 'fetch', async url => {
    requests.push(url.pathname);
    const bytes = await readFile(new URL('../public' + url.pathname, import.meta.url));
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
    assert.equal(bytes.toString('ascii', 8, 12), 'WAVE');
    return new Response(bytes);
  });
  const voices = [];
  const draw = Promise.withResolvers();
  const sniff = Promise.withResolvers();
  let decodes = 0;
  class Audio {
    state = 'running';
    currentTime = 7;
    createGain() { return {gain:{setTargetAtTime(){}},connect(){}}; }
    decodeAudioData() { return ++decodes === 1 ? draw.promise : sniff.promise; }
    createBufferSource() {
      return {connect(){},disconnect(){},stop(){this.stopped=true;},
        start(at, offset=0){voices.push(this);this.at=at;this.offset=offset;}};
    }
  }
  const previous = globalThis.AudioContext;
  globalThis.AudioContext = Audio;
  t.after(() => {
    muteGame(false);
    if (previous) globalThis.AudioContext = previous;
    else delete globalThis.AudioContext;
  });

  preparePetReactionAudio();
  assert.deepEqual(requests, ['/audio/pet-draw.wav', '/audio/pet-sniff.wav']);
  assert.equal(decodes, 0);
  const interrupted = playPetReactionAudio('tail', 759, 2300);
  stopPetReactionAudio();
  draw.resolve({duration:.845});
  await interrupted;
  assert.equal(voices.length, 0);

  await playPetReactionAudio('tail', 759, 2300);
  assert.equal(voices[0].at, 7.759);
  assert.equal(voices[0].offset, 0);
  const late = playPetReactionAudio('peek', 60, 1100);
  assert.equal(voices[0].stopped, true);
  now += 160;
  sniff.resolve({duration:.87});
  await late;
  assert.equal(voices[1].at, 7);
  assert.equal(voices[1].offset, 0);
  muteGame(true);
  assert.equal(voices[1].stopped, true);
  await playPetReactionAudio('peek', 60, 1100);
  muteGame(false);
  const expired = playPetReactionAudio('peek', 60, 1100);
  now += 300;
  await expired;
  assert.equal(voices.length, 2);
  assert.equal(decodes, 2);
  assert.equal(requests.length, 2);
});
