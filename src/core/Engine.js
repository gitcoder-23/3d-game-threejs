import * as THREE from 'three';

/**
 * Core Three.js rendering and fixed-timestep simulation engine.
 * Decouples physics stability (60Hz fixed step) from variable display refresh rates.
 */
export class Engine {
  /**
   * @param {HTMLElement} container
   */
  constructor(container) {
    this.container = container;
    this.FIXED_DT = 1 / 60;
    this.accumulator = 0;
    this.lastTime = 0;
    this.rafId = null;
    this.running = false;

    this.onFixedUpdate = null;
    this.onRender = null;

    // Scene & Atmosphere (Golden-hour sunset motorsport vibe)
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c1428);
    this.scene.fog = new THREE.FogExp2(0x142038, 0.0022);

    // Camera
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.3, 900);

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    container.appendChild(this.renderer.domElement);

    this._setupLighting();
    this._setupSkyDome();

    // Responsive resize
    this._resizeObserver = new ResizeObserver(() => this._handleResize());
    this._resizeObserver.observe(container);
    window.addEventListener('resize', () => this._handleResize());
  }

  _setupLighting() {
    // Sky/Ground ambient fill
    const hemiLight = new THREE.HemisphereLight(0x8ec5fc, 0x1e293b, 0.85);
    this.scene.add(hemiLight);

    // Warm directional sun light with dynamic shadow frustum
    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
    this.sunLight.position.set(120, 140, 80);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 360;
    const d = 85;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;

    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Subtle cool rim fill from opposite side
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.55);
    rimLight.position.set(-100, 60, -120);
    this.scene.add(rimLight);
  }

  _setupSkyDome() {
    // Procedural gradient sky dome shader
    const skyGeo = new THREE.SphereGeometry(520, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x070d1f) },
        midColor: { value: new THREE.Color(0x162b4d) },
        horizonColor: { value: new THREE.Color(0xeb6b40) },
      },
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
          vec3 col = mix(horizonColor, midColor, smoothstep(-0.02, 0.22, h));
          col = mix(col, topColor, smoothstep(0.22, 0.78, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(sky);
  }

  /**
   * Keep shadow camera centered near the player car for crisp shadows everywhere on track.
   * @param {THREE.Vector3} targetPos
   */
  updateShadowTarget(targetPos) {
    this.sunLight.position.set(targetPos.x + 90, targetPos.y + 120, targetPos.z + 65);
    this.sunLight.target.position.copy(targetPos);
    this.sunLight.target.updateMatrixWorld();
  }

  _handleResize() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    if (width === 0 || height === 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  /**
   * Start the main loop.
   * @param {(dt: number) => void} fixedUpdateFn
   * @param {(dt: number, alpha: number) => void} renderFn
   */
  start(fixedUpdateFn, renderFn) {
    this.onFixedUpdate = fixedUpdateFn;
    this.onRender = renderFn;
    this.running = true;
    this.lastTime = performance.now();

    const loop = (now) => {
      if (!this.running) return;
      this.rafId = requestAnimationFrame(loop);

      const frameDt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;

      this.accumulator += frameDt;
      while (this.accumulator >= this.FIXED_DT) {
        if (this.onFixedUpdate) this.onFixedUpdate(this.FIXED_DT);
        this.accumulator -= this.FIXED_DT;
      }

      const alpha = this.accumulator / this.FIXED_DT;
      if (this.onRender) this.onRender(frameDt, alpha);
      this.renderer.render(this.scene, this.camera);
    };

    this.rafId = requestAnimationFrame(loop);
  }

  dispose() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this._resizeObserver.disconnect();
    this.renderer.dispose();
  }
}
