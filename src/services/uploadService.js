import api from './api.js';
import { buildUploadFormData } from '../utils/uploadHelpers.js';
import { UPLOAD_ENDPOINTS } from '../utils/uploadConstants.js';
import { uploadRequestConfig } from '../config/apiTimeouts.js';
import { compressImageFiles } from '../utils/imageCompression.js';

const toList = (files) => (Array.isArray(files) ? files : [files]).filter(Boolean);

/**
 * Compress images, then send ONE file per request and merge the responses.
 * The API's reverse proxy rejects bodies over ~1 MB, so batching several
 * photos into one multipart request would fail even after compression.
 * Resolves with an axios-like `{ data }` object in the same shape the
 * server returns, so callers do not change.
 */
const uploadEach = async (endpoint, files, { fieldName, resultKey, meta = {} }) => {
  const prepared = await compressImageFiles(toList(files));
  const uploaded = [];
  const failed = [];
  let lastError = null;

  for (const file of prepared) {
    try {
      const { data } = await api.post(
        endpoint,
        buildUploadFormData([file], { fieldName, meta }),
        uploadRequestConfig,
      );
      uploaded.push(...(data?.data?.[resultKey] || []));
      failed.push(...(data?.data?.failed || []));
    } catch (err) {
      lastError = err;
      failed.push({
        filename: file.name,
        reason: err?.response?.data?.message || err?.message || 'Upload failed',
      });
    }
  }

  if (!uploaded.length && lastError) throw lastError;

  return {
    data: {
      success: true,
      message: `${uploaded.length} file(s) uploaded`,
      data: { [resultKey]: uploaded, failed },
    },
  };
};

const uploadSingle = async (endpoint, file, meta = {}) => {
  const [prepared] = await compressImageFiles(toList(file).slice(0, 1));
  return api.post(
    endpoint,
    buildUploadFormData(prepared, { fieldName: 'image', meta }),
    uploadRequestConfig,
  );
};

/**
 * Upload product images (multiple).
 */
export const uploadProductImages = (files, meta = {}) =>
  uploadEach(UPLOAD_ENDPOINTS.products, files, { fieldName: 'images', resultKey: 'images', meta });

export const uploadProductUnitImages = (files, meta = {}) =>
  uploadEach(UPLOAD_ENDPOINTS.productUnitImages, files, {
    fieldName: 'images',
    resultKey: 'images',
    meta,
  });

/**
 * Upload customer documents (images + PDF).
 */
export const uploadCustomerDocuments = (files, meta = {}) =>
  uploadEach(UPLOAD_ENDPOINTS.customerDocuments, files, {
    fieldName: 'documents',
    resultKey: 'documents',
    meta,
  });

export const uploadUserDocuments = (files, meta = {}) =>
  uploadEach(UPLOAD_ENDPOINTS.userDocuments, files, {
    fieldName: 'documents',
    resultKey: 'documents',
    meta,
  });

/**
 * Upload maintenance images (multiple).
 */
export const uploadMaintenanceImages = (files, meta = {}) =>
  uploadEach(UPLOAD_ENDPOINTS.maintenance, files, { fieldName: 'images', resultKey: 'images', meta });

/**
 * Upload single category image.
 */
export const uploadCategoryImage = (file, meta = {}) =>
  uploadSingle(UPLOAD_ENDPOINTS.categories, file, meta);

export const uploadAttendancePhoto = (file, meta = {}) =>
  uploadSingle(UPLOAD_ENDPOINTS.attendance, file, meta);

/**
 * Delete Cloudinary assets by publicId or URL.
 */
export const deleteUploadedAssets = (items) =>
  api.delete(UPLOAD_ENDPOINTS.delete, { data: { items } });

/**
 * Optional signed direct-upload params (server-generated signature).
 */
export const fetchSignedUploadParams = (params) =>
  api.get('/uploads/sign', { params });
