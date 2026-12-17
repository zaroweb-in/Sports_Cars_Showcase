import * as THREE from 'three';
import { CARS, type CarId, getCarById, getPaintForCar } from '@/data/cars';
import {
  applyPaintToRig,
  buildCarRig,
  type CarRig,
  setRigHeadlights,
  stepPaintGlide,
} from '@/lib/carMesh';
import { baylineAudio } from '@/lib/audio';
import { getState, setState, type StudioView, type WallMode } from '@/lib/store';
import type { SceneRoom } from '@/lib/stageEngine';
import { stageEngine } from '@/lib/stageEngine';

const FORECOURT_POSITIONS: Array<[number, number, number]> = [
  [-9.8, 0, 12.2],  // GT2
  [-6.6, 0, 12.6],  // i8
  [-3.4, 0, 12.1],  // 911
  [2.8, 0, 12.2],   // SF90
  [5.8, 0, 12.5],   // Revuelto
  [8.6, 0, 12.4],   // M2
  [11.4, 0, 12.2],  // Chiron
];

function createWallTextTexture(label: string, bgHex: string, mode: WallMode): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  if (mode === 'white') {
    ctx.fillStyle = '#eceef1';
    ctx.fillRect(0, 0, 1024, 512);
    ctx.fillStyle = '#0a0c0f';
  } else if (mode === 'stripes') {
    ctx.fillStyle = '#0d1016';
    ctx.fillRect(0, 0, 1024, 512);
    for (let x = 0; x < 1024; x += 64) {
      ctx.fillStyle = x % 128 === 0 ? bgHex : 'rgba(255,255,255,0.08)';
      ctx.fillRect(x, 0, 28, 512);
    }
    ctx.fillStyle = '#ffffff';
  } else {
    const grad = ctx.createLinearGradient(0, 0, 1024, 512);
    grad.addColorStop(0, bgHex);
    grad.addColorStop(1, '#090d14');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
  }

  ctx.font = '800 220px Archivo, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 512, 240);

  // Subtle architectural panel grid lines
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 3;
  for (let x = 256; x < 1024; x += 256) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, 256);
  ctx.lineTo(1024, 256);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSignTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 1024, 256);
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(220,235,255,0.9)';
  ctx.shadowBlur = 24;
  ctx.font = '800 165px Archivo, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 512, 132);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ShowroomRoom implements SceneRoom {
  public id = 'showroom';
  public built = false;

  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.2, 160);
  private rigs = new Map<CarId, CarRig>();
  private blades: THREE.Mesh[] = [];
  private bladeBaseX: number[] = [];
  private bayWallMeshes: THREE.Mesh[] = [];
  private bayWallMaterials: THREE.MeshBasicMaterial[] = [];
  private bayWallLastKey: string[] = [];
  private baySpotLights: THREE.PointLight[] = [];

  private openTimer = -1;
  private clickOriginX = 0;
  private outsideLookYaw = 0;
  private outsideLookTarget = 0;
  private studioOrbitYaw = 0.72;
  private studioOrbitPitch = 0.24;
  private studioOrbitVel = 0;
  private studioZoom = 6.2;
  private studioZoomTarget = 6.2;
  private lastInteractTime = 0;
  private currentHallStop = 1;
  private targetHallStop = 1;
  private studioBlend = 0;
  private lastWallMode: WallMode = 'match';

  private camPos = new THREE.Vector3(0, 2.8, 25);
  private camLook = new THREE.Vector3(0, 2.4, 0);

  public build(): void {
    this.scene.clear();
    this.rigs.clear();
    this.blades = [];
    this.bladeBaseX = [];
    this.bayWallMeshes = [];
    this.bayWallMaterials = [];
    this.bayWallLastKey = [];
    this.baySpotLights = [];

    this.scene.background = new THREE.Color('#05070a');
    this.scene.fog = new THREE.Fog('#05070a', 28, 95);
    if (stageEngine.envMap) {
      this.scene.environment = stageEngine.envMap;
    }

    // Lighting
    const hemi = new THREE.HemisphereLight('#84a4d4', '#0b0e14', 0.85);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight('#f4f7ff', 1.8);
    key.position.set(10, 18, 22);
    key.castShadow = true;
    this.scene.add(key);

    const hallLight = new THREE.PointLight('#dceaff', 2.4, 75, 1.4);
    hallLight.position.set(0, 6.2, -16);
    this.scene.add(hallLight);

    // Wet forecourt + showroom floor
    const floorGeo = new THREE.PlaneGeometry(90, 150);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#0b0e14'),
      metalness: 0.72,
      roughness: 0.19,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.set(0, 0, -24);
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Forecourt grid seams
    const gridHelper = new THREE.GridHelper(90, 30, 0x1d2533, 0x121822);
    gridHelper.position.set(0, 0.005, -20);
    this.scene.add(gridHelper);

    // Gable frame neon outline
    const gablePts = [
      new THREE.Vector3(-24, 3.6, 5.2),
      new THREE.Vector3(-9.5, 3.6, 5.2),
      new THREE.Vector3(0, 8.8, 5.2),
      new THREE.Vector3(9.5, 3.6, 5.2),
      new THREE.Vector3(24, 3.6, 5.2),
    ];
    const gableGeo = new THREE.BufferGeometry().setFromPoints(gablePts);
    const gableLine = new THREE.Line(
      gableGeo,
      new THREE.LineBasicMaterial({ color: '#eef4ff' })
    );
    this.scene.add(gableLine);

    // Left & right glass facade wings (shader-like dark reflective ribs)
    const wingMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#141b24'),
      metalness: 0.4,
      roughness: 0.12,
      transparent: true,
      opacity: 0.8,
      clearcoat: 1,
    });
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(16, 3.6, 0.2), wingMat);
      wing.position.set(side * 17.5, 1.8, 5.0);
      this.scene.add(wing);
    }

    // Front wall vertical turning steel blades (32 blades)
    const bladeCount = 32;
    const bladeSpan = 18.6;
    const bladeWidth = bladeSpan / bladeCount;
    const bladeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#12161e'),
      metalness: 0.78,
      roughness: 0.34,
    });

    for (let i = 0; i < bladeCount; i++) {
      const bx = -bladeSpan * 0.5 + (i + 0.5) * bladeWidth;
      const distRatio = Math.abs(bx) / 9.5;
      const bladeH = 8.4 - distRatio * 4.8;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(bladeWidth * 0.88, bladeH, 0.16), bladeMat);
      blade.position.set(bx, bladeH * 0.5, 5.0);
      this.scene.add(blade);
      this.blades.push(blade);
      this.bladeBaseX.push(bx);
    }

    // Glowing BAYLINE sign on the front facade
    const signPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, 2.8),
      new THREE.MeshBasicMaterial({
        map: createSignTexture('BAYLINE'),
        transparent: true,
        depthWrite: false,
      })
    );
    signPlane.position.set(0, 3.3, 5.14);
    this.scene.add(signPlane);

    // Interior hall walls + 7 car bays (spaced every 9.5m along -Z)
    const darkWallMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#0c0f15'),
      metalness: 0.5,
      roughness: 0.6,
    });
    const rightHallWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 8.5, 86), darkWallMat);
    rightHallWall.position.set(7.8, 4.25, -36);
    this.scene.add(rightHallWall);

    const roofHall = new THREE.Mesh(new THREE.BoxGeometry(20, 0.4, 86), darkWallMat);
    roofHall.position.set(0, 8.4, -36);
    this.scene.add(roofHall);

    // Overhead hall gable chevron neon ribs & suspended softboxes (matching 02-hall.jpg)
    const stripMat = new THREE.MeshBasicMaterial({ color: '#eef4ff' });
    const ribNeonMat = new THREE.LineBasicMaterial({ color: '#f3f5f7' });
    for (let z = 2; z >= -74; z -= 7.5) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 1.5), stripMat);
      strip.position.set(0, 7.2, z);
      this.scene.add(strip);

      const archPts = [
        new THREE.Vector3(-7.6, 0, z),
        new THREE.Vector3(-7.6, 5.2, z),
        new THREE.Vector3(0, 8.3, z),
        new THREE.Vector3(7.6, 5.2, z),
        new THREE.Vector3(7.6, 0, z),
      ];
      this.scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(archPts), ribNeonMat));
    }

    // Build all 7 cars + bay light walls
    const state = getState();
    const forecourtOrder: CarId[] = ['gt2', 'i8', '911', 'sf90', 'revuelto', 'm2', 'chiron'];
    CARS.forEach((car, idx) => {
      const paint = getPaintForCar(car, state.paints[car.id]);
      const rig = buildCarRig(car, paint);

      const fcIndex = forecourtOrder.indexOf(car.id);
      const [fx, fy, fz] = FORECOURT_POSITIONS[fcIndex >= 0 ? fcIndex : idx];
      rig.root.position.set(fx, fy, fz);
      rig.root.rotation.y = (idx - 3) * -0.14;
      this.scene.add(rig.root);
      this.rigs.set(car.id, rig);

      // Bay light wall on left side of hall at z = -6 - idx * 9.5
      const bayZ = -6 - idx * 9.5;
      const wallMat = new THREE.MeshBasicMaterial({
        map: createWallTextTexture(car.code, paint.lightHex, 'match'),
      });
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 4.4), wallMat);
      wall.position.set(-5.6, 2.4, bayZ);
      wall.rotation.y = 0.28;
      this.scene.add(wall);
      this.bayWallMeshes.push(wall);
      this.bayWallMaterials.push(wallMat);
      this.bayWallLastKey.push('');

      const spot = new THREE.PointLight(paint.lightHex, 3.2, 14, 1.5);
      spot.position.set(-1.5, 4.4, bayZ + 1.5);
      this.scene.add(spot);
      this.baySpotLights.push(spot);
    });

    if (state.reducedMotion) {
      setState({ phase: 'hall', activeHallCarIndex: 1 });
      this.applyHallFormation(true);
    }
  }

  public triggerOpen(clickNormX = 0): void {
    const state = getState();
    if (state.phase !== 'outside') return;
    this.clickOriginX = clickNormX;
    this.openTimer = 0;
    setState({ phase: 'opening' });
    baylineAudio.playBladeSwoosh();
    setTimeout(() => baylineAudio.playCarPass(1.1), 450);
  }

  public skipToInside(): void {
    this.openTimer = 7.5;
    this.applyHallFormation(true);
    setState({ phase: 'hall', activeHallCarIndex: 1 });
  }

  public enterStudio(carId: CarId): void {
    const idx = CARS.findIndex((c) => c.id === carId);
    this.targetHallStop = idx + 1;
    this.currentHallStop = idx + 1;
    this.studioOrbitYaw = 0.72;
    this.studioOrbitPitch = 0.22;
    this.studioZoomTarget = 6.2;
    this.lastInteractTime = performance.now();
    setState({ phase: 'studio', studioCarId: carId, activeHallCarIndex: idx, studioView: 'three-quarter' });
    baylineAudio.playClick(520);
  }

  public exitStudio(): void {
    setState({ phase: 'hall' });
    baylineAudio.playClick(380);
  }

  public setStudioView(view: StudioView): void {
    this.lastInteractTime = performance.now();
    setState({ studioView: view });
    switch (view) {
      case 'three-quarter':
        this.studioOrbitYaw = 0.72;
        this.studioOrbitPitch = 0.22;
        this.studioZoomTarget = 6.2;
        break;
      case 'front':
        this.studioOrbitYaw = 0.0;
        this.studioOrbitPitch = 0.14;
        this.studioZoomTarget = 5.6;
        break;
      case 'side':
        this.studioOrbitYaw = Math.PI / 2;
        this.studioOrbitPitch = 0.12;
        this.studioZoomTarget = 6.4;
        break;
      case 'rear':
        this.studioOrbitYaw = Math.PI;
        this.studioOrbitPitch = 0.18;
        this.studioZoomTarget = 5.8;
        break;
      case 'top':
        this.studioOrbitYaw = 0.02;
        this.studioOrbitPitch = 1.38;
        this.studioZoomTarget = 7.4;
        break;
    }
  }

  public dragDelta(dx: number, dy: number): void {
    const state = getState();
    this.lastInteractTime = performance.now();
    if (state.phase === 'outside') {
      this.outsideLookTarget = Math.max(-0.35, Math.min(0.35, this.outsideLookTarget - dx * 0.002));
    } else if (state.phase === 'studio') {
      this.studioOrbitVel = -dx * 0.012;
      this.studioOrbitYaw += this.studioOrbitVel;
      this.studioOrbitPitch = Math.max(0.08, Math.min(1.42, this.studioOrbitPitch + dy * 0.0045));
    }
  }

  public zoomDelta(deltaY: number): void {
    if (getState().phase !== 'studio') return;
    this.lastInteractTime = performance.now();
    this.studioZoomTarget = Math.max(4.2, Math.min(9.5, this.studioZoomTarget + deltaY * 0.003));
  }

  private applyHallFormation(instant: boolean): void {
    CARS.forEach((car, idx) => {
      const rig = this.rigs.get(car.id);
      if (!rig) return;
      const bayZ = -6 - idx * 9.5;
      if (instant) {
        rig.root.position.set(-1.35, 0, bayZ);
        rig.root.rotation.y = 0.42;
      }
    });
  }

  public update(progress: number, dt: number, rect: DOMRect): void {
    const state = getState();
    this.camera.aspect = Math.max(0.1, rect.width / Math.max(1, rect.height));
    this.camera.updateProjectionMatrix();

    // Update car paints & headlights continuously
    CARS.forEach((car, idx) => {
      const rig = this.rigs.get(car.id);
      if (!rig) return;
      const paint = getPaintForCar(car, state.paints[car.id]);
      applyPaintToRig(rig, paint, false);
      stepPaintGlide(rig, dt);
      setRigHeadlights(rig, state.headlightsOn || state.phase === 'outside');

      // Update light wall texture if color or mode changed
      const wallMode = state.phase === 'studio' && state.studioCarId === car.id ? state.wallMode : 'match';
      const key = `${paint.id}:${wallMode}`;
      if (this.bayWallLastKey[idx] !== key || this.lastWallMode !== state.wallMode) {
        this.bayWallLastKey[idx] = key;
        const oldTex = this.bayWallMaterials[idx].map;
        this.bayWallMaterials[idx].map = createWallTextTexture(car.code, paint.lightHex, wallMode);
        this.bayWallMaterials[idx].needsUpdate = true;
        oldTex?.dispose();
        this.baySpotLights[idx].color.set(wallMode === 'white' ? '#ffffff' : paint.lightHex);
      }
    });
    this.lastWallMode = state.wallMode;

    // 1. OUTSIDE PHASE
    if (state.phase === 'outside') {
      this.outsideLookYaw += (this.outsideLookTarget - this.outsideLookYaw) * Math.min(1, dt * 6);
      const targetPos = new THREE.Vector3(Math.sin(this.outsideLookYaw) * 6, 2.75, 25.5);
      const targetLook = new THREE.Vector3(0, 2.4, 2);
      this.camPos.lerp(targetPos, Math.min(1, dt * 6));
      this.camLook.lerp(targetLook, Math.min(1, dt * 6));
    }

    // 2. OPENING TIMELINE (~4.8s smooth architectural curtain & drive-in)
    if (state.phase === 'opening') {
      this.openTimer += dt;
      const t = this.openTimer;
      const dur = 4.6;
      const k = Math.min(1, t / dur);

      // Wave-open blades from click origin
      const clickWorldX = this.clickOriginX * 9.5;
      this.blades.forEach((blade, i) => {
        const bx = this.bladeBaseX[i];
        const delay = Math.abs(bx - clickWorldX) * 0.045;
        const bt = Math.max(0, Math.min(1, (t - delay) / 1.1));
        const ease = 1 - Math.pow(1 - bt, 3);
        blade.rotation.y = ease * (Math.PI * 0.48);
        const fold = Math.max(0, Math.min(1, (t - 0.7 - delay * 0.5) / 1.4));
        const side = bx < 0 ? -1 : 1;
        blade.position.x = bx + side * fold * 6.5;
      });

      // Cars pull forward & race inside into their bays
      CARS.forEach((car, idx) => {
        const rig = this.rigs.get(car.id);
        if (!rig) return;
        const bayZ = -6 - idx * 9.5;
        if (t < 1.6) {
          const p = Math.min(1, t / 1.6);
          rig.root.position.z += dt * 11 * p;
          rig.wheels.forEach((w) => (w.rotation.x += dt * 14));
        } else {
          const p = Math.min(1, (t - 1.6) / 2.6);
          const ease = 1 - Math.pow(1 - p, 3);
          rig.root.position.x = THREE.MathUtils.lerp(rig.root.position.x, -1.35, ease * 0.2 + 0.05);
          rig.root.position.z = THREE.MathUtils.lerp(18, bayZ, ease);
          rig.root.rotation.y = THREE.MathUtils.lerp(rig.root.rotation.y, 0.42, ease);
          rig.wheels.forEach((w) => (w.rotation.x -= dt * (1 - p) * 18));
        }
      });

      const easeCam = 1 - Math.pow(1 - k, 3);
      this.camPos.set(
        THREE.MathUtils.lerp(0, 2.2, easeCam),
        THREE.MathUtils.lerp(2.75, 1.95, easeCam),
        THREE.MathUtils.lerp(25.5, -1.2 - 1 * 9.5, easeCam)
      );
      this.camLook.set(
        THREE.MathUtils.lerp(0, -1.4, easeCam),
        THREE.MathUtils.lerp(2.4, 1.15, easeCam),
        THREE.MathUtils.lerp(2, -6 - 1 * 9.5, easeCam)
      );

      if (t >= dur) {
        this.applyHallFormation(true);
        setState({ phase: 'hall', activeHallCarIndex: 1 });
      }
    }

    // 3. INSIDE HALL & 4. STUDIO
    if (state.phase === 'hall' || state.phase === 'studio') {
      // Blades folded aside
      this.blades.forEach((blade, i) => {
        const bx = this.bladeBaseX[i];
        blade.rotation.y = Math.PI * 0.48;
        blade.position.x = bx + (bx < 0 ? -1 : 1) * 6.5;
      });

      // Map scroll progress (0..1) inside the showroom track to 9 stops (0 = door, 1..7 = cars, 8 = far end)
      this.targetHallStop = Math.round(progress * 8);
      const clampedCarIdx = Math.max(0, Math.min(6, this.targetHallStop - 1));
      if (state.phase === 'hall' && state.activeHallCarIndex !== clampedCarIdx) {
        setState({ activeHallCarIndex: clampedCarIdx });
      }

      this.currentHallStop += (progress * 8 - this.currentHallStop) * Math.min(1, dt * 8);
      const bayIdx = Math.max(0, Math.min(6, this.currentHallStop - 1));
      const hallZ = -6 - bayIdx * 9.5;

      const isStudio = state.phase === 'studio';
      this.studioBlend += ((isStudio ? 1 : 0) - this.studioBlend) * Math.min(1, dt * 5.5);

      // Position cars (studio car rolls forward slightly to turntable center)
      CARS.forEach((car, idx) => {
        const rig = this.rigs.get(car.id);
        if (!rig) return;
        const baseZ = -6 - idx * 9.5;
        const isTarget = isStudio && car.id === state.studioCarId;
        const targetX = isTarget ? -0.4 : -1.35;
        const targetZ = isTarget ? baseZ + 0.8 : baseZ;
        rig.root.position.x += (targetX - rig.root.position.x) * Math.min(1, dt * 5);
        rig.root.position.z += (targetZ - rig.root.position.z) * Math.min(1, dt * 5);
        rig.root.rotation.y += (0.42 - rig.root.rotation.y) * Math.min(1, dt * 5);
      });

      if (isStudio) {
        const activeCar = getCarById(state.studioCarId);
        const rig = this.rigs.get(activeCar.id);
        const center = rig ? rig.root.position : new THREE.Vector3(-0.4, 0, hallZ);

        // Idle auto-turn after 3.5s
        if (performance.now() - this.lastInteractTime > 3500 && !state.reducedMotion) {
          this.studioOrbitYaw += dt * 0.18;
        } else {
          this.studioOrbitYaw += this.studioOrbitVel;
          this.studioOrbitVel *= Math.exp(-6 * dt);
        }
        this.studioZoom += (this.studioZoomTarget - this.studioZoom) * Math.min(1, dt * 7);

        const r = this.studioZoom;
        const sx = center.x + Math.sin(this.studioOrbitYaw) * Math.cos(this.studioOrbitPitch) * r;
        const sy = Math.max(0.75, center.y + 0.65 + Math.sin(this.studioOrbitPitch) * r);
        const sz = center.z + Math.cos(this.studioOrbitYaw) * Math.cos(this.studioOrbitPitch) * r;

        this.camPos.lerp(new THREE.Vector3(sx, sy, sz), Math.min(1, dt * 7));
        this.camLook.lerp(new THREE.Vector3(center.x, 0.72, center.z), Math.min(1, dt * 7));
      } else {
        const isNarrow = rect.width < 860;
        const hallCamPos = new THREE.Vector3(isNarrow ? 3.8 : 3.2, isNarrow ? 2.2 : 1.78, hallZ + (isNarrow ? 5.6 : 4.7));
        const hallCamLook = new THREE.Vector3(-1.8, isNarrow ? 0.85 : 1.05, hallZ);
        this.camPos.lerp(hallCamPos, Math.min(1, dt * 7));
        this.camLook.lerp(hallCamLook, Math.min(1, dt * 7));
      }
    }

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  public render(renderer: THREE.WebGLRenderer): void {
    renderer.render(this.scene, this.camera);
  }
}

export const showroomRoom = new ShowroomRoom();
