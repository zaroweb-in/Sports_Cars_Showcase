import * as THREE from 'three';
import * as CANNON from 'cannon-es';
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

interface LetterEntity {
  char: string;
  mesh: THREE.Mesh;
  body: CANNON.Body;
  homePos: THREE.Vector3;
  down: boolean;
}

function createLetterMesh(char: string): { mesh: THREE.Mesh; halfExtents: CANNON.Vec3 } {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f2f4f7';
  ctx.fillRect(0, 0, 256, 256);

  // Motorsport racing stripe wrapping around the 3D letter
  ctx.fillStyle = '#1c69d4';
  ctx.fillRect(0, 108, 256, 14);
  ctx.fillStyle = '#0e3c80';
  ctx.fillRect(0, 122, 256, 12);
  ctx.fillStyle = '#d92b2b';
  ctx.fillRect(0, 134, 256, 14);

  const stripeTex = new THREE.CanvasTexture(canvas);
  stripeTex.colorSpace = THREE.SRGBColorSpace;

  // Build crisp extruded letter shape
  const s = new THREE.Shape();
  const w = 1.45;
  const h = 2.05;
  const hw = w * 0.5;
  s.moveTo(-hw, 0);
  s.lineTo(hw, 0);
  s.lineTo(hw, h);
  s.lineTo(-hw, h);
  s.closePath();

  const geo = new THREE.BoxGeometry(w, h, 0.56);
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 256;
  faceCanvas.height = 256;
  const fctx = faceCanvas.getContext('2d')!;
  fctx.fillStyle = '#0d1016';
  fctx.fillRect(0, 0, 256, 256);
  fctx.fillStyle = '#f2f4f7';
  fctx.font = '800 210px Archivo, Arial, sans-serif';
  fctx.textAlign = 'center';
  fctx.textBaseline = 'middle';
  fctx.fillText(char, 128, 138);
  // Add racing stripe band
  fctx.fillStyle = '#1c69d4';
  fctx.fillRect(0, 112, 256, 10);
  fctx.fillStyle = '#d92b2b';
  fctx.fillRect(0, 122, 256, 10);

  const frontTex = new THREE.CanvasTexture(faceCanvas);
  frontTex.colorSpace = THREE.SRGBColorSpace;

  const sideMat = new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.35, metalness: 0.15 });
  const frontMat = new THREE.MeshStandardMaterial({ map: frontTex, roughness: 0.25, metalness: 0.18 });
  const mesh = new THREE.Mesh(geo, [sideMat, sideMat, sideMat, sideMat, frontMat, frontMat]);
  mesh.castShadow = true;
  return { mesh, halfExtents: new CANNON.Vec3(w * 0.5, h * 0.5, 0.28) };
}

export class EndRoom implements SceneRoom {
  public id = 'end';
  public built = false;

  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.2, 90);
  private world = new CANNON.World({ gravity: new CANNON.Vec3(0, -18, 0) });
  private letters: LetterEntity[] = [];
  private rigs = new Map<CarId, CarRig>();
  private carBody: CANNON.Body | null = null;
  private carPos = new THREE.Vector3(-4.5, 0, 3.2);
  private carHeading = 0.65;
  private carSpeed = 0;
  private targetPoint: THREE.Vector3 | null = null;
  private targetRing = new THREE.Mesh(
    new THREE.RingGeometry(0.35, 0.48, 28),
    new THREE.MeshBasicMaterial({ color: '#1c69d4', side: THREE.DoubleSide })
  );
  private raycaster = new THREE.Raycaster();
  private floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private downCount = 0;
  private onDownCountChange?: (count: number) => void;

  public setDownListener(cb: (count: number) => void): void {
    this.onDownCountChange = cb;
  }

  public setDriveTargetFromScreen(normX: number, normY: number): void {
    const ndc = new THREE.Vector2(normX * 2 - 1, -(normY * 2 - 1));
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.floorPlane, hit)) {
      hit.x = THREE.MathUtils.clamp(hit.x, -10.5, 10.5);
      hit.z = THREE.MathUtils.clamp(hit.z, -6.5, 6.5);
      this.targetPoint = hit;
      this.targetRing.position.set(hit.x, 0.02, hit.z);
      this.targetRing.visible = true;
    }
  }

  public standLettersUp(): void {
    this.letters.forEach((l) => {
      l.body.position.set(l.homePos.x, l.homePos.y, l.homePos.z);
      l.body.quaternion.set(0, 0, 0, 1);
      l.body.velocity.set(0, 0, 0);
      l.body.angularVelocity.set(0, 0, 0);
      l.down = false;
    });
    this.downCount = 0;
    this.onDownCountChange?.(0);
  }

  public build(): void {
    this.scene.clear();
    this.rigs.clear();
    this.letters = [];
    this.world = new CANNON.World({ gravity: new CANNON.Vec3(0, -18, 0) });
    this.scene.background = new THREE.Color('#070a0f');
    if (stageEngine.envMap) {
      this.scene.environment = stageEngine.envMap;
    }

    this.scene.add(new THREE.HemisphereLight('#a9c2e8', '#070a0f', 0.8));
    const spot = new THREE.SpotLight('#eef5ff', 4.5, 40, 0.75, 0.45);
    spot.position.set(0, 12, 6);
    spot.castShadow = true;
    this.scene.add(spot);

    // Reflective hall floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 32),
      new THREE.MeshStandardMaterial({
        color: '#0a0d13',
        metalness: 0.76,
        roughness: 0.22,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Painted parking stall box under LINE
    const boxOutline = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-7.6, 0.015, -1.8),
        new THREE.Vector3(7.6, 0.015, -1.8),
        new THREE.Vector3(7.6, 0.015, 0.9),
        new THREE.Vector3(-7.6, 0.015, 0.9),
      ]),
      new THREE.LineBasicMaterial({ color: '#8f98a6', transparent: true, opacity: 0.55 })
    );
    this.scene.add(boxOutline);

    this.targetRing.rotation.x = -Math.PI / 2;
    this.targetRing.visible = false;
    this.scene.add(this.targetRing);

    // Physics ground
    const groundBody = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() });
    groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    this.world.addBody(groundBody);

    // Kinematic car collider body
    this.carBody = new CANNON.Body({
      mass: 0,
      type: CANNON.Body.KINEMATIC,
      shape: new CANNON.Box(new CANNON.Vec3(0.95, 0.65, 2.2)),
    });
    this.world.addBody(this.carBody);

    // 7 extruded BAYLINE letters
    const word = 'BAYLINE'.split('');
    word.forEach((char, idx) => {
      const { mesh, halfExtents } = createLetterMesh(char);
      const x = (idx - 3) * 1.95;
      const home = new THREE.Vector3(x, halfExtents.y + 0.02, -0.5);
      mesh.position.copy(home);
      this.scene.add(mesh);

      const body = new CANNON.Body({
        mass: 42,
        shape: new CANNON.Box(halfExtents),
        position: new CANNON.Vec3(home.x, home.y, home.z),
        linearDamping: 0.25,
        angularDamping: 0.35,
      });
      this.world.addBody(body);

      this.letters.push({ char, mesh, body, homePos: home, down: false });
    });

    // Build all 7 selectable drivable cars
    const state = getState();
    CARS.forEach((car) => {
      const paint = getPaintForCar(car, state.paints[car.id]);
      const rig = buildCarRig(car, paint);
      rig.root.visible = car.id === state.footerCarId;
      this.scene.add(rig.root);
      this.rigs.set(car.id, rig);
    });
  }

  public update(_progress: number, dt: number, rect: DOMRect): void {
    const state = getState();
    const car = getCarById(state.footerCarId);
    const paint = getPaintForCar(car, state.paints[car.id]);

    this.camera.aspect = Math.max(0.1, rect.width / Math.max(1, rect.height));
    this.camera.updateProjectionMatrix();

    const isNarrow = rect.width < 760;
    this.camera.position.set(0, isNarrow ? 9.5 : 6.4, isNarrow ? 15.5 : 11.4);
    this.camera.lookAt(0, 0.7, -0.3);

    // Ackermann-style car steering & acceleration based on real 0-100 time (pseudocode #18)
    const maxSpeed = 12 - car.zeroToHundred * 1.1; // faster 0-100 -> quicker car
    const accel = 26 / car.zeroToHundred;

    if (this.targetPoint) {
      const dx = this.targetPoint.x - this.carPos.x;
      const dz = this.targetPoint.z - this.carPos.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.45) {
        this.carSpeed *= Math.exp(-9 * dt);
        if (Math.abs(this.carSpeed) < 0.1) {
          this.carSpeed = 0;
          this.targetPoint = null;
          this.targetRing.visible = false;
        }
      } else {
        const desiredAngle = Math.atan2(dx, dz);
        let diff = desiredAngle - this.carHeading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;

        // Reverse when target is clearly behind the car
        const reverse = Math.abs(diff) > Math.PI * 0.65 && dist < 4.5;
        const steerAngle = reverse
          ? Math.atan2(-dx, -dz) - this.carHeading
          : diff;
        let normSteer = steerAngle;
        while (normSteer > Math.PI) normSteer -= Math.PI * 2;
        while (normSteer < -Math.PI) normSteer += Math.PI * 2;

        const targetVel = reverse ? -4.2 : Math.min(maxSpeed, dist * 2.2);
        this.carSpeed += THREE.MathUtils.clamp(targetVel - this.carSpeed, -accel * dt, accel * dt);
        const turnRate = THREE.MathUtils.clamp(normSteer, -1.6, 1.6) * (Math.abs(this.carSpeed) * 0.34);
        this.carHeading += turnRate * dt;
      }
    } else {
      this.carSpeed *= Math.exp(-5 * dt);
    }

    this.carPos.x = THREE.MathUtils.clamp(this.carPos.x + Math.sin(this.carHeading) * this.carSpeed * dt, -11, 11);
    this.carPos.z = THREE.MathUtils.clamp(this.carPos.z + Math.cos(this.carHeading) * this.carSpeed * dt, -7, 7);

    if (this.carBody) {
      this.carBody.position.set(this.carPos.x, 0.65, this.carPos.z);
      this.carBody.quaternion.setFromEuler(0, this.carHeading, 0);
    }

    CARS.forEach((c) => {
      const rig = this.rigs.get(c.id);
      if (!rig) return;
      rig.root.visible = c.id === state.footerCarId;
      if (rig.root.visible) {
        applyPaintToRig(rig, paint, false);
        stepPaintGlide(rig, dt);
        setRigHeadlights(rig, true);
        rig.root.position.copy(this.carPos);
        rig.root.rotation.y = this.carHeading;
        rig.wheels.forEach((w) => (w.rotation.x += this.carSpeed * dt * 2.8));
      }
    });

    // Step physics world & check fallen letters
    this.world.step(1 / 60, dt, 3);
    let currentDown = 0;
    const upVec = new THREE.Vector3(0, 1, 0);
    for (const l of this.letters) {
      l.mesh.position.set(l.body.position.x, l.body.position.y, l.body.position.z);
      l.mesh.quaternion.set(l.body.quaternion.x, l.body.quaternion.y, l.body.quaternion.z, l.body.quaternion.w);
      const localUp = upVec.clone().applyQuaternion(l.mesh.quaternion);
      const fallen = localUp.y < 0.72 || l.mesh.position.y < 0.78;
      l.down = fallen;
      if (fallen) currentDown++;
    }
    if (currentDown !== this.downCount) {
      this.downCount = currentDown;
      this.onDownCountChange?.(currentDown);
    }
  }

  public render(renderer: THREE.WebGLRenderer): void {
    renderer.render(this.scene, this.camera);
  }
}

export const endRoom = new EndRoom();
