import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';

/** Full-screen camera QR scanner. Calls onResult(text) once, then the parent closes it. */
export default function QrScanner({ onResult, onClose }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const doneRef = useRef(false);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;
  const [error, setError] = useState('');

  useEffect(() => {
    let stream;
    let raf;
    let detector = null;
    let cancelled = false;

    if ('BarcodeDetector' in window) {
      try {
        detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      } catch {
        detector = null;
      }
    }

    async function tick() {
      if (cancelled || doneRef.current) return;
      const video = videoRef.current;
      if (video && video.readyState >= 2) {
        let text = null;
        try {
          if (detector) {
            const codes = await detector.detect(video);
            text = codes[0]?.rawValue || null;
          } else {
            const canvas = canvasRef.current;
            const w = video.videoWidth;
            const h = video.videoHeight;
            const scale = Math.min(1, 640 / Math.max(w, h));
            canvas.width = Math.round(w * scale);
            canvas.height = Math.round(h * scale);
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
            text = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })?.data || null;
          }
        } catch {
          /* ignore frame errors */
        }
        if (text && !doneRef.current) {
          doneRef.current = true;
          if (navigator.vibrate) navigator.vibrate(120);
          onResultRef.current(text);
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    }

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        const video = videoRef.current;
        video.srcObject = stream;
        await video.play();
        tick();
      } catch (err) {
        setError(
          err?.name === 'NotAllowedError'
            ? 'Accesul la cameră a fost refuzat. Permiteți accesul la cameră din setările browserului.'
            : 'Nu am putut porni camera.'
        );
      }
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div className="scanner-overlay">
      <video ref={videoRef} className="scanner-video" playsInline muted />
      <canvas ref={canvasRef} hidden />
      <div className="scanner-frame" />
      <div className="scanner-bottom">
        {error ? <p className="scanner-error">{error}</p> : <p>Încadrați codul QR în chenar</p>}
        <button className="btn btn-ghost-light" onClick={onClose}>
          Închide
        </button>
      </div>
    </div>
  );
}
