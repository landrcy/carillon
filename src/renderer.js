import { DRUM_STEPS, NUM_BELLS } from './engine.js';

const KEY_HINTS = ['A', 'S', 'D', 'J', 'K', 'L'];

export class CarillonRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = 1;
    this.w = 640;
    this.h = 540;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(2.2, window.devicePixelRatio || 1);
    this.w = Math.max(280, Math.round(rect.width));
    this.h = Math.max(320, Math.round(rect.height));
    const cw = Math.round(this.w * this.dpr);
    const ch = Math.round(this.h * this.dpr);
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
    }
  }

  render(engine) {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    this._drawBlueprintGround(ctx, w, h, engine);

    const belfryH = Math.round(h * 0.37);
    this._drawBelfryBells(ctx, w, belfryH, engine);

    if (engine.mode === 'peal') {
      this._drawPealTrack(ctx, w, belfryH, h, engine);
    } else {
      this._drawSpeeltrommelDrum(ctx, w, belfryH, h, engine);
    }

    ctx.restore();
  }

  _drawBlueprintGround(ctx, w, h, engine) {
    // Rich Prussian cyanotype blueprint wash
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.25, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    grad.addColorStop(0, '#143c73');
    grad.addColorStop(0.55, '#0c274e');
    grad.addColorStop(1, '#071832');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Architectural drafting grid (minor 20px, major 80px)
    ctx.strokeStyle = 'rgba(156, 206, 250, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 20; x < w; x += 20) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
    }
    for (let y = 20; y < h; y += 20) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(184, 224, 255, 0.14)';
    ctx.beginPath();
    for (let x = 80; x < w; x += 80) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
    }
    for (let y = 80; y < h; y += 80) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
    }
    ctx.stroke();

    // Subtle Gothic belfry arch drafting curve behind bells
    ctx.save();
    ctx.strokeStyle = 'rgba(216, 238, 255, 0.16)';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.36, Math.min(w * 0.44, h * 0.32), Math.PI, 0, false);
    ctx.stroke();
    ctx.restore();

    // Subtle drafting watermark bottom-right (in Drum/Composer modes where bottom-right is clear)
    if (engine.mode !== 'peal') {
      ctx.fillStyle = 'rgba(180, 218, 250, 0.34)';
      ctx.font = '600 9px ui-monospace, monospace';
      ctx.textAlign = 'right';
      const label =
        engine.mode === 'drum'
          ? `SPEELTROMMEL · ${engine.currentCommission.name.toUpperCase()}`
          : `COMPOSER · ${engine.drumBpm} BPM · ${engine.audio.getScale().name}`;
      ctx.fillText(label, w - 12, h - 8);
    }
  }

  _drawBelfryBells(ctx, w, belfryH, engine) {
    const padX = Math.max(18, w * 0.06);
    const span = w - padX * 2;
    const beamY = Math.max(54, belfryH * 0.31);
    const scale = engine.audio.getScale();

    // Drafted timber & iron bell-beam elevation line
    ctx.strokeStyle = 'rgba(232, 244, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX - 6, beamY);
    ctx.lineTo(w - padX + 6, beamY);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(232, 244, 255, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX - 6, beamY - 5);
    ctx.lineTo(w - padX + 6, beamY - 5);
    ctx.stroke();

    // Compute bell anchor positions
    const bellCenters = [];
    for (let i = 0; i < NUM_BELLS; i++) {
      const bx = padX + (span * (i + 0.5)) / NUM_BELLS;
      bellCenters.push({ x: bx, y: beamY + 34 });
    }

    // Draw expanding acoustic blueprint wave rings
    for (const rp of engine.ripples) {
      const c = bellCenters[rp.bellIdx];
      if (!c) continue;
      ctx.save();
      ctx.strokeStyle = rp.color;
      ctx.globalAlpha = rp.alpha * 0.62;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(c.x, c.y + 8, rp.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Draw each hanging cast-bronze Flemish bell
    for (let i = 0; i < NUM_BELLS; i++) {
      const b = engine.bells[i];
      const bx = bellCenters[i].x;
      // Progressive real carillon sizing: heaviest bass D4 on left, crisp treble D5 on right
      const sizeScale = Math.min(1, span / 460) * (1.16 - i * 0.068);
      const bellH = 50 * sizeScale;
      const crownW = 13 * sizeScale;
      const mouthW = 28 * sizeScale;

      ctx.save();
      ctx.translate(bx, beamY);

      // Pivot iron bracket
      ctx.fillStyle = '#e8f4ff';
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(b.angle);

      // Hanging yoke neck
      ctx.strokeStyle = '#d8eeff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 10 * sizeScale);
      ctx.stroke();

      // Cast-bronze bell profile (authentic Flemish shoulder + flared sound-bow)
      const topY = 10 * sizeScale;
      const botY = topY + bellH;
      const bellGrad = ctx.createLinearGradient(-mouthW, topY, mouthW, topY);
      if (b.glow > 0.08) {
        bellGrad.addColorStop(0, '#a66f1b');
        bellGrad.addColorStop(0.38, '#fff2c2');
        bellGrad.addColorStop(0.68, '#f0bc58');
        bellGrad.addColorStop(1, '#7a4d0e');
      } else {
        bellGrad.addColorStop(0, '#6c4918');
        bellGrad.addColorStop(0.36, '#e2b764');
        bellGrad.addColorStop(0.7, '#b58230');
        bellGrad.addColorStop(1, '#4c320d');
      }

      ctx.fillStyle = bellGrad;
      ctx.beginPath();
      ctx.moveTo(-crownW * 0.6, topY);
      ctx.lineTo(crownW * 0.6, topY);
      ctx.bezierCurveTo(crownW, topY + bellH * 0.35, mouthW * 0.65, topY + bellH * 0.78, mouthW, botY);
      ctx.lineTo(-mouthW, botY);
      ctx.bezierCurveTo(-mouthW * 0.65, topY + bellH * 0.78, -crownW, topY + bellH * 0.35, -crownW * 0.6, topY);
      ctx.closePath();
      ctx.fill();

      // Crisp cyanotype chalk outline + harmonic sound-bow banding
      ctx.strokeStyle = b.glow > 0.1 ? '#fff7da' : 'rgba(232, 244, 255, 0.75)';
      ctx.lineWidth = b.glow > 0.1 ? 1.8 : 1.1;
      ctx.stroke();

      // Clapper sphere peeking beneath sound bow
      ctx.fillStyle = '#f8d486';
      ctx.beginPath();
      ctx.arc(-b.angle * 16, botY + 3.5 * sizeScale, 4.2 * sizeScale, 0, Math.PI * 2);
      ctx.fill();

      // Note engraving on bell waist
      ctx.fillStyle = '#081830';
      ctx.font = `700 ${Math.max(9, Math.round(10.5 * sizeScale))}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(scale.notes[i], 0, topY + bellH * 0.62);

      ctx.restore();
    }
  }

  _drawPealTrack(ctx, w, topY, h, engine) {
    const padX = Math.max(18, w * 0.06);
    const span = w - padX * 2;
    const laneW = span / NUM_BELLS;
    const strikeY = topY + 26;
    const trackBot = h - 22;
    const trackLen = trackBot - strikeY;

    // Cache lane hit rects for canvas click-to-strike
    engine.layout.laneRects = [];
    for (let i = 0; i < NUM_BELLS; i++) {
      const lx = padX + i * laneW;
      engine.layout.laneRects.push({ x: lx, y: 0, w: laneW, h, bell: i });

      // Lane vertical blueprint guide & subtle glow on press
      const b = engine.bells[i];
      if (b.keyLit > 0.02 || b.glow > 0.08) {
        ctx.fillStyle = `rgba(248, 212, 134, ${Math.max(b.keyLit * 0.18, b.glow * 0.12)})`;
        ctx.fillRect(lx + 2, strikeY - 12, laneW - 4, trackLen + 12);
      }

      ctx.strokeStyle = 'rgba(180, 220, 255, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(lx + laneW * 0.5, strikeY);
      ctx.lineTo(lx + laneW * 0.5, trackBot);
      ctx.stroke();

      // Key hint pill at bottom of lane
      ctx.fillStyle = 'rgba(216, 238, 255, 0.52)';
      ctx.font = '700 10px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(KEY_HINTS[i], lx + laneW * 0.5, trackBot + 11);
    }

    // Horizontal Brass Hammer Strike Bar
    ctx.strokeStyle = '#f8d486';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(padX - 4, strikeY);
    ctx.lineTo(w - padX + 4, strikeY);
    ctx.stroke();

    // Strike rings on each lane
    for (let i = 0; i < NUM_BELLS; i++) {
      const cx = padX + (i + 0.5) * laneW;
      const lit = engine.bells[i].keyLit > 0.1;
      ctx.strokeStyle = lit ? '#fff4cf' : 'rgba(248, 212, 134, 0.72)';
      ctx.lineWidth = lit ? 2.4 : 1.5;
      ctx.beginPath();
      ctx.arc(cx, strikeY, Math.min(14, laneW * 0.28), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Incoming beat measure horizontal lines (3.6 beats lookahead window)
    const lookaheadBeats = 3.6;
    const firstBeat = Math.ceil(engine.songBeat);
    const lastBeat = Math.floor(engine.songBeat + lookaheadBeats);
    for (let bt = firstBeat; bt <= lastBeat; bt++) {
      const frac = (bt - engine.songBeat) / lookaheadBeats;
      const y = strikeY + frac * trackLen;
      ctx.strokeStyle = bt % 4 === 0 ? 'rgba(232, 244, 255, 0.34)' : 'rgba(160, 206, 248, 0.12)';
      ctx.lineWidth = bt % 4 === 0 ? 1.4 : 1;
      ctx.beginPath();
      ctx.moveTo(padX, y);
      ctx.lineTo(w - padX, y);
      ctx.stroke();
    }

    // Draw rising brass drum pegs for each note
    const pegR = Math.min(12.5, laneW * 0.25);
    for (const n of engine.pealNotes) {
      if (n.hit === 'perfect' || n.hit === 'good') continue;
      const deltaBeats = n.beat - engine.songBeat;
      if (deltaBeats < -0.35 || deltaBeats > lookaheadBeats) continue;

      const frac = deltaBeats / lookaheadBeats;
      const y = strikeY + frac * trackLen;
      const cx = padX + (n.bell + 0.5) * laneW;
      const isMissed = n.hit === 'miss';

      // Specular brass peg orb
      const grad = ctx.createRadialGradient(cx - 3, y - 3, 2, cx, y, pegR);
      if (isMissed) {
        grad.addColorStop(0, '#ffada0');
        grad.addColorStop(0.6, '#d94c38');
        grad.addColorStop(1, '#6b180e');
      } else {
        grad.addColorStop(0, '#fff9db');
        grad.addColorStop(0.45, '#f4c766');
        grad.addColorStop(1, '#8c5a14');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, y, pegR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isMissed ? '#ff8e7d' : '#fff6d6';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // Floating judgment callouts above Strike Bar
    for (const j of engine.judgments) {
      const cx = padX + (j.bell + 0.5) * laneW;
      const alpha = Math.min(1, (j.life / j.maxLife) * 1.6);
      const lift = (1 - j.life / j.maxLife) * 18;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '700 10.5px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = j.color;
      ctx.fillText(j.text, cx, strikeY - 16 - lift);
      ctx.restore();
    }
  }

  _drawSpeeltrommelDrum(ctx, w, topY, h, engine) {
    const padX = Math.max(24, w * 0.07);
    const drumX = padX + 22;
    const drumY = topY + 20;
    const drumW = w - drumX - padX;
    const drumH = h - drumY - 26;
    const cellW = drumW / DRUM_STEPS;
    const cellH = drumH / NUM_BELLS;

    engine.layout.drumRect = { x: drumX, y: drumY, w: drumW, h: drumH };

    // Drafted bronze speeltrommel cylinder casing
    const cylGrad = ctx.createLinearGradient(0, drumY, 0, drumY + drumH);
    cylGrad.addColorStop(0, 'rgba(8, 24, 48, 0.92)');
    cylGrad.addColorStop(0.5, 'rgba(20, 58, 108, 0.72)');
    cylGrad.addColorStop(1, 'rgba(7, 20, 42, 0.94)');
    ctx.fillStyle = cylGrad;
    ctx.fillRect(drumX, drumY, drumW, drumH);

    ctx.strokeStyle = 'rgba(248, 212, 134, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(drumX, drumY, drumW, drumH);

    // Beat-group column shading & step labels
    for (let s = 0; s < DRUM_STEPS; s++) {
      const sx = drumX + s * cellW;
      if (Math.floor(s / 4) % 2 === 1) {
        ctx.fillStyle = 'rgba(216, 238, 255, 0.04)';
        ctx.fillRect(sx, drumY, cellW, drumH);
      }
      ctx.strokeStyle = s % 4 === 0 ? 'rgba(216, 238, 255, 0.28)' : 'rgba(152, 191, 228, 0.12)';
      ctx.lineWidth = s % 4 === 0 ? 1.2 : 1;
      ctx.beginPath();
      ctx.moveTo(sx, drumY);
      ctx.lineTo(sx, drumY + drumH);
      ctx.stroke();

      if (s % 4 === 0) {
        ctx.fillStyle = 'rgba(248, 212, 134, 0.75)';
        ctx.font = '700 9.5px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(s / 4 + 1), sx + cellW * 0.5, drumY - 6);
      }
    }

    // Horizontal bell rows + note labels on left
    const scale = engine.audio.getScale();
    for (let b = 0; b < NUM_BELLS; b++) {
      const ry = drumY + b * cellH;
      ctx.strokeStyle = 'rgba(152, 191, 228, 0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(drumX, ry);
      ctx.lineTo(drumX + drumW, ry);
      ctx.stroke();

      ctx.fillStyle = engine.bells[b].glow > 0.15 ? '#f8d486' : '#cfe6ff';
      ctx.font = '700 10.5px Georgia, serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(scale.notes[b], drumX - 7, ry + cellH * 0.5);
    }

    // Sweeping vertical brass hammer playhead
    const headX = drumX + (engine.drumStepFloat / DRUM_STEPS) * drumW;
    ctx.fillStyle = 'rgba(248, 212, 134, 0.14)';
    ctx.fillRect(drumX + Math.floor(engine.drumStepFloat) * cellW, drumY, cellW, drumH);

    ctx.strokeStyle = '#f8d486';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(headX, drumY - 3);
    ctx.lineTo(headX, drumY + drumH + 3);
    ctx.stroke();

    // Draw target ghost rings (in Pin Drum mode) & screwed pegs
    const pegR = Math.min(cellW, cellH) * 0.31;
    for (let b = 0; b < NUM_BELLS; b++) {
      for (let s = 0; s < DRUM_STEPS; s++) {
        const cx = drumX + (s + 0.5) * cellW;
        const cy = drumY + (b + 0.5) * cellH;
        const isTarget = engine.mode === 'drum' && engine.targetGrid[b][s] === 1;
        const val = engine.drumGrid[b][s];

        if (isTarget && val === 0) {
          // Glowing cyanotype chalk target ring awaiting a brass peg
          const pulse = 0.55 + 0.35 * Math.sin(engine.time * 4.5 + s * 0.4);
          ctx.save();
          ctx.strokeStyle = `rgba(235, 246, 255, ${pulse})`;
          ctx.setLineDash([3, 2]);
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(cx, cy, pegR + 1.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        if (val === 1 || val === 2) {
          const isWrong = val === 2 || (engine.mode === 'drum' && !isTarget);
          const grad = ctx.createRadialGradient(cx - 2, cy - 2, 1.5, cx, cy, pegR);
          if (isWrong) {
            grad.addColorStop(0, '#ffb4a8');
            grad.addColorStop(0.55, '#e8513c');
            grad.addColorStop(1, '#75180d');
          } else {
            grad.addColorStop(0, '#fff9d6');
            grad.addColorStop(0.5, '#f2c464');
            grad.addColorStop(1, '#855613');
          }
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(cx, cy, pegR, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = isWrong ? '#ff998a' : '#fff5cf';
          ctx.lineWidth = 1.3;
          ctx.stroke();
        }
      }
    }

    // Subtle commission instruction banner at bottom of drum
    if (engine.mode === 'drum') {
      const st = engine.getDrumMatchStats();
      ctx.fillStyle = st.solved ? '#8ef5be' : '#cfe6ff';
      ctx.font = '700 10px ui-monospace, monospace';
      ctx.textAlign = 'left';
      const msg = st.solved
        ? 'HARMONY VERIFIED — STAMPING BLUEPRINT APPROVED!'
        : `PINNED ${st.matched}/${st.targetTotal} TARGETS` + (st.wrong > 0 ? ` · REMOVE ${st.wrong} RUST PEG${st.wrong > 1 ? 'S' : ''}` : '');
      ctx.fillText(msg, drumX, drumY + drumH + 15);
    }
  }
}
