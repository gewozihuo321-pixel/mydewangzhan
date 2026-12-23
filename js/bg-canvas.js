/* ==========================================================================
   RESTRAINED NEO-CYBER NOIR ATMOSPHERE
   Atmospheric Cyan + Deep Magenta Reflections · Subtle Horizon Glow & Optical Streaks
   (Tasteful hardware cyber vibe — never overwhelming the artwork)
   ========================================================================== */
(function () {
  const canvas = document.getElementById("studio-bg-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let w = 0;
  let h = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 1.75);

  const pointer = { x: 0.5, y: 0.35, tx: 0.5, ty: 0.35 };
  let scrollY = 0;

  // Soft Windows-11-Bloom × Cyber-Noir volumetric glows (refracts visibly through Fluent Acrylic glass)
  const cyberLights = [
    { bx: 0.16, by: 0.18, r: 0.58, rgb: "0, 200, 255", a: 0.25, sx: 0.00016, sy: 0.00012, p: 0.2 },
    { bx: 0.84, by: 0.22, r: 0.56, rgb: "198, 68, 224", a: 0.22, sx: 0.00013, sy: 0.00016, p: 2.1 },
    { bx: 0.52, by: 0.56, r: 0.62, rgb: "72, 86, 232", a: 0.19, sx: 0.00011, sy: 0.00013, p: 3.8 },
    { bx: 0.82, by: 0.82, r: 0.5, rgb: "34, 211, 238", a: 0.17, sx: 0.00014, sy: 0.00010, p: 5.2 },
    { bx: 0.18, by: 0.8, r: 0.48, rgb: "225, 65, 168", a: 0.15, sx: 0.00010, sy: 0.00014, p: 1.4 },
  ];

  // Subtle floating luminous micro-sparks (cyan & magenta tinted)
  const motes = [];
  for (let i = 0; i < 42; i++) {
    const isCyan = i % 3 !== 0;
    motes.push({
      x: Math.random(),
      y: Math.random(),
      r: 0.6 + Math.random() * 1.4,
      z: 0.3 + Math.random() * 0.7,
      vx: (Math.random() - 0.5) * 0.00006,
      vy: -0.00003 - Math.random() * 0.00008,
      rgb: isCyan ? "125, 240, 255" : "245, 140, 235",
      a: 0.12 + Math.random() * 0.22,
    });
  }

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  window.addEventListener("mousemove", (e) => {
    pointer.tx = e.clientX / Math.max(1, w);
    pointer.ty = e.clientY / Math.max(1, h);
  }, { passive: true });

  window.addEventListener("scroll", () => {
    const maxS = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    scrollY = Math.min(1, Math.max(0, window.scrollY / maxS));
  }, { passive: true });

  window.addEventListener("resize", resize);

  function drawCyberLightBeams(t) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";

    // Faint diagonal cyber-noir light refraction lines
    for (let i = 0; i < 3; i++) {
      const baseY = h * (0.24 + i * 0.27) - scrollY * h * 0.1 + (pointer.y - 0.5) * 34;
      const g = ctx.createLinearGradient(0, baseY - 90, w, baseY + 90);
      if (i % 2 === 0) {
        g.addColorStop(0, "rgba(0, 212, 255, 0)");
        g.addColorStop(0.3, "rgba(34, 211, 238, 0.065)");
        g.addColorStop(0.65, "rgba(232, 121, 249, 0.055)");
        g.addColorStop(1, "rgba(232, 121, 249, 0)");
      } else {
        g.addColorStop(0, "rgba(244, 63, 142, 0)");
        g.addColorStop(0.4, "rgba(244, 63, 142, 0.05)");
        g.addColorStop(0.75, "rgba(34, 211, 238, 0.06)");
        g.addColorStop(1, "rgba(34, 211, 238, 0)");
      }
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      const steps = 36;
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const x = u * w;
        const y =
          baseY +
          Math.sin(u * 3.8 + t * 0.00028 + i * 1.9) * 28 +
          (pointer.x - 0.5) * Math.sin(u * Math.PI) * 44;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Ultra-subtle receding floor horizon glow (very restrained, not a loud wireframe)
    const hy = h * 0.82 - scrollY * h * 0.06 + (pointer.y - 0.5) * 16;
    const hLine = ctx.createLinearGradient(0, hy, w, hy);
    hLine.addColorStop(0, "rgba(34, 211, 238, 0)");
    hLine.addColorStop(0.35, "rgba(34, 211, 238, 0.14)");
    hLine.addColorStop(0.68, "rgba(232, 121, 249, 0.12)");
    hLine.addColorStop(1, "rgba(232, 121, 249, 0)");
    ctx.strokeStyle = hLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, hy);
    ctx.lineTo(w, hy);
    ctx.stroke();

    ctx.restore();
  }

  function render(t) {
    if (!document.hidden) {
      pointer.x += (pointer.tx - pointer.x) * 0.04;
      pointer.y += (pointer.ty - pointer.y) * 0.04;

      // Deep midnight cyber-obsidian base
      ctx.fillStyle = "#06070c";
      ctx.fillRect(0, 0, w, h);

      // Atmospheric cyan + magenta volumetric glows
      for (const f of cyberLights) {
        const cx = (f.bx + Math.sin(t * f.sx + f.p) * 0.07 + (pointer.x - 0.5) * 0.06) * w;
        const cy = (f.by + Math.cos(t * f.sy + f.p) * 0.06 - scrollY * 0.14) * h;
        const rad = Math.max(w, h) * f.r;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
        g.addColorStop(0, `rgba(${f.rgb}, ${f.a})`);
        g.addColorStop(0.48, `rgba(${f.rgb}, ${f.a * 0.34})`);
        g.addColorStop(1, `rgba(${f.rgb}, 0)`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }

      drawCyberLightBeams(t);

      // Luminous cyber motes
      for (const m of motes) {
        m.x += m.vx;
        m.y += m.vy;
        if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); }
        if (m.x < -0.02) m.x = 1.02;
        if (m.x > 1.02) m.x = -0.02;
        const px = (m.x + (pointer.x - 0.5) * 0.03 * m.z) * w;
        const py = (m.y + (pointer.y - 0.5) * 0.03 * m.z) * h;
        ctx.fillStyle = `rgba(${m.rgb}, ${m.a})`;
        ctx.beginPath();
        ctx.arc(px, py, m.r * m.z, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (!prefersReduced) {
      requestAnimationFrame(render);
    }
  }

  resize();
  requestAnimationFrame(render);
})();
