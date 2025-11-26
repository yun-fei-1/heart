export interface AppState {
  isHandDetected: boolean;
  clenchFactor: number; // 0 (Open/Chaos) to 1 (Closed/Shape)
}

export interface ParticleConfig {
  color: string;
  particleCount: number;
  modelType: 'heart' | 'sphere';
  meteorColor: string;
  showMeteors: boolean;
}