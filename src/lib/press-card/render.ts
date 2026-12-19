export type PressCardTheme = 'classic' | 'executive';

export interface PressCardData {
  userId: string;
  pressId: string;
  fullName: string;
  designation: string;
  email: string;
  avatarUrl: string | null;
  bureau: string;
  issueDate: string;
  validUpto: string;
  bloodGroup: string;
  phone: string;
  emergencyContact: string;
  coverageArea: string;
  statusLabel: 'VERIFIED ACTIVE' | 'SUSPENDED' | 'REVOKED';
  isActive: boolean;
  verifyUrl: string;
  shortVerifyPath: string;
}

/**
 * Generates deterministic high-contrast barcode bar widths from a card ID string.
 */
export function buildBarcodeBars(seed: string): Array<{ x: number; w: number }> {
  const safe = seed || 'KC-PRESS-000000';
  const bits: number[] = [1, 0, 1, 0, 1, 1, 0]; // Start guard
  for (let i = 0; i < safe.length; i++) {
    const code = safe.charCodeAt(i);
    bits.push(1, 0);
    for (let b = 0; b < 7; b++) {
      bits.push((code >> b) & 1);
    }
    bits.push(0);
  }
  bits.push(1, 1, 0, 1, 0, 1); // Stop guard

  const bars: Array<{ x: number; w: number }> = [];
  let cursor = 0;
  let i = 0;
  while (i < bits.length) {
    if (bits[i] === 1) {
      let run = 0;
      while (i < bits.length && bits[i] === 1) {
        run++;
        i++;
      }
      bars.push({ x: cursor, w: run });
      cursor += run;
    } else {
      cursor += 1;
      i++;
    }
  }
  return bars;
}

export function barcodeTotalUnits(bars: Array<{ x: number; w: number }>): number {
  const last = bars[bars.length - 1];
  return last ? last.x + last.w + 1 : 100;
}

function loadImage(src: string, crossOrigin = false): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 3 && ctx.measureText(out + '…').width > maxWidth) {
    out = out.slice(0, -1);
  }
  return out + '…';
}

function drawWrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 4
): number {
  const words = text.split(/\s+/);
  let line = '';
  let lines = 0;
  let curY = y;

  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, curY);
      curY += lineHeight;
      lines++;
      line = words[i];
      if (lines >= maxLines - 1) {
        const rest = words.slice(i).join(' ');
        ctx.fillText(fitText(ctx, rest, maxWidth), x, curY);
        return curY + lineHeight;
      }
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, curY);
    curY += lineHeight;
  }
  return curY;
}

function drawFounderSignature(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  accent: string
) {
  ctx.save();
  ctx.translate(x, y);
  // Stylized crisp calligraphic cursive script
  ctx.fillStyle = color;
  ctx.font = 'italic 700 44px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'right';
  ctx.fillText('Aman Vishwakarma', 0, 0);

  // Subtle flowing flourish stroke beneath signature
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-360, 12);
  ctx.bezierCurveTo(-240, 6, -120, 18, 0, 10);
  ctx.stroke();

  ctx.font = '800 20px Inter, Arial, sans-serif';
  ctx.fillStyle = color;
  ctx.fillText('FOUNDER • AUTHORIZED SIGNATORY', 0, 38);
  ctx.restore();
}

function drawRoundSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string
) {
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 9, 0, Math.PI * 2);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = '800 13px Arial, sans-serif';
  ctx.fillText('KHABAR CUT', cx, cy - 12);
  ctx.font = '700 11px Arial, sans-serif';
  ctx.fillText('★ VERIFIED ★', cx, cy + 5);
  ctx.font = '800 11px Arial, sans-serif';
  ctx.fillText('FOUNDER SEAL', cx, cy + 22);
  ctx.restore();
}

function drawGuillocheBg(ctx: CanvasRenderingContext2D, w: number, h: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 18; i++) {
    ctx.beginPath();
    const yBase = 320 + i * 68;
    for (let x = 0; x <= w; x += 24) {
      const y = yBase + Math.sin(x * 0.012 + i * 0.6) * 20;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Renders CR80 Portrait Press ID Card (Front or Back) at 1020x1620 px (300 DPI print-ready).
 */
export async function renderPressCardPng(
  side: 'front' | 'back',
  data: PressCardData,
  qrDataUrl: string,
  theme: PressCardTheme
): Promise<string> {
  const W = 1020;
  const H = 1620;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const isDark = theme === 'executive';
  const bg = isDark ? '#0B1322' : '#FFFFFF';
  const bodyText = isDark ? '#F1F5F9' : '#101A2C';
  const mutedText = isDark ? '#94A3B8' : '#5B6678';
  const surface = isDark ? '#121E33' : '#F4F6FA';
  const border = isDark ? '#24344F' : '#DCE2EC';
  const navy = '#101A2C';
  const red = '#D71920';
  const gold = '#C8A45D';
  const statusColor = data.isActive ? '#059669' : '#DC2626';

  // Card rounded outer clip
  roundRect(ctx, 0, 0, W, H, 54);
  ctx.save();
  ctx.clip();

  // Base background
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  drawGuillocheBg(ctx, W, H, isDark ? 'rgba(200,164,93,0.06)' : 'rgba(16,26,44,0.035)');

  const logoImg = await loadImage('/logo.png', false);

  if (side === 'front') {
    // Top Navy Authority Header
    const headerGrad = ctx.createLinearGradient(0, 0, W, 290);
    headerGrad.addColorStop(0, '#09111F');
    headerGrad.addColorStop(1, '#162540');
    ctx.fillStyle = headerGrad;
    ctx.fillRect(0, 0, W, 290);

    // Lanyard punch hole visual
    ctx.fillStyle = isDark ? '#050A13' : '#E2E8F0';
    roundRect(ctx, W / 2 - 72, 26, 144, 24, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Logo + Brand wordmark
    if (logoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(178, 152, 66, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.clip();
      ctx.drawImage(logoImg, 118, 92, 120, 120);
      ctx.restore();
      ctx.strokeStyle = gold;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(178, 152, 66, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 72px Inter, Arial, sans-serif';
    ctx.fillText('KHABAR', 274, 148);
    const khabarW = ctx.measureText('KHABAR ').width;
    ctx.fillStyle = red;
    ctx.fillText('CUT', 274 + khabarW, 148);

    ctx.fillStyle = '#DEC285';
    ctx.font = '800 22px Inter, Arial, sans-serif';
    ctx.fillText('FAST  •  FACTUAL  •  FEARLESS', 278, 186);

    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.font = '600 20px Inter, Arial, sans-serif';
    ctx.fillText('DIGITAL MEDIA & NATIONAL NEWSROOM', 278, 218);

    // Bold Red Official PRESS Strip
    ctx.fillStyle = red;
    ctx.fillRect(0, 290, W, 76);
    ctx.fillStyle = gold;
    ctx.fillRect(0, 286, W, 5);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 38px Inter, Arial, sans-serif';
    ctx.fillText('PRESS  •  OFFICIAL MEDIA ID', W / 2, 342);

    // Portrait Photo Frame
    const photoX = W / 2 - 175;
    const photoY = 408;
    const photoW = 350;
    const photoH = 400;

    // Gold outer accent frame
    ctx.strokeStyle = gold;
    ctx.lineWidth = 6;
    roundRect(ctx, photoX - 8, photoY - 8, photoW + 16, photoH + 16, 30);
    ctx.stroke();

    ctx.save();
    roundRect(ctx, photoX, photoY, photoW, photoH, 24);
    ctx.clip();
    ctx.fillStyle = surface;
    ctx.fillRect(photoX, photoY, photoW, photoH);

    const avatarImg = data.avatarUrl ? await loadImage(data.avatarUrl, true) : null;
    if (avatarImg) {
      // Object-cover + top aligned for crisp headshots
      const scale = Math.max(photoW / avatarImg.width, photoH / avatarImg.height);
      const dw = avatarImg.width * scale;
      const dh = avatarImg.height * scale;
      const dx = photoX + (photoW - dw) / 2;
      const dy = photoY;
      ctx.drawImage(avatarImg, dx, dy, dw, dh);
    } else {
      ctx.fillStyle = navy;
      ctx.fillRect(photoX, photoY, photoW, photoH);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 130px Inter, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(data.fullName.charAt(0).toUpperCase(), W / 2, photoY + 245);
    }
    ctx.restore();

    // Clean Verified Badge
    if (data.isActive) {
      ctx.fillStyle = '#059669';
      roundRect(ctx, W / 2 - 95, photoY + photoH - 22, 190, 44, 22);
      ctx.fill();
      ctx.strokeStyle = bg;
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.font = '900 20px Inter, Arial, sans-serif';
      ctx.fillText('✓ VERIFIED', W / 2, photoY + photoH + 7);
    }

    // Name, Designation & Press ID
    ctx.textAlign = 'center';
    ctx.fillStyle = bodyText;
    ctx.font = '900 54px Inter, Arial, sans-serif';
    ctx.fillText(fitText(ctx, data.fullName, 900), W / 2, 898);

    ctx.fillStyle = red;
    ctx.font = '800 30px Inter, Arial, sans-serif';
    ctx.fillText(fitText(ctx, data.designation.toUpperCase(), 880), W / 2, 944);

    // Press ID Pill
    ctx.fillStyle = isDark ? '#1A2942' : navy;
    roundRect(ctx, W / 2 - 195, 964, 390, 50, 12);
    ctx.fill();
    ctx.fillStyle = '#DEC285';
    ctx.font = '800 26px "Courier New", monospace';
    ctx.fillText(data.pressId, W / 2, 998);

    // Structured Metadata Box — always leaves >=30px breathing room above stripY=1350 even with 6 rows
    const boxX = 64;
    const boxY = 1026;
    const boxW = W - 128;
    const rows: Array<[string, string, string?]> = [
      ['BUREAU / DESK', data.bureau],
      ['ISSUED ON', data.issueDate],
      ['VALID UPTO', data.validUpto],
      ['STATUS', data.statusLabel, statusColor],
    ];
    if (data.bloodGroup.trim()) {
      rows.splice(1, 0, ['BLOOD GROUP', data.bloodGroup.trim().toUpperCase(), red]);
    }
    if (data.phone.trim()) {
      rows.splice(rows.length - 1, 0, ['CONTACT', data.phone.trim()]);
    }

    const rowH = Math.min(48, Math.floor(268 / rows.length));
    const boxH = rows.length * rowH + 24;
    ctx.fillStyle = surface;
    roundRect(ctx, boxX, boxY, boxW, boxH, 22);
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    rows.forEach(([label, value, color], idx) => {
      const ry = boxY + 38 + idx * rowH;
      if (idx > 0) {
        ctx.strokeStyle = border;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(boxX + 26, ry - rowH * 0.62);
        ctx.lineTo(boxX + boxW - 26, ry - rowH * 0.62);
        ctx.stroke();
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = mutedText;
      ctx.font = '800 20px Inter, Arial, sans-serif';
      ctx.fillText(label, boxX + 30, ry);

      ctx.textAlign = 'right';
      ctx.fillStyle = color || bodyText;
      ctx.font = '800 24px Inter, Arial, sans-serif';
      ctx.fillText(fitText(ctx, value, 520), boxX + boxW - 30, ry);
    });

    // Security Micro-Text Divider Strip
    const stripY = 1350;
    ctx.fillStyle = isDark ? 'rgba(200,164,93,0.14)' : 'rgba(16,26,44,0.06)';
    ctx.fillRect(0, stripY, W, 32);
    ctx.fillStyle = mutedText;
    ctx.textAlign = 'center';
    ctx.font = '700 13px "Courier New", monospace';
    ctx.fillText(
      'KHABAR CUT VERIFIED PRESS  •  KHABARCUT.IN  •  AUTHORIZED CREDENTIAL  •  KHABAR CUT VERIFIED PRESS',
      W / 2,
      stripY + 21
    );

    // Footer: Real QR Code + Round Seal + Aman Vishwakarma Founder Signature
    const qrImg = await loadImage(qrDataUrl, false);
    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, 64, 1404, 160, 160, 16);
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    ctx.stroke();
    if (qrImg) {
      ctx.drawImage(qrImg, 74, 1414, 140, 140);
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = mutedText;
    ctx.font = '800 14px Inter, Arial, sans-serif';
    ctx.fillText('SCAN TO VERIFY', 144, 1588);

    // Round Seal watermark behind signature
    drawRoundSeal(ctx, 650, 1468, 66, red);

    // Authorized Signature Block
    drawFounderSignature(ctx, W - 64, 1492, isDark ? '#DEC285' : navy, red);

    // Bottom Brand Accent Bar
    ctx.fillStyle = navy;
    ctx.fillRect(0, H - 16, W, 16);
    ctx.fillStyle = red;
    ctx.fillRect(0, H - 16, W * 0.35, 16);
  } else {
    // BACK SIDE
    ctx.fillStyle = navy;
    ctx.fillRect(0, 0, W, 180);
    ctx.fillStyle = red;
    ctx.fillRect(0, 176, W, 8);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 44px Inter, Arial, sans-serif';
    ctx.fillText('KHABAR CUT NEWS', W / 2, 86);
    ctx.fillStyle = '#DEC285';
    ctx.font = '800 22px Inter, Arial, sans-serif';
    ctx.fillText('OFFICIAL TERMS, AUTHORITY & VERIFICATION', W / 2, 130);

    // Authority Declaration
    ctx.fillStyle = surface;
    roundRect(ctx, 64, 224, W - 128, 250, 24);
    ctx.fill();
    ctx.strokeStyle = gold;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = red;
    ctx.font = '900 22px Inter, Arial, sans-serif';
    ctx.fillText('OFFICIAL PRESS DECLARATION', 100, 274);

    ctx.fillStyle = bodyText;
    ctx.font = '600 25px Inter, Arial, sans-serif';
    drawWrapText(
      ctx,
      'This card certifies that the bearer is an authorized press representative of Khabar Cut News (khabarcut.in) and is authorized to gather news, conduct interviews, and cover public events.',
      100,
      320,
      W - 200,
      36,
      4
    );

    // Contact & Desk Details
    ctx.fillStyle = surface;
    roundRect(ctx, 64, 514, W - 128, 320, 24);
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    ctx.stroke();

    const backRows: Array<[string, string]> = [
      ['OFFICIAL EMAIL', data.email],
      ['CONTACT NO.', data.phone || 'Newsroom Desk'],
      ['EMERGENCY CONTACT', data.emergencyContact || 'khabarcutnews@gmail.com'],
      ['COVERAGE AREA', data.coverageArea],
    ];
    if (data.bloodGroup.trim()) {
      backRows.push(['BLOOD GROUP', data.bloodGroup.trim().toUpperCase()]);
    }
    const bRowH = Math.floor(260 / backRows.length);
    backRows.forEach(([label, val], idx) => {
      const y = 576 + idx * bRowH;
      if (idx > 0) {
        ctx.strokeStyle = border;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(100, y - bRowH * 0.56);
        ctx.lineTo(W - 100, y - bRowH * 0.56);
        ctx.stroke();
      }
      ctx.fillStyle = mutedText;
      ctx.font = '800 18px Inter, Arial, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(label, 100, y);

      ctx.fillStyle = bodyText;
      ctx.font = '700 24px Inter, Arial, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(fitText(ctx, val, 520), W - 100, y);
    });

    // Terms & Conditions
    ctx.textAlign = 'left';
    ctx.fillStyle = red;
    ctx.font = '900 22px Inter, Arial, sans-serif';
    ctx.fillText('TERMS & CONDITIONS', 74, 896);

    const terms = [
      '1. This card is strictly non-transferable and valid for official editorial duties only.',
      '2. Property of Khabar Cut News; must be returned immediately upon termination or resignation.',
      '3. Validity requires an ACTIVE status on the live online verification portal below.',
      '4. Misuse, tampering, or impersonation is strictly prohibited under applicable law.',
    ];
    ctx.fillStyle = bodyText;
    ctx.font = '600 22px Inter, Arial, sans-serif';
    let ty = 942;
    for (const t of terms) {
      ty = drawWrapText(ctx, t, 74, ty, W - 148, 32, 2) + 14;
    }

    // Return Address Box
    ctx.fillStyle = navy;
    roundRect(ctx, 64, 1226, W - 128, 124, 20);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#DEC285';
    ctx.font = '800 18px Inter, Arial, sans-serif';
    ctx.fillText('IF FOUND, PLEASE RETURN TO', W / 2, 1268);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 24px Inter, Arial, sans-serif';
    ctx.fillText('Khabar Cut Newsroom • https://khabarcut.in', W / 2, 1304);
    ctx.font = '600 20px Inter, Arial, sans-serif';
    ctx.fillStyle = '#CBD5E1';
    ctx.fillText('Email: khabarcutnews@gmail.com', W / 2, 1334);

    // Barcode Strip
    const bars = buildBarcodeBars(data.pressId);
    const total = barcodeTotalUnits(bars);
    const bcX = 110;
    const bcY = 1384;
    const bcW = W - 220;
    const bcH = 86;
    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, bcX - 18, bcY - 12, bcW + 36, bcH + 54, 14);
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    const unitW = bcW / total;
    for (const bar of bars) {
      ctx.fillRect(bcX + bar.x * unitW, bcY, Math.max(1.2, bar.w * unitW), bcH);
    }
    ctx.textAlign = 'center';
    ctx.font = '700 22px "Courier New", monospace';
    ctx.fillStyle = '#0F172A';
    ctx.fillText(data.pressId, W / 2, bcY + bcH + 30);

    // Issued By Footer
    ctx.textAlign = 'center';
    ctx.fillStyle = mutedText;
    ctx.font = '700 18px Inter, Arial, sans-serif';
    ctx.fillText(`Verify Online: ${data.shortVerifyPath}`, W / 2, 1554);
    ctx.fillStyle = bodyText;
    ctx.font = '800 19px Inter, Arial, sans-serif';
    ctx.fillText('Issued by: Aman Vishwakarma  •  Founder & Authorized Signatory', W / 2, 1586);

    ctx.fillStyle = red;
    ctx.fillRect(0, H - 14, W, 14);
  }

  // Outer crisp border
  ctx.restore();
  roundRect(ctx, 2, 2, W - 4, H - 4, 52);
  ctx.strokeStyle = isDark ? 'rgba(200,164,93,0.5)' : 'rgba(16,26,44,0.18)';
  ctx.lineWidth = 4;
  ctx.stroke();

  return canvas.toDataURL('image/png', 1.0);
}

/**
 * Opens an isolated print window containing CR80 PVC-sized Front & Back PNG cards
 * so printing never captures modal chrome or inherits E-paper A3 CSS rules.
 */
export function printPressCardSheet(frontPng: string, backPng: string, fullName: string) {
  const win = window.open('', '_blank', 'width=900,height=720');
  if (!win) {
    window.print();
    return;
  }
  const safeName = fullName.replace(/[<>&"']/g, '');
  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Press ID Card — ${safeName}</title>
  <style>
    @page { size: A4 landscape; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 20px;
      font-family: Arial, sans-serif;
      background: #ffffff;
      color: #101A2C;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 18px;
    }
    .meta {
      text-align: center;
      font-size: 12px;
      color: #475569;
    }
    .sheet {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 28px;
    }
    .slot {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
    }
    .label {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #64748B;
    }
    img {
      width: 54mm;
      height: 85.6mm;
      border-radius: 3.18mm;
      box-shadow: 0 0 0 0.35mm rgba(16,26,44,0.28);
      print-color-adjust: exact;
      -webkit-print-color-adjust: exact;
    }
    @media print {
      .meta { display: none; }
      body { padding: 0; }
      .label { color: #334155; }
    }
  </style>
</head>
<body>
  <div class="meta"><strong>Khabar Cut Official Press ID — ${safeName}</strong><br/>Standard PVC CR80 Size: 54 mm × 85.6 mm (Front &amp; Back)</div>
  <div class="sheet">
    <div class="slot">
      <img src="${frontPng}" alt="Front" />
      <span class="label">Front Side</span>
    </div>
    <div class="slot">
      <img src="${backPng}" alt="Back" />
      <span class="label">Back Side</span>
    </div>
  </div>
  <script>
    window.addEventListener('load', function () {
      setTimeout(function () { window.print(); }, 250);
    });
  </script>
</body>
</html>`);
  win.document.close();
}
