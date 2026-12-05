// =========================================================================
// 1. 60FPS TIFFANY AURORA, CAUSTICS & ISOMETRIC HEX LATTICE CANVAS
// =========================================================================
(function initBioluminescentCanvas() {
  const canvas = document.getElementById('aurora-prism-canvas');
  const ctx = canvas.getContext('2d');
  let width = 0, height = 0, dpr = 1;
  const pointer = { x: -9999, y: -9999, active: false };
  const shockwaves = [];
  let scenarioSpeedBoost = 1.0;

  window.setAuroraScenarioSpeed = function (factor) {
    scenarioSpeedBoost = factor;
  };

  function resizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  window.addEventListener('pointermove', (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;
  }, { passive: true });

  window.addEventListener('pointerdown', (e) => {
    spawnShockwave(e.clientX, e.clientY);
  }, { passive: true });

  function spawnShockwave(x, y) {
    const ringColors = ['#0ABAB5', '#00F5D4', '#38BDF8', '#A78BFA'];
    for (let i = 0; i < 3; i++) {
      shockwaves.push({
        x,
        y,
        r: 8 + i * 20,
        maxR: Math.max(width, height) * 0.45,
        speed: 5.2 + i * 1.3,
        alpha: 0.48,
        color: ringColors[i % ringColors.length]
      });
    }
  }
  window.triggerPrismShockwave = () => spawnShockwave(width * 0.5, height * 0.35);

  const particlePalette = ['#0ABAB5', '#81D8D0', '#00F5D4', '#38BDF8', '#A78BFA'];
  const count = Math.min(72, Math.max(36, Math.floor((window.innerWidth * window.innerHeight) / 19000)));
  const particles = Array.from({ length: count }, (_, idx) => ({
    x: Math.random() * width,
    y: Math.random() * height,
    depth: 0.4 + Math.random() * 0.6,
    vx: (Math.random() - 0.5) * 0.38,
    vy: (Math.random() - 0.5) * 0.38,
    size: 1.5 + Math.random() * 2.1,
    color: particlePalette[idx % particlePalette.length],
    phase: Math.random() * Math.PI * 2
  }));

  const ribbons = [
    { yFrac: 0.2, amp: 60, freq: 0.0021, speed: 0.00075, color: 'rgba(10, 186, 181, 0.13)', w: 145 },
    { yFrac: 0.46, amp: 80, freq: 0.0017, speed: -0.0006, color: 'rgba(56, 189, 248, 0.085)', w: 185 },
    { yFrac: 0.68, amp: 65, freq: 0.0024, speed: 0.00068, color: 'rgba(167, 139, 250, 0.075)', w: 165 },
    { yFrac: 0.85, amp: 50, freq: 0.0019, speed: -0.0008, color: 'rgba(0, 245, 212, 0.10)', w: 135 }
  ];

  let clock = 0;
  function renderFrame() {
    clock += 16 * scenarioSpeedBoost;
    const isPearl = document.documentElement.getAttribute('data-theme') === 'pearl';
    ctx.clearRect(0, 0, width, height);

    // Subtle Isometric Hexagonal Lattice Nodes
    const hexStep = 110;
    ctx.strokeStyle = isPearl ? 'rgba(10, 186, 181, 0.09)' : 'rgba(10, 186, 181, 0.065)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx < width + hexStep; gx += hexStep) {
      for (let gy = 0; gy < height + hexStep; gy += hexStep) {
        const offsetX = ((gy / hexStep) % 2) * (hexStep * 0.5);
        const px = gx + offsetX;
        const py = gy;
        const distCursor = pointer.active ? Math.hypot(pointer.x - px, pointer.y - py) : 999;
        if (distCursor < 220) {
          ctx.beginPath();
          ctx.arc(px, py, 2.2, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(10, 186, 181, ${((1 - distCursor / 220) * 0.45).toFixed(3)})`;
          ctx.fill();
        }
      }
    }

    // Flowing Aurora Ribbons & Caustics
    ctx.save();
    ctx.globalCompositeOperation = isPearl ? 'multiply' : 'lighter';
    ribbons.forEach((rb, idx) => {
      ctx.beginPath();
      const baseY = height * rb.yFrac;
      for (let x = -40; x <= width + 40; x += 38) {
        const w1 = Math.sin(x * rb.freq + clock * rb.speed + idx) * rb.amp;
        const w2 = Math.cos(x * rb.freq * 0.52 - clock * rb.speed * 1.25) * (rb.amp * 0.42);
        const y = baseY + w1 + w2;
        if (x === -40) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = isPearl ? 'rgba(10, 186, 181, 0.055)' : rb.color;
      ctx.lineWidth = rb.w;
      ctx.lineCap = 'round';
      ctx.stroke();
    });
    ctx.restore();

    // Bioluminescent Micro-Particles & Constellation Links
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.x += p.vx * p.depth * scenarioSpeedBoost;
      p.y += p.vy * p.depth * scenarioSpeedBoost;

      if (p.x < -20) p.x = width + 20;
      if (p.x > width + 20) p.x = -20;
      if (p.y < -20) p.y = height + 20;
      if (p.y > height + 20) p.y = -20;

      if (pointer.active) {
        const dx = pointer.x - p.x;
        const dy = pointer.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d < 185 && d > 1) {
          const pull = (185 - d) / 185;
          p.x += (dx / d) * pull * 0.48 * p.depth;
          p.y += (dy / d) * pull * 0.48 * p.depth;
        }
      }

      for (let j = i + 1; j < particles.length; j++) {
        const q = particles[j];
        const dist = Math.hypot(p.x - q.x, p.y - q.y);
        if (dist < 130) {
          const alpha = (1 - dist / 130) * (isPearl ? 0.18 : 0.24) * Math.min(p.depth, q.depth);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.strokeStyle = `rgba(10, 186, 181, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      const glow = 0.65 + 0.35 * Math.sin(clock * 0.003 + p.phase);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * p.depth, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = glow * p.depth * (isPearl ? 0.72 : 1);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Click Shockwaves
    for (let k = shockwaves.length - 1; k >= 0; k--) {
      const sw = shockwaves[k];
      sw.r += sw.speed;
      sw.alpha *= 0.966;
      if (sw.r >= sw.maxR || sw.alpha <= 0.01) {
        shockwaves.splice(k, 1);
        continue;
      }
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = sw.alpha;
      ctx.lineWidth = 2.1;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    requestAnimationFrame(renderFrame);
  }
  requestAnimationFrame(renderFrame);
})();
