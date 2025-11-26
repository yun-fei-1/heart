import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ParticleConfig } from '../types';

// Add type definitions for R3F elements to fix JSX errors
declare global {
  namespace JSX {
    interface IntrinsicElements {
      points: any;
      bufferGeometry: any;
      bufferAttribute: any;
      shaderMaterial: any;
    }
  }
}

// Shader code
const vertexShader = `
  uniform float uTime;
  uniform float uClench; // 0.0 (chaos) -> 1.0 (shape)
  uniform float uPixelRatio;
  
  attribute vec3 aRandomPosition;
  attribute float aSize;
  
  varying float vAlpha;

  // Cubic ease out for smoother transition
  float easeOutCubic(float x) {
    return 1.0 - pow(1.0 - x, 3.0);
  }

  void main() {
    // Heartbeat logic - subtle rhythmic expansion
    // Only active when formed (uClench close to 1)
    float beat = 0.0;
    if (uClench > 0.8) {
        float time = uTime * 4.0;
        float b = sin(time);
        b = pow(abs(b), 8.0); 
        beat = b * 0.08; 
    }

    // Target Position (Heart Shape)
    // Apply beat to scale
    vec3 targetPos = position * (1.0 + beat);

    // Chaos Position (Orbiting noise)
    vec3 chaosPos = aRandomPosition;
    
    // Add some orbital movement to chaos
    float angle = uTime * 0.1 + aRandomPosition.y;
    float rx = cos(angle) * chaosPos.x - sin(angle) * chaosPos.z;
    float rz = sin(angle) * chaosPos.x + cos(angle) * chaosPos.z;
    vec3 movingChaos = vec3(rx, chaosPos.y, rz);

    // Mix based on hand clench
    float mixFactor = easeOutCubic(uClench);
    
    vec3 finalPos = mix(movingChaos, targetPos, mixFactor);

    vec4 mvPosition = modelViewMatrix * vec4(finalPos, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    
    // Size attenuation
    // Scaled down factor from 24.0 to 18.0 for finer particles
    gl_PointSize = (aSize * uPixelRatio) * (18.0 / -mvPosition.z);
    
    // Opacity handling
    vAlpha = 0.6 + 0.4 * mixFactor;
  }
`;

const fragmentShader = `
  uniform vec3 uColor;
  varying float vAlpha;

  void main() {
    // Circular particle
    vec2 cxy = 2.0 * gl_PointCoord - 1.0;
    float r = dot(cxy, cxy);
    if (r > 1.0) discard;

    // Soft glow edges
    float alpha = vAlpha * (1.0 - r) * 0.8;

    gl_FragColor = vec4(uColor, alpha);
  }
`;

interface ParticleSystemProps {
  config: ParticleConfig;
  clenchFactor: number;
}

const ParticleSystem: React.FC<ParticleSystemProps> = ({ config, clenchFactor }) => {
  const meshRef = useRef<THREE.Points>(null);
  const shaderRef = useRef<THREE.ShaderMaterial>(null);
  const count = config.particleCount;

  const { positions, randomPositions, sizes } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const randomPositions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);

    // IMPLICIT HEART SURFACE GENERATION
    // Equation (Taubin Heart, Y-up adapted): 
    // (x^2 + (9/4)z^2 + y^2 - 1)^3 - x^2 * y^3 - (9/80)z^2 * y^3 = 0
    // We assume Y is up, X is width, Z is depth.
    
    const heartFunction = (x: number, y: number, z: number) => {
        const x2 = x * x;
        const y2 = y * y;
        const z2 = z * z;
        const a = x2 + 2.25 * z2 + y2 - 1;
        const b = x2 * y2 * y; // x^2 * y^3
        const c = 0.1125 * z2 * y2 * y; // (9/80) * z^2 * y^3. 9/80 = 0.1125
        return (a * a * a) - b - c;
    };

    // Helper: Random point on sphere surface
    const randomDirection = () => {
        const u = Math.random();
        const v = Math.random();
        const theta = 2 * Math.PI * u;
        const phi = Math.acos(2 * v - 1);
        const dx = Math.sin(phi) * Math.cos(theta);
        const dy = Math.sin(phi) * Math.sin(theta);
        const dz = Math.cos(phi);
        return { dx, dy, dz };
    };

    let i = 0;
    while (i < count) {
        // 1. Pick a random direction from center
        const { dx, dy, dz } = randomDirection();

        // 2. Ray-cast to find surface: Find r such that f(r*dx, r*dy, r*dz) = 0
        // Use Bisection Method.
        // We know r=0 is inside (-1), r=3 is outside (+inf).
        let min = 0;
        let max = 3.0;
        let r = 0;
        
        // 15 iterations is enough for high precision
        for (let iter = 0; iter < 15; iter++) {
            const mid = (min + max) * 0.5;
            const val = heartFunction(mid * dx, mid * dy, mid * dz);
            
            if (val < 0) {
                // Inside the shape
                min = mid;
            } else {
                // Outside the shape
                max = mid;
            }
        }
        r = (min + max) * 0.5;

        // If r is too small or too large, something went wrong, skip
        if (r > 0.1 && r < 3.0) {
            const x = dx * r;
            const y = dy * r;
            const z = dz * r;

            // Apply scale
            const scale = 1.6; // Increased from 1.3 to 1.6
            positions[i * 3] = x * scale;
            // Shift Y slightly up because the heart's visual center is a bit high
            positions[i * 3 + 1] = y * scale + 0.3;
            positions[i * 3 + 2] = z * scale;

            // Particle Size (Reduced range for finer detail)
            sizes[i] = Math.random() * 1.0 + 0.3; 

            i++;
        }
    }

    // 2. Generate Random Chaos Positions
    for (let j = 0; j < count; j++) {
      // Previously 10 to 20, which was off-screen.
      // Now 3 to 9, which fills the camera view (Camera at Z=8)
      const r = 3.0 + Math.random() * 6.0; 
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      
      randomPositions[j * 3] = r * Math.sin(phi) * Math.cos(theta);
      randomPositions[j * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      randomPositions[j * 3 + 2] = r * Math.cos(phi);
    }

    return { positions, randomPositions, sizes };
  }, [count]);

  const uniforms = useMemo(() => ({
    uTime: { value: 0 },
    uClench: { value: 0 },
    uColor: { value: new THREE.Color(config.color) },
    uPixelRatio: { value: typeof window !== 'undefined' ? window.devicePixelRatio : 1 },
  }), []);

  // Animate uniforms
  useFrame((state) => {
    if (shaderRef.current) {
      shaderRef.current.uniforms.uTime.value = state.clock.getElapsedTime();
      
      // Smooth lerp for clench factor
      const currentClench = shaderRef.current.uniforms.uClench.value;
      shaderRef.current.uniforms.uClench.value = THREE.MathUtils.lerp(currentClench, clenchFactor, 0.15);
      
      shaderRef.current.uniforms.uColor.value.set(config.color);
    }
    
    if (meshRef.current) {
        // Subtle rotation
        meshRef.current.rotation.y = state.clock.getElapsedTime() * 0.15;
    }
  });

  return (
    <points ref={meshRef} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={count}
          array={positions}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-aRandomPosition"
          count={count}
          array={randomPositions}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-aSize"
          count={count}
          array={sizes}
          itemSize={1}
        />
      </bufferGeometry>
      <shaderMaterial
        ref={shaderRef}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
};

export default ParticleSystem;