export type FaceMood =
  | 'idle'
  | 'aiming'
  | 'happy'
  | 'panic'
  | 'crying'
  | 'annoyed'
  | 'squished'
  | 'dizzy'
  | 'sleepy';

export interface FaceDrawParams {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly seedId: number;
  readonly mood: FaceMood;
  readonly moodAgeSec: number; // Seconds since entering current mood (for smooth pop-in!)
  readonly timeSec: number;
  readonly lookX: number; // Pre-smoothed normalized gaze [-1..1]
  readonly lookY: number; // Pre-smoothed normalized gaze [-1..1]
}

/**
 * Rich Expressive FaceLayer (ART_BIBLE.md Section 4):
 * Drawn strictly UPRIGHT above the rotated fruit sprite.
 * Moods:
 *  - idle: glossy eyes + natural blink + sweet smile
 *  - aiming: eyes actively track cursor/finger
 *  - happy: curved ^_^ eyes + open joyful smile (after merge)
 *  - crying: squeezed > < eyes + animated cyan teardrops + trembling cry mouth (hard bonk!)
 *  - annoyed: furrowed eyebrows + side-glancing/upward eyes + puffed cheeks + pout + anger mark (crushed under heavier fruit!)
 *  - squished: tight > < eyes + puffed cheeks + strained wavy mouth (pinched)
 *  - dizzy: spinning spiral eyes + wavy mouth (rolling fast)
 *  - sleepy: peaceful closed u u eyes + gentle floating 'z' (settled sleeping fruit)
 *  - panic: wide startled eyes + jittering pupils + 'o' mouth + sweat drop (near Danger Line)
 */
export class FaceLayer {
  public draw(ctx: CanvasRenderingContext2D, p: FaceDrawParams): void {
    const r = p.radius;
    const eyeRadius = Math.max(2.2, r * 0.125);
    const eyeSpacing = r * 0.3;
    const faceCenterY = p.y + r * 0.04;
    const eyeY = faceCenterY - r * 0.06;

    const maxLook = eyeRadius * 0.34;
    const lookX = p.lookX * maxLook;
    const lookY = p.lookY * maxLook;

    // Smooth gradual blink curve (0 = open, 1 = fully closed) over 0.18s
    const blinkPeriod = 3.6 + ((p.seedId * 1.37) % 2.2);
    const blinkPhase = (p.timeSec + p.seedId * 0.73) % blinkPeriod;
    const blinkDur = 0.18;
    let blinkClose = 0;
    if (p.mood === 'idle' && blinkPhase > blinkPeriod - blinkDur) {
      const bt = (blinkPhase - (blinkPeriod - blinkDur)) / blinkDur;
      blinkClose = Math.sin(bt * Math.PI);
    }

    const leftEyeX = p.x - eyeSpacing;
    const rightEyeX = p.x + eyeSpacing;
    const inkColor = '#2E1810';

    // Gentle spring pop-in when switching expressions (smooths mood transitions!)
    const popT = Math.min(1, Math.max(0, p.moodAgeSec / 0.16));
    const faceScale = popT < 1 ? 0.86 + 0.14 * (1 - (1 - popT) * (1 - popT)) + Math.sin(popT * Math.PI) * 0.08 : 1;

    ctx.save();
    if (faceScale !== 1) {
      ctx.translate(p.x, faceCenterY);
      ctx.scale(faceScale, faceScale);
      ctx.translate(-p.x, -faceCenterY);
    }

    // 1. Rosy cheeks (puffed & brighter when squished, annoyed, or crying)
    const isPuffed = p.mood === 'squished' || p.mood === 'annoyed' || p.mood === 'crying';
    const cheekRx = r * (isPuffed ? 0.185 : 0.145);
    const cheekRy = r * (isPuffed ? 0.125 : 0.085);
    const cheekY = faceCenterY + r * 0.1;
    const cheekXOff = eyeSpacing + r * (isPuffed ? 0.11 : 0.14);
    ctx.fillStyle = isPuffed ? 'rgba(255, 86, 126, 0.52)' : 'rgba(255, 107, 139, 0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x - cheekXOff, cheekY, cheekRx, cheekRy, 0, 0, Math.PI * 2);
    ctx.ellipse(p.x + cheekXOff, cheekY, cheekRx, cheekRy, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Eyes by mood
    if (p.mood === 'crying') {
      // Ouch! Smooth expressive > < eyes + gentle breathing wobble + sparkling cyan teardrops!
      const wobble = Math.sin(p.timeSec * 14 + p.seedId) * Math.max(0.35, r * 0.012);
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = Math.max(1.8, r * 0.068);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const s = eyeRadius * 0.92;
      ctx.beginPath();
      ctx.moveTo(leftEyeX - s * 0.75, eyeY - s * 0.65 + wobble);
      ctx.lineTo(leftEyeX + s * 0.55, eyeY + wobble);
      ctx.lineTo(leftEyeX - s * 0.75, eyeY + s * 0.65 + wobble);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(rightEyeX + s * 0.75, eyeY - s * 0.65 - wobble);
      ctx.lineTo(rightEyeX - s * 0.55, eyeY - wobble);
      ctx.lineTo(rightEyeX + s * 0.75, eyeY + s * 0.65 - wobble);
      ctx.stroke();

      // Animated teardrops popping out from outer eye corners
      const tearPhase = (p.timeSec * 2.6 + p.seedId * 0.37) % 1;
      const tearSpread = r * (0.14 + tearPhase * 0.22);
      const tearDropY = eyeY + r * (0.04 + tearPhase * tearPhase * 0.26);
      const tearR = Math.max(2.0, r * 0.095 * (1 - tearPhase * 0.35));
      ctx.fillStyle = `rgba(116, 192, 252, ${(0.95 - tearPhase * 0.45).toFixed(2)})`;
      ctx.strokeStyle = `rgba(51, 154, 240, ${(0.85 - tearPhase * 0.45).toFixed(2)})`;
      ctx.lineWidth = 1;

      for (const dir of [-1, 1]) {
        const tx = (dir < 0 ? leftEyeX : rightEyeX) + dir * tearSpread;
        ctx.beginPath();
        ctx.arc(tx, tearDropY, tearR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (p.mood === 'annoyed') {
      // Grumpy crushed-underneath face: upward glancing eyes + furrowed V eyebrows!
      for (const ex of [leftEyeX, rightEyeX]) {
        ctx.fillStyle = inkColor;
        ctx.beginPath();
        ctx.arc(ex, eyeY - eyeRadius * 0.12, eyeRadius * 0.9, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(
          ex - eyeRadius * 0.24,
          eyeY - eyeRadius * 0.38,
          Math.max(0.9, eyeRadius * 0.32),
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }

      // Furrowed angled eyebrows (\ /)
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = Math.max(1.8, r * 0.068);
      ctx.lineCap = 'round';
      const browLen = eyeRadius * 1.15;
      const browY = eyeY - eyeRadius * 1.15;
      ctx.beginPath();
      ctx.moveTo(leftEyeX - browLen * 0.65, browY - eyeRadius * 0.25);
      ctx.lineTo(leftEyeX + browLen * 0.65, browY + eyeRadius * 0.42);
      ctx.moveTo(rightEyeX + browLen * 0.65, browY - eyeRadius * 0.25);
      ctx.lineTo(rightEyeX - browLen * 0.65, browY + eyeRadius * 0.42);
      ctx.stroke();

      // Tiny cute pink anger-vein mark near top-right temple (when fruit >= 22px)
      if (r >= 22) {
        const ax = p.x + r * 0.46;
        const ay = eyeY - r * 0.26;
        const as = Math.max(3, r * 0.09);
        ctx.strokeStyle = '#FF6B6B';
        ctx.lineWidth = Math.max(1.4, r * 0.042);
        ctx.beginPath();
        ctx.moveTo(ax - as, ay - as * 0.3);
        ctx.quadraticCurveTo(ax - as * 0.2, ay - as * 0.2, ax - as * 0.3, ay - as);
        ctx.moveTo(ax + as, ay + as * 0.3);
        ctx.quadraticCurveTo(ax + as * 0.2, ay + as * 0.2, ax + as * 0.3, ay + as);
        ctx.stroke();
      }
    } else if (p.mood === 'dizzy') {
      // Cute spinning spiral eyes when rolling fast!
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = Math.max(1.5, r * 0.052);
      ctx.lineCap = 'round';
      const spin = p.timeSec * 10;
      for (const ex of [leftEyeX, rightEyeX]) {
        ctx.beginPath();
        for (let step = 0; step <= 14; step++) {
          const frac = step / 14;
          const ang = spin + frac * Math.PI * 3.2;
          const sr = frac * eyeRadius * 1.15;
          const sx = ex + Math.cos(ang) * sr;
          const sy = eyeY + Math.sin(ang) * sr;
          if (step === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }
    } else if (p.mood === 'sleepy') {
      // Peaceful closed u u resting eyes + tiny floating 'z'
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = Math.max(1.6, r * 0.055);
      ctx.lineCap = 'round';

      ctx.beginPath();
      ctx.arc(leftEyeX, eyeY - eyeRadius * 0.1, eyeRadius * 0.9, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rightEyeX, eyeY - eyeRadius * 0.1, eyeRadius * 0.9, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();

      if (r >= 24) {
        const zPhase = (p.timeSec * 0.55 + p.seedId * 0.41) % 1;
        const zx = p.x + r * (0.42 + zPhase * 0.14);
        const zy = eyeY - r * (0.28 + zPhase * 0.28);
        const zAlpha = Math.sin(zPhase * Math.PI) * 0.8;
        ctx.fillStyle = `rgba(92, 45, 12, ${zAlpha.toFixed(2)})`;
        ctx.font = `800 ${Math.max(9, Math.round(r * 0.24))}px "Fredoka", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('z', zx, zy);
      }
    } else if (p.mood === 'squished') {
      // Cute strained > < squinted eyes
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = Math.max(1.8, r * 0.068);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const s = eyeRadius * 0.95;
      ctx.beginPath();
      ctx.moveTo(leftEyeX - s * 0.7, eyeY - s * 0.7);
      ctx.lineTo(leftEyeX + s * 0.6, eyeY);
      ctx.lineTo(leftEyeX - s * 0.7, eyeY + s * 0.7);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(rightEyeX + s * 0.7, eyeY - s * 0.7);
      ctx.lineTo(rightEyeX - s * 0.6, eyeY);
      ctx.lineTo(rightEyeX + s * 0.7, eyeY + s * 0.7);
      ctx.stroke();
    } else if (p.mood === 'happy') {
      // Joyful curved ^_^ eyes
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = Math.max(1.8, r * 0.065);
      ctx.lineCap = 'round';

      ctx.beginPath();
      ctx.arc(leftEyeX, eyeY + eyeRadius * 0.35, eyeRadius * 1.05, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(rightEyeX, eyeY + eyeRadius * 0.35, eyeRadius * 1.05, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else if (p.mood === 'panic') {
      const jitterX = Math.sin(p.timeSec * 22 + p.seedId) * Math.max(0.4, r * 0.012);
      const wideR = eyeRadius * 1.25;

      for (const ex of [leftEyeX, rightEyeX]) {
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = inkColor;
        ctx.lineWidth = Math.max(1.3, r * 0.04);
        ctx.beginPath();
        ctx.arc(ex, eyeY, wideR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = inkColor;
        ctx.beginPath();
        ctx.arc(ex + jitterX, eyeY, wideR * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }

      const dropX = p.x + r * 0.48;
      const dropY = eyeY - r * 0.24 + Math.sin(p.timeSec * 6 + p.seedId) * 2;
      const dropS = Math.max(3, r * 0.13);
      ctx.fillStyle = '#74C0FC';
      ctx.strokeStyle = '#339AF0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(dropX, dropY - dropS);
      ctx.quadraticCurveTo(dropX + dropS * 0.8, dropY + dropS * 0.2, dropX, dropY + dropS * 0.75);
      ctx.quadraticCurveTo(dropX - dropS * 0.8, dropY + dropS * 0.2, dropX, dropY - dropS);
      ctx.fill();
      ctx.stroke();
    } else {
      // Idle or Aiming glossy eyes with smooth gradual eyelid blink & sparkle
      const gazeMul = p.mood === 'aiming' ? 1.15 : 0.72;
      const pxOff = lookX * gazeMul;
      const pyOff = lookY * gazeMul;
      const openRatio = Math.max(0.12, 1 - blinkClose * 0.92);

      for (const ex of [leftEyeX, rightEyeX]) {
        ctx.fillStyle = inkColor;
        ctx.beginPath();
        ctx.ellipse(ex + pxOff, eyeY + pyOff, eyeRadius, eyeRadius * openRatio, 0, 0, Math.PI * 2);
        ctx.fill();

        if (openRatio > 0.45) {
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(
            ex + pxOff - eyeRadius * 0.3,
            eyeY + pyOff - eyeRadius * 0.3 * openRatio,
            Math.max(1, eyeRadius * 0.38 * openRatio),
            0,
            Math.PI * 2,
          );
          ctx.fill();

          if (r >= 26) {
            ctx.beginPath();
            ctx.arc(
              ex + pxOff + eyeRadius * 0.28,
              eyeY + pyOff + eyeRadius * 0.28 * openRatio,
              Math.max(0.8, eyeRadius * 0.18 * openRatio),
              0,
              Math.PI * 2,
            );
            ctx.fill();
          }
        }
      }
    }

    // 3. Mouth by mood
    const mouthY = faceCenterY + r * 0.11;
    ctx.strokeStyle = inkColor;
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1.5, r * 0.055);

    if (p.mood === 'crying') {
      // Trembling sad open cry mouth
      ctx.fillStyle = '#D65A6D';
      ctx.beginPath();
      ctx.arc(p.x, mouthY + r * 0.08, r * 0.125, Math.PI * 1.1, Math.PI * 1.9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (p.mood === 'annoyed') {
      // Cute grumpy downward pout (︵)
      ctx.beginPath();
      ctx.arc(p.x, mouthY + r * 0.09, r * 0.115, Math.PI * 1.18, Math.PI * 1.82);
      ctx.stroke();
    } else if (p.mood === 'squished' || p.mood === 'dizzy') {
      // Cute wavy puckered mouth
      const mw = r * 0.14;
      const mh = r * 0.045;
      ctx.beginPath();
      ctx.moveTo(p.x - mw, mouthY + mh * 0.4);
      ctx.quadraticCurveTo(p.x - mw * 0.45, mouthY - mh * 1.1, p.x, mouthY + mh * 0.4);
      ctx.quadraticCurveTo(p.x + mw * 0.45, mouthY - mh * 1.1, p.x + mw, mouthY + mh * 0.4);
      ctx.stroke();
    } else if (p.mood === 'sleepy') {
      // Tiny peaceful sleeping 'o' breath
      ctx.beginPath();
      ctx.arc(p.x, mouthY + r * 0.03, Math.max(1.5, r * 0.045), 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.mood === 'panic') {
      ctx.fillStyle = '#C94A5A';
      ctx.beginPath();
      ctx.ellipse(p.x, mouthY + r * 0.04, r * 0.085, r * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (p.mood === 'happy') {
      ctx.fillStyle = '#E05A6D';
      ctx.beginPath();
      ctx.arc(p.x, mouthY - r * 0.02, r * 0.15, 0.08 * Math.PI, 0.92 * Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, mouthY - r * 0.03, r * 0.12, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }

    ctx.restore();
  }
}
