// The project buttons return to fixed anchors so that keyboard navigation,
// resize and page scrolling retain a predictable reading order.
export function orbitPhysics(rig: HTMLElement, signal: AbortSignal) {
  const bodies = Array.from(rig.querySelectorAll<HTMLButtonElement>(".satellite"), (el) => ({
    el,
    x: 0,
    y: 0,
    dx: 0,
    dy: 0,
    vx: 0,
    vy: 0,
    r: 0,
    paintedX: 0,
    paintedY: 0,
  }));
  type Body = (typeof bodies)[number];
  let held: Body | undefined;
  let pointer = -1,
    startX = 0,
    startY = 0,
    baseX = 0,
    baseY = 0,
    last = 0,
    frame = 0,
    dragged = false,
    lastMove = 0;
  let left = 0,
    right = 0,
    top = 0,
    bottom = 0;
  function paint(b: Body) {
    if (b.dx === b.paintedX && b.dy === b.paintedY) return;
    b.paintedX = b.dx;
    b.paintedY = b.dy;
    b.el.style.setProperty("--dx", b.dx + "px");
    b.el.style.setProperty("--dy", b.dy + "px");
  }
  function bounds() {
    const root = rig.getBoundingClientRect();
    left = Math.max(-root.left, root.width * -0.09);
    right = Math.min(innerWidth - root.left - 6, root.width * 1.04);
    top = Math.max(-root.top, 0);
    bottom = Math.min(
      innerHeight - root.top,
      Math.max(root.height, ...bodies.map(({ el }) => el.offsetTop + el.offsetHeight)),
    );
    for (const b of bodies) {
      const r = b.el.getBoundingClientRect();
      b.r = Math.min(r.width, r.height) * 0.5;
      b.x = r.left - root.left + r.width / 2 - b.dx;
      b.y = r.top - root.top + r.height / 2 - b.dy;
    }
  }
  function request() {
    if (!frame && !signal.aborted) frame = requestAnimationFrame(step);
  }
  function step(now: number) {
    frame = 0;
    const dt = last ? Math.min(0.032, (now - last) / 1000) : 0.016;
    last = now;
    const damping = Math.exp(-dt * 6.2);
    for (const b of bodies) {
      if (b === held) continue;
      b.vx = (b.vx - 65 * b.dx * dt) * damping;
      b.vy = (b.vy - 65 * b.dy * dt) * damping;
      b.dx += b.vx * dt;
      b.dy += b.vy * dt;
    }
    let moving = false;
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        const dx = b.x + b.dx - a.x - a.dx,
          dy = b.y + b.dy - a.y - a.dy;
        const d = Math.hypot(dx, dy) || 0.01;
        const overlap = a.r + b.r - d;
        if (overlap <= 0) continue;
        const nx = dx / d,
          ny = dy / d;
        const impulse = Math.max(0, (a.vx - b.vx) * nx + (a.vy - b.vy) * ny) * 0.78;
        const split = a === held || b === held ? 1 : 0.5;
        if (b !== held) {
          b.dx += nx * overlap * split;
          b.dy += ny * overlap * split;
          b.vx += impulse * nx;
          b.vy += impulse * ny;
        }
        if (a !== held) {
          a.dx -= nx * overlap * split;
          a.dy -= ny * overlap * split;
          a.vx -= impulse * nx;
          a.vy -= impulse * ny;
        }
      }
      if (a === held) {
        paint(a);
        continue;
      }
      if (Math.abs(a.dx) + Math.abs(a.dy) + (Math.abs(a.vx) + Math.abs(a.vy)) * 0.1 < 0.48) {
        a.dx = a.dy = a.vx = a.vy = 0;
      } else moving = true;
      paint(a);
    }
    if (moving) request();
    else last = 0;
  }
  for (const b of bodies) {
    const el = b.el;
    el.addEventListener(
      "pointerdown",
      (e) => {
        if (held || e.button !== 0 || rig.closest("[data-flying]")) return;
        held = b;
        pointer = e.pointerId;
        dragged = false;
        startX = e.clientX;
        startY = e.clientY;
        baseX = b.dx;
        baseY = b.dy;
        b.vx = b.vy = 0;
        lastMove = e.timeStamp;
        el.setPointerCapture(pointer);
      },
      { signal },
    );
    el.addEventListener(
      "pointermove",
      (e) => {
        if (b !== held || pointer !== e.pointerId) return;
        const dx = e.clientX - startX,
          dy = e.clientY - startY;
        if (!dragged && Math.hypot(dx, dy) < 7) return;
        if (!dragged) {
          // Only dragging needs the rig and all four bubble rectangles.
          // A normal tap can start its visor flight without a forced layout.
          bounds();
          dragged = true;
          rig.classList.add("dragging");
          el.classList.add("held");
        }
        const nextX = Math.min(right - b.x - b.r, Math.max(left - b.x + b.r, baseX + dx));
        const nextY = Math.min(bottom - b.y - b.r, Math.max(top - b.y + b.r, baseY + dy));
        const dt = Math.max(8, e.timeStamp - lastMove) / 1000;
        const speed = (v: number) => Math.max(-590, Math.min(590, v / dt));
        b.vx = speed(nextX - b.dx);
        b.vy = speed(nextY - b.dy);
        lastMove = e.timeStamp;
        b.dx = nextX;
        b.dy = nextY;
        request();
      },
      { signal },
    );
    el.addEventListener(
      "lostpointercapture",
      (e) => {
        if (held !== b || e.pointerId !== pointer) return;
        held = undefined;
        if (e.timeStamp - lastMove > 75) b.vx = b.vy = 0;
        if (!dragged) return;
        rig.classList.remove("dragging");
        el.classList.remove("held");
        request();
      },
      { signal },
    );
    el.addEventListener(
      "click",
      (e) => {
        if (dragged && e.detail > 0) {
          e.stopPropagation();
          e.preventDefault();
          dragged = false;
        }
      },
      { capture: true, signal },
    );
  }
  signal.addEventListener(
    "abort",
    () => {
      cancelAnimationFrame(frame);
      rig.classList.remove("dragging");
      for (const b of bodies) {
        b.el.classList.remove("held");
        b.el.style.removeProperty("--dx");
        b.el.style.removeProperty("--dy");
      }
    },
    { once: true },
  );
}
