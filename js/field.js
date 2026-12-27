// The ambient dot field behind the hub. Decoration only.

const DOTS = 140;
// Motion that starts by itself must end within 5 s unless it can be paused (WCAG 2.2.2).
const DRIFT_MS = 5000;
const EASE_MS = 1500;

/** Drift ~140 dots in --dot on `canvas`, then ease to rest; still under reduced motion and hidden tabs. */
export function initField(canvas) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const context = canvas.getContext('2d');
  const colour = getComputedStyle(document.documentElement).getPropertyValue('--dot').trim();
  // Positions are fractions of the canvas, speeds are pixels per second.
  const dots = Array.from({ length: DOTS }, () => ({
    x: Math.random(),
    y: Math.random(),
    dx: (Math.random() - 0.5) * 16,
    dy: (Math.random() - 0.5) * 16,
    r: 0.6 + Math.random(),
  }));
  let width;
  let height;
  let frame;
  let last;
  let start;
  let resting = false;

  function draw() {
    context.clearRect(0, 0, width, height);
    context.beginPath();
    for (const { x, y, r } of dots) {
      context.moveTo(x * width + r, y * height);
      context.arc(x * width, y * height, r, 0, 2 * Math.PI);
    }
    context.fill();
  }

  function resize() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    ({ clientWidth: width, clientHeight: height } = document.documentElement);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    // Setting the size resets the context.
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.fillStyle = colour;
    draw();
  }

  function tick(time) {
    const seconds = Math.min(time - (last ?? time), 100) / 1000;
    last = time;
    start ??= time;
    const left = DRIFT_MS - (time - start);
    const speed = Math.max(0, Math.min(1, left / EASE_MS));
    for (const dot of dots) {
      dot.x = (dot.x + (dot.dx * speed * seconds) / width + 1) % 1;
      dot.y = (dot.y + (dot.dy * speed * seconds) / height + 1) % 1;
    }
    draw();
    if (left > 0) frame = requestAnimationFrame(tick);
    else resting = true;
  }

  function run() {
    cancelAnimationFrame(frame);
    last = undefined;
    if (!document.hidden && !resting) frame = requestAnimationFrame(tick);
  }

  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', run);
  resize();
  run();
}
