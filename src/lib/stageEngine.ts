import * as THREE from 'three';
import { getState, setState } from '@/lib/store';

export interface SceneRoom {
  id: string;
  built: boolean;
  build(): void;
  update(progress: number, dt: number, rect: DOMRect): void;
  render(renderer: THREE.WebGLRenderer, rect: DOMRect): void;
  onHidden?(): void;
  dispose?(): void;
}

interface RegisteredPane {
  id: string;
  el: HTMLElement;
  trackEl: HTMLElement | null;
  room: SceneRoom;
  rect: DOMRect | null;
  visible: boolean;
  progress: number;
}

function createProceduralEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#080b10');

  // Overhead showroom strip lights for realistic car paint reflections
  const stripMat1 = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.5, 2.7) });
  const stripMat2 = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 1.3, 2.2) });

  for (let i = -2; i <= 2; i++) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(14, 0.55), i % 2 === 0 ? stripMat1 : stripMat2);
    strip.position.set(0, 8, i * 3.2);
    strip.rotation.x = Math.PI / 2;
    envScene.add(strip);
  }

  // Horizon side bounce panels
  const sideMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.42, 0.55) });
  const left = new THREE.Mesh(new THREE.PlaneGeometry(24, 3), sideMat);
  left.position.set(-10, 2, 0);
  left.rotation.y = Math.PI / 2;
  envScene.add(left);

  const right = new THREE.Mesh(new THREE.PlaneGeometry(24, 3), sideMat);
  right.position.set(10, 2, 0);
  right.rotation.y = -Math.PI / 2;
  envScene.add(right);

  const target = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return target.texture;
}

export class StageEngine {
  public renderer: THREE.WebGLRenderer | null = null;
  public envMap: THREE.Texture | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private panes: RegisteredPane[] = [];
  private buildQueue: SceneRoom[] = [];
  private rafId = 0;
  private lastTime = 0;
  private dpr = 1;
  private maxDpr = 2;
  private lateCounter = 0;
  private dprLowered = false;
  private dprCheckFrames = 0;
  private dprTestSum = 0;
  private dprFailedTries = 0;
  private disposed = false;

  public init(canvas: HTMLCanvasElement): boolean {
    this.disposed = false;
    this.lastTime = 0;
    if (this.renderer) return true;
    try {
      const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      });
      const isTouch = typeof window !== 'undefined' && matchMedia('(pointer: coarse)').matches;
      this.maxDpr = Math.min(window.devicePixelRatio || 1, isTouch ? 1.5 : 2);
      this.dpr = this.maxDpr;

      renderer.setPixelRatio(this.dpr);
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      renderer.setScissorTest(true);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      this.renderer = renderer;
      this.canvas = canvas;
      this.envMap = createProceduralEnvMap(renderer);
      setState({ webglSupported: true });
      return true;
    } catch {
      setState({ webglSupported: false });
      return false;
    }
  }

  public registerPane(id: string, el: HTMLElement, trackEl: HTMLElement | null, room: SceneRoom): void {
    const existing = this.panes.find((p) => p.id === id);
    if (existing) {
      existing.el = el;
      existing.trackEl = trackEl;
      existing.room = room;
      return;
    }
    this.panes.push({
      id,
      el,
      trackEl,
      room,
      rect: null,
      visible: false,
      progress: 0,
    });
    if (!room.built) {
      this.buildQueue.push(room);
    }
  }

  public unregisterPane(id: string): void {
    this.panes = this.panes.filter((p) => p.id !== id);
  }

  public resize(): void {
    if (!this.renderer) return;
    const isTouch = typeof window !== 'undefined' && matchMedia('(pointer: coarse)').matches;
    this.maxDpr = Math.min(window.devicePixelRatio || 1, isTouch ? 1.5 : 2);
    this.dpr = this.dprLowered ? Math.max(1, this.maxDpr * 0.82) : this.maxDpr;
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
  }

  public step(nowMs: number): void {
    if (this.disposed || !this.renderer || !this.canvas) return;
    const dt = this.lastTime ? Math.min(0.05, (nowMs - this.lastTime) / 1000) : 1 / 60;
    this.lastTime = nowMs;

    const vh = window.innerHeight;
    const vw = window.innerWidth;

    // 1. Measure all panes in ONE layout pass (pseudocode #1)
    for (const pane of this.panes) {
      const r = pane.el.getBoundingClientRect();
      pane.rect = r;
      const isVis = r.width > 2 && r.height > 2 && r.bottom > -40 && r.top < vh + 40 && r.right > 0 && r.left < vw;
      pane.visible = isVis;

      if (pane.trackEl) {
        const tr = pane.trackEl.getBoundingClientRect();
        const span = Math.max(1, tr.height - vh);
        pane.progress = Math.min(1, Math.max(0, -tr.top / span));
      } else {
        const span = Math.max(1, r.height + vh);
        pane.progress = Math.min(1, Math.max(0, (vh - r.top) / span));
      }
    }

    // 2. Progressive background building (pseudocode #2):
    // Prioritize visible / near-screen rooms first, build one per frame budget
    if (this.buildQueue.length > 0) {
      const visiblePending = this.panes.find((p) => p.visible && !p.room.built);
      const nextRoom = visiblePending ? visiblePending.room : this.buildQueue[0];
      if (nextRoom && !nextRoom.built) {
        nextRoom.build();
        nextRoom.built = true;
      }
      this.buildQueue = this.buildQueue.filter((r) => !r.built);
    }

    // 3. Clear full viewport once
    const renderer = this.renderer;
    renderer.setScissorTest(false);
    renderer.setClearColor(0x05070a, 0);
    renderer.clear();
    renderer.setScissorTest(true);

    // 4. Update & render each visible room inside its pane box
    for (const pane of this.panes) {
      if (!pane.visible || !pane.rect) {
        pane.room.onHidden?.();
        continue;
      }
      if (!pane.room.built) {
        pane.room.build();
        pane.room.built = true;
      }
      const r = pane.rect;
      const x = Math.max(0, Math.floor(r.left));
      const w = Math.min(vw - x, Math.ceil(r.width));
      const yFromBottom = Math.floor(vh - r.bottom);
      const h = Math.ceil(r.height);
      if (w <= 0 || h <= 0) continue;

      renderer.setViewport(x, yFromBottom, w, h);
      renderer.setScissor(x, yFromBottom, w, h);

      pane.room.update(pane.progress, dt, r);
      pane.room.render(renderer, r);
    }

    // 5. Adaptive sharpness step-down (pseudocode #3)
    const frameMs = dt * 1000;
    if (frameMs > 24) {
      this.lateCounter += 2;
    } else {
      this.lateCounter = Math.max(0, this.lateCounter - 1);
    }

    if (this.dprCheckFrames > 0) {
      this.dprTestSum += frameMs;
      this.dprCheckFrames--;
      if (this.dprCheckFrames === 0) {
        const avg = this.dprTestSum / 24;
        if (avg > 21) {
          // Lowering pixel ratio didn't help -> restore sharp picture
          this.dprLowered = false;
          this.dprFailedTries++;
          this.resize();
        }
      }
    } else if (!this.dprLowered && this.lateCounter > 28 && this.dprFailedTries < 3 && getState().preloaderDone) {
      this.dprLowered = true;
      this.lateCounter = 0;
      this.dprCheckFrames = 24;
      this.dprTestSum = 0;
      this.resize();
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    for (const p of this.panes) {
      p.room.dispose?.();
      p.room.built = false;
    }
    this.panes = [];
    this.buildQueue = [];
    this.envMap?.dispose();
    this.renderer?.dispose();
    this.renderer = null;
  }
}

export const stageEngine = new StageEngine();
