import { ROLES } from './constants.js';

const dedupe = (holds = []) => {
  const seen = new Map();
  holds.forEach((h) => {
    if (!h?.rentalId) return;
    const key = `${h.rentalId}:${h.product?.id || ''}`;
    if (!seen.has(key)) seen.set(key, h);
  });
  return [...seen.values()];
};

/**
 * Pre-booking holds from any API shape: availability result, a scanned/listed unit,
 * a list of units, or an API error (409 with details.prebookHolds).
 */
export const extractPrebookHolds = (source) => {
  if (!source) return [];
  if (Array.isArray(source)) return dedupe(source.flatMap((s) => extractPrebookHolds(s)));
  if (source.response?.data?.details?.prebookHolds) {
    return dedupe(source.response.data.details.prebookHolds);
  }
  if (Array.isArray(source.prebookHolds) && source.prebookHolds.length) {
    return dedupe(source.prebookHolds);
  }
  if (Array.isArray(source.products)) {
    return dedupe(source.products.flatMap((p) => p?.prebookHolds || []));
  }
  return [];
};

/** Super admins can cancel any prebook; branch staff only their own branch's. */
export const canCancelPrebookHold = (user, hold) => {
  if (!user || !hold) return false;
  if (user.role === ROLES.SUPER_ADMIN) return true;
  if (![ROLES.BRANCH_ADMIN, ROLES.EMPLOYEE].includes(user.role)) return false;
  const userBranch = String(user.branchId?.id || user.branchId || user.branch?.id || user.branch || '');
  return Boolean(userBranch) && userBranch === String(hold.branch?.id || '');
};
