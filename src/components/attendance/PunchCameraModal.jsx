import { useCallback, useEffect, useRef, useState } from 'react';
import Modal from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';

const FACING = {
  FRONT: 'user',
  BACK: 'environment',
};

function stopStream(stream) {
  stream?.getTracks?.().forEach((track) => track.stop());
}

/**
 * Live camera capture with a native "Take photo" fallback.
 * Used for attendance punch photos (front camera) and product unit photos (back camera).
 */
function PunchCameraModal({
  open,
  title,
  onClose,
  onCapture,
  description = 'Take a selfie with the shop visible behind you. Switch to the back camera if you need a wider shop view.',
  initialFacing = FACING.FRONT,
  fileNamePrefix = 'punch',
  confirmLabel = 'Use this photo',
}) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const streamRef = useRef(null);

  const [facingMode, setFacingMode] = useState(initialFacing);
  const [cameraError, setCameraError] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [file, setFile] = useState(null);
  const [starting, setStarting] = useState(false);

  const resetCapture = useCallback(() => {
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return '';
    });
    setFile(null);
  }, []);

  const startCamera = useCallback(async (facing = FACING.FRONT) => {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'Live camera is not available in this browser. Use Take photo to open the phone camera.',
      );
      return;
    }
    setStarting(true);
    stopStream(streamRef.current);
    streamRef.current = null;

    const tryOpen = async (mode) =>
      navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: mode } },
        audio: false,
      });

    try {
      let stream;
      try {
        stream = await tryOpen(facing);
      } catch (firstErr) {
        const fallback = facing === FACING.FRONT ? FACING.BACK : FACING.FRONT;
        stream = await tryOpen(fallback);
        setFacingMode(fallback);
      }

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
    } catch (err) {
      setCameraError(
        err?.name === 'NotAllowedError'
          ? 'Camera access is required. Allow camera and try again.'
          : 'Could not open the camera. You can still take a photo with the button below.',
      );
    } finally {
      setStarting(false);
    }
  }, []);

  useEffect(() => {
    if (!open) {
      stopStream(streamRef.current);
      streamRef.current = null;
      resetCapture();
      setCameraError('');
      setFacingMode(initialFacing);
      return undefined;
    }

    setFacingMode(initialFacing);
    startCamera(initialFacing);
    return () => {
      stopStream(streamRef.current);
      streamRef.current = null;
    };
  }, [open, resetCapture, startCamera, initialFacing]);

  const switchCamera = () => {
    const next = facingMode === FACING.FRONT ? FACING.BACK : FACING.FRONT;
    setFacingMode(next);
    startCamera(next);
  };

  const handleSnap = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.videoWidth) {
      setCameraError('Camera is not ready yet. Wait a moment, or use Take photo.');
      return;
    }
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCameraError('Could not capture the photo. Try again.');
          return;
        }
        const nextFile = new File([blob], `${fileNamePrefix}-${Date.now()}.jpg`, {
          type: 'image/jpeg',
        });
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setFile(nextFile);
        setPreviewUrl(URL.createObjectURL(blob));
        stopStream(streamRef.current);
        streamRef.current = null;
      },
      'image/jpeg',
      0.88,
    );
  };

  const handleFile = (event) => {
    const next = event.target.files?.[0];
    event.target.value = '';
    if (!next) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(next);
    setPreviewUrl(URL.createObjectURL(next));
    stopStream(streamRef.current);
    streamRef.current = null;
  };

  const handleUsePhoto = () => {
    if (!file) return;
    onCapture(file);
  };

  const handleRetake = () => {
    resetCapture();
    startCamera(facingMode);
  };

  const usingFrontCamera = facingMode === FACING.FRONT;

  return (
    <Modal
      open={open}
      title={title || 'Take punch photo'}
      onClose={onClose}
      className="max-w-md"
      scrollBody
    >
      <div className="space-y-stellar-4">
        {description && <p className="text-sm text-stellar-text-muted">{description}</p>}

        {previewUrl ? (
          <img
            src={previewUrl}
            alt="Punch preview"
            className="max-h-72 w-full rounded-stellar-lg object-cover"
          />
        ) : (
          <div className="relative overflow-hidden rounded-stellar-lg bg-black">
            <video
              ref={videoRef}
              className="max-h-72 w-full object-cover"
              style={usingFrontCamera ? { transform: 'scaleX(-1)' } : undefined}
              playsInline
              muted
              autoPlay
            />
            {!starting && !cameraError && (
              <button
                type="button"
                onClick={switchCamera}
                className="absolute bottom-2 right-2 rounded-full bg-black/60 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm"
              >
                {usingFrontCamera ? 'Use back camera' : 'Use front camera'}
              </button>
            )}
          </div>
        )}

        <canvas ref={canvasRef} className="hidden" />

        {cameraError && <p className="text-sm text-amber-700 dark:text-amber-300">{cameraError}</p>}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture={usingFrontCamera ? 'user' : 'environment'}
          className="hidden"
          onChange={handleFile}
        />

        <div className="flex flex-wrap gap-stellar-2">
          {previewUrl ? (
            <>
              <Button variant="secondary" onClick={handleRetake}>
                Retake
              </Button>
              <Button onClick={handleUsePhoto}>{confirmLabel}</Button>
            </>
          ) : (
            <>
              <Button onClick={handleSnap} disabled={starting || Boolean(cameraError)}>
                {starting ? 'Starting camera…' : 'Capture'}
              </Button>
              {!starting && !cameraError && (
                <Button variant="secondary" onClick={switchCamera}>
                  {usingFrontCamera ? 'Back camera' : 'Front camera'}
                </Button>
              )}
              <Button variant="secondary" onClick={() => fileInputRef.current?.click()}>
                Take photo
              </Button>
              <Button variant="ghost" onClick={onClose}>
                Cancel
              </Button>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}

export { FACING as CAMERA_FACING };
export default PunchCameraModal;
