import { useCallback, useEffect, useState } from 'react';
import Card from '../ui/Card.jsx';
import Button from '../ui/Button.jsx';
import Input from '../ui/Input.jsx';
import { fetchAllBranches, updateBranch } from '../../services/branchService.js';
import { getCurrentCoordinates, validatePunchLocation } from '../../utils/currentPosition.js';
import { getApiErrorMessage } from '../../utils/userValidation.js';
import { toast } from '../../lib/toastStore.js';

const toRow = (branch) => ({
  latitude: branch.attendanceLocation?.latitude ?? '',
  longitude: branch.attendanceLocation?.longitude ?? '',
  radiusMeters: branch.attendanceLocation?.radiusMeters ?? '',
  locationLabel: branch.attendanceLocation?.locationLabel || '',
});

const optionalNumber = (value) =>
  value === '' || value === null || value === undefined ? null : Number(value);

const hasOwnLocation = (row) => row.latitude !== '' && row.latitude != null;

function BranchLocationRow({ branch, mainLocation, onSaved }) {
  const [row, setRow] = useState(() => toRow(branch));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    setRow(toRow(branch));
    setErrors({});
  }, [branch]);

  const set = (field, value) => {
    setRow((r) => ({ ...r, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };

  const pickLocation = async () => {
    setLocating(true);
    try {
      const { latitude, longitude, accuracy } = await getCurrentCoordinates();
      setRow((r) => ({
        ...r,
        latitude,
        longitude,
        radiusMeters: r.radiusMeters === '' || r.radiusMeters == null ? 100 : r.radiusMeters,
      }));
      setErrors({});
      toast.success(
        `${branch.name}: location captured${accuracy ? ` (±${accuracy} m)` : ''}. Save to apply.`,
      );
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLocating(false);
    }
  };

  const save = async (nextRow = row) => {
    const nextErrors = validatePunchLocation(nextRow);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      toast.error(`${branch.name}: fix the highlighted fields`);
      return;
    }
    setSaving(true);
    try {
      const { data } = await updateBranch(branch.id, {
        attendanceLocation: {
          latitude: optionalNumber(nextRow.latitude),
          longitude: optionalNumber(nextRow.longitude),
          radiusMeters: optionalNumber(nextRow.radiusMeters),
          locationLabel: String(nextRow.locationLabel || '').trim(),
        },
      });
      toast.success(
        hasOwnLocation(nextRow)
          ? `${branch.name}: punch location saved`
          : `${branch.name}: now uses the main location`,
      );
      onSaved?.(data.data.branch);
    } catch (err) {
      toast.error(getApiErrorMessage(err, `Failed to save ${branch.name}`));
    } finally {
      setSaving(false);
    }
  };

  const clear = () => {
    const cleared = { latitude: '', longitude: '', radiusMeters: '', locationLabel: '' };
    setRow(cleared);
    save(cleared);
  };

  const own = hasOwnLocation(row);
  const effectiveRadius = own
    ? row.radiusMeters || mainLocation?.radiusMeters || 100
    : mainLocation?.radiusMeters;

  return (
    <div className="rounded-stellar-lg border border-stellar-border p-stellar-4">
      <div className="flex flex-wrap items-start justify-between gap-stellar-2">
        <div>
          <p className="font-medium text-stellar-text">
            {branch.name}{' '}
            <code className="rounded bg-stellar-surface-muted px-1 font-mono text-xs">
              {branch.code}
            </code>
          </p>
          <p className="mt-stellar-1 text-xs text-stellar-text-muted">
            {own
              ? `Own punch location · radius ${effectiveRadius} m`
              : mainLocation?.latitude != null
                ? `Uses the main location (${mainLocation.latitude}, ${mainLocation.longitude}) · radius ${mainLocation.radiusMeters} m`
                : 'No location set — set one here or set the main location above'}
          </p>
        </div>
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
            own
              ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
              : 'bg-stellar-surface-muted text-stellar-text-muted'
          }`}
        >
          {own ? 'Own location' : 'Main location'}
        </span>
      </div>

      <div className="mt-stellar-3 grid gap-stellar-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input
          label="Latitude"
          type="number"
          step="any"
          value={row.latitude}
          onChange={(e) => set('latitude', e.target.value)}
          error={errors.latitude}
        />
        <Input
          label="Longitude"
          type="number"
          step="any"
          value={row.longitude}
          onChange={(e) => set('longitude', e.target.value)}
          error={errors.longitude}
        />
        <Input
          label="Radius (metres)"
          type="number"
          min="10"
          max="50000"
          step="1"
          value={row.radiusMeters}
          onChange={(e) => set('radiusMeters', e.target.value)}
          error={errors.radiusMeters}
          hint={`Blank = main radius (${mainLocation?.radiusMeters ?? 100} m)`}
        />
        <Input
          label="Location label"
          value={row.locationLabel}
          onChange={(e) => set('locationLabel', e.target.value)}
        />
      </div>

      <div className="mt-stellar-3 flex flex-wrap gap-stellar-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={pickLocation}
          disabled={locating || saving}
          isLoading={locating}
        >
          {locating ? 'Reading location…' : 'Pick current location'}
        </Button>
        <Button type="button" size="sm" onClick={() => save()} disabled={saving || locating}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
        {own && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={clear}
            disabled={saving || locating}
          >
            Use main location
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * Super admin: punch location + radius for every branch. Branches without their
 * own location fall back to the main (organisation) location.
 */
function BranchPunchLocations({ mainLocation }) {
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchAllBranches();
      setBranches(list);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load branches'));
      setBranches([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaved = (updated) => {
    if (!updated) return;
    setBranches((prev) =>
      prev.map((b) => (String(b.id) === String(updated.id) ? { ...b, ...updated } : b)),
    );
  };

  return (
    <Card>
      <Card.Header>
        <Card.Title>Branch punch locations</Card.Title>
        <Card.Description>
          Latitude, longitude and allowed radius for every branch. Staff punch in against their
          own branch&apos;s location; a branch with no location of its own uses the main location
          above. Location checks apply only while photo &amp; location punch is turned on.
        </Card.Description>
      </Card.Header>
      <Card.Content>
        {loading ? (
          <p className="text-sm text-stellar-text-muted">Loading branches…</p>
        ) : branches.length === 0 ? (
          <p className="text-sm text-stellar-text-muted">No branches yet.</p>
        ) : (
          <div className="space-y-stellar-3">
            {branches.map((branch) => (
              <BranchLocationRow
                key={branch.id}
                branch={branch}
                mainLocation={mainLocation}
                onSaved={handleSaved}
              />
            ))}
          </div>
        )}
      </Card.Content>
    </Card>
  );
}

export default BranchPunchLocations;
