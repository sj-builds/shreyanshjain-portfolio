// A camera moving through a fixed distribution of 3D stars. Projection is
// computed in CSS pixels. The scene's visibility controller owns scheduling.
export function starField(canvas: HTMLCanvasElement, light: boolean) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const stars = Array.from({ length: light ? 75 : 270 }, () => ({
    x: (Math.random() - 0.5) * 2.15,
    y: (Math.random() - 0.5) * 2.2,
    z: Math.random() * 1.8,
    size: 0.4 + Math.random() * 0.86,
  }));
  let width = 0,
    height = 0,
    time = 0,
    previous = 0,
    flight = 0,
    active = false,
    frame = 0,
    accent = "#85ceff";
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const dpr = Math.min(1.5, devicePixelRatio, 1650 / Math.max(1, width));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  let x = 0,
    y = 0,
    scroll = 0;
  function render(now: number) {
    frame = 0;
    if (!active || !ctx) return;
    const elapsed = previous ? now - previous : 16;
    if (!flight && elapsed < (light ? 48 : 32)) {
      frame = requestAnimationFrame(render);
      return;
    }
    previous = now;
    const speed = flight ? Math.min(1, (now - flight) / 600) : 0;
    const boost = speed * speed;
    time += Math.min(elapsed, 50) * (0.000022 + boost * 0.0018);
    ctx.clearRect(0, 0, width, height);
    ctx.lineCap = "round";
    ctx.strokeStyle = accent;
    const cx = width * (width > 800 ? 0.742 : 0.54);
    const cy = height * (width > 800 ? 0.395 : 0.63);
    for (const star of stars) {
      const depth = 0.24 + ((star.z + time + scroll * 0.36) % 1.8);
      const ux = (star.x * width - 24 * x) / depth;
      const uy = (star.y * height - 18 * y) / depth;
      const px = cx + ux,
        py = cy + uy;
      if (px < 0 || py < 0 || px > width || py > height) continue;
      ctx.globalAlpha =
        Math.min(1, (depth - 0.24) * 3, (2.04 - depth) * 1.9) * (0.27 + star.size * 0.29);
      ctx.lineWidth = star.size * (1.45 - depth * 0.38);
      const streak = (0.001 + boost * 0.25) / depth;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + ux * streak, py + uy * streak);
      ctx.stroke();
    }
    if (speed === 1) flight = 0;
    frame = requestAnimationFrame(render);
  }
  return {
    resize,
    move(a: number, b: number, c: number) {
      x = a;
      y = b;
      scroll = c;
    },
    fly() {
      flight = performance.now();
    },
    wake(on: boolean) {
      active = on;
      cancelAnimationFrame(frame);
      previous = 0;
      if (on) {
        accent = getComputedStyle(canvas).getPropertyValue("--ice").trim();
        frame = requestAnimationFrame(render);
      } else flight = 0;
    },
  };
}
