import * as THREE from 'three';
import { CARS, type CarId, getPaintForCar } from '@/data/cars';
import { applyPaintToRig, buildCarRig, type CarRig, setRigHeadlights } from '@/lib/carMesh';
import { getState } from '@/lib/store';
import type { SceneRoom } from '@/lib/stageEngine';
import { stageEngine } from '@/lib/stageEngine';

export interface RaceTelemetry {
  carId: CarId;
  speedKmh: number;
  finished: boolean;
  timeSec: number;
  place: number;
}

/**
 * Shared speed curve s(x) rising fast off the line and flattening toward 100 km/h
 * (pseudocode #12).
 */
function speedCurve(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return 1 - Math.pow(1 - c, 2.35);
}

function createRoadLabelTexture(label: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 128);
  ctx.fillStyle = '#0a0c0f';
  ctx.font = '800 56px Archivo, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class RaceRoom implements SceneRoom {
  public id = 'race';
  public built = false;

  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.2, 160);
  private rigs = new Map<CarId, CarRig>();
  private roadStripes: THREE.Mesh[] = [];
  private laneBars: THREE.Mesh[] = [];
  private carDistances: number[] = [];
  private carFinishedTime: number[] = [];
  private carPlaces: number[] = [];
  private nextPlace = 1;

  public phase: 'idle' | 'countdown' | 'running' | 'done' = 'idle';
  public countdownStep = 0; // 0..5 red lights
  public clockSec = 0;
  private countdownTimer = 0;
  private onTelemetry?: (clock: number, countdown: number, phase: string, rows: RaceTelemetry[]) => void;

  public setListener(cb: (clock: number, countdown: number, phase: string, rows: RaceTelemetry[]) => void): void {
    this.onTelemetry = cb;
  }

  public build(): void {
    this.scene.clear();
    this.rigs.clear();
    this.roadStripes = [];
    this.laneBars = [];
    this.scene.background = new THREE.Color('#eceef1');
    this.scene.fog = new THREE.Fog('#eceef1', 26, 78);
    if (stageEngine.envMap) {
      this.scene.environment = stageEngine.envMap;
    }

    const hemi = new THREE.HemisphereLight('#ffffff', '#cfd4dc', 1.35);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#ffffff', 2.0);
    sun.position.set(14, 24, 18);
    sun.castShadow = true;
    this.scene.add(sun);

    // Light paper test track
    const roadMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#e2e5ea'),
      roughness: 0.72,
      metalness: 0.06,
    });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(42, 140), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.receiveShadow = true;
    this.scene.add(road);

    // Dashed lane dividers that scroll backward under the cars
    const dashMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const laneCount = 7;
    const laneSpacing = 2.65;
    for (let l = 0; l <= laneCount; l++) {
      const lx = (l - laneCount * 0.5) * laneSpacing;
      for (let z = -60; z <= 30; z += 4.5) {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 2.1), dashMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(lx, 0.008, z);
        this.scene.add(dash);
        this.roadStripes.push(dash);
      }
    }

    const state = getState();
    CARS.forEach((car, idx) => {
      const paint = getPaintForCar(car, state.paints[car.id]);
      const rig = buildCarRig(car, paint);
      const lx = (idx - 3) * laneSpacing;
      rig.root.position.set(lx, 0, 0);
      rig.root.rotation.y = 0;
      this.scene.add(rig.root);
      this.rigs.set(car.id, rig);

      // Colored lane bar behind each car showing progress
      const bar = new THREE.Mesh(
        new THREE.PlaneGeometry(1.75, 1),
        new THREE.MeshBasicMaterial({ color: paint.hex })
      );
      bar.rotation.x = -Math.PI / 2;
      bar.position.set(lx, 0.006, -3);
      this.scene.add(bar);
      this.laneBars.push(bar);

      // Start gate label on tarmac
      const gate = new THREE.Mesh(
        new THREE.PlaneGeometry(2.2, 1.1),
        new THREE.MeshBasicMaterial({ map: createRoadLabelTexture(car.code), transparent: true })
      );
      gate.rotation.x = -Math.PI / 2;
      gate.position.set(lx, 0.01, -18);
      this.scene.add(gate);
    });

    this.reset(false);
    if (state.reducedMotion) {
      this.showFinishedImmediately();
    }
  }

  public startRace(): void {
    if (getState().reducedMotion) {
      this.showFinishedImmediately();
      return;
    }
    this.reset(false);
    this.phase = 'countdown';
    this.countdownTimer = 0;
    this.countdownStep = 1;
    this.emit();
  }

  public showFinishedImmediately(): void {
    this.reset(false);
    this.phase = 'done';
    this.clockSec = 4.5;
    const sorted = [...CARS].sort((a, b) => a.zeroToHundred - b.zeroToHundred);
    CARS.forEach((car, i) => {
      this.carDistances[i] = 100 - car.zeroToHundred * 12;
      this.carFinishedTime[i] = car.zeroToHundred;
      this.carPlaces[i] = sorted.findIndex((s) => s.id === car.id) + 1;
    });
    this.emit();
  }

  public reset(keepIdle = true): void {
    this.carDistances = CARS.map(() => 0);
    this.carFinishedTime = CARS.map(() => 0);
    this.carPlaces = CARS.map(() => 0);
    this.nextPlace = 1;
    this.clockSec = 0;
    this.countdownStep = 0;
    if (keepIdle) this.phase = 'idle';
  }

  private emit(): void {
    if (!this.onTelemetry) return;
    const rows: RaceTelemetry[] = CARS.map((car, idx) => {
      const t = this.clockSec;
      const done = this.carFinishedTime[idx] > 0;
      const speedKmh =
        this.phase === 'idle' || this.phase === 'countdown'
          ? 0
          : done
          ? 100
          : Math.round(100 * speedCurve(t / car.zeroToHundred));
      return {
        carId: car.id,
        speedKmh,
        finished: done,
        timeSec: done ? this.carFinishedTime[idx] : t,
        place: this.carPlaces[idx],
      };
    });
    this.onTelemetry(this.clockSec, this.countdownStep, this.phase, rows);
  }

  public update(_progress: number, dt: number, rect: DOMRect): void {
    const state = getState();
    this.camera.aspect = Math.max(0.1, rect.width / Math.max(1, rect.height));
    this.camera.updateProjectionMatrix();

    // Sync car paints
    CARS.forEach((car, idx) => {
      const rig = this.rigs.get(car.id);
      if (!rig) return;
      const paint = getPaintForCar(car, state.paints[car.id]);
      applyPaintToRig(rig, paint, true);
      setRigHeadlights(rig, false);
      (this.laneBars[idx].material as THREE.MeshBasicMaterial).color.set(paint.hex);
    });

    if (this.phase === 'countdown') {
      this.countdownTimer += dt;
      this.countdownStep = Math.min(5, Math.floor(this.countdownTimer / 0.34) + 1);
      if (this.countdownTimer >= 1.95) {
        this.countdownStep = 0;
        this.phase = 'running';
      }
      this.emit();
    } else if (this.phase === 'running') {
      this.clockSec += dt;
      let allDone = true;
      CARS.forEach((car, idx) => {
        const rig = this.rigs.get(car.id);
        const ratio = this.clockSec / car.zeroToHundred;
        const speedMs = (100 / 3.6) * speedCurve(Math.min(1.15, ratio));
        this.carDistances[idx] += speedMs * dt;

        if (this.carFinishedTime[idx] === 0) {
          if (ratio >= 1) {
            this.carFinishedTime[idx] = car.zeroToHundred;
            this.carPlaces[idx] = this.nextPlace++;
          } else {
            allDone = false;
          }
        }
        if (rig) {
          rig.wheels.forEach((w) => (w.rotation.x += speedMs * dt * 2.5));
        }
      });

      // Scroll dashed road marks backward under the fastest car
      const leadSpeed = 24;
      for (const stripe of this.roadStripes) {
        stripe.position.z -= leadSpeed * dt;
        if (stripe.position.z < -62) stripe.position.z += 90;
      }

      if (allDone) {
        this.phase = 'done';
      }
      this.emit();
    }

    // Position cars relative to the leader so all stay inside the viewport
    const maxDist = Math.max(0.001, ...this.carDistances);
    CARS.forEach((car, idx) => {
      const rig = this.rigs.get(car.id);
      if (!rig) return;
      const offsetZ = (this.carDistances[idx] - maxDist) * 0.45;
      const zPos = 4 + offsetZ;
      rig.root.position.z = zPos;

      const bar = this.laneBars[idx];
      const barLen = Math.max(0.5, 9 + offsetZ * 0.8);
      bar.scale.set(1, barLen, 1);
      bar.position.z = zPos - barLen * 0.5 - 1.4;
    });

    // Camera pulls back on narrower viewports so all 7 lanes fit cleanly
    const spreadNeed = rect.width < 820 ? 15.5 : 11.2;
    this.camera.position.set(0, rect.width < 820 ? 8.2 : 6.2, spreadNeed + 6.5);
    this.camera.lookAt(0, 0.7, 0.5);
  }

  public render(renderer: THREE.WebGLRenderer): void {
    renderer.render(this.scene, this.camera);
  }
}

export const raceRoom = new RaceRoom();
