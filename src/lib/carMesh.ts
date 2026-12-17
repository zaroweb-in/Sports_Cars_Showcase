import * as THREE from 'three';
import type { CarPaint, CarSpec } from '@/data/cars';

export interface CarRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  paintMaterial: THREE.MeshPhysicalMaterial;
  stripeMaterial: THREE.MeshPhysicalMaterial;
  lampFrontMaterial: THREE.MeshStandardMaterial;
  lampRearMaterial: THREE.MeshStandardMaterial;
  wheels: THREE.Group[];
  frontPivots: THREE.Group[];
  paintTargetColor: THREE.Color;
  pressureMeshes: THREE.Mesh[];
  pressureOriginalMaterials: Map<THREE.Mesh, THREE.Material>;
  pressureMaterial: THREE.ShaderMaterial;
}

interface SharedMaterials {
  glass: THREE.MeshPhysicalMaterial;
  chrome: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  tyre: THREE.MeshStandardMaterial;
  rim: THREE.MeshStandardMaterial;
  caliper: THREE.MeshStandardMaterial;
  cabin: THREE.MeshStandardMaterial;
  shadowTex: THREE.Texture;
}

let sharedMats: SharedMaterials | null = null;

function createFloorShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 256, 28, 128, 256, 128);
  grad.addColorStop(0, 'rgba(0,0,0,0.88)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.52)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates an ambient-occlusion + panel-gap shading texture (pseudocode #6):
 * white on plain paint, darker along panel seams.
 */
function createPaintShadingTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle panel seam grid
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 2;
  for (let x = 64; x < 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 96; y < 512; y += 140) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Soft vertical AO falloff
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.75, 'rgba(235,238,242,1)');
  grad.addColorStop(1, 'rgba(180,185,194,1)');
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

let cachedShadingTex: THREE.CanvasTexture | null = null;

function getSharedMaterials(): SharedMaterials {
  if (sharedMats) return sharedMats;
  sharedMats = {
    glass: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#0c1016'),
      metalness: 0.1,
      roughness: 0.06,
      transmission: 0.35,
      transparent: true,
      opacity: 0.88,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.4,
    }),
    chrome: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d9dfe6'),
      metalness: 0.94,
      roughness: 0.14,
    }),
    rubber: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#13161b'),
      metalness: 0.12,
      roughness: 0.68,
    }),
    tyre: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#15171b'),
      metalness: 0.04,
      roughness: 0.84,
    }),
    rim: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#aeb6c2'),
      metalness: 0.88,
      roughness: 0.22,
    }),
    caliper: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#cc2020'),
      metalness: 0.35,
      roughness: 0.32,
    }),
    cabin: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#17191e'),
      metalness: 0.08,
      roughness: 0.78,
    }),
    shadowTex: createFloorShadowTexture(),
  };
  return sharedMats;
}

function createPressureShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vNormalDir;
      void main() {
        vLocalPos = position;
        vNormalDir = normalize(normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vNormalDir;
      void main() {
        // High pressure at front nose (+Z) and upward-facing aero zones, low pressure in roof wake
        float noseHit = smoothstep(0.4, 2.1, vLocalPos.z) * max(0.0, vNormalDir.z);
        float wingLoad = smoothstep(0.75, 1.25, vLocalPos.y) * step(vLocalPos.z, -1.1);
        float roofSuction = smoothstep(0.85, 1.28, vLocalPos.y) * max(0.0, vNormalDir.y) * (1.0 - step(vLocalPos.z, -1.1));
        float rearWake = smoothstep(-0.8, -2.2, vLocalPos.z);

        float pressure = clamp(0.48 + noseHit * 0.55 + wingLoad * 0.42 - roofSuction * 0.45 - rearWake * 0.25, 0.0, 1.0);

        vec3 lowCol = vec3(0.08, 0.38, 0.96);
        vec3 midCol = vec3(0.82, 0.88, 0.95);
        vec3 highCol = vec3(0.92, 0.16, 0.14);

        vec3 col = pressure < 0.5
          ? mix(lowCol, midCol, pressure * 2.0)
          : mix(midCol, highCol, (pressure - 0.5) * 2.0);

        float shade = 0.68 + 0.32 * max(0.0, dot(vNormalDir, normalize(vec3(0.4, 0.9, 0.5))));
        gl_FragColor = vec4(col * shade, 1.0);
      }
    `,
  });
}

function buildSideProfileShape(car: CarSpec): THREE.Shape {
  const { length, height, bodyStyle, openTop } = car.dimensions;
  const halfL = length * 0.5;
  const s = new THREE.Shape();

  // Build silhouette in (z -> x2d, y -> y2d), front facing +X in 2D shape then rotated to +Z
  const frontNoseY = bodyStyle === 'stealth-wedge' ? 0.22 : bodyStyle === 'compact-coupe' ? 0.32 : 0.26;
  const hoodEnd = halfL * (bodyStyle === 'mid-wedge' || bodyStyle === 'stealth-wedge' || bodyStyle === 'track-gt' ? 0.42 : 0.24);
  const hoodY = bodyStyle === 'compact-coupe' ? 0.78 : bodyStyle === 'hyper-gt' ? 0.68 : 0.66;
  const roofPeakX = bodyStyle === 'rear-cabrio' ? 0.05 : -0.15;
  const roofY = openTop ? height * 0.78 : height;
  const deckX = -halfL * (bodyStyle === 'compact-coupe' ? 0.68 : 0.78);
  const deckY = bodyStyle === 'compact-coupe' ? 0.88 : 0.78;
  const tailY = bodyStyle === 'stealth-wedge' ? 0.68 : 0.72;

  s.moveTo(-halfL, 0.22);
  s.lineTo(-halfL * 0.98, tailY);
  s.quadraticCurveTo(deckX, deckY, -halfL * 0.44, openTop ? 0.8 : roofY * 0.93);
  if (!openTop) {
    s.quadraticCurveTo(roofPeakX, roofY, hoodEnd * 0.65, hoodY + 0.05);
  } else {
    // Open top windscreen header + rear deck
    s.lineTo(-halfL * 0.22, 0.8);
    s.lineTo(0.18, 0.78);
    s.lineTo(0.38, roofY + 0.14);
    s.lineTo(hoodEnd * 0.78, hoodY + 0.02);
  }
  s.quadraticCurveTo(halfL * 0.75, hoodY * 0.84, halfL, frontNoseY + 0.14);
  s.lineTo(halfL * 0.98, 0.17);
  s.lineTo(-halfL * 0.96, 0.18);
  s.closePath();

  return s;
}

function createWheel(radius: number, mats: SharedMaterials, side: number): THREE.Group {
  const g = new THREE.Group();
  const tyreWidth = 0.27;

  const tyreGeo = new THREE.CylinderGeometry(radius, radius, tyreWidth, 28);
  tyreGeo.rotateZ(Math.PI / 2);
  const tyre = new THREE.Mesh(tyreGeo, mats.tyre);
  tyre.name = 'wheel__tyre';
  tyre.castShadow = true;
  g.add(tyre);

  // Inner rim barrel
  const rimBarrelGeo = new THREE.CylinderGeometry(radius * 0.7, radius * 0.7, tyreWidth * 0.84, 24);
  rimBarrelGeo.rotateZ(Math.PI / 2);
  const rimBarrel = new THREE.Mesh(rimBarrelGeo, mats.rubber);
  rimBarrel.name = 'wheel__rubber';
  g.add(rimBarrel);

  // 5-twin-spoke alloy star
  const spokeCount = 5;
  const hubGeo = new THREE.CylinderGeometry(radius * 0.18, radius * 0.18, tyreWidth * 0.9, 16);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, mats.rim);
  hub.name = 'wheel__rim';
  g.add(hub);

  const outerRingGeo = new THREE.TorusGeometry(radius * 0.67, radius * 0.032, 8, 28);
  outerRingGeo.rotateY(Math.PI / 2);
  const outerRing = new THREE.Mesh(outerRingGeo, mats.rim);
  outerRing.position.x = side * (tyreWidth * 0.42);
  outerRing.name = 'wheel__rim';
  g.add(outerRing);

  for (let i = 0; i < spokeCount; i++) {
    const angle = (i / spokeCount) * Math.PI * 2;
    for (const offset of [-0.09, 0.09]) {
      const spokeGeo = new THREE.BoxGeometry(0.025, radius * 0.56, 0.028);
      const spoke = new THREE.Mesh(spokeGeo, mats.rim);
      const a = angle + offset;
      spoke.position.set(
        side * (tyreWidth * 0.41),
        Math.cos(a) * radius * 0.36,
        Math.sin(a) * radius * 0.36
      );
      spoke.rotation.x = -a;
      spoke.name = 'wheel__rim';
      g.add(spoke);
    }
  }

  // Brake disc + caliper
  const discGeo = new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, 0.03, 20);
  discGeo.rotateZ(Math.PI / 2);
  const disc = new THREE.Mesh(discGeo, mats.chrome);
  disc.position.x = side * 0.02;
  disc.name = 'disc__chrome';
  g.add(disc);

  const caliperGeo = new THREE.BoxGeometry(0.06, radius * 0.24, radius * 0.14);
  const caliper = new THREE.Mesh(caliperGeo, mats.caliper);
  caliper.position.set(side * 0.04, radius * 0.14, -radius * 0.28);
  caliper.name = 'caliper__caliper';
  g.add(caliper);

  return g;
}

export function buildCarRig(car: CarSpec, initialPaint: CarPaint): CarRig {
  const mats = getSharedMaterials();
  if (!cachedShadingTex) {
    cachedShadingTex = createPaintShadingTexture();
  }

  const root = new THREE.Group();
  root.name = `car_${car.id}`;

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const paintMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialPaint.hex),
    map: cachedShadingTex,
    metalness: initialPaint.metalness,
    roughness: initialPaint.roughness,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.5,
  });

  const stripeMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialPaint.stripeHex ?? initialPaint.hex),
    metalness: 0.45,
    roughness: 0.18,
    clearcoat: 0.9,
  });

  const lampFrontMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f7fbff'),
    emissive: new THREE.Color('#e8f2ff'),
    emissiveIntensity: 3.2,
    roughness: 0.1,
  });

  const lampRearMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ff1e24'),
    emissive: new THREE.Color('#ff1820'),
    emissiveIntensity: 2.6,
    roughness: 0.12,
  });

  const { length, width, height, wheelbase, wheelRadius, hasWing, openTop, bodyStyle } = car.dimensions;
  const halfL = length * 0.5;
  const halfW = width * 0.5;

  // Main body extrusion along X, then centered and rotated so +Z is forward
  const profile = buildSideProfileShape(car);
  const extrudeWidth = width * 0.86;
  const bodyGeo = new THREE.ExtrudeGeometry(profile, {
    depth: extrudeWidth,
    bevelEnabled: true,
    bevelThickness: width * 0.065,
    bevelSize: 0.045,
    bevelSegments: 5,
    curveSegments: 18,
  });
  bodyGeo.translate(0, 0, -extrudeWidth * 0.5);
  bodyGeo.rotateY(-Math.PI / 2); // +X of 2D profile becomes +Z (front)

  const mainBody = new THREE.Mesh(bodyGeo, paintMaterial);
  mainBody.name = 'body__paint';
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  bodyGroup.add(mainBody);

  // Flared front & rear fender haunches
  const archPositions = [
    [halfW * 0.84, wheelRadius + 0.04, wheelbase * 0.5],
    [-halfW * 0.84, wheelRadius + 0.04, wheelbase * 0.5],
    [halfW * 0.87, wheelRadius + 0.05, -wheelbase * 0.5],
    [-halfW * 0.87, wheelRadius + 0.05, -wheelbase * 0.5],
  ];
  for (const [ax, ay, az] of archPositions) {
    const fenderGeo = new THREE.CylinderGeometry(wheelRadius + 0.11, wheelRadius + 0.13, 0.28, 22, 1, false, 0, Math.PI);
    fenderGeo.rotateZ(Math.PI / 2);
    fenderGeo.rotateX(-Math.PI / 2);
    const fender = new THREE.Mesh(fenderGeo, paintMaterial);
    fender.position.set(ax, ay, az);
    fender.name = 'fender__paint';
    fender.castShadow = true;
    bodyGroup.add(fender);
  }

  // Cabin glass canopy or cabrio windshield
  if (!openTop) {
    const cabinGeo = new THREE.BoxGeometry(width * 0.72, height * 0.34, length * 0.44);
    const cabinMesh = new THREE.Mesh(cabinGeo, mats.glass);
    cabinMesh.position.set(0, height * 0.81, bodyStyle === 'compact-coupe' ? -0.18 : 0.02);
    cabinMesh.scale.set(1, 1, 1);
    cabinMesh.name = 'cabin__glass';
    bodyGroup.add(cabinMesh);
  } else {
    // Windscreen + dark open cabin tub
    const screenGeo = new THREE.BoxGeometry(width * 0.7, 0.32, 0.05);
    const screen = new THREE.Mesh(screenGeo, mats.glass);
    screen.position.set(0, height * 0.76, 0.36);
    screen.rotation.x = -0.95;
    screen.name = 'windscreen__glass';
    bodyGroup.add(screen);

    const tubGeo = new THREE.BoxGeometry(width * 0.68, 0.22, 1.05);
    const tub = new THREE.Mesh(tubGeo, mats.cabin);
    tub.position.set(0, 0.68, -0.12);
    tub.name = 'interior__cabin';
    bodyGroup.add(tub);

    // Twin roll hoops
    for (const sx of [-0.32, 0.32]) {
      const hoopGeo = new THREE.TorusGeometry(0.11, 0.024, 8, 16, Math.PI);
      const hoop = new THREE.Mesh(hoopGeo, mats.chrome);
      hoop.position.set(sx, 0.84, -0.58);
      hoop.name = 'hoop__chrome';
      bodyGroup.add(hoop);
    }
  }

  // Signature accent / C-blade / livery stripes
  if (car.id === 'chiron') {
    for (const sx of [-halfW * 0.91, halfW * 0.91]) {
      const cGeo = new THREE.TorusGeometry(0.46, 0.032, 10, 26, Math.PI * 1.18);
      cGeo.rotateY(Math.PI / 2);
      const cLine = new THREE.Mesh(cGeo, stripeMaterial);
      cLine.position.set(sx, 0.62, -0.08);
      cLine.name = 'cline__stripe';
      bodyGroup.add(cLine);
    }
  } else if (car.id === 'i8' || car.id === 'm2') {
    for (const sx of [-halfW * 0.91, halfW * 0.91]) {
      const sillGeo = new THREE.BoxGeometry(0.05, 0.1, wheelbase * 0.86);
      const sill = new THREE.Mesh(sillGeo, stripeMaterial);
      sill.position.set(sx, 0.28, 0);
      sill.name = 'sill__stripe';
      bodyGroup.add(sill);
    }
  }

  // Front splitter & rear diffuser
  const splitterGeo = new THREE.BoxGeometry(width * 0.94, 0.05, 0.42);
  const splitter = new THREE.Mesh(splitterGeo, mats.rubber);
  splitter.position.set(0, 0.16, halfL - 0.16);
  splitter.name = 'splitter__rubber';
  bodyGroup.add(splitter);

  const diffuserGeo = new THREE.BoxGeometry(width * 0.9, 0.13, 0.36);
  const diffuser = new THREE.Mesh(diffuserGeo, mats.rubber);
  diffuser.position.set(0, 0.2, -halfL + 0.14);
  diffuser.name = 'diffuser__rubber';
  bodyGroup.add(diffuser);

  // Side skirts & mirrors
  for (const sx of [-halfW * 0.92, halfW * 0.92]) {
    const skirtGeo = new THREE.BoxGeometry(0.08, 0.07, wheelbase * 0.78);
    const skirt = new THREE.Mesh(skirtGeo, mats.rubber);
    skirt.position.set(sx, 0.18, 0);
    skirt.name = 'skirt__rubber';
    bodyGroup.add(skirt);

    const mirrorGeo = new THREE.BoxGeometry(0.14, 0.07, 0.16);
    const mirror = new THREE.Mesh(mirrorGeo, paintMaterial);
    mirror.position.set(sx * 1.04, 0.72, 0.46);
    mirror.name = 'mirror__paint';
    bodyGroup.add(mirror);
  }

  // Optional rear track wing (GT2, Chiron, 911)
  if (hasWing) {
    const wingSpan = width * (car.id === 'gt2' ? 0.96 : 0.84);
    const wingY = car.id === 'gt2' ? 0.98 : 0.88;
    const wingGeo = new THREE.BoxGeometry(wingSpan, 0.04, 0.26);
    const wing = new THREE.Mesh(wingGeo, mats.rubber);
    wing.position.set(0, wingY, -halfL + 0.14);
    wing.rotation.x = 0.08;
    wing.name = 'wing__rubber';
    wing.castShadow = true;
    bodyGroup.add(wing);

    for (const sx of [-wingSpan * 0.32, wingSpan * 0.32]) {
      const pylonGeo = new THREE.BoxGeometry(0.03, 0.22, 0.14);
      const pylon = new THREE.Mesh(pylonGeo, mats.rubber);
      pylon.position.set(sx, wingY - 0.11, -halfL + 0.18);
      pylon.name = 'pylon__rubber';
      bodyGroup.add(pylon);
    }
  }

  // Front LED Headlights
  for (const sx of [-halfW * 0.68, halfW * 0.68]) {
    const hlGeo =
      bodyStyle === 'rear-cabrio'
        ? new THREE.CylinderGeometry(0.1, 0.1, 0.06, 16)
        : new THREE.BoxGeometry(0.26, 0.065, 0.12);
    if (bodyStyle === 'rear-cabrio') hlGeo.rotateX(Math.PI / 2);
    const hl = new THREE.Mesh(hlGeo, lampFrontMaterial);
    hl.position.set(sx, 0.48, halfL - 0.06);
    hl.name = 'headlamp__lamp_front';
    bodyGroup.add(hl);
  }

  // Rear LED Taillights
  if (bodyStyle === 'rear-cabrio' || bodyStyle === 'hyper-gt' || bodyStyle === 'track-gt') {
    const barGeo = new THREE.BoxGeometry(width * 0.78, 0.045, 0.06);
    const bar = new THREE.Mesh(barGeo, lampRearMaterial);
    bar.position.set(0, 0.62, -halfL + 0.02);
    bar.name = 'taillamp__lamp_rear';
    bodyGroup.add(bar);
  } else {
    for (const sx of [-halfW * 0.62, halfW * 0.62]) {
      const tlGeo = new THREE.BoxGeometry(0.32, 0.06, 0.06);
      const tl = new THREE.Mesh(tlGeo, lampRearMaterial);
      tl.position.set(sx, 0.6, -halfL + 0.02);
      tl.name = 'taillamp__lamp_rear';
      bodyGroup.add(tl);
    }
  }

  // Quad exhaust tips
  for (const sx of [-0.42, -0.3, 0.3, 0.42]) {
    const tipGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.1, 14);
    tipGeo.rotateX(Math.PI / 2);
    const tip = new THREE.Mesh(tipGeo, mats.chrome);
    tip.position.set(sx, 0.24, -halfL + 0.01);
    tip.name = 'exhaust__chrome';
    bodyGroup.add(tip);
  }

  // 4 Wheels
  const wheels: THREE.Group[] = [];
  const frontPivots: THREE.Group[] = [];
  const wheelCoords: Array<{ x: number; z: number; isFront: boolean; side: number }> = [
    { x: halfW * 0.84, z: wheelbase * 0.5, isFront: true, side: 1 },
    { x: -halfW * 0.84, z: wheelbase * 0.5, isFront: true, side: -1 },
    { x: halfW * 0.86, z: -wheelbase * 0.5, isFront: false, side: 1 },
    { x: -halfW * 0.86, z: -wheelbase * 0.5, isFront: false, side: -1 },
  ];

  for (const wc of wheelCoords) {
    const pivot = new THREE.Group();
    pivot.position.set(wc.x, wheelRadius, wc.z);
    const w = createWheel(wheelRadius, mats, wc.side);
    pivot.add(w);
    root.add(pivot);
    wheels.push(w);
    if (wc.isFront) frontPivots.push(pivot);
  }

  // Soft floor contact shadow plane
  const shadowGeo = new THREE.PlaneGeometry(width * 1.38, length * 1.24);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: mats.shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.position.y = 0.008;
  shadowPlane.name = 'shadow__ground';
  root.add(shadowPlane);

  // Collect paint-replaceable meshes for Wind Tunnel pressure visualization
  const pressureMeshes: THREE.Mesh[] = [];
  const pressureOriginalMaterials = new Map<THREE.Mesh, THREE.Material>();
  bodyGroup.traverse((obj) => {
    if (obj instanceof THREE.Mesh && (obj.name.endsWith('__paint') || obj.name.endsWith('__stripe'))) {
      pressureMeshes.push(obj);
      pressureOriginalMaterials.set(obj, obj.material as THREE.Material);
    }
  });

  const pressureMaterial = createPressureShaderMaterial();

  return {
    root,
    bodyGroup,
    paintMaterial,
    stripeMaterial,
    lampFrontMaterial,
    lampRearMaterial,
    wheels,
    frontPivots,
    paintTargetColor: new THREE.Color(initialPaint.hex),
    pressureMeshes,
    pressureOriginalMaterials,
    pressureMaterial,
  };
}

export function applyPaintToRig(rig: CarRig, paint: CarPaint, instant = false): void {
  rig.paintTargetColor.set(paint.hex);
  rig.paintMaterial.metalness = paint.metalness;
  rig.paintMaterial.roughness = paint.roughness;
  rig.stripeMaterial.color.set(paint.stripeHex ?? paint.hex);
  if (instant) {
    rig.paintMaterial.color.copy(rig.paintTargetColor);
  }
}

export function stepPaintGlide(rig: CarRig, dt: number): void {
  const factor = 1 - Math.exp(-7.5 * dt);
  rig.paintMaterial.color.lerp(rig.paintTargetColor, factor);
}

export function setRigHeadlights(rig: CarRig, on: boolean): void {
  rig.lampFrontMaterial.emissiveIntensity = on ? 3.2 : 0.12;
  rig.lampRearMaterial.emissiveIntensity = on ? 2.6 : 0.18;
}

export function setRigPressureView(rig: CarRig, enabled: boolean): void {
  for (const mesh of rig.pressureMeshes) {
    mesh.material = enabled
      ? rig.pressureMaterial
      : rig.pressureOriginalMaterials.get(mesh) ?? rig.paintMaterial;
  }
}

/**
 * Generates an inline SVG data URI side profile for No-WebGL fallback and car selector cards.
 */
export function getCarSideSvgDataUrl(car: CarSpec, paint: CarPaint): string {
  const isCabrio = car.dimensions.openTop;
  const hasWing = car.dimensions.hasWing;
  const accent = paint.stripeHex ?? paint.hex;
  const roofPath = isCabrio
    ? 'M 64 56 L 96 56 L 122 39 L 138 52'
    : 'M 46 56 Q 76 32 118 35 Q 144 43 160 54';

  const wingSvg = hasWing
    ? `<path d="M 22 44 L 40 46 L 38 56 L 32 56 L 32 47 L 20 46 Z" fill="#181c22"/>`
    : '';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 90">
    <ellipse cx="110" cy="76" rx="88" ry="6" fill="rgba(0,0,0,0.45)"/>
    ${wingSvg}
    <path d="M 24 63 L 26 52 Q 44 48 64 52 ${roofPath.replace('M ', 'L ')} L 188 57 Q 198 61 196 67 L 172 68 A 14 14 0 0 0 144 68 L 76 68 A 14 14 0 0 0 48 68 L 24 66 Z" fill="${paint.hex}" stroke="rgba(255,255,255,0.22)" stroke-width="1"/>
    <path d="M 78 52 Q 96 38 122 39 L 144 52 Z" fill="#10151d" opacity="0.88"/>
    <rect x="78" y="61" width="62" height="4" rx="2" fill="${accent}" opacity="0.85"/>
    <circle cx="62" cy="67" r="12.5" fill="#14171c" stroke="#aeb6c2" stroke-width="2.5"/>
    <circle cx="62" cy="67" r="5" fill="#aeb6c2"/>
    <circle cx="158" cy="67" r="12.5" fill="#14171c" stroke="#aeb6c2" stroke-width="2.5"/>
    <circle cx="158" cy="67" r="5" fill="#aeb6c2"/>
    <rect x="184" y="56" width="10" height="3.5" rx="1.5" fill="#f3f8ff"/>
    <rect x="24" y="53" width="8" height="3" rx="1" fill="#ff2a2a"/>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
