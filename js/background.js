/**
 * Big Bass Vegas 1000 — Animated Las Vegas Strip + Underwater Lagoon Canvas Backdrop
 * Also powers coin/chip celebrations and particle explosions.
 */
window.BBV = window.BBV || {};

window.BBV.BACKDROP = (function () {
  let canvas, ctx, fxCanvas, fxCtx;
  let w = 0, h = 0;
  let mode = 'base'; // 'base' | 'bonus' | 'super'
  let lowPower = false;
  let rafId = null;

  const bubbles = [];
  const bgFish = [];
  const particles = [];
  let t = 0;

  function init(bgCanvasEl, particleCanvasEl) {
    canvas = bgCanvasEl;
    ctx = canvas.getContext('2d');
    fxCanvas = particleCanvasEl;
    fxCtx = fxCanvas.getContext('2d');

    resize();
    window.addEventListener('resize', resize);

    // Seed underwater bubbles
    for (let i = 0; i < 55; i++) {
      bubbles.push(makeBubble(true));
    }
    // Seed ambient silhouette fish
    for (let i = 0; i < 7; i++) {
      bgFish.push({
        x: Math.random() * w,
        y: h * (0.45 + Math.random() * 0.45),
        speed: (0.25 + Math.random() * 0.55) * (Math.random() < 0.5 ? 1 : -1),
        size: 14 + Math.random() * 20,
        phase: Math.random() * Math.PI * 2
      });
    }

    loop();
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    fxCanvas.width = w * dpr;
    fxCanvas.height = h * dpr;
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function makeBubble(randomY = false) {
    return {
      x: Math.random() * (w || 1280),
      y: randomY ? Math.random() * (h || 720) : (h || 720) + 20,
      r: 2 + Math.random() * 6.5,
      speed: 0.4 + Math.random() * 1.1,
      wobble: Math.random() * Math.PI * 2,
      alpha: 0.16 + Math.random() * 0.36
    };
  }

  function setMode(newMode) {
    mode = newMode;
  }

  function setLowPower(v) {
    lowPower = !!v;
  }

  // Burst golden coins & Vegas chips for Big Wins / Bonus / Dynamite
  function burstCoins(count = 60, originX = null, originY = null) {
    const ox = originX !== null ? originX : w * 0.5;
    const oy = originY !== null ? originY : h * 0.45;
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      const speed = 4 + Math.random() * 11;
      particles.push({
        kind: Math.random() < 0.35 ? 'chip' : 'coin',
        x: ox + (Math.random() - 0.5) * 80,
        y: oy + (Math.random() - 0.5) * 40,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.25,
        size: 10 + Math.random() * 10,
        color: Math.random() < 0.5 ? '#ff2e97' : '#00f0ff',
        life: 1.0,
        decay: 0.008 + Math.random() * 0.008
      });
    }
  }

  function burstExplosion(x, y, color = '#ff9500') {
    for (let i = 0; i < 34; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2 + Math.random() * 8;
      particles.push({
        kind: 'spark',
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3 + Math.random() * 6,
        color: i % 2 === 0 ? color : '#fff7a8',
        life: 1.0,
        decay: 0.025 + Math.random() * 0.02
      });
    }
  }

  function drawSkyAndVegasStrip() {
    const horizon = h * 0.36;

    // Sky gradient (shifts warm magenta/gold in Free Spins & Super Free Spins)
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    if (mode === 'super') {
      sky.addColorStop(0, '#1a0324');
      sky.addColorStop(0.55, '#590846');
      sky.addColorStop(1, '#c9184a');
    } else if (mode === 'bonus') {
      sky.addColorStop(0, '#14052e');
      sky.addColorStop(0.55, '#3b0b5e');
      sky.addColorStop(1, '#9d1768');
    } else {
      sky.addColorStop(0, '#06081f');
      sky.addColorStop(0.55, '#190c42');
      sky.addColorStop(1, '#4b1163');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, horizon);

    // Sweeping Vegas Searchlights
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const bx = w * (0.14 + i * 0.24);
      const angle = Math.sin(t * 0.008 + i * 1.7) * 0.42;
      const beamGrad = ctx.createLinearGradient(bx, horizon, bx + Math.sin(angle) * 320, 0);
      const beamCol = i % 2 === 0
        ? (mode === 'super' ? 'rgba(255,215,0,0.16)' : 'rgba(0,240,255,0.12)')
        : 'rgba(255,46,151,0.13)';
      beamGrad.addColorStop(0, beamCol);
      beamGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(bx - 10, horizon);
      ctx.lineTo(bx + Math.sin(angle) * 340 - 46, 0);
      ctx.lineTo(bx + Math.sin(angle) * 340 + 46, 0);
      ctx.lineTo(bx + 10, horizon);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Las Vegas Skyline Silhouettes
    ctx.save();
    const buildings = [
      { x: 0.03, bw: 0.07, bh: 0.16, neon: '#ff2e97' },
      { x: 0.11, bw: 0.06, bh: 0.22, neon: '#00f0ff' },
      { x: 0.19, bw: 0.08, bh: 0.14, neon: '#ffd700' },
      { x: 0.74, bw: 0.07, bh: 0.21, neon: '#ff2e97' },
      { x: 0.82, bw: 0.06, bh: 0.17, neon: '#00f0ff' },
      { x: 0.89, bw: 0.08, bh: 0.24, neon: '#ffd700' }
    ];

    for (const b of buildings) {
      const bx = b.x * w;
      const bw = b.bw * w;
      const bh = b.bh * h;
      ctx.fillStyle = '#0b0824';
      ctx.fillRect(bx, horizon - bh, bw, bh);
      // Neon roof trim
      ctx.fillStyle = b.neon;
      ctx.fillRect(bx, horizon - bh, bw, 3);
      // Tiny lit windows
      ctx.fillStyle = 'rgba(255,235,160,0.35)';
      for (let wy = horizon - bh + 12; wy < horizon - 8; wy += 11) {
        for (let wx = bx + 6; wx < bx + bw - 8; wx += 10) {
          if (((wx * 13 + wy * 7) % 11) > 3) {
            ctx.fillRect(wx, wy, 4, 5);
          }
        }
      }
    }

    // Luxor-style Vegas Pyramid on left-mid
    const px = w * 0.29;
    const py = horizon;
    ctx.fillStyle = '#09061f';
    ctx.beginPath();
    ctx.moveTo(px - 54, py);
    ctx.lineTo(px, py - 84);
    ctx.lineTo(px + 54, py);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,215,0,0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // High Roller Ferris Wheel on right-mid
    const fx = w * 0.70;
    const fy = horizon - 58;
    const fr = 42;
    ctx.strokeStyle = mode === 'super' ? 'rgba(255,215,0,0.65)' : 'rgba(255,46,151,0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(fx, fy, fr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,240,255,0.45)';
    ctx.lineWidth = 1.2;
    for (let s = 0; s < 10; s++) {
      const a = (s / 10) * Math.PI * 2 + t * 0.004;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + Math.cos(a) * fr, fy + Math.sin(a) * fr);
      ctx.stroke();
    }
    ctx.restore();

    // Shimmering Neon Water Surface Line
    const water = ctx.createLinearGradient(0, horizon, 0, h);
    if (mode === 'super') {
      water.addColorStop(0, '#5a104a');
      water.addColorStop(0.28, '#26083b');
      water.addColorStop(1, '#09041c');
    } else if (mode === 'bonus') {
      water.addColorStop(0, '#0a3a6b');
      water.addColorStop(0.35, '#0c1d4f');
      water.addColorStop(1, '#050921');
    } else {
      water.addColorStop(0, '#00557a');
      water.addColorStop(0.32, '#042754');
      water.addColorStop(1, '#030c24');
    }
    ctx.fillStyle = water;
    ctx.fillRect(0, horizon, w, h - horizon);

    // Neon reflection band at waterline
    const reflGrad = ctx.createLinearGradient(0, horizon - 3, 0, horizon + 26);
    reflGrad.addColorStop(0, mode === 'super' ? 'rgba(255,215,0,0.55)' : 'rgba(0,240,255,0.48)');
    reflGrad.addColorStop(0.4, 'rgba(255,46,151,0.22)');
    reflGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = reflGrad;
    ctx.fillRect(0, horizon - 2, w, 28);

    // Underwater Caustic Light Rays
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const rx = w * (0.08 + i * 0.17) + Math.sin(t * 0.012 + i) * 28;
      const rg = ctx.createLinearGradient(rx, horizon, rx + 40, h);
      rg.addColorStop(0, mode === 'super' ? 'rgba(255,215,0,0.10)' : 'rgba(0,240,255,0.08)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(rx - 18, horizon);
      ctx.lineTo(rx + 18, horizon);
      ctx.lineTo(rx + 95, h);
      ctx.lineTo(rx - 55, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawAmbientFishAndBubbles() {
    // Swimming silhouette fish
    ctx.save();
    for (const f of bgFish) {
      f.x += f.speed;
      if (f.x > w + 60) f.x = -60;
      if (f.x < -60) f.x = w + 60;
      const fy = f.y + Math.sin(t * 0.03 + f.phase) * 7;

      ctx.save();
      ctx.translate(f.x, fy);
      if (f.speed < 0) ctx.scale(-1, 1);
      ctx.fillStyle = 'rgba(0, 230, 255, 0.10)';
      ctx.beginPath();
      ctx.ellipse(0, 0, f.size, f.size * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-f.size * 0.85, 0);
      ctx.lineTo(-f.size * 1.45, -f.size * 0.45);
      ctx.lineTo(-f.size * 1.45, f.size * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Rising bubbles
    const horizon = h * 0.36;
    for (const b of bubbles) {
      b.y -= b.speed;
      b.x += Math.sin(t * 0.04 + b.wobble) * 0.35;
      if (b.y < horizon) {
        Object.assign(b, makeBubble(false));
      }
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(180, 245, 255, ${b.alpha})`;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = `rgba(255, 255, 255, ${b.alpha * 0.45})`;
      ctx.beginPath();
      ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawParticles() {
    fxCtx.clearRect(0, 0, w, h);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      if (p.kind !== 'spark') p.vy += 0.24; // gravity
      p.rot += p.vrot || 0;
      p.life -= p.decay;

      if (p.life <= 0 || p.y > h + 40) {
        particles.splice(i, 1);
        continue;
      }

      fxCtx.save();
      fxCtx.globalAlpha = Math.max(0, Math.min(1, p.life));
      fxCtx.translate(p.x, p.y);
      fxCtx.rotate(p.rot || 0);

      if (p.kind === 'coin') {
        const squash = Math.cos(t * 0.18 + i);
        fxCtx.scale(Math.max(0.25, Math.abs(squash)), 1);
        fxCtx.beginPath();
        fxCtx.arc(0, 0, p.size, 0, Math.PI * 2);
        fxCtx.fillStyle = '#ffd700';
        fxCtx.fill();
        fxCtx.lineWidth = 2;
        fxCtx.strokeStyle = '#ff9500';
        fxCtx.stroke();
        fxCtx.fillStyle = '#fff5b8';
        fxCtx.font = `bold ${Math.round(p.size)}px sans-serif`;
        fxCtx.textAlign = 'center';
        fxCtx.textBaseline = 'middle';
        fxCtx.fillText('€', 0, 1);
      } else if (p.kind === 'chip') {
        fxCtx.beginPath();
        fxCtx.arc(0, 0, p.size, 0, Math.PI * 2);
        fxCtx.fillStyle = p.color;
        fxCtx.fill();
        fxCtx.lineWidth = 2.5;
        fxCtx.setLineDash([4, 4]);
        fxCtx.strokeStyle = '#ffffff';
        fxCtx.stroke();
        fxCtx.setLineDash([]);
        fxCtx.beginPath();
        fxCtx.arc(0, 0, p.size * 0.52, 0, Math.PI * 2);
        fxCtx.fillStyle = '#0e0726';
        fxCtx.fill();
      } else {
        fxCtx.beginPath();
        fxCtx.arc(0, 0, p.size * p.life, 0, Math.PI * 2);
        fxCtx.fillStyle = p.color;
        fxCtx.fill();
      }
      fxCtx.restore();
    }
  }

  function loop() {
    t++;
    if (!lowPower || t % 2 === 0) {
      drawSkyAndVegasStrip();
      drawAmbientFishAndBubbles();
    }
    if (particles.length > 0) {
      drawParticles();
    } else {
      fxCtx.clearRect(0, 0, w, h);
    }
    rafId = requestAnimationFrame(loop);
  }

  return { init, setMode, setLowPower, burstCoins, burstExplosion };
})();
