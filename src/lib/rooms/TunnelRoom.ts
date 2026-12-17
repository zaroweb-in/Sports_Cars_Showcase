import * as THREE from 'three';
import { type CarId, getCarById, getPaintForCar, WIND_TUNNEL_CAR_IDS } from '@/data/cars';
import {
  applyPaintToRig,
  buildCarRig,
  type CarRig,
  setRigHeadlights,
  setRigPressureView,
} from '@/lib/carMesh';
import { getState } from '@/lib/store';
import type { SceneRoom } from '@/lib/stageEngine';
import { stageEngine } from '@/lib/stageEngine';

interface StreamThread {
  points: THREE.Vector3[];
  line: THREE.Line;
  speed: number;
}

export class TunnelRoom implements SceneRoom {
  public id = 'tunnel';
  public built = false;

  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.2, 120);
  private rigs = new Map<CarId, CarRig>();
  private activeCarId: CarId = 'sf90';
  private showPressure = false;
  private fanGroup = new THREE.Group();
  private threads: StreamThread[] = [];
  private cursorNdc = new THREE.Vector2(0, 0);
  private revealTime = 0;
  private revealLight = new THREE.SpotLight('#c7e1ff', 6, 36, 0.45, 0.6);

  public setCar(carId: CarId): void {
    if (this.activeCarId === carId) return;
    this.activeCarId = carId;
    this.revealTime = 0;
    this.rebuildStreamlines();
  }

  public setPressureMode(enabled: boolean): void {
    this.showPressure = enabled;
    const rig = this.rigs.get(this.activeCarId);
    if (rig) setRigPressureView(rig, enabled);
  }

  public setCursor(nx: number, ny: number): void {
    this.cursorNdc.set(nx, ny);
  }

  public build(): void {
    this.scene.clear();
    this.rigs.clear();
    this.threads = [];
    this.fanGroup.clear();
    this.scene.background = new THREE.Color('#040c1a');
    this.scene.fog = new THREE.Fog('#040c1a', 14, 42);
    if (stageEngine.envMap) {
      this.scene.environment = stageEngine.envMap;
    }

    const hemi = new THREE.HemisphereLight('#2958a8', '#02060e', 0.9);
    this.scene.add(hemi);

    this.revealLight.position.set(0, 6, 8);
    this.scene.add(this.revealLight);

    // Reflective dark test floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(32, 48),
      new THREE.MeshStandardMaterial({
        color: '#040914',
        metalness: 0.78,
        roughness: 0.2,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);

    // Circular floor measurement ring
    const ringGeo = new THREE.RingGeometry(4.6, 4.65, 64);
    ringGeo.rotateX(-Math.PI / 2);
    const ring = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: '#3b649c', transparent: true, opacity: 0.45 })
    );
    ring.position.y = 0.01;
    this.scene.add(ring);

    // Tunnel ribs + spinning turbine fan at the far end
    const ribMat = new THREE.MeshBasicMaterial({ color: '#112545', wireframe: false, transparent: true, opacity: 0.35 });
    for (let z = -14; z <= 10; z += 4) {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.03, 6, 48, Math.PI), ribMat);
      arc.position.set(0, 0, z);
      this.scene.add(arc);
    }

    const fanHub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 0.9, 0.6, 20),
      new THREE.MeshStandardMaterial({ color: '#162742', metalness: 0.7, roughness: 0.3 })
    );
    fanHub.rotation.x = Math.PI / 2;
    this.fanGroup.add(fanHub);
    for (let i = 0; i < 10; i++) {
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 5.2, 0.08),
        new THREE.MeshStandardMaterial({ color: '#0f1f3a', metalness: 0.6, roughness: 0.4 })
      );
      const a = (i / 10) * Math.PI * 2;
      blade.position.set(Math.cos(a) * 2.9, Math.sin(a) * 2.9, 0);
      blade.rotation.z = a + 0.3;
      this.fanGroup.add(blade);
    }
    this.fanGroup.position.set(0, 2.2, -16);
    this.scene.add(this.fanGroup);

    // Build the 4 wind-tunnel cars rotated along X axis for classic side-profile airflow
    const state = getState();
    for (const id of WIND_TUNNEL_CAR_IDS) {
      const car = getCarById(id);
      const paint = getPaintForCar(car, state.paints[id]);
      const rig = buildCarRig(car, paint);
      rig.root.rotation.y = -Math.PI / 2; // nose faces -X so air flows left -> right (+X)
      rig.root.visible = id === this.activeCarId;
      this.scene.add(rig.root);
      this.rigs.set(id, rig);
    }

    this.rebuildStreamlines();
  }

  private rebuildStreamlines(): void {
    for (const t of this.threads) {
      this.scene.remove(t.line);
      t.line.geometry.dispose();
      (t.line.material as THREE.Material).dispose();
    }
    this.threads = [];

    const isTouch = typeof window !== 'undefined' && matchMedia('(pointer: coarse)').matches;
    const count = isTouch ? 140 : 240;
    const car = getCarById(this.activeCarId);
    const carLen = car.dimensions.length * 0.5;
    const carH = car.dimensions.height;

    // Trace aerodynamic flow lines past a virtual car envelope (pseudocode #13)
    for (let i = 0; i < count; i++) {
      const ySeed = 0.08 + ((i * 73) % 100) / 100 * 1.95;
      const zSeed = (((i * 37) % 100) / 100 - 0.5) * 2.3;
      const pts: THREE.Vector3[] = [];
      const steps = 44;

      for (let s = 0; s < steps; s++) {
        const x = -5.8 + (s / (steps - 1)) * 11.6;
        let y = ySeed;
        let z = zSeed;

        // Deflect streamlines smoothly up over nose, roof, and wake
        const insideX = Math.max(0, 1 - Math.pow(x / (carLen * 1.15), 2));
        const insideZ = Math.max(0, 1 - Math.pow(z / 1.1, 2));
        const envelope = insideX * insideZ;
        if (envelope > 0) {
          const roofProfile = carH * (1 - 0.35 * Math.pow(x / carLen, 2)) + 0.16;
          if (y < roofProfile) {
            y = THREE.MathUtils.lerp(y, roofProfile + 0.08, envelope * 0.92);
          }
          // Wake drop behind tail (+X)
          if (x > carLen * 0.45) {
            y += Math.sin((x - carLen) * 2.4 + i) * 0.08 * envelope;
          }
        }
        pts.push(new THREE.Vector3(x, y, z));
      }

      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const isHighlight = i % 16 === 0;
      const color = isHighlight ? '#ffffff' : i % 7 === 0 ? '#e33b3b' : '#4a8fe8';
      const mat = new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity: isHighlight ? 0.85 : 0.28,
      });
      const line = new THREE.Line(geo, mat);
      this.scene.add(line);
      this.threads.push({ points: pts, line, speed: 0.9 + (i % 5) * 0.18 });
    }
  }

  public update(_progress: number, dt: number, rect: DOMRect): void {
    const state = getState();
    this.camera.aspect = Math.max(0.1, rect.width / Math.max(1, rect.height));
    this.camera.updateProjectionMatrix();

    this.fanGroup.rotation.z += dt * 1.8;
    this.revealTime += dt;

    // Sweeping light front from nose (-X) to tail (+X)
    const sweepX = -5 + ((this.revealTime * 3.2) % 12);
    this.revealLight.position.x = sweepX;

    WIND_TUNNEL_CAR_IDS.forEach((id) => {
      const rig = this.rigs.get(id);
      if (!rig) return;
      rig.root.visible = id === this.activeCarId;
      if (rig.root.visible) {
        const car = getCarById(id);
        const paint = getPaintForCar(car, state.paints[id]);
        applyPaintToRig(rig, paint, true);
        setRigHeadlights(rig, true);
        setRigPressureView(rig, this.showPressure);
      }
    });

    // Animate streamlines subtly with cursor plume deflection
    const plumeY = 0.75 + this.cursorNdc.y * 0.65;
    this.threads.forEach((t, idx) => {
      const mat = t.line.material as THREE.LineBasicMaterial;
      const pulse = 0.5 + 0.5 * Math.sin(this.revealTime * 3.5 * t.speed - idx * 0.12);
      mat.opacity = idx % 16 === 0 ? 0.65 + pulse * 0.35 : 0.18 + pulse * 0.22;
      if (idx % 12 === 0) {
        t.line.position.y = (plumeY - 0.75) * 0.18;
      }
    });

    const isNarrow = rect.width < 820;
    this.camera.position.set(0.4, isNarrow ? 2.1 : 1.55, isNarrow ? 10.6 : 7.6);
    this.camera.lookAt(0, 0.75, 0);
  }

  public render(renderer: THREE.WebGLRenderer): void {
    renderer.render(this.scene, this.camera);
  }
}

export const tunnelRoom = new TunnelRoom();
