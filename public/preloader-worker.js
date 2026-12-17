// Web Worker for the Bayline Preloader (pseudocode #4)
let ctx = null;
let width = 300;
let height = 120;
let progress = 0;
let startTime = 0;
let fastForward = false;
let roofPts = [];
let underPts = [];
let wheels = [];

self.onmessage = (e) => {
  const msg = e.data;
  if (msg.type === 'init') {
    const canvas = msg.canvas;
    width = msg.width;
    height = msg.height;
    canvas.width = width * msg.dpr;
    canvas.height = height * msg.dpr;
    ctx = canvas.getContext('2d');
    ctx.scale(msg.dpr, msg.dpr);
    roofPts = msg.roofPts;
    underPts = msg.underPts;
    wheels = msg.wheels;
    startTime = performance.now();
    requestAnimationFrame(draw);
  } else if (msg.type === 'progress') {
    progress = msg.value;
  } else if (msg.type === 'skip') {
    fastForward = true;
  }
};

function draw(now) {
  if (!ctx) return;
  const elapsed = (now - startTime) / 1000 * (fastForward ? 3.5 : 1);

  ctx.clearRect(0, 0, width, height);

  // Stage 1: line spins up (0..0.6s) -> Stage 2: rises into car of lines (0.6..1.35s) -> flat logo
  const spinPhase = Math.min(1, elapsed / 0.55);
  const risePhase = Math.max(0, Math.min(1, (elapsed - 0.55) / 0.75));
  const easeRise = 1 - Math.pow(1 - risePhase, 3);

  const scale = Math.min(width / 150, height / 46);
  const ox = (width - 140 * scale) * 0.5;
  const oy = (height - 36 * scale) * 0.5;

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  // Skew like the header logo
  ctx.transform(1, 0, -0.14, 1, 5, 0);

  if (risePhase < 0.05) {
    // Spinning horizon line
    const halfLen = 58 * spinPhase;
    const angle = (1 - spinPhase) * Math.PI;
    ctx.save();
    ctx.translate(70, 27);
    ctx.rotate(angle);
    ctx.strokeStyle = '#f3f5f7';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-halfLen, 0);
    ctx.lineTo(halfLen, 0);
    ctx.stroke();
    ctx.restore();
  } else {
    // Car roofline morphing up from y=27
    ctx.strokeStyle = '#f3f5f7';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    roofPts.forEach((p, idx) => {
      const y = 27 + (p.y - 27) * easeRise;
      if (idx === 0) ctx.moveTo(p.x, y);
      else ctx.lineTo(p.x, y);
    });
    ctx.stroke();

    ctx.beginPath();
    underPts.forEach((p, idx) => {
      const y = 27 + (p.y - 27) * easeRise;
      if (idx === 0) ctx.moveTo(p.x, y);
      else ctx.lineTo(p.x, y);
    });
    ctx.stroke();

    // Wheels
    wheels.forEach((w) => {
      ctx.beginPath();
      ctx.arc(w.cx, w.cy, w.r * easeRise, 0, Math.PI * 2);
      ctx.stroke();
    });

    // BAYLINE text filling horizontally with loading progress
    const fillPct = Math.max(0.08, Math.min(1, progress));
    ctx.save();
    ctx.globalAlpha = easeRise;
    ctx.font = '800 10.5px Archivo, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(243,245,247,0.22)';
    ctx.fillText('BAYLINE', 70, 25);

    ctx.beginPath();
    ctx.rect(36, 12, 68 * fillPct, 18);
    ctx.clip();
    ctx.fillStyle = '#f3f5f7';
    ctx.fillText('BAYLINE', 70, 25);
    ctx.restore();
  }

  ctx.restore();
  requestAnimationFrame(draw);
}
