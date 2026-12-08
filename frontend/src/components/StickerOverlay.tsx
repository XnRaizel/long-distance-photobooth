import { useEffect, useState, type RefObject } from 'react';
import { getFaceLandmarker } from '../lib/face';
import { drawSticker, poseFromLandmarks, smoothPose, type FacePose, type StickerId } from '../lib/stickers';
import { Spinner } from './ui';

type Status = 'off' | 'loading' | 'tracking' | 'noface' | 'error';

/**
 * Canvas laid exactly over the <video> (same object-fit + mirror), sized to the video's pixels.
 * Runs face tracking each frame and draws the chosen prop. Booth captures this canvas with the photo.
 */
export function StickerOverlay({
  videoRef,
  canvasRef,
  stickers,
  css,
}: {
  videoRef: RefObject<HTMLVideoElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  stickers: StickerId[];
  css: string;
}) {
  const key = stickers.join(',');
  const [status, setStatus] = useState<Status>('off');

  useEffect(() => {
    const canvas = canvasRef.current;
    const clear = () => canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    const list = key ? (key.split(',') as StickerId[]) : [];
    if (!list.length) {
      clear();
      setStatus('off');
      return;
    }
    let cancelled = false;
    let raf = 0;
    let pose: FacePose | null = null;
    let lastSeen = 0;
    let lastFrame = -1;
    let visible: boolean | null = null;
    setStatus('loading');

    getFaceLandmarker()
      .then((landmarker) => {
        if (cancelled) return;
        const loop = () => {
          raf = requestAnimationFrame(loop);
          const video = videoRef.current;
          const c = canvasRef.current;
          if (!video || !c || video.readyState < 2 || !video.videoWidth) return;
          if (c.width !== video.videoWidth || c.height !== video.videoHeight) {
            c.width = video.videoWidth;
            c.height = video.videoHeight;
          }
          const now = performance.now();
          if (video.currentTime !== lastFrame) {
            lastFrame = video.currentTime;
            try {
              const face = landmarker.detectForVideo(video, now).faceLandmarks[0];
              if (face) {
                pose = smoothPose(pose, poseFromLandmarks(face, c.width, c.height));
                lastSeen = now;
              }
            } catch {
              /* skip a bad frame */
            }
          }
          const seen = !!pose && now - lastSeen < 500;
          if (!seen) pose = null;
          if (seen !== visible) {
            visible = seen;
            setStatus(seen ? 'tracking' : 'noface');
          }
          const ctx = c.getContext('2d')!;
          ctx.clearRect(0, 0, c.width, c.height);
          if (pose) for (const id of list) drawSticker(ctx, id, pose, now / 1000);
        };
        loop();
      })
      .catch(() => !cancelled && setStatus('error'));

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      clear();
    };
  }, [key, videoRef, canvasRef]);

  const hint =
    status === 'loading' ? 'Loading props…' : status === 'noface' ? 'Face the camera' : status === 'error' ? 'Props unavailable on this device' : null;

  return (
    <>
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full -scale-x-100 object-cover" style={{ filter: css }} aria-hidden="true" />
      {hint && (
        <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center">
          <span className="flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-white">
            {status === 'loading' && <Spinner className="h-3 w-3" />}
            {hint}
          </span>
        </div>
      )}
    </>
  );
}
