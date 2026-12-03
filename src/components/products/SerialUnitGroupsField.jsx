import { useEffect, useMemo, useRef, useState } from 'react';
import Card from '../ui/Card.jsx';
import Button from '../ui/Button.jsx';
import Input from '../ui/Input.jsx';
import PunchCameraModal, { CAMERA_FACING } from '../attendance/PunchCameraModal.jsx';
import { ACCEPT_IMAGES } from '../../utils/uploadConstants.js';
import { validateFiles, imageMaxBytes } from '../../utils/uploadHelpers.js';
import { toast } from '../../lib/toastStore.js';

const MAX_UNIT_IMAGES = 2;
const NO_FILES = [];

/** Upload-from-device or live camera, up to 2 images per serial unit (uploaded on save). */
function UnitImagePicker({ files = NO_FILES, onChange, disabled, error }) {
  const inputRef = useRef(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [previews, setPreviews] = useState([]);

  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [files]);

  const remaining = MAX_UNIT_IMAGES - files.length;

  const addFiles = (incoming) => {
    const list = Array.from(incoming || []);
    if (!list.length) return;
    if (list.length > remaining) {
      toast.error(
        remaining <= 0
          ? `Each unit can have up to ${MAX_UNIT_IMAGES} images. Remove one first.`
          : `You can add ${remaining} more image(s) to this unit.`,
      );
      return;
    }
    const problems = validateFiles(list, {
      accept: ACCEPT_IMAGES,
      maxBytes: imageMaxBytes,
      label: 'image',
    });
    if (problems.length) {
      toast.error(problems.join('. '));
      return;
    }
    onChange([...files, ...list]);
  };

  return (
    <div className="form-group min-w-0">
      <label className="form-label">Images (max {MAX_UNIT_IMAGES})</label>
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        accept={ACCEPT_IMAGES}
        multiple
        disabled={disabled}
        onChange={(e) => {
          addFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <div className="flex flex-wrap gap-stellar-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={disabled || remaining <= 0}
          onClick={() => inputRef.current?.click()}
        >
          Choose images
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={disabled || remaining <= 0}
          onClick={() => setCameraOpen(true)}
        >
          Open camera
        </Button>
      </div>
      {files.length > 0 && (
        <div className="mt-stellar-3 flex flex-wrap gap-stellar-2">
          {files.map((file, i) => (
            <div key={`${file.name}-${file.lastModified}-${i}`} className="relative">
              <img
                src={previews[i]}
                alt={`Unit image ${i + 1}`}
                className="h-16 w-16 rounded-stellar-lg border border-stellar-border object-cover"
              />
              {!disabled && (
                <button
                  type="button"
                  className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-xs text-white"
                  aria-label={`Remove image ${i + 1}`}
                  onClick={() => onChange(files.filter((_, idx) => idx !== i))}
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      {error && <p className="form-error">{error}</p>}
      <p className="mt-stellar-2 text-xs text-stellar-text-muted">
        {files.length
          ? `${files.length}/${MAX_UNIT_IMAGES} selected — uploaded when you save the product.`
          : 'Optional. Upload or take photos now, or add them later from the Units page.'}
      </p>
      <PunchCameraModal
        open={cameraOpen}
        title="Take unit photo"
        description="Point the camera at the unit (serial label visible if possible), then capture."
        initialFacing={CAMERA_FACING.BACK}
        fileNamePrefix="unit"
        confirmLabel="Add this photo"
        onClose={() => setCameraOpen(false)}
        onCapture={(file) => {
          setCameraOpen(false);
          addFiles([file]);
        }}
      />
    </div>
  );
}

const makeKey = () => `u_${Date.now()}_${Math.random().toString(16).slice(2)}`;
const emptyUnit = () => ({ _key: makeKey(), serialNumber: '', imageFiles: [] });

function SerialUnitGroupsField({ value = [], onChange, disabled = false, errors = {} }) {
  const unitsRaw = Array.isArray(value) && value.length ? value : [emptyUnit()];
  const units = unitsRaw.map((u) => (u?._key ? u : { ...u, _key: makeKey() }));

  const serials = useMemo(
    () => units.map((u) => (u.serialNumber || '').trim()).filter(Boolean),
    [units],
  );
  const duplicates = useMemo(() => {
    const seen = new Set();
    const dup = new Set();
    serials.forEach((s) => {
      const key = s.toLowerCase();
      if (seen.has(key)) dup.add(key);
      seen.add(key);
    });
    return dup;
  }, [serials]);

  const setUnit = (idx, patch) => {
    const next = units.map((u, i) => (i === idx ? { ...u, ...patch } : u));
    onChange(next);
  };

  const addUnit = () => onChange([...units, emptyUnit()]);
  const removeUnit = (idx) => {
    const next = units.filter((_, i) => i !== idx);
    onChange(next.length ? next : [emptyUnit()]);
  };

  return (
    <Card>
      <Card.Header>
        <Card.Title>Serial units</Card.Title>
        <Card.Description>
          Add each physical unit separately. Each unit can have up to 2 images and gets a unique QR
          code after creation.
        </Card.Description>
      </Card.Header>
      <Card.Content className="space-y-stellar-4">
        <div className="space-y-stellar-4">
          {units.map((u, idx) => {
            const serial = (u.serialNumber || '').trim();
            const serialKey = serial.toLowerCase();
            const serialDup = serial && duplicates.has(serialKey);
            const serialError = errors?.[idx]?.serialNumber || (serialDup ? 'Duplicate serial number' : '');
            const fileError = errors?.[idx]?.images;

            return (
              <div
                key={u._key}
                className="rounded-stellar-xl border border-stellar-border bg-stellar-surface p-stellar-4 sm:p-stellar-5"
              >
                <div className="flex flex-col gap-stellar-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-stellar-text-muted">
                      Unit {idx + 1}
                    </p>
                    <div className="mt-stellar-3 grid gap-stellar-4 md:grid-cols-2">
                      <Input
                        label="Serial number"
                        wrapperClassName="min-w-0"
                        value={u.serialNumber}
                        onChange={(e) => setUnit(idx, { serialNumber: e.target.value })}
                        error={serialError}
                        disabled={disabled}
                        required
                      />
                      <UnitImagePicker
                        files={u.imageFiles || NO_FILES}
                        onChange={(files) => setUnit(idx, { imageFiles: files })}
                        disabled={disabled}
                        error={fileError}
                      />
                    </div>
                  </div>

                  <div className="flex shrink-0 gap-stellar-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={addUnit}
                      disabled={disabled}
                    >
                      Add more
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="!text-stellar-danger"
                      onClick={() => removeUnit(idx)}
                      disabled={disabled || units.length === 1}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Card.Content>
    </Card>
  );
}

export default SerialUnitGroupsField;

