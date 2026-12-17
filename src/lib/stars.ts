// Paint the projection on resize or theme change. The compositor moves the
// whole plane between frames. A single streak pass accompanies project launch.
export function starField(canvas: HTMLCanvasElement, light: boolean) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const stars = Array.from({ length: light ? 82 : 270 }, () => ({
    x: (Math.random() - 0.5) * 2.15,
    y: (Math.random() - 0.5) * 2.2,
    depth: 0.24 + Math.random() * 1.8,
    size: 0.4 + Math.random() * 0.86,
  }));
  let width = 0,
    height = 0,
    accent = "",
    streaks = false;
  function paint(fly = false) {
    if (!ctx || !width || !height) return;
    streaks = fly;
    ctx.clearRect(0, 0, width, height);
    ctx.lineCap = "round";
    ctx.strokeStyle = accent;
    const cx = width * (width > 800 ? 0.742 : 0.54);
    const cy = height * (width > 800 ? 0.395 : 0.63);
    for (const { x, y, depth, size } of stars) {
      const ux = (x * width) / depth,
        uy = (y * height) / depth;
      const px = cx + ux,
        py = cy + uy;
      if (px < 0 || py < 0 || px > width || py > height) continue;
      ctx.globalAlpha =
        Math.min(1, (depth - 0.24) * 3, (2.04 - depth) * 1.9) * (0.27 + size * 0.29);
      ctx.lineWidth = size * (1.45 - depth * 0.38);
      const streak = (fly ? 0.089 : 0.001) / depth;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + ux * streak, py + uy * streak);
      ctx.stroke();
    }
  }
  return {
    resize() {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      const dpr = Math.min(1.5, devicePixelRatio, 1500 / Math.max(1, w));
      if (w === width && h === height && canvas.width === Math.round(w * dpr)) return;
      width = w;
      height = h;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      accent = getComputedStyle(canvas).getPropertyValue("--ice").trim();
      paint();
    },
    fly() {
      paint(true);
    },
    wake(on: boolean) {
      if (!on) return;
      const color = getComputedStyle(canvas).getPropertyValue("--ice").trim();
      if (color !== accent || streaks) {
        accent = color;
        paint();
      }
    },
  };
}
