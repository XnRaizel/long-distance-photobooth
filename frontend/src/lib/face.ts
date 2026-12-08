/**
 * Lazy-loaded MediaPipe Face Landmarker (free, runs fully in the browser).
 * The library chunk + WASM + model (~4 MB) load only the first time someone picks a prop.
 */
import type { FaceLandmarker } from '@mediapipe/tasks-vision';

const VERSION = '1.3.0'; // keep in sync with @mediapipe/tasks-vision in package.json
const WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`;
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

let landmarker: Promise<FaceLandmarker> | null = null;

export function getFaceLandmarker(): Promise<FaceLandmarker> {
  if (!landmarker) {
    landmarker = (async () => {
      const { FaceLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');
      const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
      const make = (delegate: 'GPU' | 'CPU') =>
        FaceLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate },
          runningMode: 'VIDEO',
          numFaces: 1,
        });
      try {
        return await make('GPU');
      } catch {
        return await make('CPU'); // some phones/browsers have no WebGL2
      }
    })();
    landmarker.catch(() => {
      landmarker = null; // allow retry
    });
  }
  return landmarker;
}
