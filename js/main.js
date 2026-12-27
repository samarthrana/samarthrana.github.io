// Hub entry point. The page is complete without it; everything here is an extra.
import { initCopyEmail } from './copy-email.js';
import { initField } from './field.js';
import { initViewer } from './viewer.js';

const stillness = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Before initViewer, so the recording hears which project opens first.
const viewer = document.querySelector('#projects');
initRecording(viewer, viewer.querySelector('#portal video'));
initViewer(viewer);
initCopyEmail(document.querySelector('#copy-email'), document.querySelector('#copy-status'));

if (!stillness) {
  const canvas = document.createElement('canvas');
  canvas.className = 'field';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  initField(canvas);
  for (const number of document.querySelectorAll('.facts__num')) countUp(number);
}

/** Controls always; autoplay only when motion is allowed; never playing behind a hidden panel. */
function initRecording(root, video) {
  video.controls = true;
  video.autoplay = !stillness;
  let shown = false;
  let resume = !stillness;
  root.addEventListener('project:show', ({ detail }) => {
    const showing = detail === 'portal';
    if (!showing) {
      // A recording the reader paused stays paused when they come back.
      if (shown) resume = !stillness && !video.paused;
      video.pause();
    } else if (!shown && resume) {
      video.play().catch((error) => {
        // Blocked autoplay leaves the poster; AbortError only means the reader moved on first.
        if (error.name === 'NotAllowedError') video.autoplay = false;
      });
    }
    shown = showing;
  });
}

/** Count a plain number ("5", "27,800+") up from 0 once; anything else ("3–4") is left alone. */
function countUp(number) {
  const [, digits, plus] = /^([\d,]+)(\+?)$/.exec(number.textContent) ?? [];
  if (!digits) return;
  const target = Number(digits.replaceAll(',', ''));
  // A copy does the counting; the real number stays in place, clipped from view, for screen readers.
  const copy = number.cloneNode(true);
  copy.setAttribute('aria-hidden', 'true');
  const { display } = getComputedStyle(number);
  copy.style.display = display === 'inline' ? 'inline-block' : display;
  copy.style.minWidth = `${number.offsetWidth}px`;
  copy.textContent = `0${plus}`;
  number.after(copy);
  number.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)';
  let start;
  requestAnimationFrame(function step(time) {
    start ??= time;
    const done = Math.min((time - start) / 900, 1);
    copy.textContent = `${Math.round(target * (1 - (1 - done) ** 3)).toLocaleString('en-US')}${plus}`;
    if (done < 1) {
      requestAnimationFrame(step);
      return;
    }
    copy.remove();
    number.removeAttribute('style');
  });
}
