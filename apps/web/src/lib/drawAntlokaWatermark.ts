/**
 * Draws the crisp Antloka Sovereign Ant Queen & Human Sun-Crown logo seal
 * onto any 2D Canvas export (Sovereignty Cards, Future Council Verdict Cards, etc.).
 */
export function drawAntlokaLogoSeal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
) {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 64;
  ctx.scale(s, s);

  const drawRoundedRect = (rx: number, ry: number, rw: number, rh: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(rx + r, ry);
    ctx.arcTo(rx + rw, ry, rx + rw, ry + rh, r);
    ctx.arcTo(rx + rw, ry + rh, rx, ry + rh, r);
    ctx.arcTo(rx, ry + rh, rx, ry, r);
    ctx.arcTo(rx, ry, rx + rw, ry, r);
    ctx.closePath();
  };

  // Deep Sovereign Emerald Seal tile
  const bg = ctx.createLinearGradient(8, 6, 56, 60);
  bg.addColorStop(0, '#134E4A');
  bg.addColorStop(1, '#092220');
  drawRoundedRect(2, 2, 60, 60, 16);
  ctx.fillStyle = bg;
  ctx.fill();

  // Inner molten gold border
  const gold = ctx.createLinearGradient(14, 10, 50, 54);
  gold.addColorStop(0, '#FDE68A');
  gold.addColorStop(0.52, '#F5B942');
  gold.addColorStop(1, '#D97706');

  drawRoundedRect(4.5, 4.5, 55, 55, 13.5);
  ctx.strokeStyle = 'rgba(245, 185, 66, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Soft sunlit halo behind Queen
  ctx.beginPath();
  ctx.arc(32, 27.5, 9.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(254, 243, 199, 0.18)';
  ctx.fill();

  // Open 3-point Sovereign Human Crown
  ctx.beginPath();
  ctx.moveTo(22.5, 14.5);
  ctx.lineTo(26.2, 20.5);
  ctx.lineTo(37.8, 20.5);
  ctx.lineTo(41.5, 14.5);
  ctx.lineTo(36.2, 17.4);
  ctx.lineTo(32, 11.4);
  ctx.lineTo(27.8, 17.4);
  ctx.closePath();
  ctx.fillStyle = gold;
  ctx.fill();

  ctx.fillStyle = '#FDE68A';
  ctx.fillRect(26.2, 21.6, 11.6, 1.8);

  // Outstretched Decentralized Queen Wings (left & right)
  ctx.fillStyle = gold;
  ctx.globalAlpha = 0.94;
  ctx.beginPath();
  ctx.moveTo(28, 33.8);
  ctx.bezierCurveTo(18.8, 30.8, 11.4, 23.6, 10.6, 15.8);
  ctx.bezierCurveTo(15.5, 19.6, 22, 26, 28.4, 31.2);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(36, 33.8);
  ctx.bezierCurveTo(45.2, 30.8, 52.6, 23.6, 53.4, 15.8);
  ctx.bezierCurveTo(48.5, 19.6, 42, 26, 35.6, 31.2);
  ctx.closePath();
  ctx.fill();

  ctx.globalAlpha = 0.74;
  ctx.beginPath();
  ctx.moveTo(27.6, 36.2);
  ctx.bezierCurveTo(19.8, 36, 13.8, 33.5, 11.4, 28.8);
  ctx.bezierCurveTo(16.2, 30.4, 21.8, 32.6, 27.6, 34.4);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(36.4, 36.2);
  ctx.bezierCurveTo(44.2, 36, 50.2, 33.5, 52.6, 28.8);
  ctx.bezierCurveTo(47.8, 30.4, 42.2, 32.6, 36.4, 34.4);
  ctx.closePath();
  ctx.fill();

  ctx.globalAlpha = 1;

  // Antennae reaching toward the Crown
  ctx.strokeStyle = '#FDE68A';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(29.8, 29.8);
  ctx.quadraticCurveTo(28, 26.8, 25.8, 25.4);
  ctx.moveTo(34.2, 29.8);
  ctx.quadraticCurveTo(36, 26.8, 38.2, 25.4);
  ctx.stroke();

  // Ant Queen Head, Thorax & Gaster
  ctx.beginPath();
  ctx.arc(32, 31.8, 3.1, 0, Math.PI * 2);
  ctx.fillStyle = '#FEF3C7';
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(32, 38.2, 3, 4, 0, 0, Math.PI * 2);
  ctx.fillStyle = gold;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(32, 43.2);
  ctx.bezierCurveTo(35.5, 43.2, 37.8, 46.4, 36.9, 50.3);
  ctx.bezierCurveTo(36.1, 53.5, 34.1, 55.6, 32, 56.7);
  ctx.bezierCurveTo(29.9, 55.6, 27.9, 53.5, 27.1, 50.3);
  ctx.bezierCurveTo(26.2, 46.4, 28.5, 43.2, 32, 43.2);
  ctx.closePath();
  ctx.fillStyle = gold;
  ctx.fill();

  // Emerald gaster stripes
  ctx.strokeStyle = '#0D2B27';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(27.8, 48.6);
  ctx.lineTo(36.2, 48.6);
  ctx.moveTo(28.6, 52.1);
  ctx.lineTo(35.4, 52.1);
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws a crisp Antloka pill watermark badge ([Queen Seal] ANTLOKA.COM) anchored by its right edge.
 */
export function drawAntlokaWatermarkPill(
  ctx: CanvasRenderingContext2D,
  rightX: number,
  centerY: number,
  height: number,
) {
  const pillW = Math.round(height * 4.4);
  const x = rightX - pillW;
  const y = centerY - height / 2;
  const r = height / 2;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + pillW, y, x + pillW, y + height, r);
  ctx.arcTo(x + pillW, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + pillW, y, r);
  ctx.closePath();
  ctx.fillStyle = '#092220';
  ctx.fill();
  ctx.strokeStyle = '#F5B942';
  ctx.lineWidth = Math.max(1.5, height * 0.045);
  ctx.stroke();

  const logoSize = Math.round(height * 0.78);
  const logoPad = Math.round((height - logoSize) / 2);
  drawAntlokaLogoSeal(ctx, x + logoPad, y + logoPad, logoSize);

  ctx.fillStyle = '#FDF6E3';
  ctx.font = `700 ${Math.round(height * 0.36)}px ui-sans-serif, system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('ANTLOKA.COM', x + logoPad + logoSize + Math.round(height * 0.22), centerY + 1);
  ctx.restore();
}
