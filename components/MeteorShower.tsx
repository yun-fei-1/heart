import React, { useRef, useMemo, useLayoutEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { ParticleConfig } from '../types';

// Add type definitions for R3F elements to fix JSX errors
declare global {
  namespace JSX {
    interface IntrinsicElements {
      instancedMesh: any;
    }
  }
}

interface MeteorShowerProps {
  config: ParticleConfig;
}

const MeteorShower: React.FC<MeteorShowerProps> = ({ config }) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const count = 160; // Increased count slightly for better coverage

  // Geometry: A long thin cone to simulate the trail
  // RadiusTop = 0 (Tail), RadiusBottom = 0.02 (Head)
  const geometry = useMemo(() => {
    // Increased height to 8 for longer trails as requested
    const geo = new THREE.CylinderGeometry(0, 0.02, 8, 8);
    // Rotate +45 degrees around Z.
    // Top-Left to Bottom-Right alignment (\)
    geo.rotateZ(Math.PI / 4);
    return geo;
  }, []);

  // Shader Material
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(config.meteorColor) }
    },
    vertexShader: `
      uniform float uTime;
      attribute float aSpeed;
      attribute float aOffset;
      attribute float aScale;
      varying vec2 vUv;
      
      void main() {
        vUv = uv;
        vec3 pos = position;
        
        pos *= aScale;

        // Loop time 0.0 to 1.0
        float t = mod(uTime * aSpeed + aOffset, 1.0);

        // Movement Vector: Top-Left to Bottom-Right
        // X increases (Right), Y decreases (Down)
        // Length of travel increased to match spawning area
        vec3 motion = vec3(60.0 * t, -60.0 * t, 0.0);
        
        // Combine instance position (translation) with motion and vertex position
        // instanceMatrix[3].xyz contains the position set in JS
        vec3 finalPos = instanceMatrix[3].xyz + motion + pos;

        // Standard projection:
        // finalPos is in Local Space (relative to the mesh).
        // Since we lock the mesh to the camera, Local Space is effectively View Space (offset by Z).
        // modelViewMatrix handles the transform from Mesh -> Camera.
        gl_Position = projectionMatrix * modelViewMatrix * vec4(finalPos, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        // Fade out tail (y=1)
        float alpha = 1.0 - smoothstep(0.0, 0.8, vUv.y);
        alpha *= 0.6; 
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false, // Don't write to depth buffer so it acts as background
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  }), []);

  // Sync Loop
  useFrame((state) => {
      // 1. Sync Uniforms
      if (material) {
          material.uniforms.uTime.value = state.clock.getElapsedTime();
          material.uniforms.uColor.value.set(config.meteorColor);
      }

      // 2. Lock Mesh to Camera (2D Background Effect)
      // This ensures the meteors don't rotate when dragging the scene (OrbitControls)
      // They stay "fixed" relative to the view.
      if (meshRef.current) {
          meshRef.current.position.copy(state.camera.position);
          meshRef.current.quaternion.copy(state.camera.quaternion);
      }
  });

  // Populate buffers
  useLayoutEffect(() => {
    if (!meshRef.current) return;

    const dummy = new THREE.Object3D();
    const speeds = new Float32Array(count);
    const offsets = new Float32Array(count);
    const scales = new Float32Array(count);
    
    for (let i = 0; i < count; i++) {
        // Spawn Box in Local Camera Space
        // We place them at Z = -20 (20 units in front of camera)
        
        // Expanded Spawn Area to cover corners:
        // X range: -40 (Left) to +30 (Right)
        // Y range: -10 (Bottom) to +40 (Top)
        // This ensures meteors cover the Top-Right and Bottom-Left gaps
        const x = Math.random() * 70 - 40; 
        const y = Math.random() * 50 - 10; 
        const z = -20; 

        dummy.position.set(x, y, z);
        dummy.updateMatrix();
        meshRef.current.setMatrixAt(i, dummy.matrix);

        speeds[i] = 0.2 + Math.random() * 0.3; 
        offsets[i] = Math.random(); 
        scales[i] = 0.5 + Math.random() * 0.5; // Slightly larger scale
    }

    meshRef.current.geometry.setAttribute('aSpeed', new THREE.InstancedBufferAttribute(speeds, 1));
    meshRef.current.geometry.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 1));
    meshRef.current.geometry.setAttribute('aScale', new THREE.InstancedBufferAttribute(scales, 1));
    meshRef.current.instanceMatrix.needsUpdate = true;
  }, [count]);

  return (
    <instancedMesh 
      ref={meshRef} 
      args={[geometry, material, count]} 
      visible={config.showMeteors} 
      frustumCulled={false} // Always render even if camera moves wildly
    />
  );
};

export default MeteorShower;