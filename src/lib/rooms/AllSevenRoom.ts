import * as THREE from 'three';
import { CARS, type CarId, getPaintForCar } from '@/data/cars';
import { applyPaintToRig, buildCarRig, type CarRig, setRigHeadlights } from '@/lib/carMesh';
import { getState } from '@/lib/store';
import type { SceneRoom } from '@/lib/stageEngine';
import { stageEngine } from '@/lib/stageEngine';

function createBayLabelTexture(label: string, nightMode: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 128);
  ctx.fillStyle = nightMode ? '#d9e5f7' : '#6c737d';
  ctx.font = '800 52px Archivo, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class AllSevenRoom implements SceneRoom {
  public id = 'allseven';
  public built = false;

  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.5, 100);
  private rigs = new Map<CarId, CarRig>();
  private beamMeshes: THREE.Mesh[] = [];
  private bayLabels: THREE.Mesh[] = [];
  private sunLight = new THREE.DirectionalLight('#ffffff', 2.2);
  private hemiLight = new THREE.HemisphereLight('#ffffff', '#cfd6e0', 1.4);
  private floorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e6e9ed'),
    roughness: 0.65,
    metalness: 0.08,
  });
  private mouseNdc = new THREE.Vector2(0, 0);
  private lastNightPhase = false;
  private isVerticalLayout = false;

  public setMouse(nx: number, ny: number): void {
    this.mouseNdc.set(nx, ny);
  }

  public pickCarAt(normX: number, normY: number): CarId | null {
    if (this.isVerticalLayout) {
      const idx = Math.floor(normY * CARS.length);
      return CARS[Math.max(0, Math.min(CARS.length - 1, idx))].id;
    }
    const idx = Math.floor(normX * CARS.length);
    if (idx < 0 || idx >= CARS.length) return null;
    return CARS[idx].id;
  }

  public build(): void {
    this.scene.clear();
    this.rigs.clear();
    this.beamMeshes = [];
    this.bayLabels = [];
    this.scene.background = new THREE.Color('#e6e9ed');
    if (stageEngine.envMap) {
      this.scene.environment = stageEngine.envMap;
    }

    this.scene.add(this.hemiLight);
    this.sunLight.position.set(10, 22, 12);
    this.sunLight.castShadow = true;
    this.scene.add(this.sunLight);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), this.floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const state = getState();
    const baySpacing = 2.65;
    CARS.forEach((car, idx) => {
      const bx = (idx - 3) * baySpacing;
      const paint = getPaintForCar(car, state.paints[car.id]);
      const rig = buildCarRig(car, paint);
      rig.root.position.set(bx, 0, 0);
      rig.root.rotation.y = Math.PI; // facing toward the bottom bay names
      this.scene.add(rig.root);
      this.rigs.set(car.id, rig);

      // Painted bay outline lines
      const lineMat = new THREE.MeshBasicMaterial({ color: '#b4bcc6' });
      const leftBar = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 6.2), lineMat);
      leftBar.rotation.x = -Math.PI / 2;
      leftBar.position.set(bx - baySpacing * 0.5, 0.01, -0.3);
      this.scene.add(leftBar);

      // Ground bay label
      const lbl = new THREE.Mesh(
        new THREE.PlaneGeometry(2.3, 1.15),
        new THREE.MeshBasicMaterial({ map: createBayLabelTexture(car.code, false), transparent: true })
      );
      lbl.rotation.x = -Math.PI / 2;
      lbl.position.set(bx, 0.012, 3.15);
      this.scene.add(lbl);
      this.bayLabels.push(lbl);

      // Ground headlight beam cone
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(1.15, 3.6, 20, 1, true),
        new THREE.MeshBasicMaterial({
          color: '#e8f1ff',
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      beam.rotation.x = -Math.PI / 2;
      beam.position.set(bx, 0.05, 3.5);
      this.scene.add(beam);
      this.beamMeshes.push(beam);
    });
  }

  public update(progress: number, dt: number, rect: DOMRect): void {
    const state = getState();
    this.isVerticalLayout = rect.width < 760;
    this.camera.aspect = Math.max(0.1, rect.width / Math.max(1, rect.height));
    this.camera.updateProjectionMatrix();

    // Scroll progress 0 -> 1 drives day -> dusk -> night (pseudocode #16)
    const nightMix = Math.min(1, Math.max(0, (progress - 0.15) / 0.55));
    const dayCol = new THREE.Color('#e9ecef');
    const duskCol = new THREE.Color('#252d3c');
    const nightCol = new THREE.Color('#05070a');
    const sky = nightMix < 0.5
      ? dayCol.clone().lerp(duskCol, nightMix * 2)
      : duskCol.clone().lerp(nightCol, (nightMix - 0.5) * 2);

    this.scene.background = sky;
    this.floorMat.color.copy(sky.clone().multiplyScalar(0.92));
    this.sunLight.intensity = THREE.MathUtils.lerp(2.2, 0.18, nightMix);
    this.hemiLight.intensity = THREE.MathUtils.lerp(1.4, 0.25, nightMix);

    const isNightLabels = nightMix > 0.55;
    if (isNightLabels !== this.lastNightPhase) {
      this.lastNightPhase = isNightLabels;
      CARS.forEach((car, i) => {
        const mat = this.bayLabels[i].material as THREE.MeshBasicMaterial;
        const old = mat.map;
        mat.map = createBayLabelTexture(car.code, isNightLabels);
        mat.needsUpdate = true;
        old?.dispose();
      });
    }

    // Turn on each car's headlights sequentially as scroll crosses night threshold
    CARS.forEach((car, idx) => {
      const rig = this.rigs.get(car.id);
      if (!rig) return;
      const paint = getPaintForCar(car, state.paints[car.id]);
      applyPaintToRig(rig, paint, true);

      const threshold = 0.28 + (idx / CARS.length) * 0.42;
      const lit = progress >= threshold;
      setRigHeadlights(rig, lit);

      const beamMat = this.beamMeshes[idx].material as THREE.MeshBasicMaterial;
      const targetOp = lit ? 0.22 * nightMix : 0;
      beamMat.opacity += (targetOp - beamMat.opacity) * Math.min(1, dt * 8);
    });

    // Overhead window camera with subtle eye parallax so cars lean while ground print stays anchored
    const camH = this.isVerticalLayout ? 23 : 19.5;
    const targetX = this.mouseNdc.x * 1.4;
    const targetZ = 1.1 + this.mouseNdc.y * 0.9;
    this.camera.position.lerp(new THREE.Vector3(targetX, camH, targetZ), Math.min(1, dt * 5));
    this.camera.lookAt(0, 0, 1.1);
  }

  public render(renderer: THREE.WebGLRenderer): void {
    renderer.render(this.scene, this.camera);
  }
}

export const allSevenRoom = new AllSevenRoom();
