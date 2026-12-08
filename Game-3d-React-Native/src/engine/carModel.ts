import * as THREE from 'three';

export interface CarModel {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  setLivery: (primaryColor: number, accentColor: number, caliperColor?: number) => void;
  setDraculaMode: (enabled: boolean) => void;
  animate: (
    dt: number,
    speed: number,
    steerAngle: number,
    lateralG: number,
    accelG: number,
    isBraking: boolean
  ) => void;
}

/**
 * Functional 3D Hypercar & Dracula Vampire Boss model compatible with Expo GL & Three.js.
 */
export function createCarModel(
  primaryColor = 0xe11d48,
  accentColor = 0xfda4af,
  caliperColor = 0xfacc15
): CarModel {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const frontSteerGroups: THREE.Group[] = [];
  const wheelSpinGroups: THREE.Group[] = [];

  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: primaryColor,
    metalness: 0.72,
    roughness: 0.2,
  });

  const accentMaterial = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.45,
    metalness: 0.5,
    roughness: 0.25,
  });

  const carbonMaterial = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.45,
    roughness: 0.48,
  });

  const glassMaterial = new THREE.MeshStandardMaterial({
    color: 0x060b14,
    metalness: 0.9,
    roughness: 0.08,
  });

  const brakeLightMaterial = new THREE.MeshStandardMaterial({
    color: 0xff1e38,
    emissive: 0xff0022,
    emissiveIntensity: 1.2,
  });

  const caliperMaterial = new THREE.MeshStandardMaterial({
    color: caliperColor,
    metalness: 0.6,
    roughness: 0.25,
  });

  // Sculpted Chassis
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.48, 4.35), bodyMaterial);
  lowerBody.position.set(0, 0.5, 0);
  bodyGroup.add(lowerBody);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.24, 1.55), bodyMaterial);
  hood.position.set(0, 0.72, -1.25);
  hood.rotation.x = 0.14;
  bodyGroup.add(hood);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.48, 1.95), glassMaterial);
  cabin.position.set(0, 0.96, 0.14);
  bodyGroup.add(cabin);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 4.1), accentMaterial);
  stripe.position.set(0, 0.85, -0.05);
  bodyGroup.add(stripe);

  const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.08, 0.6), carbonMaterial);
  splitter.position.set(0, 0.22, -2.02);
  bodyGroup.add(splitter);

  const mainWing = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.07, 0.42), carbonMaterial);
  mainWing.position.set(0, 1.28, 1.98);
  mainWing.rotation.x = -0.14;
  bodyGroup.add(mainWing);

  for (const side of [-1, 1]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 2.45), carbonMaterial);
    skirt.position.set(side * 1.04, 0.24, 0);
    bodyGroup.add(skirt);

    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.48, 0.24), carbonMaterial);
    strut.position.set(side * 0.62, 1.04, 1.94);
    bodyGroup.add(strut);

    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.54), bodyMaterial);
    endplate.position.set(side * 1.1, 1.28, 2.0);
    bodyGroup.add(endplate);
  }

  // Headlights & Taillight Bar
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 3.0,
  });
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.12), headMat);
    hl.position.set(side * 0.66, 0.54, -2.14);
    bodyGroup.add(hl);
  }
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.1, 0.08), brakeLightMaterial);
  tailBar.position.set(0, 0.64, 2.18);
  bodyGroup.add(tailBar);

  // Underglow
  const underglowMat = new THREE.MeshBasicMaterial({
    color: accentColor,
    transparent: true,
    opacity: 0.85,
  });
  const underglowMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 4.4), underglowMat);
  underglowMesh.rotation.x = -Math.PI / 2;
  underglowMesh.position.set(0, 0.06, 0);
  underglowMesh.visible = false;
  root.add(underglowMesh);

  // Dracula Vampire Boss Kit
  const draculaGroup = new THREE.Group();
  draculaGroup.visible = false;
  bodyGroup.add(draculaGroup);

  const fangMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0x991b1b,
    emissiveIntensity: 0.35,
  });
  const demonRedMat = new THREE.MeshStandardMaterial({
    color: 0xff0033,
    emissive: 0xff0022,
    emissiveIntensity: 4.0,
  });

  for (const side of [-1, 1]) {
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.68, 8), fangMat);
    fang.rotation.x = -Math.PI / 2 - 0.12;
    fang.position.set(side * 0.48, 0.32, -2.35);
    draculaGroup.add(fang);

    const demonEye = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.11, 0.16), demonRedMat);
    demonEye.position.set(side * 0.66, 0.56, -2.16);
    draculaGroup.add(demonEye);

    const batWing = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.45, 4), carbonMaterial);
    batWing.rotation.z = side * -1.15;
    batWing.rotation.x = -0.3;
    batWing.position.set(side * 1.28, 1.38, 1.88);
    draculaGroup.add(batWing);

    const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.15, 8), carbonMaterial);
    cannon.rotation.x = Math.PI / 2;
    cannon.position.set(side * 0.42, 1.28, -0.15);
    draculaGroup.add(cannon);
  }

  // Wheels
  const tireGeo = new THREE.CylinderGeometry(0.39, 0.39, 0.34, 18);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.82 });
  const rimGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.35, 12);
  rimGeo.rotateZ(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 });
  const spokeGeo = new THREE.BoxGeometry(0.36, 0.46, 0.05);
  const caliperGeo = new THREE.BoxGeometry(0.14, 0.16, 0.12);

  const wheelCoords = [
    { x: -1.0, y: 0.39, z: -1.36, isFront: true },
    { x: 1.0, y: 0.39, z: -1.36, isFront: true },
    { x: -1.0, y: 0.39, z: 1.38, isFront: false },
    { x: 1.0, y: 0.39, z: 1.38, isFront: false },
  ];

  for (const w of wheelCoords) {
    const steerGroup = new THREE.Group();
    steerGroup.position.set(w.x, w.y, w.z);

    const caliper = new THREE.Mesh(caliperGeo, caliperMaterial);
    caliper.position.set(w.x > 0 ? -0.06 : 0.06, 0.08, 0.12);
    steerGroup.add(caliper);

    const spinGroup = new THREE.Group();
    spinGroup.add(new THREE.Mesh(tireGeo, tireMat));
    spinGroup.add(new THREE.Mesh(rimGeo, rimMat));
    for (let s = 0; s < 4; s++) {
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.rotation.x = (s / 4) * Math.PI;
      spinGroup.add(spoke);
    }
    steerGroup.add(spinGroup);
    root.add(steerGroup);

    wheelSpinGroups.push(spinGroup);
    if (w.isFront) frontSteerGroups.push(steerGroup);
  }

  const setLivery = (primary: number, accent: number, caliper?: number): void => {
    bodyMaterial.color.setHex(primary);
    accentMaterial.color.setHex(accent);
    accentMaterial.emissive.setHex(accent);
    if (caliper !== undefined) caliperMaterial.color.setHex(caliper);
  };

  const setDraculaMode = (enabled: boolean): void => {
    draculaGroup.visible = enabled;
    underglowMesh.visible = enabled;
    if (enabled) {
      bodyMaterial.color.setHex(0x450a0a);
      accentMaterial.color.setHex(0xff0033);
      accentMaterial.emissive.setHex(0xff0022);
      underglowMat.color.setHex(0xdc2626);
    }
  };

  const animate = (
    dt: number,
    speed: number,
    steerAngle: number,
    lateralG: number,
    accelG: number,
    isBraking: boolean
  ): void => {
    const spinDelta = (speed / 0.39) * dt;
    for (const wg of wheelSpinGroups) wg.rotation.x -= spinDelta;
    for (const sg of frontSteerGroups) sg.rotation.y = steerAngle;

    const targetRoll = THREE.MathUtils.clamp(-lateralG * 0.042, -0.085, 0.085);
    const targetPitch = THREE.MathUtils.clamp(accelG * 0.028, -0.055, 0.055);
    bodyGroup.rotation.z += (targetRoll - bodyGroup.rotation.z) * Math.min(1, 10 * dt);
    bodyGroup.rotation.x += (targetPitch - bodyGroup.rotation.x) * Math.min(1, 10 * dt);

    brakeLightMaterial.emissiveIntensity = isBraking ? 4.5 : 1.2;
  };

  return {
    root,
    bodyGroup,
    setLivery,
    setDraculaMode,
    animate,
  };
}
