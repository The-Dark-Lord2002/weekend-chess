// Ballistic trails in CSS pixels. Sample the same path at two ages so the
// fireworks travel at the same speed on a 60 Hz phone and a 144 Hz monitor.
export function launchFireworks(canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const gold = ["#ffa33c", "#e7a119", "#ffcb48", "#fff4a8"];
  const champagne = ["#ffdc7f", "#fff4b8", "#ffba36", "#fffbe1"];
  let width, height, scale, frame;
  function fit() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.lineCap = "round";
    scale = Math.min(width, height) / 540;
  }
  fit();
  const bursts = [
    // Ignition time, horizontal position, peak height, colors.
    [0, 0.23, 0.24, gold],
    [0.19, 0.8, 0.27, champagne],
    [0.57, 0.56, 0.14, gold],
    [1.01, 0.18, 0.72, champagne],
    [1.28, 0.82, 0.75, gold],
    [1.68, 0.34, 0.23, champagne],
    [1.91, 0.69, 0.18, gold],
  ].map(([start, x, y, colors]) => {
    const count = width < 600 ? 42 : 68;
    const sparks = Array.from({ length: count }, (_, i) => {
      const angle = (2 * Math.PI * i) / count + Math.random() * 0.06;
      const speed = (i % 3 ? 340 : 195) * (0.75 + Math.random() * 0.52);
      return {
        dx: Math.cos(angle) * speed,
        dy: Math.sin(angle) * speed,
        color: colors[i % colors.length],
        size: 1.5 + 2.4 * Math.random(),
        life: 0.72 + 0.62 * Math.random(),
      };
    });
    return { start, x, y, sparks };
  });
  const drag = (t) => (1 - Math.exp(-2.2 * t)) / 2.2;
  const origin = performance.now();
  function draw(now) {
    const t = (now - origin) / 1000;
    ctx.clearRect(0, 0, width, height);
    for (const burst of bursts) {
      const time = t - burst.start;
      if (time < 0 || time > 1.72) continue;
      const x = burst.x * width,
        y = burst.y * height;
      const age = time - 0.36;
      if (age < 0) {
        const rise = (dt) => y + (height - y) * (dt / 0.36) ** 2;
        const trail = ctx.createLinearGradient(
          x,
          rise(age),
          x,
          rise(age - 0.063),
        );
        trail.addColorStop(0, "#ffbd35");
        trail.addColorStop(1, "rgba(255,182,32,0)");
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = trail;
        ctx.lineWidth = 3 * scale;
        ctx.beginPath();
        ctx.moveTo(x, rise(age));
        ctx.lineTo(x, rise(age - 0.063));
        ctx.stroke();
        continue;
      }
      const tail = Math.max(0, age - 0.045);
      const headDist = drag(age) * scale,
        tailDist = drag(tail) * scale;
      const headY = y + 93 * scale * age * age;
      const tailY = y + 93 * scale * tail * tail;
      for (const spark of burst.sparks) {
        if (age >= spark.life) continue;
        const fade = 1 - age / spark.life;
        const sx = x + spark.dx * headDist,
          sy = headY + spark.dy * headDist;
        ctx.globalAlpha = Math.min(1, fade * 1.8);
        ctx.strokeStyle = spark.color;
        ctx.lineWidth = spark.size * scale * (0.55 + fade);
        ctx.beginPath();
        ctx.moveTo(x + spark.dx * tailDist, tailY + spark.dy * tailDist);
        ctx.lineTo(sx, sy);
        ctx.stroke();
        if (spark.size > 3 && age > 0.16) {
          ctx.fillStyle = "#fff4c2";
          ctx.fillRect(sx - scale, sy - scale, 2 * scale, 2 * scale);
        }
      }
    }
    if (t < 3.65) frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame(draw);
  const observer = window.ResizeObserver && new ResizeObserver(fit);
  observer?.observe(canvas);
  if (!observer) window.addEventListener("resize", fit);
  return () => {
    observer?.disconnect();
    cancelAnimationFrame(frame);
    window.removeEventListener("resize", fit);
    ctx.clearRect(0, 0, width, height);
  };
}
