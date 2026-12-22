import {
  BiomePalette,
  getTileKind,
  gridToWorldCenter,
  TdMapDef,
  TILE_SIZE,
} from './prismTdEngine.ts';
import { drawCachedRadialGlow } from './prismTdRenderer.ts';

const WARP_PORTAL_GLOW_STOPS: readonly [number, string][] = [
  [0, 'rgba(254, 205, 211, 0.92)'],
  [0.35, 'rgba(244, 63, 94, 0.56)'],
  [0.75, 'rgba(159, 18, 57, 0.28)'],
  [1, 'rgba(244, 63, 94, 0)'],
];

function isRoadKind(kind: string): boolean {
  return kind === 'path' || kind === 'spawn' || kind === 'core';
}

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  sides: number,
  radius: number,
  rot = 0
) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rot + (i * Math.PI * 2) / sides;
    const px = cx + Math.cos(a) * radius;
    const py = cy + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/**
 * Pre-bakes ultra-crisp, high-craft Bastion Citadel static terrain onto an offscreen canvas:
 * - Atmospheric multi-stop biome depth gradient & blueprint contour rings
 * - Beveled brushed-alloy tactical build pads with titanium rivets & corner reticles
 * - 3D armored barricade monoliths with chamfered plating & crystal cores
 * - Seamless neighbor-aware armored trench highway with raised curbs & directional chevrons
 * - Crystalline conductive energy pools with recessed containment rims & caustics
 */
export function bakePrismTdStaticTerrain(
  ctx: CanvasRenderingContext2D,
  map: TdMapDef,
  palette: BiomePalette
): void {
  const mapW = map.cols * TILE_SIZE;
  const mapH = map.rows * TILE_SIZE;

  // 1. Deep Atmospheric Citadel Backdrop with Multi-Stop Radial Depth
  const bgGrad = ctx.createRadialGradient(
    mapW * 0.5,
    mapH * 0.44,
    Math.min(mapW, mapH) * 0.06,
    mapW * 0.5,
    mapH * 0.5,
    Math.max(mapW, mapH) * 0.82
  );
  bgGrad.addColorStop(0, palette.pathFill);
  bgGrad.addColorStop(0.54, palette.bg);
  bgGrad.addColorStop(1, '#02040A');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, mapW, mapH);

  // Subtle architectural radar contour arcs & fine diagonal drafting trace lines
  ctx.save();
  ctx.strokeStyle = palette.gridLine;
  ctx.globalAlpha = 0.34;
  ctx.lineWidth = 1;
  const cx = mapW * 0.5;
  const cy = mapH * 0.5;
  for (const rFrac of [0.2, 0.36, 0.54, 0.72]) {
    ctx.beginPath();
    ctx.arc(cx, cy, Math.min(mapW, mapH) * rFrac, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.14;
  for (let d = -mapH; d < mapW + mapH; d += TILE_SIZE * 2) {
    ctx.beginPath();
    ctx.moveTo(d, 0);
    ctx.lineTo(d + mapH * 0.5, mapH);
    ctx.stroke();
  }
  ctx.restore();

  // Compute exact direction angle along map path for embossed directional chevrons
  const pathDirMap = new Map<string, number>();
  for (let i = 0; i < map.path.length - 1; i++) {
    const a = map.path[i];
    const b = map.path[i + 1];
    pathDirMap.set(`${a.col},${a.row}`, Math.atan2(b.row - a.row, b.col - a.col));
  }

  // 2. Render Tiles (Empty Tactical Pads, 3D Extruded Walls, Seamless Recessed Trench Road)
  for (let r = 0; r < map.rows; r++) {
    for (let c = 0; c < map.cols; c++) {
      const x = c * TILE_SIZE;
      const y = r * TILE_SIZE;
      const kind = getTileKind(map, c, r);

      if (isRoadKind(kind)) {
        // Deep Recessed Armored Trench Roadbed
        ctx.fillStyle = '#060B16';
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

        const roadGrad = ctx.createLinearGradient(x, y, x + TILE_SIZE, y + TILE_SIZE);
        roadGrad.addColorStop(0, palette.pathFill);
        roadGrad.addColorStop(0.5, 'rgba(6, 12, 26, 0.84)');
        roadGrad.addColorStop(1, palette.pathFill);
        ctx.fillStyle = roadGrad;
        ctx.globalAlpha = 0.72;
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.globalAlpha = 1;

        // Recessed deck panel & expansion seam
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 5, y + 5, TILE_SIZE - 10, TILE_SIZE - 10);

        // Micro deck seam ticks
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.fillRect(x + 8, y + 8, 2, 2);
        ctx.fillRect(x + TILE_SIZE - 10, y + 8, 2, 2);
        ctx.fillRect(x + 8, y + TILE_SIZE - 10, 2, 2);
        ctx.fillRect(x + TILE_SIZE - 10, y + TILE_SIZE - 10, 2, 2);

        // Embossed directional chevron along path
        const dirAngle = pathDirMap.get(`${c},${r}`);
        if (dirAngle !== undefined && kind === 'path') {
          ctx.save();
          ctx.translate(x + TILE_SIZE / 2, y + TILE_SIZE / 2);
          ctx.rotate(dirAngle);
          ctx.strokeStyle = palette.accent;
          ctx.globalAlpha = 0.24;
          ctx.lineWidth = 4.2;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(-7, -7.5);
          ctx.lineTo(2, 0);
          ctx.lineTo(-7, 7.5);
          ctx.moveTo(2, -7.5);
          ctx.lineTo(11, 0);
          ctx.lineTo(2, 7.5);
          ctx.stroke();

          ctx.strokeStyle = palette.pathBorder;
          ctx.globalAlpha = 0.72;
          ctx.lineWidth = 1.8;
          ctx.stroke();
          ctx.restore();
        }

        // Neighbor-aware 3D stepped trench walls + emissive guard rails
        const topRoad = r > 0 && isRoadKind(getTileKind(map, c, r - 1));
        const bottomRoad = r < map.rows - 1 && isRoadKind(getTileKind(map, c, r + 1));
        const leftRoad = c > 0 && isRoadKind(getTileKind(map, c - 1, r));
        const rightRoad = c < map.cols - 1 && isRoadKind(getTileKind(map, c + 1, r));

        ctx.save();
        if (!topRoad) {
          ctx.fillStyle = 'rgba(2, 5, 14, 0.88)';
          ctx.fillRect(x, y, TILE_SIZE, 6.5);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
          ctx.fillRect(x, y, TILE_SIZE, 1.5);
          ctx.fillStyle = palette.pathBorder;
          ctx.fillRect(x, y + 2, TILE_SIZE, 2);
        }
        if (!bottomRoad) {
          ctx.fillStyle = 'rgba(2, 5, 14, 0.86)';
          ctx.fillRect(x, y + TILE_SIZE - 6.5, TILE_SIZE, 6.5);
          ctx.fillStyle = palette.pathBorder;
          ctx.fillRect(x, y + TILE_SIZE - 4, TILE_SIZE, 2);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
          ctx.fillRect(x, y + TILE_SIZE - 1.5, TILE_SIZE, 1);
        }
        if (!leftRoad) {
          ctx.fillStyle = 'rgba(2, 5, 14, 0.86)';
          ctx.fillRect(x, y, 6.5, TILE_SIZE);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
          ctx.fillRect(x, y, 1.5, TILE_SIZE);
          ctx.fillStyle = palette.pathBorder;
          ctx.fillRect(x + 2, y, 2, TILE_SIZE);
        }
        if (!rightRoad) {
          ctx.fillStyle = 'rgba(2, 5, 14, 0.88)';
          ctx.fillRect(x + TILE_SIZE - 6.5, y, 6.5, TILE_SIZE);
          ctx.fillStyle = palette.pathBorder;
          ctx.fillRect(x + TILE_SIZE - 4, y, 2, TILE_SIZE);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
          ctx.fillRect(x + TILE_SIZE - 1.5, y, 1, TILE_SIZE);
        }
        // Welded corner joint gussets
        ctx.fillStyle = palette.accent;
        ctx.globalAlpha = 0.45;
        if (!topRoad && !leftRoad) ctx.fillRect(x + 1.5, y + 1.5, 4, 4);
        if (!topRoad && !rightRoad) ctx.fillRect(x + TILE_SIZE - 5.5, y + 1.5, 4, 4);
        if (!bottomRoad && !leftRoad) ctx.fillRect(x + 1.5, y + TILE_SIZE - 5.5, 4, 4);
        if (!bottomRoad && !rightRoad) ctx.fillRect(x + TILE_SIZE - 5.5, y + TILE_SIZE - 5.5, 4, 4);
        ctx.restore();
      } else if (kind === 'wall') {
        // 3D Extruded Armored Bastion Blockade Monolith
        const pad = 4;
        const bw = TILE_SIZE - pad * 2;
        const bh = TILE_SIZE - pad * 2;

        // Ambient cast shadow + extruded lower plinth face
        ctx.fillStyle = 'rgba(0, 0, 0, 0.64)';
        ctx.beginPath();
        ctx.roundRect(x + pad + 2.5, y + pad + 5, bw, bh, 8);
        ctx.fill();

        ctx.fillStyle = '#060A14';
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(x + pad, y + pad + 3, bw, bh - 1, 8);
        ctx.fill();
        ctx.stroke();

        // Raised armored top bevel with directional top-left lighting
        const wallGrad = ctx.createLinearGradient(x + pad, y + pad, x + pad + bw, y + pad + bh);
        wallGrad.addColorStop(0, palette.wallStroke);
        wallGrad.addColorStop(0.24, palette.wallFill);
        wallGrad.addColorStop(1, '#070B16');
        ctx.fillStyle = wallGrad;
        ctx.beginPath();
        ctx.roundRect(x + pad, y + pad - 1, bw, bh - 2, 8);
        ctx.fill();

        ctx.strokeStyle = palette.wallStroke;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Top specular rim highlight
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + pad + 6, y + pad + 0.5);
        ctx.lineTo(x + pad + bw - 6, y + pad + 0.5);
        ctx.stroke();

        // Recessed inner armor cap
        ctx.fillStyle = 'rgba(8, 13, 25, 0.88)';
        ctx.beginPath();
        ctx.roundRect(x + 10, y + 9, TILE_SIZE - 20, TILE_SIZE - 22, 5);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Glowing faceted Biome Crystal / Barrier Emblem in Center
        const wcx = x + TILE_SIZE / 2;
        const wcy = y + TILE_SIZE / 2 - 1;
        drawCachedRadialGlow(ctx, wcx, wcy, 15, [
          [0, palette.trackGlow],
          [1, 'rgba(0, 0, 0, 0)'],
        ]);
        ctx.fillStyle = palette.accent;
        ctx.globalAlpha = 0.34;
        drawPolygon(ctx, wcx, wcy, 4, 10.5, 0);
        ctx.fill();
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = palette.accent;
        ctx.lineWidth = 1.6;
        drawPolygon(ctx, wcx, wcy, 4, 8, 0);
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.globalAlpha = 0.78;
        drawPolygon(ctx, wcx, wcy, 4, 3.2, 0);
        ctx.fill();
        ctx.globalAlpha = 1;

        // 4 Corner Steel Bolts
        ctx.fillStyle = 'rgba(226, 232, 240, 0.52)';
        for (const [bx, by] of [
          [x + 8, y + 7.5],
          [x + TILE_SIZE - 8, y + 7.5],
          [x + 8, y + TILE_SIZE - 9.5],
          [x + TILE_SIZE - 8, y + TILE_SIZE - 9.5],
        ]) {
          ctx.beginPath();
          ctx.arc(bx, by, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Beveled Brushed-Alloy Tactical Build Pad with subtle checkerboard cadence
        const pad = 3.2;
        const pw = TILE_SIZE - pad * 2;
        const ph = TILE_SIZE - pad * 2;
        const checkerBoost = (r + c) % 2 === 0 ? 0.032 : 0.014;

        const padGrad = ctx.createLinearGradient(x + pad, y + pad, x + pad + pw, y + pad + ph);
        padGrad.addColorStop(0, `rgba(255, 255, 255, ${checkerBoost + 0.03})`);
        padGrad.addColorStop(0.52, 'rgba(15, 23, 42, 0.36)');
        padGrad.addColorStop(1, 'rgba(2, 6, 16, 0.62)');
        ctx.fillStyle = padGrad;
        ctx.beginPath();
        ctx.roundRect(x + pad, y + pad, pw, ph, 6.5);
        ctx.fill();

        // Outer hairline bevel
        ctx.strokeStyle = palette.gridLine;
        ctx.lineWidth = 1;
        ctx.stroke();

        // Top-left crisp metallic highlight edge
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
        ctx.beginPath();
        ctx.moveTo(x + 8, y + pad + 0.5);
        ctx.lineTo(x + TILE_SIZE - 8, y + pad + 0.5);
        ctx.stroke();

        // Inner octagonal weapon-mount socket ring + precision targeting reticles
        const cxTile = x + TILE_SIZE / 2;
        const cyTile = y + TILE_SIZE / 2;
        ctx.save();
        ctx.strokeStyle = palette.gridLine;
        ctx.globalAlpha = 0.72;
        ctx.lineWidth = 1;
        drawPolygon(ctx, cxTile, cyTile, 8, 12.5, Math.PI / 8);
        ctx.stroke();

        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.arc(cxTile, cyTile, 7.5, 0, Math.PI * 2);
        ctx.stroke();

        // Fine center cross-ticks + glowing biome socket core
        ctx.beginPath();
        ctx.moveTo(cxTile - 14.5, cyTile);
        ctx.lineTo(cxTile - 8, cyTile);
        ctx.moveTo(cxTile + 8, cyTile);
        ctx.lineTo(cxTile + 14.5, cyTile);
        ctx.moveTo(cxTile, cyTile - 14.5);
        ctx.lineTo(cxTile, cyTile - 8);
        ctx.moveTo(cxTile, cyTile + 8);
        ctx.lineTo(cxTile, cyTile + 14.5);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = palette.accent;
        ctx.globalAlpha = 0.34;
        ctx.beginPath();
        ctx.arc(cxTile, cyTile, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        // 4 subtle corner rivets on empty build pads
        ctx.fillStyle = 'rgba(203, 213, 225, 0.24)';
        for (const [rx, ry] of [
          [x + 7.5, y + 7.5],
          [x + TILE_SIZE - 7.5, y + 7.5],
          [x + 7.5, y + TILE_SIZE - 7.5],
          [x + TILE_SIZE - 7.5, y + TILE_SIZE - 7.5],
        ]) {
          ctx.beginPath();
          ctx.arc(rx, ry, 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // 3. Crystalline Conductive + Checkpoint Cleanse Nodes (Pre-Baked Depth + Caustic Rim)
  for (const wz of map.wetZones) {
    const wPt = gridToWorldCenter(wz.col, wz.row);
    const basinR = TILE_SIZE * 0.43;

    // Outer recessed containment ring
    ctx.fillStyle = 'rgba(2, 16, 30, 0.9)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(wPt.x, wPt.y, basinR + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rich radial aqua pool depth gradient
    const poolGrad = ctx.createRadialGradient(wPt.x - 3, wPt.y - 3, 2, wPt.x, wPt.y, basinR);
    poolGrad.addColorStop(0, 'rgba(186, 230, 253, 0.66)');
    poolGrad.addColorStop(0.45, 'rgba(14, 165, 233, 0.45)');
    poolGrad.addColorStop(0.84, 'rgba(6, 95, 130, 0.4)');
    poolGrad.addColorStop(1, 'rgba(6, 182, 212, 0)');
    ctx.fillStyle = poolGrad;
    ctx.beginPath();
    ctx.arc(wPt.x, wPt.y, basinR, 0, Math.PI * 2);
    ctx.fill();

    // Submerged conductive & cleanse rune arcs + specular glint
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.48)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(wPt.x, wPt.y, basinR * 0.56, 0.4, 2.3);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(wPt.x, wPt.y, basinR * 0.56, 3.5, 5.4);
    ctx.stroke();

    ctx.fillStyle = 'rgba(52, 211, 153, 0.8)';
    for (let k = 0; k < 4; k++) {
      const ka = (k * Math.PI) / 2 + Math.PI / 4;
      ctx.beginPath();
      ctx.arc(wPt.x + Math.cos(ka) * (basinR + 1.5), wPt.y + Math.sin(ka) * (basinR + 1.5), 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 3b. Pink Tactical Buff Pads ("Ô Buff Hồng" placed mid/back-map)
  for (const pad of map.powerPads) {
    const x = pad.col * TILE_SIZE;
    const y = pad.row * TILE_SIZE;
    const pcx = x + TILE_SIZE / 2;
    const pcy = y + TILE_SIZE / 2;
    const isRangePad = pad.kind === 'range';

    // Glowing pink crystalline energy socket bed
    const pGrad = ctx.createRadialGradient(pcx, pcy, 2, pcx, pcy, TILE_SIZE * 0.48);
    pGrad.addColorStop(0, isRangePad ? 'rgba(244, 114, 182, 0.36)' : 'rgba(236, 72, 153, 0.44)');
    pGrad.addColorStop(0.62, 'rgba(219, 39, 119, 0.16)');
    pGrad.addColorStop(1, 'rgba(219, 39, 119, 0)');
    ctx.fillStyle = pGrad;
    ctx.fillRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);

    // Crisp pink outer frame bevel + bright corner clamps
    ctx.strokeStyle = isRangePad ? '#F472B6' : '#EC4899';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x + 4, y + 4, TILE_SIZE - 8, TILE_SIZE - 8, 6);
    ctx.stroke();

    // Inner rotated diamond rune + crystalline core
    ctx.strokeStyle = 'rgba(251, 207, 232, 0.85)';
    ctx.fillStyle = 'rgba(236, 72, 153, 0.28)';
    ctx.lineWidth = 1.4;
    drawPolygon(ctx, pcx, pcy - 3, 4, 10.5, 0);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FDF2F8';
    ctx.beginPath();
    ctx.arc(pcx, pcy - 3, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Crisp dark pill backplate + readable bonus tag
    ctx.fillStyle = 'rgba(19, 5, 16, 0.88)';
    ctx.beginPath();
    ctx.roundRect(x + 6.5, y + TILE_SIZE - 15.5, TILE_SIZE - 13, 10.5, 3);
    ctx.fill();

    ctx.fillStyle = '#FCE7F3';
    ctx.font = 'bold 7.5px "JetBrains Mono", "Plus Jakarta Sans", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isRangePad ? '+15% TẦM' : '+25% DMG', pcx, y + TILE_SIZE - 10);
  }

  // 4. Outer Citadel Perimeter Vignette & Beveled Frame
  const edgeGrad = ctx.createRadialGradient(
    mapW * 0.5,
    mapH * 0.5,
    Math.min(mapW, mapH) * 0.42,
    mapW * 0.5,
    mapH * 0.5,
    Math.max(mapW, mapH) * 0.74
  );
  edgeGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  edgeGrad.addColorStop(1, 'rgba(2, 4, 10, 0.5)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, mapW, mapH);

  ctx.strokeStyle = palette.pathBorder;
  ctx.lineWidth = 2.6;
  ctx.strokeRect(1.5, 1.5, mapW - 3, mapH - 3);
}

/**
 * Renders animated tactical path conduits, gliding energy motes, conductive water ripples,
 * counter-rotating Warp Breach Spawn Portal ("CỔNG"), and Fusion Core Reactor ("LÕI").
 */
export function drawPrismTdDynamicPathAndLandmarks(
  ctx: CanvasRenderingContext2D,
  map: TdMapDef,
  palette: BiomePalette,
  visualTime: number,
  coreHpRatio: number,
  coreShield: number,
  speedMult: number
): void {
  // 1. Dual-Layer Animated Road Energy Conduit
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Soft under-glow beam
  ctx.strokeStyle = palette.trackGlow;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 12;
  ctx.beginPath();
  map.path.forEach((wp, i) => {
    const pt = gridToWorldCenter(wp.col, wp.row);
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  });
  ctx.stroke();

  // Flowing segmented directional pulse + bright inner wire
  ctx.globalAlpha = 0.88;
  ctx.strokeStyle = palette.trackGlow;
  ctx.lineWidth = 3.2;
  ctx.setLineDash([12, 10]);
  ctx.lineDashOffset = -visualTime * 44;
  ctx.stroke();

  ctx.globalAlpha = 0.42;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1;
  ctx.setLineDash([6, 16]);
  ctx.lineDashOffset = -visualTime * 44;
  ctx.stroke();
  ctx.restore();

  // Flowing energy motes with glowing comet tails drifting from spawn to core
  const segCount = Math.max(1, map.path.length - 1);
  const moteCount = Math.min(9, Math.max(3, Math.floor(segCount / 3)));
  ctx.save();
  for (let m = 0; m < moteCount; m++) {
    const progress = ((visualTime * 0.16 + m / moteCount) % 1) * segCount;
    const idx = Math.min(segCount - 1, Math.floor(progress));
    const localT = progress - idx;
    const a = gridToWorldCenter(map.path[idx].col, map.path[idx].row);
    const b = gridToWorldCenter(map.path[idx + 1].col, map.path[idx + 1].row);
    const mx = a.x + (b.x - a.x) * localT;
    const my = a.y + (b.y - a.y) * localT;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / len;
    const uy = dy / len;

    ctx.strokeStyle = palette.accent;
    ctx.globalAlpha = 0.36;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(mx - ux * 11, my - uy * 11);
    ctx.lineTo(mx, my);
    ctx.stroke();

    ctx.fillStyle = palette.accent;
    ctx.globalAlpha = 0.56;
    ctx.beginPath();
    ctx.arc(mx, my, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.arc(mx, my, 1.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 2. Dynamic Conductive + Checkpoint Cleanse Node Ripples
  ctx.save();
  for (const wz of map.wetZones) {
    const wPt = gridToWorldCenter(wz.col, wz.row);
    const ripple = (((visualTime * 0.68 + (wz.col + wz.row) * 0.23) % 1) + 1) % 1;
    ctx.strokeStyle = '#67E8F9';
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = Math.max(0, (1 - ripple) * 0.58);
    ctx.beginPath();
    ctx.arc(wPt.x, wPt.y, Math.max(2, 5 + ripple * (TILE_SIZE * 0.36)), 0, Math.PI * 2);
    ctx.stroke();

    // Subtle rotating Checkpoint Cleanse dashed ring
    ctx.save();
    ctx.translate(wPt.x, wPt.y);
    ctx.rotate(visualTime * 1.15);
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.52)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 6]);
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.arc(0, 0, TILE_SIZE * 0.34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    const spAngle = visualTime * 2.2 + wz.col;
    ctx.fillStyle = '#E0F2FE';
    ctx.globalAlpha = 0.52 + Math.sin(visualTime * 4 + wz.row) * 0.25;
    ctx.beginPath();
    ctx.arc(wPt.x + Math.cos(spAngle) * 10.5, wPt.y + Math.sin(spAngle) * 10.5, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 3. Warp Breach Spawn Portal ("CỔNG")
  const spawnPt = gridToWorldCenter(map.path[0].col, map.path[0].row);
  const nextSpawnPt = gridToWorldCenter(map.path[1].col, map.path[1].row);
  const spawnDir = Math.atan2(nextSpawnPt.y - spawnPt.y, nextSpawnPt.x - spawnPt.x);

  ctx.save();
  ctx.translate(spawnPt.x, spawnPt.y);

  // Abyssal portal bloom (cached stamp)
  drawCachedRadialGlow(ctx, 0, 0, 27, WARP_PORTAL_GLOW_STOPS);

  // Outer rotating segmented iris + hazard teeth
  ctx.save();
  ctx.rotate(visualTime * 2.2);
  ctx.strokeStyle = '#FB7185';
  ctx.lineWidth = 2.8;
  ctx.setLineDash([9, 5]);
  ctx.beginPath();
  ctx.arc(0, 0, 22.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#FDA4AF';
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 22.5, Math.sin(a) * 22.5, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Inner counter-rotating octagon frame
  ctx.save();
  ctx.rotate(-visualTime * 1.6);
  ctx.strokeStyle = '#FDA4AF';
  ctx.lineWidth = 1.7;
  drawPolygon(ctx, 0, 0, 8, 16.5, 0);
  ctx.stroke();
  ctx.restore();

  // Directional exit breach arrow
  ctx.save();
  ctx.rotate(spawnDir);
  ctx.fillStyle = '#FFE4E6';
  ctx.strokeStyle = '#F43F5E';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(27, 0);
  ctx.lineTo(19, -5);
  ctx.lineTo(21, 0);
  ctx.lineTo(19, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Crisp framed callsign plate
  ctx.fillStyle = 'rgba(15, 6, 16, 0.9)';
  ctx.strokeStyle = 'rgba(251, 113, 133, 0.72)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-16.5, -7, 33, 14, 3.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFE4E6';
  ctx.font = 'bold 8.5px "JetBrains Mono", "Plus Jakarta Sans", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CỔNG', 0, 0.5);
  ctx.restore();

  // 4. Armored Fusion Fortress Core ("LÕI")
  const corePt = gridToWorldCenter(
    map.path[map.path.length - 1].col,
    map.path[map.path.length - 1].row
  );
  const corePulse = speedMult > 1 ? 1 : 1 + Math.sin(visualTime * 4.2) * 0.05;
  const safeHpRatio = Math.max(0, Math.min(1, coreHpRatio));
  const coreMainColor =
    safeHpRatio > 0.6 ? '#10B981' : safeHpRatio > 0.3 ? '#F59E0B' : '#EF4444';
  const coreBrightColor =
    safeHpRatio > 0.6 ? '#A7F3D0' : safeHpRatio > 0.3 ? '#FDE68A' : '#FECACA';

  ctx.save();
  ctx.translate(corePt.x, corePt.y);

  // Reactor plasma ambient glow (cached stamp)
  ctx.globalAlpha = 0.56;
  drawCachedRadialGlow(ctx, 0, 0, 28 * corePulse, [
    [0, coreBrightColor],
    [0.45, coreMainColor],
    [1, 'rgba(16, 185, 129, 0)'],
  ]);
  ctx.globalAlpha = 1;

  // Armored hexagonal containment turbine
  ctx.save();
  ctx.rotate(-visualTime * 1.35);
  ctx.fillStyle = 'rgba(6, 20, 24, 0.94)';
  ctx.strokeStyle = coreMainColor;
  ctx.lineWidth = 2.8;
  drawPolygon(ctx, 0, 0, 6, 22.5 * corePulse, 0);
  ctx.fill();
  ctx.stroke();

  // Inner metallic facet edge
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1;
  drawPolygon(ctx, 0, 0, 6, 19 * corePulse, 0);
  ctx.stroke();

  // 6 outward stabilizer fins
  ctx.fillStyle = coreBrightColor;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 22 * corePulse, Math.sin(a) * 22 * corePulse, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Inner spinning containment ring
  ctx.save();
  ctx.rotate(visualTime * 2.4);
  ctx.strokeStyle = coreBrightColor;
  ctx.lineWidth = 1.7;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, 14.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Crisp framed Callsign plate
  ctx.fillStyle = 'rgba(4, 18, 16, 0.92)';
  ctx.strokeStyle = coreMainColor;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-14, -7, 28, 14, 3.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = coreBrightColor;
  ctx.font = 'bold 9px "JetBrains Mono", "Plus Jakarta Sans", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LÕI', 0, 0.5);
  ctx.restore();

  // Aegis Core Shield Hexagonal Energy Dome
  if (coreShield > 0) {
    ctx.save();
    ctx.translate(corePt.x, corePt.y);
    ctx.rotate(visualTime * 1.1);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.94)';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
    ctx.lineWidth = 2.4;
    drawPolygon(ctx, 0, 0, 6, 28.5 * corePulse, 0);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.7)';
    ctx.lineWidth = 1.1;
    drawPolygon(ctx, 0, 0, 6, 31 * corePulse, Math.PI / 6);
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Renders the rich animated Citadel Diorama backdrop for the Title Screen showcase canvas.
 */
export function drawPrismTdTitleShowcaseBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number
): void {
  // Deep Citadel radial slate backdrop
  const bg = ctx.createRadialGradient(w * 0.48, h * 0.45, 24, w * 0.5, h * 0.5, w * 0.75);
  bg.addColorStop(0, '#10203D');
  bg.addColorStop(0.62, '#070D1D');
  bg.addColorStop(1, '#03050B');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle radar rings & blueprint grid lines
  ctx.save();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
  ctx.lineWidth = 1;
  for (let gx = 28; gx < w; gx += 44) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
    ctx.stroke();
  }
  for (let gy = 28; gy < h; gy += 44) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
  ctx.beginPath();
  ctx.arc(w * 0.55, h * 0.48, 94, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Seamless 3D armored trench road (matching Boss & Escort waypoints: (30,86) -> (350,86) -> (350,212))
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#050A14';
  ctx.lineWidth = 46;
  ctx.beginPath();
  ctx.moveTo(30, 86);
  ctx.lineTo(350, 86);
  ctx.lineTo(350, 212);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
  ctx.lineWidth = 39;
  ctx.stroke();

  ctx.strokeStyle = '#0F1A34';
  ctx.lineWidth = 33;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(244, 63, 94, 0.58)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -t * 40;
  ctx.stroke();
  ctx.restore();

  // Conductive Wet Energy Basin along Boss path
  const poolX = 210;
  const poolY = 86;
  const poolGrad = ctx.createRadialGradient(poolX, poolY, 4, poolX, poolY, 34);
  poolGrad.addColorStop(0, 'rgba(186, 230, 253, 0.62)');
  poolGrad.addColorStop(0.55, 'rgba(14, 165, 233, 0.34)');
  poolGrad.addColorStop(1, 'rgba(6, 182, 212, 0)');
  ctx.fillStyle = poolGrad;
  ctx.beginPath();
  ctx.arc(poolX, poolY, 34, 0, Math.PI * 2);
  ctx.fill();
  const ripple = (t * 0.75) % 1;
  ctx.strokeStyle = `rgba(103, 232, 249, ${(1 - ripple) * 0.62})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(poolX, poolY, 10 + ripple * 22, 0, Math.PI * 2);
  ctx.stroke();

  // Beveled Turret Foundation Pads under the 3 showcase Lv7 turrets (x=88, 185, 268; y=186)
  for (const px of [88, 185, 268]) {
    const py = 186;
    const padG = ctx.createLinearGradient(px - 27, py - 27, px + 27, py + 27);
    padG.addColorStop(0, 'rgba(56, 189, 248, 0.18)');
    padG.addColorStop(1, 'rgba(4, 8, 18, 0.92)');
    ctx.fillStyle = padG;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.36)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(px - 27, py - 27, 54, 54, 8);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    drawPolygon(ctx, px, py, 8, 18, Math.PI / 8);
    ctx.stroke();
  }

  // Mini Spawn Portal at (30, 86) & Mini Fusion Core at (350, 212)
  ctx.save();
  ctx.translate(30, 86);
  ctx.rotate(t * 2.1);
  ctx.strokeStyle = '#FB7185';
  ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(350, 212);
  ctx.rotate(-t * 1.5);
  ctx.strokeStyle = '#10B981';
  ctx.fillStyle = 'rgba(16, 185, 129, 0.32)';
  ctx.lineWidth = 2.2;
  drawPolygon(ctx, 0, 0, 6, 17, 0);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Subtle ambient energy motes drifting across showcase
  ctx.save();
  for (let i = 0; i < 7; i++) {
    const mx = ((i * 73 + t * (18 + (i % 3) * 7)) % (w + 20)) - 10;
    const my = 22 + ((i * 41 + Math.sin(t * 1.3 + i) * 14) % (h - 44));
    ctx.fillStyle = i % 2 === 0 ? '#67E8F9' : '#FDE047';
    ctx.globalAlpha = 0.22 + Math.sin(t * 3 + i) * 0.14;
    ctx.beginPath();
    ctx.arc(mx, my, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
