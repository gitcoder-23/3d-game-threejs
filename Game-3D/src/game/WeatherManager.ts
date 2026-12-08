import * as THREE from 'three';
import type { BiomeTheme } from '../types/game';

export type WeatherKind = 'clear' | 'rain' | 'snow' | 'breeze';

interface WeatherParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  phase: number;
}

export interface WeatherManager {
  readonly currentWeather: WeatherKind;
  setBiome: (biome: BiomeTheme) => void;
  reset: () => void;
  update: (dt: number, anchorPos: THREE.Vector3, isRacing: boolean) => void;
}

const WEATHER_SEQUENCE: WeatherKind[] = ['clear', 'rain', 'snow', 'breeze'];

export const WEATHER_LABELS: Record<WeatherKind, string> = {
  clear: '☀ CLEAR SKY',
  rain: '🌧 RAINSTORM',
  snow: '❄ SNOWFALL',
  breeze: '🍂 AUTUMN BREEZE',
};

/**
 * Functional dynamic weather system that transitions between Clear, Rainstorm,
 * Winter Snowfall, and Autumn/Nature Breeze during a race using a single InstancedMesh.
 */
export function createWeatherManager(scene: THREE.Scene): WeatherManager {
  const count = 420;
  const particles: WeatherParticle[] = [];

  const geo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.78,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  scene.add(mesh);

  const area = 95;
  const height = 42;

  for (let i = 0; i < count; i++) {
    particles.push({
      x: (Math.random() - 0.5) * area,
      y: Math.random() * height,
      z: (Math.random() - 0.5) * area,
      vx: 0,
      vy: -10,
      vz: 0,
      phase: Math.random() * Math.PI * 2,
    });
  }

  let currentWeather: WeatherKind = 'clear';
  let sequenceIdx = 0;
  let weatherTimer = 16; // Switch weather every ~16s during racing
  let currentBiome: BiomeTheme | null = null;
  let lightningTimer = 5;

  const dummy = new THREE.Object3D();
  const rainColor = new THREE.Color(0x93c5fd);
  const snowColor = new THREE.Color(0xf8fafc);
  const breezeColor = new THREE.Color(0xfbbf24);
  const clearColor = new THREE.Color(0xfef08a);

  const applyWeatherTint = (): void => {
    const fog = scene.fog as THREE.FogExp2 | null;
    if (!fog || !currentBiome) return;

    if (currentWeather === 'rain') {
      fog.color.setHex(0x0f172a);
      fog.density = currentBiome.fogDensity * 1.45;
    } else if (currentWeather === 'snow') {
      fog.color.setHex(0xcbd5e1);
      fog.density = currentBiome.fogDensity * 1.35;
    } else {
      fog.color.setHex(currentBiome.fogColor);
      fog.density = currentBiome.fogDensity;
    }
  };

  const setBiome = (biome: BiomeTheme): void => {
    currentBiome = biome;
    // Start glacier in snow, others in clear -> rain -> snow -> breeze
    sequenceIdx = biome.id === 'glacier' ? 2 : 0;
    currentWeather = WEATHER_SEQUENCE[sequenceIdx];
    weatherTimer = 15;
    applyWeatherTint();
  };

  const reset = (): void => {
    sequenceIdx = currentBiome?.id === 'glacier' ? 2 : 0;
    currentWeather = WEATHER_SEQUENCE[sequenceIdx];
    weatherTimer = 15;
    applyWeatherTint();
  };

  const update = (dt: number, anchorPos: THREE.Vector3, isRacing: boolean): void => {
    if (isRacing) {
      weatherTimer -= dt;
      if (weatherTimer <= 0) {
        sequenceIdx = (sequenceIdx + 1) % WEATHER_SEQUENCE.length;
        currentWeather = WEATHER_SEQUENCE[sequenceIdx];
        weatherTimer = 16;
        applyWeatherTint();
      }
    }

    // Subtle lightning flash during rainstorms
    if (currentWeather === 'rain' && isRacing) {
      lightningTimer -= dt;
      if (lightningTimer <= 0) {
        lightningTimer = 4 + Math.random() * 6;
        const fog = scene.fog as THREE.FogExp2 | null;
        if (fog) {
          fog.color.setHex(0x64748b);
          setTimeout(() => {
            if (currentWeather === 'rain') fog.color.setHex(0x0f172a);
          }, 90);
        }
      }
    }

    const halfArea = area * 0.5;
    const isClear = currentWeather === 'clear';

    for (let i = 0; i < count; i++) {
      const p = particles[i];

      if (isClear) {
        // Only show a few subtle golden dust motes in clear weather
        if (i > 45) {
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
          continue;
        }
        p.phase += dt * 1.5;
        p.x += Math.sin(p.phase) * 0.8 * dt;
        p.y += 0.4 * dt;
        p.z += Math.cos(p.phase) * 0.8 * dt;
        if (p.y > height * 0.45) p.y = 1;

        dummy.position.set(anchorPos.x + p.x, anchorPos.y + p.y, anchorPos.z + p.z);
        dummy.rotation.set(0, p.phase, 0);
        dummy.scale.set(0.9, 0.9, 0.9);
        mesh.setColorAt(i, clearColor);
      } else if (currentWeather === 'rain') {
        p.x -= 4.5 * dt;
        p.y -= 38 * dt;
        p.z += 2.0 * dt;
        if (p.y < -1) {
          p.y = height;
          p.x = (Math.random() - 0.5) * area;
          p.z = (Math.random() - 0.5) * area;
        }

        dummy.position.set(anchorPos.x + p.x, anchorPos.y + p.y, anchorPos.z + p.z);
        dummy.rotation.set(0.1, 0, 0.14);
        dummy.scale.set(0.35, 8.5, 0.35); // Long rain streak
        mesh.setColorAt(i, rainColor);
      } else if (currentWeather === 'snow') {
        p.phase += dt * 2.2;
        p.x += Math.sin(p.phase) * 2.6 * dt;
        p.y -= 7.5 * dt;
        p.z += Math.cos(p.phase * 0.8) * 2.2 * dt;
        if (p.y < -1) {
          p.y = height;
          p.x = (Math.random() - 0.5) * area;
          p.z = (Math.random() - 0.5) * area;
        }

        dummy.position.set(anchorPos.x + p.x, anchorPos.y + p.y, anchorPos.z + p.z);
        dummy.rotation.set(p.phase, p.phase * 0.7, 0);
        dummy.scale.set(1.4, 1.4, 1.4);
        mesh.setColorAt(i, snowColor);
      } else {
        // Autumn / Nature Breeze
        p.phase += dt * 3.0;
        p.x += (4.5 + Math.sin(p.phase) * 3.0) * dt;
        p.y -= 4.2 * dt;
        p.z += Math.cos(p.phase) * 2.4 * dt;
        if (p.y < -1) {
          p.y = height * 0.75;
          p.x = (Math.random() - 0.5) * area;
          p.z = (Math.random() - 0.5) * area;
        }
        if (p.x > halfArea) p.x = -halfArea;

        dummy.position.set(anchorPos.x + p.x, anchorPos.y + p.y, anchorPos.z + p.z);
        dummy.rotation.set(p.phase, p.phase * 1.3, p.phase * 0.5);
        dummy.scale.set(1.8, 0.45, 1.2);
        mesh.setColorAt(i, breezeColor);
      }

      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };

  return {
    get currentWeather() {
      return currentWeather;
    },
    setBiome,
    reset,
    update,
  };
}
