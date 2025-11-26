import { FilesetResolver, HandLandmarker, DrawingUtils } from "@mediapipe/tasks-vision";

let handLandmarker: HandLandmarker | undefined;
let runningMode: "IMAGE" | "VIDEO" = "VIDEO";

export const initializeHandDetection = async () => {
  const vision = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0/wasm"
  );
  
  handLandmarker = await HandLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
      delegate: "GPU"
    },
    runningMode: runningMode,
    numHands: 1
  });
  
  return handLandmarker;
};

export const detectHands = (video: HTMLVideoElement, timestamp: number) => {
  if (!handLandmarker) return null;
  return handLandmarker.detectForVideo(video, timestamp);
};

// Calculate how "closed" the hand is. 
// Returns 0 (Open flat) to 1 (Closed fist).
export const calculateClenchFactor = (landmarks: any[]): number => {
  if (!landmarks || landmarks.length === 0) return 0;

  const hand = landmarks[0]; // Get first detected hand
  const wrist = hand[0];
  
  // Finger tips: Thumb(4), Index(8), Middle(12), Ring(16), Pinky(20)
  // Finger MCPs (base of fingers): 5, 9, 13, 17
  
  // We calculate distance from tips to wrist
  const tips = [4, 8, 12, 16, 20];
  let totalTipDist = 0;
  
  // Also calculate a reference scale (distance from wrist to middle finger MCP)
  const palmSize = Math.sqrt(
    Math.pow(hand[9].x - wrist.x, 2) + 
    Math.pow(hand[9].y - wrist.y, 2) + 
    Math.pow(hand[9].z - wrist.z, 2)
  );

  tips.forEach(idx => {
    const d = Math.sqrt(
      Math.pow(hand[idx].x - wrist.x, 2) + 
      Math.pow(hand[idx].y - wrist.y, 2) + 
      Math.pow(hand[idx].z - wrist.z, 2)
    );
    totalTipDist += d;
  });

  const avgTipDist = totalTipDist / 5;
  
  // Normalize ratio. 
  // An open hand usually has avgTipDist ~ 2.0x+ the palmSize.
  // A fist has avgTipDist ~ 1.0x (or less) the palmSize.
  
  const ratio = avgTipDist / (palmSize || 0.1);

  // Map Ratio to 0-1 range inverted.
  // Open (Ratio ~2.0) -> Clench 0
  // Closed (Ratio ~0.9) -> Clench 1
  // Widened range for stability
  
  const minRatio = 0.9; // Tight Fist
  const maxRatio = 2.0; // Fully Open Hand
  
  let clench = (maxRatio - ratio) / (maxRatio - minRatio);
  return Math.min(Math.max(clench, 0), 1);
};