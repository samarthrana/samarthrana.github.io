// The ambient dot field behind the hub. Decoration only.

const DOTS = 140;

/** Drift ~140 dots in --dot on `canvas`; does nothing under reduced motion, rests while the tab is hidden. */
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
    for (const dot of dots) {
      dot.x = (dot.x + (dot.dx * seconds) / width + 1) % 1;
      dot.y = (dot.y + (dot.dy * seconds) / height + 1) % 1;
    }
    draw();
    frame = requestAnimationFrame(tick);
  }

  function run() {
    cancelAnimationFrame(frame);
    last = undefined;
    if (!document.hidden) frame = requestAnimationFrame(tick);
  }

  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', run);
  resize();
  run();
}
