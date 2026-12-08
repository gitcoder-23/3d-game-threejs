import * as THREE from 'three';

export interface CarModel {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  setLivery: (primaryColor: number, accentColor: number, caliperColor?: number) => void;
  setBossGlow: (enabled: boolean, colorHex?: number) => void;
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
 * Functional 3D Hypercar / GT3 Supercar builder.
 * Uses sculpted ExtrudeGeometry silhouette, MeshPhysicalMaterial clearcoat paint,
 * multi-spoke alloy wheels with brake calipers, and dynamic LED lighting.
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

  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    color: primaryColor,
    metalness: 0.72,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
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

  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x060b14,
    metalness: 0.9,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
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

  // 1. Sculpted Side-Profile Extruded Chassis (-Z is forward)
  const profile = new THREE.Shape();
  profile.moveTo(-2.15, 0.24); // Front nose tip
  profile.lineTo(-1.95, 0.52); // Front bumper lip
  profile.lineTo(-1.15, 0.74); // Sculpted hood
  profile.lineTo(-0.45, 1.14); // Windshield rake
  profile.lineTo(0.45, 1.16);  // Roofline
  profile.lineTo(1.55, 0.88);  // Fastback engine cover
  profile.lineTo(2.14, 0.76);  // Rear deck
  profile.lineTo(2.18, 0.34);  // Rear fascia
  profile.lineTo(1.85, 0.22);  // Rear diffuser
  profile.lineTo(-2.15, 0.24);

  const chassisGeo = new THREE.ExtrudeGeometry(profile, {
    depth: 1.72,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.1,
    bevelSegments: 3,
  });
  // Rotate so profile X -> Z, Y -> Y, Extrude Z -> X
  chassisGeo.rotateY(-Math.PI / 2);
  chassisGeo.translate(0.86, 0, 0);

  const mainChassis = new THREE.Mesh(chassisGeo, bodyMaterial);
  mainChassis.castShadow = true;
  mainChassis.receiveShadow = true;
  bodyGroup.add(mainChassis);

  // 2. Sculpted Cockpit Glass Canopy
  const cabinProfile = new THREE.Shape();
  cabinProfile.moveTo(-1.05, 0.74);
  cabinProfile.lineTo(-0.42, 1.15);
  cabinProfile.lineTo(0.46, 1.17);
  cabinProfile.lineTo(1.32, 0.88);
  cabinProfile.lineTo(-1.05, 0.74);

  const cabinGeo = new THREE.ExtrudeGeometry(cabinProfile, {
    depth: 1.36,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  cabinGeo.rotateY(-Math.PI / 2);
  cabinGeo.translate(0.68, 0.02, 0);
  const cabinMesh = new THREE.Mesh(cabinGeo, glassMaterial);
  cabinMesh.castShadow = true;
  bodyGroup.add(cabinMesh);

  // 3. Center Racing Stripe & Roof Scoop
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 3.85), accentMaterial);
  stripe.position.set(0, 0.85, -0.1);
  bodyGroup.add(stripe);

  const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.75), carbonMaterial);
  scoop.position.set(0, 1.22, 0.2);
  bodyGroup.add(scoop);

  // 4. Widebody Side Skirts, Intakes & Wing Mirrors
  for (const side of [-1, 1]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 2.45), carbonMaterial);
    skirt.position.set(side * 1.04, 0.24, 0);
    bodyGroup.add(skirt);

    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.88), carbonMaterial);
    intake.position.set(side * 1.01, 0.54, 0.45);
    bodyGroup.add(intake);

    const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.08), carbonMaterial);
    mirrorArm.position.set(side * 0.98, 0.84, -0.58);
    bodyGroup.add(mirrorArm);

    const mirrorCap = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.16), bodyMaterial);
    mirrorCap.position.set(side * 1.1, 0.86, -0.56);
    bodyGroup.add(mirrorCap);

    // Sculpted Fender Flares
    for (const zPos of [-1.36, 1.38]) {
      const flare = new THREE.Mesh(
        new THREE.CylinderGeometry(0.47, 0.47, 0.24, 16, 1, false, 0, Math.PI),
        bodyMaterial
      );
      flare.rotation.z = Math.PI / 2;
      flare.rotation.y = side === 1 ? 0 : Math.PI;
      flare.position.set(side * 0.96, 0.38, zPos);
      bodyGroup.add(flare);
    }
  }

  // 5. Carbon Front Splitter + Canards + Rear Diffuser
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.08, 0.62), carbonMaterial);
  splitter.position.set(0, 0.2, -2.02);
  bodyGroup.add(splitter);

  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.18, 0.36), carbonMaterial);
  diffuser.position.set(0, 0.25, 2.1);
  bodyGroup.add(diffuser);

  for (let f = -2; f <= 2; f++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.38), carbonMaterial);
    fin.position.set(f * 0.36, 0.24, 2.14);
    bodyGroup.add(fin);
  }

  // 6. Dual-Element GT Rear Wing
  const mainWing = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.07, 0.44), carbonMaterial);
  mainWing.position.set(0, 1.28, 1.98);
  mainWing.rotation.x = -0.14;
  mainWing.castShadow = true;
  bodyGroup.add(mainWing);

  const upperFlap = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.05, 0.2), accentMaterial);
  upperFlap.position.set(0, 1.37, 2.14);
  upperFlap.rotation.x = -0.25;
  bodyGroup.add(upperFlap);

  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.48, 0.26), carbonMaterial);
    strut.position.set(side * 0.62, 1.04, 1.94);
    bodyGroup.add(strut);

    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.56), bodyMaterial);
    endplate.position.set(side * 1.1, 1.28, 2.0);
    bodyGroup.add(endplate);
  }

  // 7. Angular LED Headlights, Full-Width Rear Light Bar & Quad Exhausts
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 3.4,
  });
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.14), headMat);
    hl.position.set(side * 0.66, 0.54, -2.14);
    hl.rotation.y = side * -0.18;
    bodyGroup.add(hl);

    // Dual exhaust tips per side
    for (const exOffset of [0.34, 0.54]) {
      const ex = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.075, 0.2, 12),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.92, roughness: 0.15 })
      );
      ex.rotation.x = Math.PI / 2;
      ex.position.set(side * exOffset, 0.29, 2.22);
      bodyGroup.add(ex);
    }
  }

  // Full-width signature LED taillight bar
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.1, 0.08), brakeLightMaterial);
  tailBar.position.set(0, 0.66, 2.18);
  bodyGroup.add(tailBar);

  // Boss Underglow Strip (hidden unless Boss)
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

  // 7B. Dracula / Vampire Boss Kit (Fangs, Bat Wings, Demon Eyes, Twin Cannons)
  const draculaGroup = new THREE.Group();
  draculaGroup.visible = false;
  bodyGroup.add(draculaGroup);

  const fangMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0x991b1b,
    emissiveIntensity: 0.35,
    metalness: 0.4,
    roughness: 0.2,
  });
  const demonRedMat = new THREE.MeshStandardMaterial({
    color: 0xff0033,
    emissive: 0xff0022,
    emissiveIntensity: 4.0,
  });

  // Twin sharp Vampire Fangs jutting from front grille
  const fangGeo = new THREE.ConeGeometry(0.11, 0.68, 8);
  for (const side of [-1, 1]) {
    const fang = new THREE.Mesh(fangGeo, fangMat);
    fang.rotation.x = -Math.PI / 2 - 0.12;
    fang.position.set(side * 0.48, 0.32, -2.35);
    draculaGroup.add(fang);

    // Inner smaller fangs
    const smallFang = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.38, 6), fangMat);
    smallFang.rotation.x = -Math.PI / 2;
    smallFang.position.set(side * 0.22, 0.3, -2.26);
    draculaGroup.add(smallFang);

    // Glowing Blood-Red Demon Eyes
    const demonEye = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.11, 0.16), demonRedMat);
    demonEye.position.set(side * 0.66, 0.56, -2.16);
    demonEye.rotation.y = side * -0.22;
    demonEye.rotation.z = side * 0.14;
    draculaGroup.add(demonEye);

    // Jagged Gothic Bat-Wing Side Fins
    const batWing = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.45, 4), carbonMaterial);
    batWing.rotation.z = side * -1.15;
    batWing.rotation.x = -0.3;
    batWing.position.set(side * 1.28, 1.38, 1.88);
    draculaGroup.add(batWing);

    // Roof-mounted Twin Vampire Gatling Cannons
    const cannon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.09, 1.15, 10),
      carbonMaterial
    );
    cannon.rotation.x = Math.PI / 2;
    cannon.position.set(side * 0.42, 1.28, -0.15);
    draculaGroup.add(cannon);

    const muzzleGlow = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), demonRedMat);
    muzzleGlow.position.set(side * 0.42, 1.28, -0.74);
    draculaGroup.add(muzzleGlow);

    // Side Crimson Horns / Spikes
    const sideSpike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.55, 6), demonRedMat);
    sideSpike.rotation.z = side * -Math.PI / 2;
    sideSpike.position.set(side * 1.22, 0.48, 0.2);
    draculaGroup.add(sideSpike);
  }

  // 8. Multi-Spoke Alloy Wheels with Brake Discs & Calipers
  const tireGeo = new THREE.CylinderGeometry(0.39, 0.39, 0.34, 24);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.82, metalness: 0.12 });

  const rimGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.35, 16);
  rimGeo.rotateZ(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.18 });

  const spokeGeo = new THREE.BoxGeometry(0.36, 0.48, 0.045);
  const discGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.06, 16);
  discGeo.rotateZ(Math.PI / 2);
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

    // Stationary brake caliper inside wheel
    const caliper = new THREE.Mesh(caliperGeo, caliperMaterial);
    caliper.position.set(w.x > 0 ? -0.06 : 0.06, 0.08, 0.12);
    steerGroup.add(caliper);

    const spinGroup = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    spinGroup.add(tire);

    const rim = new THREE.Mesh(rimGeo, rimMat);
    spinGroup.add(rim);

    const disc = new THREE.Mesh(discGeo, carbonMaterial);
    spinGroup.add(disc);

    // 5-spoke star alloy pattern
    for (let s = 0; s < 5; s++) {
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.rotation.x = (s / 5) * Math.PI;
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
    if (caliper !== undefined) {
      caliperMaterial.color.setHex(caliper);
    }
  };

  const setBossGlow = (enabled: boolean, colorHex = 0xf43f5e): void => {
    underglowMesh.visible = enabled;
    underglowMat.color.setHex(colorHex);
  };

  const setDraculaMode = (enabled: boolean): void => {
    draculaGroup.visible = enabled;
    if (enabled) {
      bodyMaterial.color.setHex(0x450a0a);
      bodyMaterial.roughness = 0.28;
      accentMaterial.color.setHex(0xff0033);
      accentMaterial.emissive.setHex(0xff0022);
      accentMaterial.emissiveIntensity = 1.6;
      setBossGlow(true, 0xdc2626);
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
    for (const wg of wheelSpinGroups) {
      wg.rotation.x -= spinDelta;
    }
    for (const sg of frontSteerGroups) {
      sg.rotation.y = steerAngle;
    }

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
    setBossGlow,
    setDraculaMode,
    animate,
  };
}
