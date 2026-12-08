import { useCallback, useEffect, useRef, useState } from 'react';

export type CameraProblem = { title: string; message: string; canRetry: boolean };
export type CameraStatus = 'idle' | 'starting' | 'ready' | 'error';

function unsupported(): CameraProblem {
  if (!window.isSecureContext) {
    return {
      title: 'Camera needs a secure connection',
      message:
        'Browsers only allow the camera on https:// pages (or localhost). Open the https:// version of this site.',
      canRetry: false,
    };
  }
  const ua = navigator.userAgent;
  const inApp = /Instagram|FBAN|FBAV|Messenger|Line\/|TikTok|Snapchat|wv\)/i.test(ua);
  return {
    title: inApp ? 'Open this in your browser' : "This browser can't use the camera",
    message: inApp
      ? "In-app browsers (Instagram, Messenger, TikTok…) usually block the camera. Tap the ••• menu and choose “Open in browser”, or copy the link into Safari/Chrome."
      : 'Try the latest Chrome, Safari, Edge or Firefox.',
    canRetry: false,
  };
}

function describe(err: unknown): CameraProblem {
  const name = err instanceof DOMException || err instanceof Error ? err.name : '';
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return {
        title: 'Camera access was blocked',
        message:
          'Allow camera access to take your photos. On desktop, click the camera/lock icon in the address bar → Allow, then try again. On iPhone: Settings → Safari → Camera → Allow. On Android Chrome: tap the lock icon → Permissions → Camera.',
        canRetry: true,
      };
    case 'NotFoundError':
    case 'OverconstrainedError':
      return { title: 'No camera found', message: 'Plug in or enable a webcam, then try again.', canRetry: true };
    case 'NotReadableError':
    case 'AbortError':
      return {
        title: 'Camera is busy',
        message: 'Another app or tab is using your camera (Zoom, Teams, FaceTime…). Close it and try again.',
        canRetry: true,
      };
    default:
      return { title: "Couldn't start the camera", message: String((err as Error)?.message ?? err), canRetry: true };
  }
}

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const requestRef = useRef(0); // bumped on every start/stop so stale getUserMedia results get discarded
  const [status, setStatus] = useState<CameraStatus>('idle');
  const [problem, setProblem] = useState<CameraProblem | null>(null);

  const stop = useCallback(() => {
    requestRef.current++;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setProblem(unsupported());
      setStatus('error');
      return;
    }
    stop();
    const request = requestRef.current;
    setStatus('starting');
    setProblem(null);
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } },
          audio: false,
        });
      } catch (e) {
        if ((e as Error).name !== 'OverconstrainedError') throw e;
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      if (request !== requestRef.current) {
        stream.getTracks().forEach((t) => t.stop()); // superseded (e.g. StrictMode double-mount, or unmounted)
        return;
      }
      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        if (video.readyState < 1) {
          await new Promise<void>((resolve) => video.addEventListener('loadedmetadata', () => resolve(), { once: true }));
        }
        await video.play().catch(() => {});
      }
      if (request === requestRef.current) setStatus('ready');
    } catch (e) {
      if (request !== requestRef.current) return;
      stop();
      setProblem(describe(e));
      setStatus('error');
    }
  }, [stop]);

  useEffect(() => stop, [stop]);

  // If the <video> mounted after the stream arrived (e.g. retry from the error screen), attach it now.
  useEffect(() => {
    const video = videoRef.current;
    if (status === 'ready' && video && streamRef.current && video.srcObject !== streamRef.current) {
      video.srcObject = streamRef.current;
      video.play().catch(() => {});
    }
  });

  return { videoRef, status, problem, start, stop };
}
