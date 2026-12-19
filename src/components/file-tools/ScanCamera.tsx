'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { button, primaryButton } from './styles';
import { SCAN_MAX_EDGE } from '@/lib/document-scanner';

export default function ScanCamera({ disabled, onCapture }: { disabled: boolean; onCapture: (blob: Blob) => Promise<void> }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const generation = useRef(0);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [ready, setReady] = useState(false);
  const [liveStream, setLiveStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState('');
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');

  const release = useCallback(() => {
    generation.current++;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
  }, []);

  const close = useCallback(() => {
    release();
    setOpen(false);
    setReady(false);
    setPending(false);
    setLiveStream(null);
  }, [release]);

  useEffect(() => {
    if (!liveStream || !video.current) return;
    const player = video.current;
    player.srcObject = liveStream;
    void player.play().catch(() => {
      if (stream.current !== liveStream) return;
      close();
      setError('The live preview could not play. Try again or choose photos instead.');
    });
  }, [liveStream, close]);

  useEffect(() => {
    const hide = () => { if (document.hidden) close(); };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', close);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', close);
      release();
    };
  }, [close, release]);

  async function start(direction = facing) {
    release();
    setLiveStream(null);
    const token = generation.current;
    setError('');
    setReady(false);
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError('Live camera needs HTTPS or localhost and a supported browser. You can still choose photos below.');
      return;
    }
    setOpen(true);
    setPending(true);
    try {
      const camera = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: direction }, width: { ideal: 1920 }, height: { ideal: 1440 } },
      });
      if (token !== generation.current || document.hidden) {
        camera.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = camera;
      camera.getVideoTracks().forEach((track) => track.addEventListener('ended', () => {
        if (token !== generation.current) return;
        close();
        setError('Camera stopped. Open it again or choose a photo.');
      }, { once: true }));
      setLiveStream(camera);
    } catch (caught) {
      if (token !== generation.current) return;
      close();
      const name = caught instanceof Error ? caught.name : '';
      setError(name === 'NotAllowedError'
        ? 'Camera permission was not granted. Allow access in your browser settings, or choose photos instead.'
        : name === 'NotFoundError' ? 'No camera was found. Connect a webcam or choose photos instead.'
          : 'The camera could not start. It may be in use by another app. Try again or choose photos.');
    } finally {
      if (token === generation.current) setPending(false);
    }
  }

  async function capture() {
    const source = video.current;
    if (!source || !source.videoWidth || !ready || disabled) return;
    setReady(false);
    const token = generation.current;
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, SCAN_MAX_EDGE / Math.max(source.videoWidth, source.videoHeight));
    canvas.width = Math.max(1, Math.round(source.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(source.videoHeight * scale));
    try {
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Could not capture a photo. Choose an image instead.');
      context.drawImage(source, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
      if (token !== generation.current) return;
      close();
      if (!blob) throw new Error('Could not capture a photo. Please try again.');
      await onCapture(blob);
    } catch (caught) {
      if (token === generation.current) close();
      setError(caught instanceof Error ? caught.message : 'Could not capture this photo.');
    } finally { canvas.width = canvas.height = 0; }
  }

  return <div className="mb-5">
    <p className="mb-3 text-sm text-gray-400">Camera access is optional and starts only when you tap Open camera. Video only; no microphone, recording, or uploads.</p>
    {!open && <button type="button" disabled={disabled} className={primaryButton} onClick={() => void start()}>Open camera</button>}
    {open && <div className="space-y-3 rounded-xl border border-gray-700 bg-gray-950 p-3">
      <p role="status" className="text-sm text-emerald-300">{pending ? 'Waiting for camera permission… You can cancel below.' : 'Camera is on. Fit one page in the frame, then take a photo.'}</p>
      <video ref={video} autoPlay muted playsInline aria-label="Live document camera" onLoadedData={() => setReady(!!stream.current && video.current?.srcObject === stream.current)}
        className="max-h-[55vh] w-full rounded-lg bg-black object-contain" />
      <div className="flex flex-wrap gap-3">
        <button type="button" className={primaryButton} disabled={!ready || disabled} onClick={() => void capture()}>Take photo</button>
        <button type="button" className={button} disabled={pending || disabled} onClick={() => {
          const next = facing === 'environment' ? 'user' : 'environment';
          setFacing(next);
          void start(next);
        }}>Switch camera</button>
        <button type="button" className={button} onClick={close}>Close camera</button>
      </div>
    </div>}
    {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
  </div>;
}
