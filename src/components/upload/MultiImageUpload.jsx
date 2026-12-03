import { useState } from 'react';
import FileDropzone from './FileDropzone.jsx';
import PunchCameraModal, { CAMERA_FACING } from '../attendance/PunchCameraModal.jsx';
import UploadPreviewGrid from './UploadPreviewGrid.jsx';
import Button from '../ui/Button.jsx';
import {
  validateFiles,
  imageMaxBytes,
} from '../../utils/uploadHelpers.js';
import { ACCEPT_IMAGES, UPLOAD_LIMITS } from '../../utils/uploadConstants.js';
import { useCloudinaryUpload } from '../../hooks/useCloudinaryUpload.js';
import {
  uploadProductImages,
  uploadMaintenanceImages,
  uploadProductUnitImages,
} from '../../services/uploadService.js';
import { toast } from '../../lib/toastStore.js';

const UPLOAD_FNS = {
  product: uploadProductImages,
  maintenance: uploadMaintenanceImages,
  unit: uploadProductUnitImages,
};

/**
 * Multi-image uploader for products or maintenance records.
 */
function MultiImageUpload({
  type = 'product',
  meta = {},
  maxFiles = UPLOAD_LIMITS.productMaxFiles,
  value = [],
  onChange,
  disabled = false,
  label,
  allowCamera = false,
}) {
  const [cameraOpen, setCameraOpen] = useState(false);
  const uploadFn = UPLOAD_FNS[type] || uploadProductImages;

  const { assets, uploading, deleting, upload, removeOne, setInitialAssets } =
    useCloudinaryUpload({ uploadFn, defaultMeta: meta });

  const displayAssets = assets.length ? assets : value;

  const remaining = Math.max(0, maxFiles - displayAssets.length);

  const handleFiles = async (files) => {
    const list = Array.isArray(files) ? files : [files];
    if (list.length > remaining) {
      toast.error(
        remaining === 0
          ? `Maximum ${maxFiles} image(s) already added. Remove one to add another.`
          : `You can add ${remaining} more image(s) (maximum ${maxFiles}).`,
      );
      return;
    }
    const validationErrors = validateFiles(list, {
      accept: ACCEPT_IMAGES,
      maxFiles,
      maxBytes: imageMaxBytes,
      label: 'image',
    });
    if (validationErrors.length) {
      toast.error(validationErrors.join('. '));
      return;
    }

    try {
      const { uploaded, failed } = await upload(list, meta);
      const next = [...displayAssets, ...uploaded];
      setInitialAssets(next);
      onChange?.(next);
      if (failed?.length) {
        toast.error(`${failed.length} image(s) could not be uploaded: ${failed.map((f) => f.reason).join('; ')}`);
      }
    } catch {
      // useCloudinaryUpload already showed the error toast.
    }
  };

  const handleCapture = (file) => {
    setCameraOpen(false);
    handleFiles([file]);
  };

  const handleRemove = async (asset) => {
    try {
      await removeOne(asset);
    } catch {
      return; // error toast already shown; keep the image listed
    }
    const next = displayAssets.filter((a) => a.publicId !== asset.publicId);
    setInitialAssets(next);
    onChange?.(next);
  };

  const defaultLabel =
    type === 'maintenance'
      ? 'Upload maintenance photos'
      : 'Upload product images';

  return (
    <div className="space-y-stellar-4">
      <FileDropzone
        accept={ACCEPT_IMAGES}
        multiple
        disabled={disabled || uploading || remaining === 0}
        label={label || defaultLabel}
        hint={`Up to ${maxFiles} images, ${UPLOAD_LIMITS.imageMaxMb}MB each. JPEG, PNG, WebP.`}
        onFilesSelected={handleFiles}
      />

      {allowCamera && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={disabled || uploading || remaining === 0}
          onClick={() => setCameraOpen(true)}
        >
          Open camera
        </Button>
      )}

      {allowCamera && (
        <PunchCameraModal
          open={cameraOpen}
          title="Take unit photo"
          description="Point the camera at the unit (serial label visible if possible), then capture."
          initialFacing={CAMERA_FACING.BACK}
          fileNamePrefix="unit"
          confirmLabel="Upload this photo"
          onClose={() => setCameraOpen(false)}
          onCapture={handleCapture}
        />
      )}

      {uploading && (
        <p className="text-sm text-stellar-text-muted">Uploading and compressing…</p>
      )}

      <UploadPreviewGrid
        items={displayAssets}
        onRemove={disabled ? undefined : handleRemove}
        removing={deleting}
      />

      {displayAssets.length > 0 && (
        <p className="text-xs text-stellar-text-subtle">
          {displayAssets.length} image(s) · auto-compressed on upload
        </p>
      )}
    </div>
  );
}

export default MultiImageUpload;
