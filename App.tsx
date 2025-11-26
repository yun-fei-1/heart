import React, { useEffect, useRef, useState } from 'react';
import Experience from './components/Experience';
import Controls from './components/Controls';
import { ParticleConfig } from './types';
import { initializeHandDetection, detectHands, calculateClenchFactor } from './services/handTracking';

const App = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const previewRef = useRef<HTMLVideoElement>(null);
  const requestRef = useRef<number | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [showUI, setShowUI] = useState(true);
  
  // App State
  const [isHandDetected, setIsHandDetected] = useState(false);
  const [clenchFactor, setClenchFactor] = useState(0); // 0 = Open, 1 = Closed
  const [config, setConfig] = useState<ParticleConfig>({
    color: '#00ccff', // Default changed to RGB(0, 204, 255)
    particleCount: 18000,
    modelType: 'heart',
    meteorColor: '#ffffff',
    showMeteors: true
  });

  // Handle Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Toggle UI
      if (e.key === 'Control') {
        setShowUI(prev => !prev);
      }
      // Toggle Meteors
      if (e.key === 'Alt') {
        e.preventDefault(); // Prevent browser menu focus
        setConfig(prev => ({ ...prev, showMeteors: !prev.showMeteors }));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Initialize Camera and MediaPipe
  useEffect(() => {
    const startCamera = async () => {
      try {
        await initializeHandDetection();
        
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: { 
            width: 320, 
            height: 240,
            facingMode: 'user' 
          } 
        });
        
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.addEventListener('loadeddata', () => {
             setIsLoaded(true);
             setPermissionGranted(true);
             predict();
          });
        }
      } catch (err) {
        console.error("Error initializing camera or mediapipe:", err);
        setPermissionGranted(false);
      }
    };

    startCamera();

    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, []);

  // Sync stream to preview video when permission is granted
  useEffect(() => {
    if (permissionGranted && videoRef.current && previewRef.current) {
      previewRef.current.srcObject = videoRef.current.srcObject;
    }
  }, [permissionGranted, showUI]);

  const predict = () => {
    if (videoRef.current && videoRef.current.currentTime > 0) {
      const result = detectHands(videoRef.current, performance.now());
      
      if (result && result.landmarks && result.landmarks.length > 0) {
        setIsHandDetected(true);
        const factor = calculateClenchFactor(result.landmarks);
        setClenchFactor(factor);
      } else {
        setIsHandDetected(false);
        // Slowly return to chaos if hand is lost.
        setClenchFactor(prev => Math.max(0, prev - 0.01));
      }
    }
    requestRef.current = requestAnimationFrame(predict);
  };

  return (
    <div className="relative w-full h-screen bg-black overflow-hidden">
      
      {/* Hidden Video Element for Analysis */}
      <video 
        ref={videoRef} 
        autoPlay 
        playsInline 
        muted
        className="absolute top-0 left-0 opacity-0 pointer-events-none w-1 h-1"
      />

      {/* Camera Feed Preview */}
      {permissionGranted && showUI && (
        <div className="absolute bottom-6 right-6 w-32 h-24 rounded-lg overflow-hidden border-2 border-white/20 z-20 shadow-lg bg-black">
          <video 
            ref={previewRef}
            autoPlay 
            playsInline 
            muted 
            className="w-full h-full object-cover transform scale-x-[-1]" 
          />
        </div>
      )}

      {!permissionGranted && !isLoaded && (
        <div className="absolute inset-0 flex items-center justify-center text-white z-50 bg-black">
          <div className="text-center">
            <h2 className="text-2xl font-bold mb-4">正在初始化视觉引擎...</h2>
            <p className="text-gray-400">请允许摄像头访问权限以进行交互</p>
          </div>
        </div>
      )}

      {/* 3D Scene */}
      <Experience config={config} clenchFactor={clenchFactor} />

      {/* UI Overlay */}
      {showUI && (
        <Controls 
          config={config} 
          setConfig={setConfig} 
          isHandDetected={isHandDetected}
          clenchFactor={clenchFactor}
        />
      )}
    </div>
  );
};

export default App;