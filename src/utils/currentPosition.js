/**
 * One-shot GPS read for forms ("Use current location").
 * Resolves `{ latitude, longitude, accuracy }` rounded to 6 decimals (~10 cm),
 * or rejects with a user-readable Error.
 */
export function getCurrentCoordinates({ timeout = 20000 } = {}) {
  return new Promise((resolve, reject) => {
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      reject(new Error('Location needs a secure (https) connection'));
      return;
    }
    if (!navigator.geolocation) {
      reject(new Error('Location is not supported in this browser'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: Number(position.coords.latitude.toFixed(6)),
          longitude: Number(position.coords.longitude.toFixed(6)),
          accuracy: Math.round(position.coords.accuracy || 0),
        });
      },
      (err) => {
        const messages = {
          1: 'Location permission was denied. Allow location for this site and try again.',
          2: 'Your location is unavailable right now. Turn on GPS and try again.',
          3: 'Reading your location timed out. Try again.',
        };
        reject(new Error(messages[err?.code] || err?.message || 'Could not read current location'));
      },
      { enableHighAccuracy: true, timeout, maximumAge: 0 },
    );
  });
}

const isBlank = (v) => v === null || v === undefined || String(v).trim() === '';

/**
 * Validate an optional punch location (both coordinates or neither).
 * Returns `{ latitude?, longitude?, radiusMeters? }` error messages.
 */
export function validatePunchLocation(loc = {}, { radiusRequired = false } = {}) {
  const errors = {};
  const hasLat = !isBlank(loc.latitude);
  const hasLng = !isBlank(loc.longitude);

  if (hasLat !== hasLng) {
    if (!hasLat) errors.latitude = 'Enter latitude too, or clear both';
    if (!hasLng) errors.longitude = 'Enter longitude too, or clear both';
  }
  if (hasLat) {
    const lat = Number(loc.latitude);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      errors.latitude = 'Latitude must be between -90 and 90';
    }
  }
  if (hasLng) {
    const lng = Number(loc.longitude);
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      errors.longitude = 'Longitude must be between -180 and 180';
    }
  }
  if (!isBlank(loc.radiusMeters)) {
    const r = Number(loc.radiusMeters);
    if (!Number.isFinite(r) || r < 10 || r > 50000) {
      errors.radiusMeters = 'Radius must be 10 – 50000 metres';
    }
  } else if (radiusRequired) {
    errors.radiusMeters = 'Radius is required';
  }
  return errors;
}
