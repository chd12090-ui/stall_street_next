'use client';

// The server renders the frame. The lobby and game take it over in the browser.
import { useEffect, useRef } from 'react';
import { gameFrameMarkup } from './game-frame-markup.mjs';

const bootFlag = '__stallStreetBooted';
// running game cannot be swapped in place (it owns timers and the DOM), so reload.
if (typeof window !== 'undefined' && window[bootFlag]) window.location.reload();

function showLoadFailure(error) {
  console.error('[stall-street] failed to start the game', error);
  const frame = document.getElementById('frame');
  const root = document.getElementById('room-root');
  if (!frame || !root) return;
  frame.dataset.roomGate = 'lobby';
  root.innerHTML = '<div class="room-actions" role="alert"><p>게임을 불러오지 못했어.</p>'
    + '<button type="button" class="ui-control ui-primary full">다시 시도</button></div>';
  root.querySelector('button').addEventListener('click', () => window.location.reload());
}

export default function GameRoot() {
  const viewport = useRef(null);
  useEffect(() => {
    const booted = window[bootFlag];
    if (booted === viewport.current) return;
    if (booted) {
      window.location.reload();
      return;
    }
    window[bootFlag] = viewport.current;
    import('@/ui/landing.jsx')
      .then(({ mountLanding }) => mountLanding())
      .catch(showLoadFailure);
  }, []);

  return <div id="game-viewport" ref={viewport} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: gameFrameMarkup }} />;
}
