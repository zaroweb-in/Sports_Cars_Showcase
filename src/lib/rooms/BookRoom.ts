import * as THREE from 'three';
import { CARS, type CarId, getCarById, getPaintForCar } from '@/data/cars';
import {
  applyPaintToRig,
  buildCarRig,
  type CarRig,
  setRigHeadlights,
  stepPaintGlide,
} from '@/lib/carMesh';
import { getState } from '@/lib/store';
import type { SceneRoom } from '@/lib/stageEngine';
import { stageEngine } from '@/lib/stageEngine';

function createDiagonalWallTexture(label: string, hex: string, isName = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0b0e14';
  ctx.fillRect(0, 0, 1024, 512);

  // Diagonal luminous paint slash across the ribbed dark wall
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 390);
  ctx.lineTo(1024, 40);
  ctx.lineTo(1024, 240);
  ctx.lineTo(0, 512);
  ctx.closePath();
  ctx.fillStyle = hex;
  ctx.fill();
  ctx.restore();

  // Model code or driver name split cleanly across the slash
  const fontSize = isName ? Math.max(76, Math.min(130, Math.round(920 / Math.max(4, label.length)))) : 185;
  ctx.font = `800 ${fontSize}px Archivo, Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isName ? '#f3f5f7' : '#05070a';
  ctx.fillText(label, 512, 230);

  // Subtle vertical steel wall ribs
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let x = 0; x < 1024; x += 24) {
    ctx.fillRect(x, 0, 6, 512);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class BookRoom implements SceneRoom {
  public id = 'book';
  public built = false;

  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.2, 80);
  private passCamera = new THREE.PerspectiveCamera(32, 16 / 7, 0.2, 80);
  private rigs = new Map<CarId, CarRig>();
  private wallMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  private lastWallKey = '';
  private stageSpot = new THREE.SpotLight('#ffffff', 4.5, 30, 0.6, 0.5);
  private activeCarId: CarId = 'gt2';
  private carDriveX = 0;
  private drivingOff = false;
  private flashTimer = 0;
  private wallDriverName = '';

  public setDriverName(name: string): void {
    this.wallDriverName = name.trim();
  }

  public selectCar(carId: CarId): void {
    if (carId === this.activeCarId && !this.drivingOff) return;
    this.activeCarId = carId;
    this.drivingOff = false;
    this.carDriveX = -7.5; // New car enters from left
  }

  public triggerDriveOff(): void {
    this.drivingOff = true;
    this.flashTimer = 0.65;
  }

  public resetCarPosition(): void {
    this.drivingOff = false;
    this.carDriveX = 0;
    this.wallDriverName = '';
  }

  /**
   * Pseudocode #17: draw the stage from a second camera in the exact same frame
   * so the printed pass shows a live snapshot of the chosen car and paint.
   */
  public capturePassSnapshot(): string | null {
    const renderer = stageEngine.renderer;
    if (!renderer || !this.built) return null;

    const rt = new THREE.WebGLRenderTarget(640, 280);
    const prevTarget = renderer.getRenderTarget();
    const prevScissor = renderer.getScissorTest();

    renderer.setScissorTest(false);
    renderer.setRenderTarget(rt);
    renderer.clear();
    this.passCamera.position.set(-0.3, 1.05, 5.6);
    this.passCamera.lookAt(0, 0.55, 0);
    renderer.render(this.scene, this.passCamera);

    const pixels = new Uint8Array(640 * 280 * 4);
    renderer.readRenderTargetPixels(rt, 0, 0, 640, 280, pixels);

    renderer.setRenderTarget(prevTarget);
    renderer.setScissorTest(prevScissor);
    rt.dispose();

    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 280;
    const ctx = canvas.getContext('2d')!;
    const imgData = ctx.createImageData(640, 280);
    // Flip Y from WebGL bottom-up pixels
    for (let y = 0; y < 280; y++) {
      const srcRow = (279 - y) * 640 * 4;
      const dstRow = y * 640 * 4;
      imgData.data.set(pixels.subarray(srcRow, srcRow + 640 * 4), dstRow);
    }
    ctx.putImageData(imgData, 0, 0);
    return canvas.toDataURL('image/jpeg', 0.9);
  }

  public build(): void {
    this.scene.clear();
    this.rigs.clear();
    this.lastWallKey = '';
    this.scene.background = new THREE.Color('#070a0f');
    if (stageEngine.envMap) {
      this.scene.environment = stageEngine.envMap;
    }

    this.scene.add(new THREE.HemisphereLight('#d6e5ff', '#070a0f', 0.9));
    this.stageSpot.position.set(1.5, 6.5, 6);
    this.scene.add(this.stageSpot);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 24),
      new THREE.MeshStandardMaterial({
        color: '#0a0d12',
        metalness: 0.78,
        roughness: 0.18,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);

    const wall = new THREE.Mesh(new THREE.PlaneGeometry(18, 8.5), this.wallMat);
    wall.position.set(-0.6, 3.6, -4.5);
    this.scene.add(wall);

    const state = getState();
    CARS.forEach((car) => {
      const paint = getPaintForCar(car, state.paints[car.id]);
      const rig = buildCarRig(car, paint);
      rig.root.rotation.y = Math.PI / 2; // facing right (+X)
      rig.root.visible = car.id === this.activeCarId;
      this.scene.add(rig.root);
      this.rigs.set(car.id, rig);
    });
  }

  public update(_progress: number, dt: number, rect: DOMRect): void {
    const state = getState();
    if (state.bookingCarId !== this.activeCarId) {
      this.selectCar(state.bookingCarId);
    }
    this.camera.aspect = Math.max(0.1, rect.width / Math.max(1, rect.height));
    this.camera.updateProjectionMatrix();

    const car = getCarById(this.activeCarId);
    const paint = getPaintForCar(car, state.paints[car.id]);
    const labelText = this.drivingOff && this.wallDriverName ? this.wallDriverName : car.code;
    const isDriverWall = Boolean(this.drivingOff && this.wallDriverName);
    const wallKey = `${car.id}:${paint.id}:${labelText}:${isDriverWall}`;
    if (wallKey !== this.lastWallKey) {
      this.lastWallKey = wallKey;
      const old = this.wallMat.map;
      this.wallMat.map = createDiagonalWallTexture(labelText, paint.lightHex, isDriverWall);
      this.wallMat.needsUpdate = true;
      old?.dispose();
    }

    if (this.flashTimer > 0) this.flashTimer = Math.max(0, this.flashTimer - dt);

    if (this.drivingOff) {
      this.carDriveX += dt * 9.5;
    } else {
      this.carDriveX += (-0.65 - this.carDriveX) * Math.min(1, dt * 6);
    }

    CARS.forEach((c) => {
      const rig = this.rigs.get(c.id);
      if (!rig) return;
      rig.root.visible = c.id === this.activeCarId;
      if (rig.root.visible) {
        applyPaintToRig(rig, paint, false);
        stepPaintGlide(rig, dt);
        const flashOn = this.flashTimer > 0 ? Math.sin(this.flashTimer * 34) > 0 : true;
        setRigHeadlights(rig, flashOn);
        rig.root.position.x = this.carDriveX;
        const wheelSpin = this.drivingOff ? dt * 16 : (-0.65 - this.carDriveX) * 0.6;
        rig.wheels.forEach((w) => (w.rotation.x += wheelSpin));
      }
    });

    const isNarrow = rect.width < 820;
    this.camera.position.set(isNarrow ? -0.4 : 0.95, isNarrow ? 1.55 : 1.32, isNarrow ? 8.4 : 6.4);
    this.camera.lookAt(isNarrow ? -0.4 : 0.5, 0.72, 0);
  }

  public render(renderer: THREE.WebGLRenderer): void {
    renderer.render(this.scene, this.camera);
  }
}

export const bookRoom = new BookRoom();
