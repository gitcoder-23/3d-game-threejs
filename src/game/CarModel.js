import * as THREE from 'three';

export const CAR_LIVERIES = [
  { id: 'rosso', name: 'Rosso Corsa', primary: 0xe11d48, accent: 0xfda4af, hex: '#e11d48' },
  { id: 'cyber', name: 'Cyber Cyan', primary: 0x06b6d4, accent: 0x67e8f9, hex: '#06b6d4' },
  { id: 'solar', name: 'Solar Gold', primary: 0xf59e0b, accent: 0xfde68a, hex: '#f59e0b' },
  { id: 'emerald', name: 'Apex Neon', primary: 0x10b981, accent: 0x6ee7b7, hex: '#10b981' },
  { id: 'stealth', name: 'Stealth Matte', primary: 0x334155, accent: 0x38bdf8, hex: '#334155' },
];

/**
 * Procedural 3D GT3 Supercar mesh with animated steering, spinning wheels,
 * suspension body tilt group, dynamic brake lights, and exhaust anchor points.
 */
export class CarModel {
  /**
   * @param {number} [primaryColor=0xe11d48]
   * @param {number} [accentColor=0xfda4af]
   */
  constructor(primaryColor = 0xe11d48, accentColor = 0xfda4af) {
    this.root = new THREE.Group();
    this.bodyGroup = new THREE.Group(); // Pitches & rolls with suspension
    this.root.add(this.bodyGroup);

    /** @type {THREE.Group[]} */
    this.frontSteerGroups = [];
    /** @type {THREE.Group[]} */
    this.wheelSpinGroups = [];

    this.bodyMaterial = new THREE.MeshStandardMaterial({
      color: primaryColor,
      metalness: 0.65,
      roughness: 0.22,
    });

    this.accentMaterial = new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: 0.35,
      metalness: 0.4,
      roughness: 0.3,
    });

    this.brakeLightMaterial = new THREE.MeshStandardMaterial({
      color: 0xff1e38,
      emissive: 0xff0022,
      emissiveIntensity: 1.0,
    });

    this.exhaustOffsets = [
      new THREE.Vector3(-0.42, 0.32, 2.22),
      new THREE.Vector3(0.42, 0.32, 2.22),
    ];

    this._buildChassis();
    this._buildWheels();
  }

  /**
   * Update car livery colors dynamically (used in Main Menu showcase).
   * @param {number} primaryColor
   * @param {number} accentColor
   */
  setLivery(primaryColor, accentColor) {
    this.bodyMaterial.color.setHex(primaryColor);
    this.accentMaterial.color.setHex(accentColor);
    this.accentMaterial.emissive.setHex(accentColor);
  }

  _buildChassis() {
    const carbonMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.4,
      roughness: 0.55,
    });

    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x090d16,
      metalness: 0.9,
      roughness: 0.08,
    });

    // Main lower body
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.52, 4.35), this.bodyMaterial);
    lowerBody.position.set(0, 0.52, 0);
    lowerBody.castShadow = true;
    lowerBody.receiveShadow = true;
    this.bodyGroup.add(lowerBody);

    // Sloped front hood
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.24, 1.5), this.bodyMaterial);
    hood.position.set(0, 0.72, -1.25);
    hood.rotation.x = 0.14;
    hood.castShadow = true;
    this.bodyGroup.add(hood);

    // Racing stripe accent
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 4.32), this.accentMaterial);
    stripe.position.set(0, 0.79, 0);
    this.bodyGroup.add(stripe);

    // Aerodynamic cabin / cockpit
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.48, 1.95), glassMat);
    cabin.position.set(0, 0.96, 0.15);
    cabin.castShadow = true;
    this.bodyGroup.add(cabin);

    // Front carbon splitter
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.1, 0.55), carbonMat);
    splitter.position.set(0, 0.24, -2.05);
    this.bodyGroup.add(splitter);

    // Side skirts
    for (const side of [-1, 1]) {
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 2.5), carbonMat);
      skirt.position.set(side * 1.03, 0.28, 0);
      this.bodyGroup.add(skirt);
    }

    // Rear GT Wing
    const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.42), carbonMat);
    wingBlade.position.set(0, 1.24, 1.98);
    wingBlade.rotation.x = -0.12;
    wingBlade.castShadow = true;
    this.bodyGroup.add(wingBlade);

    for (const side of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.22), carbonMat);
      strut.position.set(side * 0.65, 1.0, 1.95);
      this.bodyGroup.add(strut);

      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.52), this.bodyMaterial);
      endplate.position.set(side * 1.06, 1.24, 1.98);
      this.bodyGroup.add(endplate);
    }

    // Twin LED Headlights
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe0f2fe,
      emissiveIntensity: 3.0,
    });
    for (const side of [-1, 1]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.12), headMat);
      hl.position.set(side * 0.68, 0.56, -2.16);
      this.bodyGroup.add(hl);

      // Rear tail/brake light bar
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.13, 0.1), this.brakeLightMaterial);
      tl.position.set(side * 0.65, 0.62, 2.18);
      this.bodyGroup.add(tl);

      // Exhaust tip
      const ex = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.1, 0.2, 10),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.2 })
      );
      ex.rotation.x = Math.PI / 2;
      ex.position.set(side * 0.42, 0.32, 2.2);
      this.bodyGroup.add(ex);
    }
  }

  _buildWheels() {
    const tireGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.32, 20);
    tireGeo.rotateZ(Math.PI / 2);
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85, metalness: 0.1 });

    const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.34, 10);
    rimGeo.rotateZ(Math.PI / 2);
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.2 });

    const spokeGeo = new THREE.BoxGeometry(0.35, 0.42, 0.06);

    const wheelCoords = [
      { x: -0.98, y: 0.38, z: -1.36, isFront: true },
      { x: 0.98, y: 0.38, z: -1.36, isFront: true },
      { x: -0.98, y: 0.38, z: 1.38, isFront: false },
      { x: 0.98, y: 0.38, z: 1.38, isFront: false },
    ];

    for (const w of wheelCoords) {
      const steerGroup = new THREE.Group();
      steerGroup.position.set(w.x, w.y, w.z);

      const spinGroup = new THREE.Group();
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = true;
      spinGroup.add(tire);

      const rim = new THREE.Mesh(rimGeo, rimMat);
      spinGroup.add(rim);

      const spoke1 = new THREE.Mesh(spokeGeo, this.accentMaterial);
      const spoke2 = new THREE.Mesh(spokeGeo, this.accentMaterial);
      spoke2.rotation.x = Math.PI / 2;
      spinGroup.add(spoke1, spoke2);

      steerGroup.add(spinGroup);
      this.root.add(steerGroup);

      this.wheelSpinGroups.push(spinGroup);
      if (w.isFront) {
        this.frontSteerGroups.push(steerGroup);
      }
    }
  }

  /**
   * Animate wheel spin, front steering angle, suspension pitch/roll, and brake lights.
   * @param {number} dt
   * @param {number} speed Forward speed in m/s
   * @param {number} steerAngle Radians
   * @param {number} lateralG Lateral acceleration for body roll
   * @param {number} accelG Longitudinal acceleration for squat/dive
   * @param {boolean} isBraking
   */
  animate(dt, speed, steerAngle, lateralG, accelG, isBraking) {
    // Wheel spin
    const spinDelta = (speed / 0.38) * dt;
    for (const wg of this.wheelSpinGroups) {
      wg.rotation.x -= spinDelta;
    }

    // Front wheel steering
    for (const sg of this.frontSteerGroups) {
      sg.rotation.y = steerAngle;
    }

    // Smooth suspension body roll & pitch
    const targetRoll = THREE.MathUtils.clamp(-lateralG * 0.045, -0.09, 0.09);
    const targetPitch = THREE.MathUtils.clamp(accelG * 0.03, -0.06, 0.06);
    this.bodyGroup.rotation.z += (targetRoll - this.bodyGroup.rotation.z) * Math.min(1, 10 * dt);
    this.bodyGroup.rotation.x += (targetPitch - this.bodyGroup.rotation.x) * Math.min(1, 10 * dt);

    // Dynamic brake light glow
    this.brakeLightMaterial.emissiveIntensity = isBraking ? 4.2 : 1.0;
  }
}
