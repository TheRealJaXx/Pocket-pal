import type { BehaviorSnapshot, EvolutionStage, PetBedId, RoomDecorId, RoomTheme } from '../core/types';

export function getTimeOfDayBand(): 'dawn' | 'day' | 'golden' | 'dusk' | 'night' {
  const hr = new Date().getHours();
  if (hr >= 5 && hr < 8) return 'dawn';
  if (hr >= 8 && hr < 17) return 'day';
  if (hr >= 17 && hr < 19) return 'golden';
  if (hr >= 19 && hr < 21) return 'dusk';
  return 'night';
}

/**
 * Draws a moon & twinkling stars inside a given rectangular/clipped sky region.
 */
function drawNightSkyDetails(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cutColor: string,
  timeSec: number,
  starCount: number,
  moonRadius: number
): void {
  const moonX = x + w * 0.72;
  const moonY = y + h * 0.34;
  ctx.fillStyle = 'rgba(255, 244, 200, 0.94)';
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = cutColor;
  ctx.beginPath();
  ctx.arc(moonX + moonRadius * 0.28, moonY - moonRadius * 0.12, moonRadius * 0.86, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < starCount; i++) {
    const sx = x + ((i * 0.37 + 0.12) % 0.88) * w;
    const sy = y + ((i * 0.29 + 0.14) % 0.72) * h;
    const alpha = 0.45 + 0.42 * Math.sin(timeSec * 1.6 + i * 1.7);
    ctx.fillStyle = `rgba(255, 248, 220, ${Math.max(0.15, alpha).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, i % 2 === 0 ? Math.max(1.4, moonRadius * 0.14) : Math.max(1.1, moonRadius * 0.1), 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Draws the cozy room background for the LCD viewport based on the active theme,
 * real local time of day, and sleeping state.
 * Supports a wider scrollable world (worldW >= viewW) while keeping indoor rooms
 * strictly indoors when sleeping or at night!
 */
export function drawRoomBackground(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  h: number,
  theme: RoomTheme,
  _isSleeping: boolean,
  timeSec: number,
  worldW = viewW,
  camX = 0
): void {
  const floorY = h * 0.67;
  // Always honor real local time of day so daytime naps stay bright and sunny!
  const band = getTimeOfDayBand();
  const isNight = band === 'night';
  const isOutdoor = theme.id === 'meadow' || theme.id === 'park';

  // -----------------------------
  // 1) SKY / WALL BASE GRADIENT (screen-space)
  // -----------------------------
  const skyGrad = ctx.createLinearGradient(0, 0, 0, floorY);
  if (isOutdoor) {
    if (isNight) {
      skyGrad.addColorStop(0, theme.nightSkyTop);
      skyGrad.addColorStop(1, theme.nightSkyBottom);
    } else if (band === 'dawn') {
      skyGrad.addColorStop(0, '#f2c9b8');
      skyGrad.addColorStop(1, '#fae8d4');
    } else if (band === 'golden') {
      skyGrad.addColorStop(0, '#f0be8f');
      skyGrad.addColorStop(1, '#fae4bd');
    } else if (band === 'dusk') {
      skyGrad.addColorStop(0, '#6a658f');
      skyGrad.addColorStop(1, '#d9a4a0');
    } else {
      skyGrad.addColorStop(0, theme.skyTop);
      skyGrad.addColorStop(1, theme.skyBottom);
    }
  } else if (theme.id === 'bedroom') {
    if (isNight) {
      skyGrad.addColorStop(0, '#3f3848');
      skyGrad.addColorStop(1, '#584b58');
    } else if (band === 'dusk') {
      skyGrad.addColorStop(0, '#cbb0a3');
      skyGrad.addColorStop(1, '#e0c7b4');
    } else {
      skyGrad.addColorStop(0, theme.skyTop);
      skyGrad.addColorStop(1, theme.skyBottom);
    }
  } else {
    // cabin indoor wood walls stay warm & cozy even at night
    if (isNight) {
      skyGrad.addColorStop(0, '#4a3528');
      skyGrad.addColorStop(1, '#634634');
    } else if (band === 'dusk') {
      skyGrad.addColorStop(0, '#b89474');
      skyGrad.addColorStop(1, '#d2b08e');
    } else {
      skyGrad.addColorStop(0, theme.skyTop);
      skyGrad.addColorStop(1, theme.skyBottom);
    }
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, viewW, floorY + 2);

  // -----------------------------
  // 2) OUTDOOR CELESTIAL LAYER (subtle parallax — outdoor themes ONLY!)
  // -----------------------------
  if (isOutdoor) {
    const px = -camX * 0.25;
    if (isNight || band === 'dusk') {
      const cutCol = isNight ? theme.nightSkyTop : '#6a658f';
      drawNightSkyDetails(ctx, px, 0, viewW + 90, floorY * 0.85, cutCol, timeSec, 11, 16);
    } else {
      const sunX = (band === 'golden' ? viewW * 0.78 : band === 'dawn' ? viewW * 0.25 : viewW * 0.84) + px;
      const sunY = band === 'golden' || band === 'dawn' ? h * 0.32 : h * 0.18;
      const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 56);
      halo.addColorStop(0, band === 'golden' ? 'rgba(255, 214, 130, 0.55)' : 'rgba(255, 246, 196, 0.45)');
      halo.addColorStop(1, 'rgba(255, 246, 196, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 56, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = band === 'golden' ? 'rgba(255, 224, 148, 0.92)' : 'rgba(255, 244, 185, 0.88)';
      ctx.beginPath();
      ctx.arc(sunX, sunY, 19, 0, Math.PI * 2);
      ctx.fill();

      const drawCloud = (cx: number, cy: number, s: number) => {
        ctx.fillStyle = band === 'golden' ? 'rgba(255, 242, 224, 0.72)' : 'rgba(255, 255, 255, 0.68)';
        ctx.beginPath();
        ctx.arc(cx, cy, 12 * s, 0, Math.PI * 2);
        ctx.arc(cx + 13 * s, cy - 4 * s, 14 * s, 0, Math.PI * 2);
        ctx.arc(cx + 28 * s, cy, 11 * s, 0, Math.PI * 2);
        ctx.fill();
      };
      const wrapW = viewW + 220;
      drawCloud(((timeSec * 4 + px) % wrapW + wrapW) % wrapW - 60, h * 0.2, 1.0);
      drawCloud(((timeSec * 2.5 + 170 + px) % wrapW + wrapW) % wrapW - 60, h * 0.3, 0.78);
      drawCloud(((timeSec * 3.1 + 360 + px) % wrapW + wrapW) % wrapW - 60, h * 0.23, 0.88);
    }
  }

  // -----------------------------
  // 3) WORLD-SPACE WALL / SCENERY LAYER (scrolls 1:1 with camX)
  // -----------------------------
  ctx.save();
  ctx.translate(-camX, 0);

  if (theme.id === 'meadow') {
    // Distant rolling hills spanning the entire scrollable meadow (stay visible at night!)
    ctx.fillStyle = isNight ? '#243a32' : band === 'dusk' ? '#586e5c' : '#b2cf97';
    ctx.beginPath();
    ctx.moveTo(-20, floorY);
    for (let x = 0; x <= worldW + 120; x += 180) {
      ctx.quadraticCurveTo(x + 90, floorY - 56, x + 180, floorY - 18);
    }
    ctx.lineTo(worldW + 40, floorY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = isNight ? '#2d473a' : band === 'dusk' ? '#688069' : '#c1d8a8';
    ctx.beginPath();
    ctx.moveTo(-20, floorY);
    ctx.quadraticCurveTo(worldW * 0.14, floorY - 40, worldW * 0.3, floorY - 12);
    ctx.quadraticCurveTo(worldW * 0.46, floorY - 46, worldW * 0.64, floorY - 14);
    ctx.quadraticCurveTo(worldW * 0.82, floorY - 44, worldW + 20, floorY - 10);
    ctx.lineTo(worldW + 20, floorY);
    ctx.closePath();
    ctx.fill();

    // Scattered cozy wildflower bushes along the back meadow edge
    const bushSpots = [62, 198, 496, 650];
    for (const bx of bushSpots) {
      ctx.fillStyle = isNight ? '#21382e' : '#7ba668';
      ctx.beginPath();
      ctx.arc(bx - 12, floorY - 6, 12, Math.PI, 0);
      ctx.arc(bx + 2, floorY - 10, 16, Math.PI, 0);
      ctx.arc(bx + 18, floorY - 5, 11, Math.PI, 0);
      ctx.fill();
      if (!isNight) {
        ctx.fillStyle = '#fff0b8';
        ctx.beginPath();
        ctx.arc(bx - 6, floorY - 10, 2.4, 0, Math.PI * 2);
        ctx.arc(bx + 10, floorY - 13, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (theme.id === 'bedroom') {
    // Subtle vertical wallpaper stripes across the entire wide bedroom
    ctx.fillStyle = isNight ? 'rgba(20, 14, 28, 0.22)' : 'rgba(180, 140, 100, 0.12)';
    for (let x = 0; x < worldW; x += 28) {
      ctx.fillRect(x, 0, 8, floorY);
    }

    // Helper for cozy arched bedroom window showing real sky (or night moon & stars!)
    const drawBedroomWindow = (wx: number, wy: number, ww: number, wh: number) => {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(wx, wy, ww, wh, [ww / 2, ww / 2, 4, 4]);
      ctx.clip();
      const winGrad = ctx.createLinearGradient(0, wy, 0, wy + wh);
      if (isNight) {
        winGrad.addColorStop(0, '#182238');
        winGrad.addColorStop(1, '#2b395c');
      } else if (band === 'dusk') {
        winGrad.addColorStop(0, '#6c648f');
        winGrad.addColorStop(1, '#d89fa0');
      } else if (band === 'golden') {
        winGrad.addColorStop(0, '#f0be8f');
        winGrad.addColorStop(1, '#fae4bd');
      } else {
        winGrad.addColorStop(0, '#b9e0ed');
        winGrad.addColorStop(1, '#e6f5f9');
      }
      ctx.fillStyle = winGrad;
      ctx.fillRect(wx, wy, ww, wh);
      if (isNight || band === 'dusk') {
        drawNightSkyDetails(ctx, wx, wy, ww, wh, isNight ? '#182238' : '#6c648f', timeSec, 5, 9);
      } else {
        // Soft fluffy daytime cloud outside window
        ctx.fillStyle = 'rgba(255,255,255,0.72)';
        ctx.beginPath();
        ctx.arc(wx + ww * 0.35, wy + wh * 0.38, 10, 0, Math.PI * 2);
        ctx.arc(wx + ww * 0.5, wy + wh * 0.34, 12, 0, Math.PI * 2);
        ctx.arc(wx + ww * 0.65, wy + wh * 0.39, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.strokeStyle = isNight ? '#5c4636' : '#9e7552';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(wx, wy, ww, wh, [ww / 2, ww / 2, 4, 4]);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(wx + ww / 2, wy);
      ctx.lineTo(wx + ww / 2, wy + wh);
      ctx.moveTo(wx, wy + wh * 0.54);
      ctx.lineTo(wx + ww, wy + wh * 0.54);
      ctx.stroke();

      // Cozy window sill
      ctx.fillStyle = isNight ? '#6e5642' : '#c9a682';
      ctx.fillRect(wx - 5, wy + wh - 2, ww + 10, 7);
    };

    // Two cozy windows across the wide bedroom + framed paw art between them
    drawBedroomWindow(108, h * 0.13, 72, 86);
    drawBedroomWindow(408, h * 0.13, 68, 86);

    // Framed pastel paw print above the bed area
    ctx.fillStyle = isNight ? '#4a3d38' : '#f7efe1';
    ctx.strokeStyle = isNight ? '#5c4636' : '#9e7552';
    ctx.lineWidth = 4;
    ctx.fillRect(328, h * 0.18, 64, 48);
    ctx.strokeRect(328, h * 0.18, 64, 48);
    ctx.fillStyle = isNight ? '#8f523a' : '#d97a54';
    ctx.beginPath();
    ctx.arc(360, h * 0.18 + 29, 7, 0, Math.PI * 2);
    ctx.arc(350, h * 0.18 + 19, 3.6, 0, Math.PI * 2);
    ctx.arc(360, h * 0.18 + 15, 3.8, 0, Math.PI * 2);
    ctx.arc(370, h * 0.18 + 19, 3.6, 0, Math.PI * 2);
    ctx.fill();

    // Small pennant/wall shelf on the far right side for cozy exploration
    ctx.fillStyle = isNight ? '#5e4634' : '#b88c64';
    ctx.fillRect(584, h * 0.34, 84, 7);
    ctx.fillStyle = isNight ? '#3a6242' : '#65a662';
    ctx.beginPath();
    ctx.arc(604, h * 0.34 - 8, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isNight ? '#7a452d' : '#c76e46';
    ctx.fillRect(597, h * 0.34 - 7, 14, 7);
    ctx.fillStyle = isNight ? '#8c6b3d' : '#e6b84c';
    ctx.fillRect(634, h * 0.34 - 16, 12, 16);
    ctx.fillStyle = isNight ? '#5e4634' : '#4f8699';
    ctx.fillRect(648, h * 0.34 - 12, 10, 12);

    // Baseboard along the entire bedroom
    ctx.fillStyle = isNight ? '#5c4b42' : '#e7d2b4';
    ctx.fillRect(0, floorY - 12, worldW, 12);
  } else if (theme.id === 'park') {
    // Distant bush silhouettes across the full park (visible day & night!)
    ctx.fillStyle = isNight ? 'rgba(32, 62, 48, 0.72)' : 'rgba(98, 152, 92, 0.45)';
    for (let x = 20; x < worldW; x += 78) {
      ctx.beginPath();
      ctx.arc(x, floorY - 40, 24, Math.PI, 0);
      ctx.fill();
    }
    // Picket fence spanning the entire wide park
    ctx.fillStyle = isNight ? 'rgba(130, 145, 160, 0.72)' : 'rgba(255, 255, 255, 0.82)';
    ctx.fillRect(0, floorY - 26, worldW, 5);
    ctx.fillRect(0, floorY - 12, worldW, 5);
    for (let x = 6; x < worldW; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, floorY);
      ctx.lineTo(x, floorY - 34);
      ctx.lineTo(x + 6, floorY - 41);
      ctx.lineTo(x + 12, floorY - 34);
      ctx.lineTo(x + 12, floorY);
      ctx.closePath();
      ctx.fill();
    }
  } else if (theme.id === 'cabin') {
    // Warm timber plank wall spanning entire cabin (stays cozy indoors at night!)
    ctx.strokeStyle = isNight ? 'rgba(28, 18, 12, 0.35)' : 'rgba(130, 90, 56, 0.18)';
    ctx.lineWidth = 2;
    for (let y = 26; y < floorY; y += 26) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(worldW, y);
      ctx.stroke();
    }

    // Framed mountain print on left wall
    ctx.fillStyle = isNight ? '#5c4b40' : '#f5ebdc';
    ctx.strokeStyle = isNight ? '#3d2a1c' : '#734f33';
    ctx.lineWidth = 4;
    ctx.strokeRect(110, h * 0.16, 68, 48);
    ctx.fillRect(110, h * 0.16, 68, 48);
    ctx.fillStyle = isNight ? '#6e3d28' : '#c4774c';
    ctx.beginPath();
    ctx.moveTo(118, h * 0.16 + 40);
    ctx.lineTo(138, h * 0.16 + 16);
    ctx.lineTo(158, h * 0.16 + 40);
    ctx.closePath();
    ctx.fill();

    // Cozy rectangular cabin window showing night moon/stars or daytime pines
    const wx = 398;
    const wy = h * 0.14;
    const ww = 76;
    const wh = 68;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(wx, wy, ww, wh, 5);
    ctx.clip();
    ctx.fillStyle = isNight ? '#1b263d' : band === 'dusk' ? '#6c648f' : '#c6e5ed';
    ctx.fillRect(wx, wy, ww, wh);
    if (isNight || band === 'dusk') {
      drawNightSkyDetails(ctx, wx, wy, ww, wh, isNight ? '#1b263d' : '#6c648f', timeSec, 5, 8);
    }
    // Distant pine silhouettes in window
    ctx.fillStyle = isNight ? '#1a2f26' : '#5e8c61';
    for (const tx of [wx + 18, wx + 44, wx + 68]) {
      ctx.beginPath();
      ctx.moveTo(tx - 10, wy + wh);
      ctx.lineTo(tx, wy + wh - 24);
      ctx.lineTo(tx + 10, wy + wh);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = isNight ? '#3d2a1c' : '#734f33';
    ctx.lineWidth = 4;
    ctx.strokeRect(wx, wy, ww, wh);
    ctx.beginPath();
    ctx.moveTo(wx + ww / 2, wy);
    ctx.lineTo(wx + ww / 2, wy + wh);
    ctx.stroke();

    // Framed woven wreath on far right wall
    ctx.strokeStyle = isNight ? '#355c3c' : '#5b8a5a';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(620, h * 0.25, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#c75243';
    ctx.beginPath();
    ctx.arc(620, h * 0.25 - 18, 4, 0, Math.PI * 2);
    ctx.fill();

    // Baseboard
    ctx.fillStyle = isNight ? '#3b281c' : '#8c6240';
    ctx.fillRect(0, floorY - 12, worldW, 12);
  }

  // -----------------------------
  // 4) FLOOR GRADIENT & TEXTURE (world-space)
  // -----------------------------
  const floorGrad = ctx.createLinearGradient(0, floorY, 0, h);
  if (isNight) {
    if (isOutdoor) {
      floorGrad.addColorStop(0, '#3a4a3f');
      floorGrad.addColorStop(1, '#26332a');
    } else if (theme.id === 'bedroom') {
      floorGrad.addColorStop(0, '#6a5042');
      floorGrad.addColorStop(1, '#4c382d');
    } else {
      floorGrad.addColorStop(0, '#5a3d2a');
      floorGrad.addColorStop(1, '#3d281b');
    }
  } else {
    floorGrad.addColorStop(0, theme.floorTop);
    floorGrad.addColorStop(1, theme.floorBottom);
  }
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, floorY, worldW, h - floorY);

  // Subtle horizon line
  ctx.strokeStyle = isNight ? 'rgba(20, 18, 16, 0.45)' : 'rgba(60, 55, 42, 0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, floorY);
  ctx.lineTo(worldW, floorY);
  ctx.stroke();

  // Floor texture details across wide world
  if (theme.id === 'bedroom') {
    // Cozy oval rug centered cleanly beneath the foreground pet bed
    ctx.fillStyle = isNight ? 'rgba(130, 68, 52, 0.45)' : 'rgba(210, 108, 70, 0.35)';
    ctx.beginPath();
    ctx.ellipse(worldW * 0.5, h * 0.855, 98, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isNight ? 'rgba(195, 175, 150, 0.35)' : 'rgba(255, 240, 220, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Subtle wood floorboard seams
    ctx.strokeStyle = isNight ? 'rgba(35, 22, 16, 0.25)' : 'rgba(120, 88, 60, 0.12)';
    ctx.lineWidth = 1.5;
    for (let x = 40; x < worldW; x += 68) {
      ctx.beginPath();
      ctx.moveTo(x, floorY);
      ctx.lineTo(x - 18, h);
      ctx.stroke();
    }
  } else if (theme.id === 'cabin') {
    ctx.strokeStyle = isNight ? 'rgba(26, 16, 10, 0.32)' : 'rgba(100, 65, 38, 0.16)';
    ctx.lineWidth = 1.5;
    for (let x = 48; x < worldW; x += 72) {
      ctx.beginPath();
      ctx.moveTo(x, floorY);
      ctx.lineTo(x - 20, h);
      ctx.stroke();
    }
    // Cozy cabin runner rug centered beneath the foreground bed
    ctx.fillStyle = isNight ? 'rgba(110, 48, 38, 0.45)' : 'rgba(176, 86, 56, 0.28)';
    ctx.beginPath();
    ctx.roundRect(worldW * 0.5 - 92, h * 0.81, 184, 34, 8);
    ctx.fill();
  } else if (!isNight && (theme.id === 'meadow' || theme.id === 'park')) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    const tufts = [0.08, 0.2, 0.34, 0.48, 0.62, 0.74, 0.88];
    for (const tx of tufts) {
      ctx.beginPath();
      ctx.arc(worldW * tx, floorY + 34, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * Draws the spotted egg with 10s gentle wobble + 5s dramatic crack animation before bursting into Baby!
 */
export function drawEgg(
  ctx: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  elapsedSec: number,
  timeSec: number
): void {
  const isCracking = elapsedSec >= 10;
  const crackProgress = isCracking ? Math.min(1, (elapsedSec - 10) / 5) : 0;

  // Ground shadow
  ctx.fillStyle = 'rgba(40, 35, 25, 0.22)';
  ctx.beginPath();
  ctx.ellipse(cx, groundY + 4, 30, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, groundY);
  const wobbleAmp = isCracking ? 0.14 + crackProgress * 0.18 : 0.055;
  const wobbleFreq = isCracking ? 12 + crackProgress * 10 : 3.2;
  ctx.rotate(Math.sin(timeSec * wobbleFreq) * wobbleAmp);

  const scaleY = isCracking ? 1 + Math.abs(Math.sin(timeSec * 14)) * 0.05 : 1 + Math.sin(timeSec * 3) * 0.02;
  ctx.scale(1 / Math.sqrt(scaleY), scaleY);

  // Egg shell silhouette
  ctx.fillStyle = '#fbf5e6';
  ctx.strokeStyle = '#3b3026';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -82);
  ctx.bezierCurveTo(28, -80, 36, -42, 34, -18);
  ctx.bezierCurveTo(32, 0, -32, 0, -34, -18);
  ctx.bezierCurveTo(-36, -42, -28, -80, 0, -82);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Warm brown spots matching Baby Dog coat
  ctx.fillStyle = '#d47c38';
  ctx.beginPath();
  ctx.ellipse(-14, -46, 10, 12, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(15, -30, 9, 10, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8aa6a';
  ctx.beginPath();
  ctx.ellipse(6, -60, 7, 6, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Gloss highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.beginPath();
  ctx.ellipse(-14, -64, 5, 11, 0.35, 0, Math.PI * 2);
  ctx.fill();

  // Crack lines during final 5s
  if (isCracking) {
    ctx.strokeStyle = '#3b3026';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-22, -40);
    ctx.lineTo(-10, -48);
    ctx.lineTo(0, -36);
    if (crackProgress > 0.3) {
      ctx.lineTo(12, -47);
      ctx.lineTo(22, -37);
    }
    if (crackProgress > 0.65) {
      ctx.moveTo(0, -36);
      ctx.lineTo(-4, -22);
      ctx.lineTo(6, -15);
    }
    ctx.stroke();

    // Warm light peeking through cracks
    if (crackProgress > 0.55) {
      ctx.fillStyle = `rgba(255, 232, 148, ${((crackProgress - 0.55) * 1.4).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(0, -38, 12 * crackProgress, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * Crisp custom vector placeholder for Teen & Adult Dog matching the Baby Dog palette
 * (warm orange-brown coat, cream chest/muzzle, dark outline, red collar + gold bell).
 * Baby Dog ALWAYS uses the user's real 6x5 sprite sheet!
 */
export function drawVectorDogStage(
  ctx: CanvasRenderingContext2D,
  stage: Exclude<EvolutionStage, 'EGG' | 'BABY'>,
  behavior: BehaviorSnapshot,
  cx: number,
  groundY: number,
  timeSec: number
): void {
  const isAdult = stage === 'ADULT';
  const sizeScale = isAdult ? 1.12 : 0.96;

  ctx.save();
  ctx.translate(cx, groundY + behavior.bobY + behavior.jumpOffsetY);
  ctx.scale(behavior.facing * behavior.scaleX * sizeScale, behavior.scaleY * sizeScale);

  const isSick = behavior.state === 'SICK';
  const isSleeping = behavior.state === 'SLEEPING';
  const isWalking = behavior.state === 'WALK' && behavior.isMoving;
  const isHappy = behavior.clip === 'HAPPY_JUMP';
  const walkSwing = isWalking ? Math.sin(timeSec * 12) * 8 : 0;
  const tailWag = isSick || isSleeping ? 0 : Math.sin(timeSec * (isHappy ? 16 : 6)) * (isHappy ? 0.5 : 0.25);

  const bodyDrop = isSick || isSleeping ? 16 : 0;

  // Tail
  ctx.save();
  ctx.translate(-32, -36 + bodyDrop);
  ctx.rotate(-0.4 + tailWag);
  ctx.fillStyle = '#c86e2e';
  ctx.strokeStyle = '#2d2118';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(-10, -10, 14, 7, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Legs
  const drawLeg = (lx: number, ly: number, swing: number) => {
    ctx.save();
    ctx.translate(lx, ly + bodyDrop);
    if (!isSick && !isSleeping) ctx.rotate(swing * 0.04);
    ctx.fillStyle = '#f8f0e2';
    ctx.strokeStyle = '#2d2118';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(-8, 0, 16, isSick || isSleeping ? 12 : isAdult ? 28 : 24, 7);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  if (isSick || isSleeping) {
    drawLeg(-18, -12, 0);
    drawLeg(18, -12, 0);
  } else {
    drawLeg(-18, isAdult ? -28 : -24, -walkSwing);
    drawLeg(-2, isAdult ? -28 : -24, walkSwing);
    drawLeg(16, isAdult ? -28 : -24, -walkSwing);
  }

  // Body
  ctx.fillStyle = '#d47c38';
  ctx.strokeStyle = '#2d2118';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(-2, -40 + bodyDrop, isAdult ? 38 : 32, isAdult ? 24 : 21, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cream belly patch
  ctx.fillStyle = '#fbf3e4';
  ctx.beginPath();
  ctx.ellipse(10, -32 + bodyDrop, 20, 12, -0.15, 0, Math.PI * 2);
  ctx.fill();

  // Red collar + gold tag
  ctx.fillStyle = '#d93829';
  ctx.strokeStyle = '#2d2118';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(10, -56 + bodyDrop, 22, 10, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f3bf3c';
  ctx.beginPath();
  ctx.arc(28, -46 + bodyDrop, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head
  const headY = (isAdult ? -76 : -70) + bodyDrop;
  ctx.save();
  ctx.translate(18, headY);
  if (isHappy) ctx.rotate(-0.08);
  ctx.fillStyle = '#d47c38';
  ctx.strokeStyle = '#2d2118';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, isAdult ? 30 : 27, isAdult ? 25 : 23, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cream muzzle & forehead blaze
  ctx.fillStyle = '#fbf3e4';
  ctx.beginPath();
  ctx.ellipse(14, 7, 15, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(4, -6, 6, 14, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Floppy ear
  ctx.fillStyle = '#9c4e1c';
  ctx.strokeStyle = '#2d2118';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(-18, -4, isAdult ? 12 : 10, isAdult ? 21 : 18, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Adult golden eyebrow tufts
  if (isAdult) {
    ctx.fillStyle = '#f3c68a';
    ctx.beginPath();
    ctx.ellipse(10, -14, 6, 3.5, -0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  // Nose
  ctx.fillStyle = '#2d2118';
  ctx.beginPath();
  ctx.ellipse(25, 4, 5.5, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  if (isSleeping || isSick) {
    ctx.strokeStyle = '#2d2118';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(10, -4, 5, 0.15, Math.PI - 0.15);
    ctx.stroke();
  } else if (isHappy) {
    ctx.strokeStyle = '#2d2118';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(10, -4, 5.5, Math.PI + 0.2, -0.2);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#2d2118';
    ctx.beginPath();
    ctx.arc(10, -5, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(11.5, -6.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mouth
  ctx.strokeStyle = '#2d2118';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  if (isSick) {
    ctx.arc(18, 15, 5, Math.PI + 0.3, -0.3);
  } else {
    ctx.arc(18, 10, 5, 0.2, Math.PI - 0.2);
  }
  ctx.stroke();

  if (behavior.clip === 'HUNGRY') {
    ctx.restore();
    // Bone thought bubble matching Baby Dog sheet
    ctx.save();
    ctx.translate(42, headY - 40);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#2d2118';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e7b57c';
    ctx.fillRect(-10, -3, 20, 6);
    ctx.beginPath();
    ctx.arc(-10, -3, 4, 0, Math.PI * 2);
    ctx.arc(-10, 3, 4, 0, Math.PI * 2);
    ctx.arc(10, -3, 4, 0, Math.PI * 2);
    ctx.arc(10, 3, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draws a cozy pet bed on the room floor behind the pet so the pup sits naturally inside it.
 */
export function drawPetBed(
  ctx: CanvasRenderingContext2D,
  bedId: PetBedId,
  cx: number,
  groundY: number,
  isNight: boolean
): void {
  if (bedId === 'none') return;
  ctx.save();
  ctx.translate(cx, groundY + 1);

  // Ground shadow under the bed
  ctx.fillStyle = isNight ? 'rgba(10, 14, 12, 0.36)' : 'rgba(42, 34, 24, 0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 6, bedId === 'castle' ? 68 : 62, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  const outline = '#3a2b20';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';

  if (bedId === 'cushion') {
    // Plush quilted terracotta floor pillow
    ctx.fillStyle = isNight ? '#8f462d' : '#d46b47';
    ctx.beginPath();
    ctx.ellipse(0, -1, 56, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cream piping rim
    ctx.strokeStyle = isNight ? '#b59c80' : '#f7ead3';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, -3, 47, 11.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Soft top highlight & quilted button dimples
    ctx.fillStyle = isNight ? '#a8593c' : '#e48562';
    ctx.beginPath();
    ctx.ellipse(0, -4, 44, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isNight ? '#6e3420' : '#b25232';
    for (const bx of [-22, 0, 22]) {
      ctx.beginPath();
      ctx.arc(bx, -2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (bedId === 'basket') {
    // Back wicker wall
    ctx.fillStyle = isNight ? '#6b4d31' : '#b98856';
    ctx.beginPath();
    ctx.ellipse(0, -8, 56, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Soft cream fleece interior cushion
    ctx.fillStyle = isNight ? '#8f8574' : '#f5ebd8';
    ctx.beginPath();
    ctx.ellipse(0, -5, 46, 12.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isNight ? '#696054' : '#d8c9b0';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Front dipped wicker lip
    ctx.fillStyle = isNight ? '#7c5a3a' : '#cfa06b';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-54, -4);
    ctx.quadraticCurveTo(0, 14, 54, -4);
    ctx.quadraticCurveTo(50, 13, 0, 15);
    ctx.quadraticCurveTo(-50, 13, -54, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Wicker weave dashes
    ctx.strokeStyle = isNight ? '#4f3721' : '#96693d';
    ctx.lineWidth = 1.6;
    for (let x = -38; x <= 38; x += 12) {
      ctx.beginPath();
      ctx.moveTo(x - 3, 6);
      ctx.lineTo(x + 3, 5);
      ctx.stroke();
    }
  } else if (bedId === 'cloud') {
    // Dreamy puffy sky-blue cloud pillow
    const cloudFill = isNight ? '#5f768c' : '#d7eaf5';
    const cloudShade = isNight ? '#4a5f73' : '#b7d7ea';
    ctx.fillStyle = cloudFill;
    ctx.strokeStyle = isNight ? '#283645' : '#4a6578';
    ctx.lineWidth = 2.5;

    ctx.beginPath();
    ctx.arc(-40, -2, 16, 0, Math.PI * 2);
    ctx.arc(-20, -10, 18, 0, Math.PI * 2);
    ctx.arc(0, -12, 20, 0, Math.PI * 2);
    ctx.arc(20, -10, 18, 0, Math.PI * 2);
    ctx.arc(40, -2, 16, 0, Math.PI * 2);
    ctx.arc(28, 3, 14, 0, Math.PI * 2);
    ctx.arc(0, 5, 16, 0, Math.PI * 2);
    ctx.arc(-28, 3, 14, 0, Math.PI * 2);
    ctx.fill();

    // Outer scalloped silhouette stroke
    ctx.beginPath();
    ctx.moveTo(-54, 0);
    ctx.quadraticCurveTo(-58, -16, -38, -18);
    ctx.quadraticCurveTo(-24, -32, -8, -26);
    ctx.quadraticCurveTo(8, -36, 22, -24);
    ctx.quadraticCurveTo(42, -26, 48, -12);
    ctx.quadraticCurveTo(60, -2, 48, 9);
    ctx.quadraticCurveTo(22, 18, 0, 14);
    ctx.quadraticCurveTo(-24, 18, -46, 10);
    ctx.quadraticCurveTo(-58, 7, -54, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Soft center dimple
    ctx.fillStyle = cloudShade;
    ctx.beginPath();
    ctx.ellipse(0, -1, 36, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Gloss highlights
    ctx.fillStyle = isNight ? 'rgba(220,240,255,0.22)' : 'rgba(255,255,255,0.72)';
    ctx.beginPath();
    ctx.ellipse(-26, -15, 8, 3.5, -0.3, 0, Math.PI * 2);
    ctx.ellipse(24, -15, 7, 3, 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (bedId === 'castle') {
    // Low golden headboard arch behind the pup (subtle so pet stays crisp!)
    ctx.strokeStyle = isNight ? '#a38236' : '#d9ad3c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-54, -2);
    ctx.lineTo(-54, -24);
    ctx.quadraticCurveTo(0, -48, 54, -24);
    ctx.lineTo(54, -2);
    ctx.stroke();

    // Tiny golden finial orbs
    ctx.fillStyle = isNight ? '#b5923d' : '#f4c84d';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    for (const fx of [-54, 0, 54]) {
      const fy = fx === 0 ? -36 : -24;
      ctx.beginPath();
      ctx.arc(fx, fy, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Royal burgundy velvet cushion base
    ctx.fillStyle = isNight ? '#592030' : '#9c3048';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 58, 17.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Gold braided trim
    ctx.strokeStyle = isNight ? '#a88435' : '#f0c246';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, -2, 49, 12, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Inner velvet sheen
    ctx.fillStyle = isNight ? '#70283d' : '#b83d58';
    ctx.beginPath();
    ctx.ellipse(0, -3, 45, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Gold corner tassels
    ctx.fillStyle = isNight ? '#b5923d' : '#f4c84d';
    ctx.beginPath();
    ctx.arc(-53, 8, 4, 0, Math.PI * 2);
    ctx.arc(53, 8, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Draws cozy room decor in the right corner of the LCD habitat.
 * The Floor Lamp casts a warm radial glow across the wall and floor at dusk/night or sleep!
 */
export function drawRoomDecor(
  ctx: CanvasRenderingContext2D,
  decorId: RoomDecorId,
  x: number,
  floorY: number,
  isNight: boolean,
  timeSec: number
): void {
  if (decorId === 'none') return;
  const outline = '#3a2b20';
  ctx.save();
  ctx.translate(x, floorY);

  // Subtle contact shadow
  ctx.fillStyle = isNight ? 'rgba(10, 14, 12, 0.34)' : 'rgba(42, 34, 24, 0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 3, decorId === 'lamp' ? 18 : 26, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (decorId === 'plant') {
    const sway = Math.sin(timeSec * 1.4) * 1.6;
    // Leaves
    const leaves = [
      { cx: -14 + sway, cy: -38, rx: 10, ry: 5.5, rot: -0.65, col: isNight ? '#2f5c39' : '#4f8c54' },
      { cx: 14 + sway, cy: -42, rx: 11, ry: 5.5, rot: 0.6, col: isNight ? '#2f5c39' : '#4f8c54' },
      { cx: -7 + sway * 1.2, cy: -54, rx: 10, ry: 6, rot: -1.1, col: isNight ? '#3a6e44' : '#65a662' },
      { cx: 8 + sway * 1.2, cy: -57, rx: 10, ry: 5.5, rot: 1.05, col: isNight ? '#3a6e44' : '#65a662' },
      { cx: sway * 1.3, cy: -66, rx: 8, ry: 12, rot: 0.08, col: isNight ? '#447d4e' : '#74b56a' },
    ];
    // Stems
    ctx.strokeStyle = isNight ? '#23422b' : '#3a6e3e';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.quadraticCurveTo(-5, -36, -12 + sway, -38);
    ctx.moveTo(0, -24);
    ctx.quadraticCurveTo(6, -38, 12 + sway, -42);
    ctx.moveTo(0, -24);
    ctx.quadraticCurveTo(sway, -44, sway * 1.3, -60);
    ctx.stroke();

    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    for (const lf of leaves) {
      ctx.save();
      ctx.translate(lf.cx, lf.cy);
      ctx.rotate(lf.rot);
      ctx.fillStyle = lf.col;
      ctx.beginPath();
      ctx.ellipse(0, 0, lf.rx, lf.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Clay pot
    ctx.fillStyle = isNight ? '#7a452d' : '#c76e46';
    ctx.beginPath();
    ctx.moveTo(-16, -24);
    ctx.lineTo(16, -24);
    ctx.lineTo(12, 0);
    ctx.lineTo(-12, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pot rim
    ctx.fillStyle = isNight ? '#8f5236' : '#d97f57';
    ctx.beginPath();
    ctx.roundRect(-18, -30, 36, 7, 3);
    ctx.fill();
    ctx.stroke();
  } else if (decorId === 'lamp') {
    // Warm cozy glow when dusk/night/sleeping!
    if (isNight) {
      const pulse = 0.92 + 0.08 * Math.sin(timeSec * 2.1);
      const glow = ctx.createRadialGradient(0, -86, 6, 0, -68, 92 * pulse);
      glow.addColorStop(0, 'rgba(255, 224, 140, 0.56)');
      glow.addColorStop(0.5, 'rgba(255, 198, 108, 0.22)');
      glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -72, 92 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Floor light pool
      ctx.fillStyle = 'rgba(255, 226, 152, 0.16)';
      ctx.beginPath();
      ctx.ellipse(-6, 10, 56, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Brass base & pole
    ctx.fillStyle = isNight ? '#7d6235' : '#c79e4a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillRect(-2.4, -76, 4.8, 76);
    ctx.strokeRect(-2.4, -76, 4.8, 76);

    // Pull chain
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(8, -74);
    ctx.lineTo(8, -62);
    ctx.stroke();
    ctx.fillStyle = '#f0c246';
    ctx.beginPath();
    ctx.arc(8, -61, 2, 0, Math.PI * 2);
    ctx.fill();

    // Linen shade
    ctx.lineWidth = 2.2;
    ctx.fillStyle = isNight ? '#ffe399' : '#f7ecd3';
    ctx.beginPath();
    ctx.moveTo(-14, -98);
    ctx.lineTo(14, -98);
    ctx.lineTo(22, -73);
    ctx.lineTo(-22, -73);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Warm band trim
    ctx.fillStyle = isNight ? '#f2ba52' : '#dfd0b4';
    ctx.fillRect(-20, -78, 40, 4);
  } else if (decorId === 'toybox') {
    // Toys peeking out of crate
    // Striped red ball
    ctx.fillStyle = isNight ? '#8f3932' : '#e05344';
    ctx.beginPath();
    ctx.arc(10, -28, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isNight ? '#b5a890' : '#fff5dc';
    ctx.beginPath();
    ctx.arc(10, -28, 4, 0, Math.PI);
    ctx.fill();

    // Plush bone peeking left
    ctx.save();
    ctx.translate(-9, -28);
    ctx.rotate(-0.45);
    ctx.fillStyle = isNight ? '#b5a68f' : '#fff5e2';
    ctx.fillRect(-9, -3.5, 18, 7);
    ctx.strokeRect(-9, -3.5, 18, 7);
    ctx.beginPath();
    ctx.arc(-9, -3.5, 3.5, 0, Math.PI * 2);
    ctx.arc(-9, 3.5, 3.5, 0, Math.PI * 2);
    ctx.arc(9, -3.5, 3.5, 0, Math.PI * 2);
    ctx.arc(9, 3.5, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Wooden crate body
    ctx.fillStyle = isNight ? '#6e4c2e' : '#c7935b';
    ctx.beginPath();
    ctx.roundRect(-24, -24, 48, 25, 3);
    ctx.fill();
    ctx.stroke();

    // Plank lines
    ctx.strokeStyle = isNight ? '#4f351e' : '#966939';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-22, -16);
    ctx.lineTo(22, -16);
    ctx.moveTo(-22, -8);
    ctx.lineTo(22, -8);
    ctx.stroke();

    // Cute paw label emblem
    ctx.fillStyle = isNight ? '#b5a68f' : '#f7ebd4';
    ctx.beginPath();
    ctx.roundRect(-10, -19, 20, 12, 3);
    ctx.fill();
    ctx.fillStyle = '#d96c45';
    ctx.beginPath();
    ctx.arc(0, -11.5, 2.5, 0, Math.PI * 2);
    ctx.arc(-3, -15, 1.3, 0, Math.PI * 2);
    ctx.arc(0, -16, 1.3, 0, Math.PI * 2);
    ctx.arc(3, -15, 1.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (decorId === 'bookshelf') {
    // Cozy miniature wooden shelf
    ctx.fillStyle = isNight ? '#5c4028' : '#a87648';
    ctx.beginPath();
    ctx.roundRect(-26, -74, 52, 74, 4);
    ctx.fill();
    ctx.stroke();

    // Inner recessed compartments
    ctx.fillStyle = isNight ? '#3d2a1b' : '#7d5533';
    ctx.fillRect(-21, -67, 42, 27);
    ctx.fillRect(-21, -34, 42, 27);

    // Top shelf books
    const topBooks = [
      { x: -18, w: 7, h: 21, col: '#d96c45' },
      { x: -10, w: 6, h: 18, col: '#5b8259' },
      { x: -3, w: 8, h: 22, col: '#4f8699' },
      { x: 6, w: 6, h: 19, col: '#e6b84c' },
    ];
    for (const b of topBooks) {
      ctx.fillStyle = b.col;
      ctx.fillRect(b.x, -40 - b.h, b.w, b.h);
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(b.x, -40 - b.h, b.w, b.h);
    }

    // Bottom shelf books + tiny tilted stack
    const botBooks = [
      { x: -17, w: 7, h: 20, col: '#9c4e6b' },
      { x: -9, w: 7, h: 18, col: '#4f8699' },
      { x: -1, w: 6, h: 21, col: '#c98d29' },
    ];
    for (const b of botBooks) {
      ctx.fillStyle = b.col;
      ctx.fillRect(b.x, -7 - b.h, b.w, b.h);
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(b.x, -7 - b.h, b.w, b.h);
    }

    // Tiny potted trailing vine on top of shelf
    ctx.fillStyle = isNight ? '#3a6e44' : '#65a662';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(14, -80, 5.5, 0, Math.PI * 2);
    ctx.arc(19, -76, 4.5, 0, Math.PI * 2);
    ctx.arc(21, -69, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#c76e46';
    ctx.fillRect(9, -79, 10, 6);
    ctx.strokeRect(9, -79, 10, 6);
  }

  ctx.restore();
}

/**
 * Draws a cute pixel-cozy poop sprite on the floor.
 */
export function drawPoop(ctx: CanvasRenderingContext2D, x: number, y: number, timeSec: number): void {
  ctx.save();
  ctx.translate(x, y);

  // Subtle shadow
  ctx.fillStyle = 'rgba(40, 30, 20, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 3, 14, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#7b5333';
  ctx.strokeStyle = '#312115';
  ctx.lineWidth = 2.2;

  ctx.beginPath();
  ctx.ellipse(0, -3, 13, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(0, -10, 9.5, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-5, -13);
  ctx.quadraticCurveTo(0, -24, 5, -13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gentle stink curl
  const wave = Math.sin(timeSec * 3.5 + x) * 2.5;
  ctx.strokeStyle = 'rgba(110, 92, 68, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-6, -24);
  ctx.quadraticCurveTo(-6 + wave, -30, -6, -35);
  ctx.moveTo(5, -26);
  ctx.quadraticCurveTo(5 - wave, -32, 5, -37);
  ctx.stroke();

  ctx.restore();
}
