import type {
  Actor,
  Bulldog,
  KitchenDef,
  MouseHole,
  MouseTrap,
  PowerUpItem,
  Rect,
  SimState,
} from './types';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  shape: 'circle' | 'star' | 'crumb';
}

interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
}

const INK = '#2A211B';
const PARTICLE_POOL_SIZE = 140;
const TEXT_POOL_SIZE = 24;

const HOLE_PAIR_COLORS = ['#E25D3A', '#3B82A6'];

export class CartoonRenderer {
  private particles: Particle[];
  private particleCursor = 0;
  private texts: FloatingText[];
  private textCursor = 0;
  private clouds: { active: boolean; x: number; y: number; life: number; maxLife: number; label: string }[] = [];

  constructor() {
    this.particles = Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 1,
      size: 4,
      color: '#F5B727',
      shape: 'circle',
    }));
    this.texts = Array.from({ length: TEXT_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: -40,
      life: 0,
      maxLife: 1,
      text: '',
      color: '#FFFFFF',
    }));
  }

  public clearEffects(): void {
    for (const p of this.particles) p.active = false;
    for (const t of this.texts) t.active = false;
    this.clouds.length = 0;
  }

  public spawnFightCloud(x: number, y: number, label = 'POW!'): void {
    this.clouds.push({ active: true, x, y, life: 0.65, maxLife: 0.65, label });
    if (this.clouds.length > 6) this.clouds.shift();
  }

  public spawnBurst(
    x: number,
    y: number,
    count: number,
    color: string,
    shape: Particle['shape'] = 'circle',
    speed = 130,
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const mag = speed * (0.45 + Math.random() * 0.75);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * mag;
      p.vy = Math.sin(angle) * mag;
      p.life = 0.35 + Math.random() * 0.3;
      p.maxLife = p.life;
      p.size = shape === 'star' ? 6 + Math.random() * 4 : 4 + Math.random() * 4;
      p.color = color;
      p.shape = shape;
    }
  }

  public spawnPopup(x: number, y: number, text: string, color = '#FFE066'): void {
    const t = this.texts[this.textCursor];
    this.textCursor = (this.textCursor + 1) % TEXT_POOL_SIZE;
    t.active = true;
    t.x = x;
    t.y = y - 16;
    t.vy = -52;
    t.life = 0.9;
    t.maxLife = 0.9;
    t.text = text;
    t.color = color;
  }

  public stepEffects(dt: number): void {
    const drag = Math.exp(-3.5 * dt);
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= drag;
      p.vy *= drag;
    }
    for (const t of this.texts) {
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= Math.exp(-2.0 * dt);
    }
    for (const cl of this.clouds) {
      cl.life -= dt;
      if (cl.life <= 0) cl.active = false;
    }
    this.clouds = this.clouds.filter((cl) => cl.active);
  }

  public render(
    ctx: CanvasRenderingContext2D,
    viewportW: number,
    viewportH: number,
    sim: SimState,
    touchHint?: { x: number; y: number } | null,
  ): void {
    const k = sim.kitchen;
    ctx.save();

    // Warm outer kitchen table/border backdrop
    ctx.fillStyle = '#E1CFA8';
    ctx.fillRect(0, 0, viewportW, viewportH);

    // Subtle background wallpaper stripes outside arena
    ctx.fillStyle = 'rgba(107, 68, 35, 0.06)';
    const stripe = 36;
    for (let x = 0; x < viewportW; x += stripe * 2) {
      ctx.fillRect(x, 0, stripe, viewportH);
    }

    // Fit arena cleanly with maximized board size on mobile/compact Free4Talk iframes
    const isCompact = viewportW < 640 || viewportH < 520;
    const padX = isCompact
      ? Math.max(4, Math.min(10, viewportW * 0.012))
      : Math.max(10, Math.min(28, viewportW * 0.025));
    const padTop = isCompact
      ? Math.max(40, viewportH * 0.095)
      : Math.max(66, viewportH * 0.092);
    const padBottom =
      sim.phase === 'title' || sim.phase === 'lobby'
        ? isCompact
          ? 24
          : 50
        : isCompact
          ? Math.max(42, viewportH * 0.095)
          : Math.max(62, viewportH * 0.088);
    const availW = Math.max(120, viewportW - padX * 2);
    const availH = Math.max(120, viewportH - padTop - padBottom);
    const scale = Math.min(availW / k.width, availH / k.height);
    const drawW = k.width * scale;
    const drawH = k.height * scale;
    const offsetX = (viewportW - drawW) * 0.5;
    const offsetY = padTop + (availH - drawH) * 0.5;

    // Decaying trauma^2 camera shake
    const shakeMag = sim.shakeTrauma * sim.shakeTrauma * 10;
    const sx = shakeMag > 0.1 ? (Math.random() - 0.5) * 2 * shakeMag : 0;
    const sy = shakeMag > 0.1 ? (Math.random() - 0.5) * 2 * shakeMag : 0;

    ctx.translate(offsetX + sx, offsetY + sy);
    ctx.scale(scale, scale);

    // Soft outer drop shadow under the entire kitchen room
    ctx.fillStyle = 'rgba(42, 33, 27, 0.24)';
    this.roundRect(ctx, 8, 12, k.width, k.height, 26);
    ctx.fill();

    // 1. Checkered Kitchen Floor
    this.drawFloor(ctx, k);

    // 2. Non-solid floor rugs
    for (const obs of k.obstacles) {
      if (!obs.solid) this.drawProp(ctx, obs);
    }

    // 3. Diagonal morning sunbeams across floor for warmth & depth
    this.drawSunbeams(ctx, k);

    // 4. Kitchen wooden perimeter walls
    this.drawWalls(ctx, k);

    // 5. Paired Mouse Holes
    this.drawMouseHoles(ctx, k.holes, sim.elapsed);

    // 6. Cheeses
    for (const ch of sim.cheeses) {
      if (!ch.collected) this.drawCheese(ctx, ch.x, ch.y, ch.golden, ch.bobPhase);
    }

    // 7. Power-Ups & Banana Traps
    for (const pu of sim.powerUps) {
      if (pu.active) this.drawPowerUp(ctx, pu, sim.elapsed);
    }

    // 7b. Classic wooden snap mousetraps
    for (const tr of sim.traps) {
      if (tr.armed) this.drawTrap(ctx, tr);
    }

    // 8. Solid furniture props
    for (const obs of k.obstacles) {
      if (obs.solid) this.drawProp(ctx, obs);
    }

    // 8b. Spike the Bulldog's nap zone & body
    this.drawSpike(ctx, sim.spike, sim.elapsed);

    // 9. Cat pounce telegraph sight arrow
    if (sim.cat.aiState === 'telegraph') {
      this.drawTelegraphArrow(ctx, sim.cat, sim.elapsed);
    }

    // 10. Characters (draw back-to-front by Y for natural cartoon overlap)
    if (sim.mouse.y < sim.cat.y) {
      this.drawMouse(ctx, sim.mouse, sim.elapsed);
      this.drawCat(ctx, sim.cat, sim.mouse, sim.elapsed);
    } else {
      this.drawCat(ctx, sim.cat, sim.mouse, sim.elapsed);
      this.drawMouse(ctx, sim.mouse, sim.elapsed);
    }

    // 10b. Swirling comic fight dust clouds
    this.drawFightClouds(ctx, sim.elapsed);

    // 11. Pooled Particles
    this.drawParticles(ctx);

    // 12. Comic Popups
    this.drawPopups(ctx);

    // 13. Subtle arena frame border (glows gold during Final 15s Fever Time!)
    if (sim.feverActive && sim.phase === 'playing') {
      const pulse = 0.55 + Math.sin(sim.elapsed * 10) * 0.3;
      ctx.lineWidth = 10;
      ctx.strokeStyle = `rgba(255, 214, 70, ${pulse.toFixed(2)})`;
      this.roundRect(ctx, 2, 2, k.width - 4, k.height - 4, 22);
      ctx.stroke();
    }
    ctx.lineWidth = 6;
    ctx.strokeStyle = INK;
    this.roundRect(ctx, 0, 0, k.width, k.height, 24);
    ctx.stroke();

    ctx.restore();

    // 14. Tactile touch-drag target ring in viewport space (mobile touch feedback)
    if (touchHint && sim.phase === 'playing') {
      const pulse = 1 + Math.sin(sim.elapsed * 12) * 0.08;
      ctx.save();
      ctx.beginPath();
      ctx.arc(touchHint.x, touchHint.y, 22 * pulse, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(245, 183, 39, 0.22)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(250, 243, 224, 0.9)';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(touchHint.x, touchHint.y, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#F5B727';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawFloor(ctx: CanvasRenderingContext2D, k: KitchenDef): void {
    ctx.save();
    this.roundRect(ctx, 0, 0, k.width, k.height, 24);
    ctx.clip();

    const tile = 60;
    for (let y = 0; y < k.height; y += tile) {
      for (let x = 0; x < k.width; x += tile) {
        const isA = ((x / tile + y / tile) | 0) % 2 === 0;
        ctx.fillStyle = isA ? k.tileA : k.tileB;
        ctx.fillRect(x, y, tile, tile);
        // Subtle glossy tile sheen
        ctx.fillStyle = isA ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.08)';
        ctx.fillRect(x + 2, y + 2, tile - 4, 4);
      }
    }

    // Faint grout lines
    ctx.strokeStyle = 'rgba(107, 68, 35, 0.09)';
    ctx.lineWidth = 1.5;
    for (let x = 0; x <= k.width; x += tile) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, k.height);
      ctx.stroke();
    }
    for (let y = 0; y <= k.height; y += tile) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(k.width, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawSunbeams(ctx: CanvasRenderingContext2D, k: KitchenDef): void {
    ctx.save();
    this.roundRect(ctx, k.wallThickness, k.wallThickness, k.width - k.wallThickness * 2, k.height - k.wallThickness * 2, 10);
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 248, 214, 0.24)';
    ctx.beginPath();
    ctx.moveTo(140, 0);
    ctx.lineTo(340, 0);
    ctx.lineTo(620, k.height);
    ctx.lineTo(420, k.height);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(520, 0);
    ctx.lineTo(640, 0);
    ctx.lineTo(900, k.height);
    ctx.lineTo(780, k.height);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawWalls(ctx: CanvasRenderingContext2D, k: KitchenDef): void {
    const wt = k.wallThickness;
    ctx.save();
    ctx.fillStyle = k.wallColor;
    // Top, Bottom, Left, Right walls
    ctx.fillRect(0, 0, k.width, wt);
    ctx.fillRect(0, k.height - wt, k.width, wt);
    ctx.fillRect(0, 0, wt, k.height);
    ctx.fillRect(k.width - wt, 0, wt, k.height);

    // Warm baseboard highlight stripe
    ctx.strokeStyle = 'rgba(255, 224, 178, 0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(wt - 4, wt - 4, k.width - (wt - 4) * 2, k.height - (wt - 4) * 2);

    // Inner ink edge
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.strokeRect(wt, wt, k.width - wt * 2, k.height - wt * 2);
    ctx.restore();
  }

  private drawMouseHoles(ctx: CanvasRenderingContext2D, holes: MouseHole[], elapsed: number): void {
    const seenPairs = new Map<string, string>();
    let colorIdx = 0;
    for (const h of holes) {
      if (!seenPairs.has(h.id)) {
        const col = HOLE_PAIR_COLORS[colorIdx % HOLE_PAIR_COLORS.length];
        seenPairs.set(h.id, col);
        seenPairs.set(h.pairId, col);
        colorIdx++;
      }
    }

    for (const h of holes) {
      const col = seenPairs.get(h.id) || '#E25D3A';
      const pulse = 1 + Math.sin(elapsed * 4 + h.x * 0.02) * 0.08;
      ctx.save();
      ctx.translate(h.x, h.y);

      // Colored pairing ring on floor so players see which holes connect!
      ctx.beginPath();
      ctx.arc(0, 0, h.r + 7 * pulse, 0, Math.PI * 2);
      ctx.fillStyle = `${col}30`;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 6]);
      ctx.strokeStyle = col;
      ctx.stroke();
      ctx.setLineDash([]);

      // Warm wooden arch rim
      ctx.fillStyle = '#9B6B3B';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, h.r + 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Dark cozy tunnel interior
      ctx.fillStyle = '#1E1612';
      ctx.beginPath();
      ctx.arc(0, 1, h.r - 5, 0, Math.PI * 2);
      ctx.fill();

      // Tiny glowing mouse eyes peeking inside occasionally
      if (Math.sin(elapsed * 1.4 + h.y) > 0.78) {
        ctx.fillStyle = '#FFE066';
        ctx.beginPath();
        ctx.arc(-5, 0, 2.2, 0, Math.PI * 2);
        ctx.arc(5, 0, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawProp(ctx: CanvasRenderingContext2D, r: Rect): void {
    ctx.save();
    if (r.kind === 'rug') {
      ctx.fillStyle = '#C95B48';
      ctx.strokeStyle = '#9E3E2E';
      ctx.lineWidth = 5;
      this.roundRect(ctx, r.x, r.y, r.w, r.h, 24);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#F5DEB3';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 8]);
      this.roundRect(ctx, r.x + 14, r.y + 14, r.w - 28, r.h - 28, 16);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      return;
    }

    // Drop shadow for solid props
    ctx.fillStyle = 'rgba(42, 33, 27, 0.22)';
    this.roundRect(ctx, r.x + 6, r.y + 9, r.w, r.h, 14);
    ctx.fill();

    ctx.lineWidth = 4;
    ctx.strokeStyle = INK;

    if (r.kind === 'island' || r.kind === 'table') {
      // Butcher-block warm wood surface
      ctx.fillStyle = r.kind === 'island' ? '#D6A168' : '#C88E55';
      this.roundRect(ctx, r.x, r.y, r.w, r.h, 14);
      ctx.fill();
      ctx.stroke();

      // Wood grain planks
      ctx.strokeStyle = 'rgba(107, 68, 35, 0.28)';
      ctx.lineWidth = 2;
      const step = 22;
      if (r.w > r.h) {
        for (let y = r.y + step; y < r.y + r.h - 6; y += step) {
          ctx.beginPath();
          ctx.moveTo(r.x + 8, y);
          ctx.lineTo(r.x + r.w - 8, y);
          ctx.stroke();
        }
      } else {
        for (let x = r.x + step; x < r.x + r.w - 6; x += step) {
          ctx.beginPath();
          ctx.moveTo(x, r.y + 8);
          ctx.lineTo(x, r.y + r.h - 8);
          ctx.stroke();
        }
      }

      // Cozy plate / napkin detail
      ctx.fillStyle = '#FAF6EB';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(r.x + r.w * 0.5, r.y + r.h * 0.5, Math.min(r.w, r.h) * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#5B7B99';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(r.x + r.w * 0.5, r.y + r.h * 0.5, Math.min(r.w, r.h) * 0.16, 0, Math.PI * 2);
      ctx.stroke();
    } else if (r.kind === 'milk') {
      // Classic cartoon milk carton
      ctx.fillStyle = '#FAF9F5';
      this.roundRect(ctx, r.x, r.y, r.w, r.h, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4B83B8';
      this.roundRect(ctx, r.x + 6, r.y + 6, r.w - 12, r.h * 0.42, 7);
      ctx.fill();
      ctx.fillStyle = '#FAF9F5';
      ctx.font = '700 13px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('MILK', r.x + r.w * 0.5, r.y + r.h * 0.34);
      ctx.fillStyle = '#E63946';
      ctx.beginPath();
      ctx.arc(r.x + r.w * 0.5, r.y + r.h * 0.72, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (r.kind === 'butter') {
      ctx.fillStyle = '#EBF3FA';
      this.roundRect(ctx, r.x, r.y, r.w, r.h, 16);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FBE37B';
      this.roundRect(ctx, r.x + 18, r.y + 16, r.w - 36, r.h - 32, 6);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillRect(r.x + 24, r.y + 21, r.w - 48, 6);
    } else if (r.kind === 'bread') {
      ctx.fillStyle = '#C99660';
      this.roundRect(ctx, r.x, r.y, r.w, r.h, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#D98E38';
      this.roundRect(ctx, r.x + 12, r.y + 11, r.w - 24, r.h - 22, 16);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.stroke();
      // Bread score slashes
      ctx.strokeStyle = '#9C5C1D';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const sx = r.x + 28 + i * 24;
        ctx.beginPath();
        ctx.moveTo(sx, r.y + 22);
        ctx.lineTo(sx + 10, r.y + r.h - 22);
        ctx.stroke();
      }
    } else if (r.kind === 'cookiejar') {
      ctx.fillStyle = '#6B9982';
      this.roundRect(ctx, r.x, r.y, r.w, r.h, 24);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EBDDC1';
      ctx.beginPath();
      ctx.arc(r.x + r.w * 0.5, r.y + r.h * 0.5, Math.min(r.w, r.h) * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#8F592C';
      ctx.beginPath();
      ctx.arc(r.x + r.w * 0.5, r.y + r.h * 0.5, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (r.kind === 'crate') {
      ctx.fillStyle = '#B87A45';
      this.roundRect(ctx, r.x, r.y, r.w, r.h, 10);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#825128';
      ctx.lineWidth = 3;
      ctx.strokeRect(r.x + 12, r.y + 12, r.w - 24, r.h - 24);
      ctx.beginPath();
      ctx.moveTo(r.x + 12, r.y + 12);
      ctx.lineTo(r.x + r.w - 12, r.y + r.h - 12);
      ctx.stroke();
    } else if (r.kind === 'plant') {
      ctx.fillStyle = '#C96F4B';
      ctx.beginPath();
      ctx.arc(r.x + r.w * 0.5, r.y + r.h * 0.5, Math.min(r.w, r.h) * 0.44, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#538E4C';
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6;
        const lx = r.x + r.w * 0.5 + Math.cos(a) * 16;
        const ly = r.y + r.h * 0.5 + Math.sin(a) * 16;
        ctx.beginPath();
        ctx.ellipse(lx, ly, 14, 9, a, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      ctx.fillStyle = '#73B363';
      ctx.beginPath();
      ctx.arc(r.x + r.w * 0.5, r.y + r.h * 0.5, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawCheese(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    golden: boolean,
    bobPhase: number,
  ): void {
    const bob = Math.sin(bobPhase) * 3.5;
    const scale = golden ? 1.24 : 1;
    ctx.save();
    ctx.translate(x, y);

    // Ground shadow
    ctx.fillStyle = 'rgba(42, 33, 27, 0.2)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 16 * scale, 6 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, bob);
    ctx.scale(scale, scale);

    if (golden) {
      ctx.fillStyle = 'rgba(255, 224, 90, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, 22 + Math.sin(bobPhase * 2) * 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cheese side face
    ctx.fillStyle = golden ? '#F09D16' : '#E3971C';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(16, 0);
    ctx.lineTo(16, 10);
    ctx.lineTo(-16, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cheese top wedge
    ctx.fillStyle = golden ? '#FFD84D' : '#F5BE32';
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(16, 0);
    ctx.lineTo(6, -13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cartoon Swiss holes
    ctx.fillStyle = golden ? '#C97B0C' : '#C4770E';
    ctx.beginPath();
    ctx.arc(-6, 5, 3.2, 0, Math.PI * 2);
    ctx.arc(7, 6, 2.5, 0, Math.PI * 2);
    ctx.arc(2, -4, 2.6, 0, Math.PI * 2);
    ctx.fill();

    // Golden sparkle cross
    if (golden) {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-9, -6, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawPowerUp(ctx: CanvasRenderingContext2D, pu: PowerUpItem, elapsed: number): void {
    const bob = pu.placedByPlayer ? 0 : Math.sin(pu.bobPhase) * 3;
    ctx.save();
    ctx.translate(pu.x, pu.y);

    // Shadow
    ctx.fillStyle = 'rgba(42, 33, 27, 0.2)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, bob);
    if (pu.kind === 'chili') {
      // Glowing red speed halo
      ctx.fillStyle = 'rgba(226, 62, 40, 0.18)';
      ctx.beginPath();
      ctx.arc(0, 0, 22 + Math.sin(elapsed * 6) * 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Chili pepper body
      ctx.rotate(-0.35);
      ctx.fillStyle = '#E23E28';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-12, -3);
      ctx.quadraticCurveTo(0, -10, 14, -1);
      ctx.quadraticCurveTo(6, 12, -13, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Highlight
      ctx.strokeStyle = '#FF9C8A';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-6, -2);
      ctx.quadraticCurveTo(2, -4, 8, -1);
      ctx.stroke();

      // Green stem
      ctx.strokeStyle = '#3E8A44';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-12, 1);
      ctx.quadraticCurveTo(-18, -5, -14, -10);
      ctx.stroke();
    } else if (pu.kind === 'pan') {
      // Glowing slapstick Frying Pan pickup!
      ctx.fillStyle = 'rgba(255, 216, 77, 0.34)';
      ctx.beginPath();
      ctx.arc(0, 0, 23 + Math.sin(elapsed * 7) * 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(-0.45 + Math.sin(elapsed * 4) * 0.14);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      // Handle
      ctx.fillStyle = '#B84A39';
      this.roundRect(ctx, 8, -4.5, 16, 9, 4);
      ctx.fill();
      ctx.stroke();
      // Skillet body
      ctx.fillStyle = '#3F4754';
      ctx.beginPath();
      ctx.arc(-4, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Inner matte iron ring + shiny glint
      ctx.fillStyle = '#566070';
      ctx.beginPath();
      ctx.arc(-4, 0, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(-5, -2, 6, Math.PI * 1.1, Math.PI * 1.7);
      ctx.stroke();
    } else {
      // Banana peel slip trap!
      if (pu.placedByPlayer) {
        ctx.strokeStyle = 'rgba(245, 183, 39, 0.7)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(0, 2, 22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.fillStyle = '#F7CE36';
      // Left petal
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.quadraticCurveTo(-15, -4, -16, 10);
      ctx.quadraticCurveTo(-8, 12, -2, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Right petal
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.quadraticCurveTo(15, -4, 16, 10);
      ctx.quadraticCurveTo(8, 12, 2, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Center petal
      ctx.beginPath();
      ctx.moveTo(-4, -6);
      ctx.quadraticCurveTo(0, 14, 4, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Brown stem tip
      ctx.fillStyle = '#6B4423';
      ctx.beginPath();
      ctx.arc(0, -9, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawTelegraphArrow(ctx: CanvasRenderingContext2D, cat: Actor, elapsed: number): void {
    const angle = Math.atan2(cat.telegraphDirY, cat.telegraphDirX);
    const pulse = 0.65 + Math.sin(elapsed * 28) * 0.35;
    ctx.save();
    ctx.translate(cat.x, cat.y);
    ctx.rotate(angle);
    ctx.strokeStyle = `rgba(226, 62, 40, ${pulse})`;
    ctx.fillStyle = `rgba(226, 62, 40, ${pulse * 0.32})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(26, -11);
    ctx.lineTo(122, -11);
    ctx.lineTo(122, -20);
    ctx.lineTo(152, 0);
    ctx.lineTo(122, 20);
    ctx.lineTo(122, 11);
    ctx.lineTo(26, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawMouse(ctx: CanvasRenderingContext2D, m: Actor, elapsed: number): void {
    const angle = Math.atan2(m.facingY, m.facingX);
    const flipX = m.facingX < -0.15 ? -1 : 1;
    const bounce = Math.abs(Math.sin(m.gaitPhase * 1.4)) * 3.5;
    const blink = m.invulnTimer > 0 && Math.floor(elapsed * 14) % 2 === 0;

    ctx.save();
    ctx.translate(m.x, m.y);

    // Payback Frying Pan golden aura!
    if (m.paybackTimer > 0) {
      ctx.fillStyle = 'rgba(255, 216, 77, 0.28)';
      ctx.beginPath();
      ctx.arc(0, 0, m.r + 14 + Math.sin(elapsed * 12) * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFD84D';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, m.r + 12, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Chili boost aura ring
    if (m.boostTimer > 0) {
      ctx.strokeStyle = '#E23E28';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, m.r + 10, elapsed * 5, elapsed * 5 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Comic speed lines while dashing or chili-boosted
    if (m.dashTimer > 0 || m.boostTimer > 0) {
      ctx.save();
      ctx.rotate(angle);
      ctx.strokeStyle = m.boostTimer > 0 ? '#E23E28' : '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      for (const oy of [-10, 0, 10]) {
        ctx.beginPath();
        ctx.moveTo(-22, oy);
        ctx.lineTo(-36 - (oy === 0 ? 8 : 0), oy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Ground shadow
    ctx.fillStyle = 'rgba(42, 33, 27, 0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 13, 16, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    if (blink) ctx.globalAlpha = 0.52;

    ctx.translate(0, -bounce);
    ctx.scale(m.scaleX, m.scaleY);

    // Whipping curling tail
    const tailWag = Math.sin(elapsed * 10 + m.gaitPhase) * 6;
    ctx.save();
    ctx.rotate(angle);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.quadraticCurveTo(-28, tailWag, -34, -tailWag * 0.6);
    ctx.stroke();
    ctx.strokeStyle = '#E8A59E';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.quadraticCurveTo(-28, tailWag, -34, -tailWag * 0.6);
    ctx.stroke();
    ctx.restore();

    ctx.scale(flipX, 1);

    const bodyFill = m.hitFlashTimer > 0 ? '#FFFFFF' : '#A86832';
    const earInner = '#F2AFA9';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;

    // Back Ear
    ctx.fillStyle = bodyFill;
    ctx.beginPath();
    ctx.arc(-6, -15, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = earInner;
    ctx.beginPath();
    ctx.arc(-6, -15, 5.8, 0, Math.PI * 2);
    ctx.fill();

    // Front Ear
    ctx.fillStyle = bodyFill;
    ctx.beginPath();
    ctx.arc(8, -14, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = earInner;
    ctx.beginPath();
    ctx.arc(8, -14, 6, 0, Math.PI * 2);
    ctx.fill();

    // Plump mouse body/head
    ctx.fillStyle = bodyFill;
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cream belly cheek
    ctx.fillStyle = '#E8C39E';
    ctx.beginPath();
    ctx.ellipse(5, 4, 9, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(7, -3, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(8.5, -3, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(9.3, -4.2, 0.9, 0, Math.PI * 2);
    ctx.fill();

    // Whiskers
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(14, 3);
    ctx.lineTo(24, 1);
    ctx.moveTo(14, 6);
    ctx.lineTo(24, 7);
    ctx.stroke();

    // Cute red nose button
    ctx.fillStyle = '#E23E28';
    ctx.beginPath();
    ctx.arc(17, 3, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.stroke();

    // Orbiting mini Frying Pan while Jerry has Payback mode!
    if (m.paybackTimer > 0) {
      ctx.save();
      const swing = Math.sin(elapsed * 14) * 0.65 - 0.3;
      ctx.translate(14, -4);
      ctx.rotate(swing);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.fillStyle = '#B84A39';
      ctx.fillRect(4, -2.5, 10, 5);
      ctx.strokeRect(4, -2.5, 10, 5);
      ctx.fillStyle = '#3F4754';
      ctx.beginPath();
      ctx.arc(17, 0, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  private drawCat(ctx: CanvasRenderingContext2D, c: Actor, m: Actor, elapsed: number): void {
    const flipX = c.facingX < -0.15 ? -1 : 1;
    const bounce = c.aiState === 'dizzy' ? 0 : Math.abs(Math.sin(c.gaitPhase * 1.4)) * 3.5;
    const spin = c.aiState === 'dizzy' ? elapsed * 9 : 0;

    ctx.save();
    ctx.translate(c.x, c.y);

    // Ground shadow
    ctx.fillStyle = 'rgba(42, 33, 27, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 17, 22, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    if (c.boostTimer > 0) {
      ctx.strokeStyle = '#E23E28';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, c.r + 11, elapsed * 5, elapsed * 5 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.translate(0, -bounce);
    ctx.scale(c.scaleX, c.scaleY);
    if (spin !== 0) ctx.rotate(spin * 0.14);

    // Expressive striped tail
    const tailWag = Math.sin(elapsed * 7 + c.gaitPhase) * 9;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-flipX * 16, 4);
    ctx.quadraticCurveTo(-flipX * 34, -6 + tailWag, -flipX * 38, -20);
    ctx.stroke();
    ctx.strokeStyle = '#4F7396';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-flipX * 16, 4);
    ctx.quadraticCurveTo(-flipX * 34, -6 + tailWag, -flipX * 38, -20);
    ctx.stroke();

    ctx.scale(flipX, 1);
    const bodyFill = c.hitFlashTimer > 0 ? '#FFFFFF' : '#4F7396';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.lineJoin = 'round';

    // Pointy Cat Ears
    ctx.fillStyle = bodyFill;
    ctx.beginPath();
    ctx.moveTo(-16, -10);
    ctx.lineTo(-14, -30);
    ctx.lineTo(-1, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F2B5B0';
    ctx.beginPath();
    ctx.moveTo(-13, -15);
    ctx.lineTo(-12, -24);
    ctx.lineTo(-5, -18);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = bodyFill;
    ctx.beginPath();
    ctx.moveTo(2, -18);
    ctx.lineTo(14, -31);
    ctx.lineTo(17, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F2B5B0';
    ctx.beginPath();
    ctx.moveTo(6, -18);
    ctx.lineTo(12, -25);
    ctx.lineTo(13, -14);
    ctx.closePath();
    ctx.fill();

    // Big round cat head/body
    ctx.fillStyle = bodyFill;
    ctx.beginPath();
    ctx.ellipse(0, 0, 23, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cream muzzle patch
    ctx.fillStyle = '#F7F1E3';
    ctx.beginPath();
    ctx.ellipse(8, 7, 11, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes tracking the mouse (or swirls when dizzy!)
    if (c.aiState === 'dizzy') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      for (const ex of [-2, 11]) {
        ctx.beginPath();
        ctx.moveTo(ex - 4, -8);
        ctx.lineTo(ex + 4, -1);
        ctx.moveTo(ex + 4, -8);
        ctx.lineTo(ex - 4, -1);
        ctx.stroke();
      }
    } else if (c.aiState === 'yawn') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(-2, -4, 4, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(11, -4, 4, Math.PI, 0);
      ctx.stroke();
    } else {
      const lookX = Math.max(-1.6, Math.min(1.6, (m.x - c.x) * 0.01));
      const lookY = Math.max(-1.6, Math.min(1.6, (m.y - c.y) * 0.01));
      for (const ex of [-2, 11]) {
        ctx.fillStyle = '#FFE875';
        ctx.beginPath();
        ctx.ellipse(ex, -5, 5.2, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.ellipse(ex + lookX, -5 + lookY, 2.2, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Mischievous tilted eyebrows when telegraphing or lunging!
      if (c.aiState === 'telegraph' || c.aiState === 'lunge') {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-7, -14);
        ctx.lineTo(2, -10);
        ctx.moveTo(16, -14);
        ctx.lineTo(7, -10);
        ctx.stroke();
      }
    }

    // Little pink triangle nose
    ctx.fillStyle = '#E58086';
    ctx.beginPath();
    ctx.moveTo(7, 3);
    ctx.lineTo(13, 3);
    ctx.lineTo(10, 7);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.stroke();

    // Whiskers
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(14, 6);
    ctx.lineTo(27, 3);
    ctx.moveTo(14, 9);
    ctx.lineTo(27, 10);
    ctx.stroke();

    ctx.restore();

    // Floating dizzy stars above cat's head
    if (c.aiState === 'dizzy') {
      ctx.save();
      ctx.translate(c.x, c.y - 32);
      for (let i = 0; i < 3; i++) {
        const a = elapsed * 5 + (i * Math.PI * 2) / 3;
        const sx = Math.cos(a) * 24;
        const sy = Math.sin(a) * 7;
        this.drawStar(ctx, sx, sy, 6.5, '#FFE047');
      }
      ctx.restore();
    }

    // Sleepy "Zzz" during opening yawn grace period
    if (c.aiState === 'yawn') {
      ctx.save();
      ctx.font = '700 18px Fredoka, sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      const lift = (elapsed * 22) % 24;
      ctx.strokeText('Zzz', c.x + 14, c.y - 26 - lift * 0.6);
      ctx.fillText('Zzz', c.x + 14, c.y - 26 - lift * 0.6);
      ctx.restore();
    }

    // Comic "!" alert bubble during pounce telegraph!
    if (c.aiState === 'telegraph') {
      ctx.save();
      const pop = 1 + Math.sin(elapsed * 24) * 0.12;
      ctx.translate(c.x, c.y - 44);
      ctx.scale(pop, pop);
      ctx.font = '700 28px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 6;
      ctx.strokeText('!', 0, 0);
      ctx.fillStyle = '#FF523B';
      ctx.fillText('!', 0, 0);
      ctx.restore();
    }

    // Subtle "?" when Tom is patrolling/searching for Jerry
    if (c.aiState === 'patrol') {
      ctx.save();
      ctx.translate(c.x + 18, c.y - 34 + Math.sin(elapsed * 5) * 3);
      ctx.font = '700 20px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.5;
      ctx.strokeText('?', 0, 0);
      ctx.fillStyle = '#FFE066';
      ctx.fillText('?', 0, 0);
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      if (p.shape === 'star') {
        this.drawStar(ctx, 0, 0, p.size, p.color);
      } else {
        ctx.fillStyle = p.color;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (0.4 + alpha * 0.6), 0, Math.PI * 2);
        ctx.fill();
        if (p.shape === 'crumb') ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawPopups(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '700 22px Fredoka, sans-serif';
    for (const t of this.texts) {
      if (!t.active) continue;
      const alpha = Math.min(1, (t.life / t.maxLife) * 1.4);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;
      ctx.lineJoin = 'round';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();
  }

  private drawStar(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    color: string,
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? r : r * 0.45;
      const a = (Math.PI * i) / 5 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ): void {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  private drawTrap(ctx: CanvasRenderingContext2D, tr: MouseTrap): void {
    ctx.save();
    ctx.translate(tr.x, tr.y);
    // Drop shadow
    ctx.fillStyle = 'rgba(42, 33, 27, 0.22)';
    this.roundRect(ctx, -18, -9, 36, 22, 5);
    ctx.fill();

    // Wooden trap board
    ctx.fillStyle = '#C9955A';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    this.roundRect(ctx, -19, -12, 38, 22, 5);
    ctx.fill();
    ctx.stroke();

    // Metal spring bar
    ctx.strokeStyle = '#525B66';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-12, -8);
    ctx.lineTo(-12, 7);
    ctx.moveTo(0, -10);
    ctx.lineTo(0, 8);
    ctx.stroke();

    // Tiny cheese bait
    ctx.fillStyle = '#F5BE32';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(6, 4);
    ctx.lineTo(15, 4);
    ctx.lineTo(11, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawSpike(ctx: CanvasRenderingContext2D, sp: Bulldog, elapsed: number): void {
    ctx.save();
    // Subtle dotted danger ring around sleeping Spike so players know where to lure Tom!
    if (sp.state === 'sleep') {
      ctx.save();
      ctx.strokeStyle = 'rgba(184, 74, 57, 0.42)';
      ctx.fillStyle = 'rgba(184, 74, 57, 0.06)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 7]);
      ctx.beginPath();
      ctx.arc(sp.homeX, sp.homeY, 82, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    const flipX = sp.facingX < 0 ? -1 : 1;
    const bob =
      sp.state === 'chase'
        ? Math.abs(Math.sin(sp.gaitPhase)) * 5
        : Math.sin(elapsed * 2.4) * 1.4;
    ctx.translate(sp.x, sp.y);

    // Ground shadow
    ctx.fillStyle = 'rgba(42, 33, 27, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 18, 28, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, -bob);
    ctx.scale(flipX, 1);

    // Chunky bulldog body
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.6;
    ctx.fillStyle = sp.state === 'chase' ? '#C98F5C' : '#B9885B';
    ctx.beginPath();
    ctx.ellipse(0, 2, 26, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Red spiked collar (classic Spike signature!)
    ctx.fillStyle = '#C9382B';
    this.roundRect(ctx, -18, 10, 36, 9, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F2F4F7';
    for (const sx of [-10, 0, 10]) {
      ctx.beginPath();
      ctx.moveTo(sx - 3, 18);
      ctx.lineTo(sx, 24);
      ctx.lineTo(sx + 3, 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Floppy bulldog ears
    ctx.fillStyle = '#8F603B';
    ctx.beginPath();
    ctx.ellipse(-20, -10, 9, 13, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(20, -10, 9, 13, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cream jowls muzzle
    ctx.fillStyle = '#F3DFC1';
    ctx.beginPath();
    ctx.ellipse(4, 3, 15, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Black nose
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(9, -1, 5.5, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bulldog eyes (closed sleeping vs furious!)
    if (sp.state === 'sleep') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(-5, -9, 4.5, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(10, -9, 4.5, Math.PI, 0);
      ctx.stroke();
    } else {
      for (const ex of [-5, 10]) {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ex, -9, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(ex + 1.5, -9, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
      // Angry brow line
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-11, -17);
      ctx.lineTo(1, -12);
      ctx.moveTo(16, -17);
      ctx.lineTo(5, -12);
      ctx.stroke();
    }

    ctx.restore();

    if (sp.state === 'sleep') {
      ctx.save();
      ctx.font = '700 18px Fredoka, sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      const lift = (elapsed * 18) % 22;
      ctx.strokeText('Zzz', sp.x + 18, sp.y - 24 - lift * 0.6);
      ctx.fillText('Zzz', sp.x + 18, sp.y - 24 - lift * 0.6);
      ctx.restore();
    } else if (sp.state === 'wake' || sp.state === 'chase') {
      ctx.save();
      ctx.font = '700 20px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FF523B';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;
      ctx.strokeText('GRRR!', sp.x, sp.y - 34);
      ctx.fillText('GRRR!', sp.x, sp.y - 34);
      ctx.restore();
    }
  }

  private drawFightClouds(ctx: CanvasRenderingContext2D, elapsed: number): void {
    for (const cl of this.clouds) {
      const progress = 1 - cl.life / cl.maxLife;
      const alpha = Math.min(1, (1 - progress) * 2.2);
      const scale = 0.75 + Math.sin(progress * Math.PI) * 0.5;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(cl.x, cl.y);
      ctx.scale(scale, scale);

      ctx.fillStyle = '#FAF3E0';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6 + elapsed * 7;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 22, Math.sin(a) * 16, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#FFE047';
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = '700 24px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#E23E28';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;
      ctx.strokeText(cl.label, 0, 2);
      ctx.fillText(cl.label, 0, 2);
      ctx.restore();
    }
  }
}
