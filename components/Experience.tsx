import React from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import ParticleSystem from './ParticleSystem';
import MeteorShower from './MeteorShower';
import { ParticleConfig } from '../types';

// Add type definitions for R3F elements to fix JSX errors
declare global {
  namespace JSX {
    interface IntrinsicElements {
      ambientLight: any;
      color: any;
    }
  }
}

interface ExperienceProps {
  config: ParticleConfig;
  clenchFactor: number;
}

const Experience: React.FC<ExperienceProps> = ({ config, clenchFactor }) => {
  return (
    <Canvas
      camera={{ position: [0, 0, 8], fov: 60 }}
      dpr={[1, 2]} // Handle high DPI screens
      gl={{ antialias: true, alpha: false }}
    >
      <color attach="background" args={['#050505']} />
      
      {/* Background Effects */}
      <MeteorShower config={config} />
      
      {/* Main Interactive Particles */}
      <ParticleSystem config={config} clenchFactor={clenchFactor} />
      
      <OrbitControls 
        enablePan={false} 
        enableZoom={true} 
        minDistance={4} 
        maxDistance={15}
        autoRotate={false}
      />
      
      <ambientLight intensity={0.5} />
    </Canvas>
  );
};

export default Experience;