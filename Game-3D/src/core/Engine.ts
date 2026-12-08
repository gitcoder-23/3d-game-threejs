import * as THREE from 'three';
import type { BiomeTheme } from '../types/game';

export interface Engine {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  applyBiomeTheme: (biome: BiomeTheme) => void;
  updateShadowTarget: (targetPos: THREE.Vector3) => void;
  start: (fixedUpdateFn: (dt: number) => void, renderFn: (dt: number, alpha: number) => void) => void;
  dispose: () => void;
}

/**
 * Functional Three.js rendering & fixed-timestep (60Hz) simulation engine.
 */
export function createEngine(container: HTMLElement): Engine {
  const FIXED_DT = 1 / 60;
  let accumulator = 0;
  let lastTime = 0;
  let rafId: number | null = null;
  let running = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c1428);
  const fog = new THREE.FogExp2(0x142038, 0.0022);
  scene.fog = fog;

  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;
  const camera = new THREE.PerspectiveCamera(62, width / height, 0.3, 950);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  container.appendChild(renderer.domElement);

  // Lighting
  const hemiLight = new THREE.HemisphereLight(0x8ec5fc, 0x1e293b, 0.85);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
  sunLight.position.set(120, 140, 80);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 360;
  const d = 85;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.55);
  rimLight.position.set(-100, 60, -120);
  scene.add(rimLight);

  // Procedural Sky Dome
  const skyUniforms = {
    topColor: { value: new THREE.Color(0x070d1f) },
    midColor: { value: new THREE.Color(0x162b4d) },
    horizonColor: { value: new THREE.Color(0xeb6b40) },
  };
  const skyGeo = new THREE.SphereGeometry(540, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = mix(horizonColor, midColor, smoothstep(-0.02, 0.24, h));
        col = mix(col, topColor, smoothstep(0.24, 0.78, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  const applyBiomeTheme = (biome: BiomeTheme): void => {
    skyUniforms.topColor.value.setHex(biome.skyTop);
    skyUniforms.midColor.value.setHex(biome.skyMid);
    skyUniforms.horizonColor.value.setHex(biome.skyHorizon);
    fog.color.setHex(biome.fogColor);
    fog.density = biome.fogDensity;
    sunLight.color.setHex(biome.sunColor);
    sunLight.intensity = biome.sunIntensity;
    hemiLight.color.setHex(biome.hemiSky);
    hemiLight.groundColor.setHex(biome.hemiGround);
  };

  const updateShadowTarget = (targetPos: THREE.Vector3): void => {
    sunLight.position.set(targetPos.x + 90, targetPos.y + 120, targetPos.z + 65);
    sunLight.target.position.copy(targetPos);
    sunLight.target.updateMatrixWorld();
  };

  const handleResize = (): void => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    if (w === 0 || h === 0) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };

  const resizeObserver = new ResizeObserver(handleResize);
  resizeObserver.observe(container);
  window.addEventListener('resize', handleResize);

  const start = (
    fixedUpdateFn: (dt: number) => void,
    renderFn: (dt: number, alpha: number) => void
  ): void => {
    running = true;
    lastTime = performance.now();

    const loop = (now: number): void => {
      if (!running) return;
      rafId = requestAnimationFrame(loop);

      const frameDt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      accumulator += frameDt;
      while (accumulator >= FIXED_DT) {
        fixedUpdateFn(FIXED_DT);
        accumulator -= FIXED_DT;
      }

      const alpha = accumulator / FIXED_DT;
      renderFn(frameDt, alpha);
      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(loop);
  };

  const dispose = (): void => {
    running = false;
    if (rafId !== null) cancelAnimationFrame(rafId);
    resizeObserver.disconnect();
    window.removeEventListener('resize', handleResize);
    renderer.dispose();
  };

  return {
    scene,
    camera,
    renderer,
    applyBiomeTheme,
    updateShadowTarget,
    start,
    dispose,
  };
}
