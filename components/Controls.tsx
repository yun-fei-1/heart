import React, { useState, useRef, useEffect } from 'react';
import { ParticleConfig } from '../types';

interface ControlsProps {
  config: ParticleConfig;
  setConfig: React.Dispatch<React.SetStateAction<ParticleConfig>>;
  isHandDetected: boolean;
  clenchFactor: number;
}

const Controls: React.FC<ControlsProps> = ({ config, setConfig, isHandDetected, clenchFactor }) => {
  // Draggable State
  // Default position: Bottom-Left (24px from left, 24px from bottom)
  const [position, setPosition] = useState({ x: 24, y: 24 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const panelStartRef = useRef({ x: 0, y: 0 });

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    }
  };

  const getStatusText = () => {
    if (clenchFactor < 0.3) return '张开 (扩散)';
    if (clenchFactor > 0.7) return '握紧 (聚拢)';
    return '变换中';
  };

  // Drag Handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    // Only allow drag if clicking on the panel background, not buttons
    if ((e.target as HTMLElement).tagName === 'BUTTON' || (e.target as HTMLElement).tagName === 'INPUT') return;
    
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    panelStartRef.current = { x: position.x, y: position.y };
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      
      // Calculate new position (converting delta Y because we use 'bottom')
      // Actually we should just use left/bottom logic.
      // If we drag DOWN (positive dy), 'bottom' value should DECREASE.
      
      const newX = panelStartRef.current.x + dx;
      const newY = panelStartRef.current.y - dy;

      setPosition({
        x: Math.max(0, Math.min(window.innerWidth - 300, newX)),
        y: Math.max(0, Math.min(window.innerHeight - 400, newY))
      });
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging]);

  const presetColors = ['#00ccff', '#ff0055', '#ff9900', '#cc00ff', '#ffffff'];

  return (
    <div className="absolute inset-0 pointer-events-none z-10 overflow-hidden">
      {/* Header - Fixed Top Left/Right */}
      <div className="absolute top-6 left-6 right-6 flex justify-between items-start">
        <div className="pointer-events-auto bg-black/40 backdrop-blur-md p-4 rounded-xl border border-white/10">
          <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-pink-500 to-violet-500">
            3D粒子心形
          </h1>
          <div className="mt-2 flex items-center space-x-2 text-xs text-gray-300">
            <span className={`w-2 h-2 rounded-full ${isHandDetected ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`}></span>
            <span>{isHandDetected ? '已检测到手势' : '请将手放入摄像头视野'}</span>
          </div>
          <div className="mt-1 text-xs text-gray-400">
             状态: {getStatusText()}
          </div>
        </div>

        <button 
          onClick={toggleFullscreen}
          className="pointer-events-auto bg-white/10 hover:bg-white/20 text-white p-3 rounded-full backdrop-blur-md transition-all border border-white/10"
          aria-label="Toggle Fullscreen"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 4l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
          </svg>
        </button>
      </div>

      {/* Draggable Control Panel */}
      <div 
        className="pointer-events-auto absolute bg-black/60 backdrop-blur-xl p-6 rounded-2xl border border-white/10 w-full max-w-sm shadow-2xl cursor-move select-none transition-shadow hover:shadow-white/5"
        style={{ 
          left: position.x, 
          bottom: position.y,
          cursor: isDragging ? 'grabbing' : 'grab'
        }}
        onMouseDown={handleMouseDown}
      >
        <div className="flex flex-col gap-5">
          
          {/* Particle Color Picker */}
          <div className="flex flex-col gap-2">
            <label className="text-xs uppercase tracking-wider text-gray-400 font-semibold pointer-events-none">粒子颜色</label>
            <div className="flex gap-3">
               {presetColors.map(color => (
                 <button
                    key={`p-${color}`}
                    onClick={() => setConfig(prev => ({ ...prev, color }))}
                    className={`w-8 h-8 rounded-full border-2 transition-transform hover:scale-110 ${config.color === color ? 'border-white scale-110' : 'border-transparent'}`}
                    style={{ backgroundColor: color }}
                    title={color}
                 />
               ))}
               <input 
                  type="color" 
                  value={config.color}
                  onChange={(e) => setConfig(prev => ({ ...prev, color: e.target.value }))}
                  className="w-8 h-8 rounded-full overflow-hidden border-0 cursor-pointer"
               />
            </div>
          </div>

           {/* Meteor Color Picker - Aligned with Particle Picker */}
           <div className="flex flex-col gap-2">
            <label className="text-xs uppercase tracking-wider text-gray-400 font-semibold pointer-events-none">流星颜色</label>
            <div className="flex gap-3">
               {presetColors.map(color => (
                 <button
                    key={`m-${color}`}
                    onClick={() => setConfig(prev => ({ ...prev, meteorColor: color }))}
                    className={`w-8 h-8 rounded-full border-2 transition-transform hover:scale-110 ${config.meteorColor === color ? 'border-white scale-110' : 'border-transparent'}`}
                    style={{ backgroundColor: color }}
                    title={color}
                 />
               ))}
               <input 
                  type="color" 
                  value={config.meteorColor}
                  onChange={(e) => setConfig(prev => ({ ...prev, meteorColor: e.target.value }))}
                  className="w-8 h-8 rounded-full overflow-hidden border-0 cursor-pointer"
               />
            </div>
          </div>

          {/* Instructions */}
          <div className="mt-1 p-3 bg-white/5 rounded-lg text-xs text-gray-300 leading-relaxed pointer-events-none">
            <strong className="text-white block mb-1">交互指南:</strong>
            <div className="space-y-1">
              <div>🖐️ <b>张开手掌:</b> 粒子扩散成混沌状态</div>
              <div>✊ <b>握紧拳头:</b> 粒子聚拢成心形</div>
              <div>⌨️ <b>Ctrl:</b> 隐藏/显示界面</div>
              <div>⌨️ <b>Alt:</b> 关闭/开启流星雨效果</div>
              <div className="pt-1 text-gray-500 italic">💡 拖动面板可调整位置</div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default Controls;