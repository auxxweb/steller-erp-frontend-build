import { useCallback, useEffect, useState } from 'react';
import Card from '../ui/Card.jsx';
import Button from '../ui/Button.jsx';
import Input from '../ui/Input.jsx';
import Modal from '../ui/Modal.jsx';
import SearchableSelect from '../ui/SearchableSelect.jsx';
import { fetchMyLeaves, updateMyLeave } from '../../services/leaveService.js';
import { formatDate } from '../../utils/format.js';
import { toast } from '../../lib/toastStore.js';
import { getApiErrorMessage } from '../../utils/userValidation.js';
import { cn } from '../../utils/cn.js';

export const LEAVE_TYPES = [
  { value: 'casual', label: 'Casual' },
  { value: 'sick', label: 'Sick' },
  { value: 'earned', label: 'Earned' },
  { value: 'unpaid', label: 'Unpaid' },
  { value: 'other', label: 'Other' },
];

const STATUS_TONE = {
  pending: 'bg-amber-500/15 text-amber-800 dark:text-amber-200',
  approved: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200',
  rejected: 'bg-red-500/15 text-red-800 dark:text-red-200',
  cancelled: 'bg-stellar-surface-muted text-stellar-text-muted',
};

/** ISO date → yyyy-mm-dd (local) for <input type="date">. */
const toDateInput = (value) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Client-side checks that mirror the API, so errors show before submitting. */
export function validateLeaveForm(form) {
  if (!form.type) return 'Choose a leave type';
  if (!form.startDate || !form.endDate) return 'Choose both From and To dates';
  if (form.endDate < form.startDate) return 'To date must be on or after From date';
  if (!form.reason?.trim()) return 'Reason is required';
  return null;
}

function EditLeaveModal({ leave, onClose, onSaved }) {
  const [form, setForm] = useState(() => ({
    type: leave.type,
    startDate: toDateInput(leave.startDate),
    endDate: toDateInput(leave.endDate),
    reason: leave.reason || '',
  }));
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const problem = validateLeaveForm(form);
    if (problem) {
      toast.error(problem);
      return;
    }
    setSaving(true);
    try {
      const { data } = await updateMyLeave(leave.id, {
        ...form,
        reason: form.reason.trim(),
      });
      toast.success('Leave request updated');
      onSaved(data.data.leave);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not update leave request'));
      // Reviewed in the meantime — refresh so the list shows the new status.
      if (err?.response?.status === 400 || err?.response?.status === 409) onSaved(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open title="Edit leave request" onClose={saving ? () => {} : onClose}>
      <form onSubmit={handleSubmit} className="mt-stellar-4 space-y-stellar-4">
        <SearchableSelect
          id="edit-leave-type"
          label="Type"
          value={form.type}
          onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
          options={LEAVE_TYPES}
        />
        <div className="grid gap-stellar-3 sm:grid-cols-2">
          <Input
            label="From"
            type="date"
            value={form.startDate}
            onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
            required
          />
          <Input
            label="To"
            type="date"
            min={form.startDate || undefined}
            value={form.endDate}
            onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
            required
          />
        </div>
        <div className="form-group">
          <label htmlFor="edit-leave-reason" className="form-label">
            Reason
          </label>
          <textarea
            id="edit-leave-reason"
            className="input min-h-[88px] w-full"
            maxLength={1000}
            value={form.reason}
            onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
            required
          />
        </div>
        <div className="flex flex-wrap justify-end gap-stellar-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving} isLoading={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/**
 * The signed-in user's own leave requests. Pending requests can be edited
 * (all fields) until a manager or super admin approves or rejects them.
 * Bump `reloadKey` to refetch (e.g. after applying for a new leave).
 */
function MyLeaveRequests({ reloadKey = 0, title = 'My leave requests', description }) {
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await fetchMyLeaves();
      setLeaves(data.data.leaves || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load leave requests'));
      setLeaves([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  const handleSaved = (updated) => {
    setEditing(null);
    if (updated) {
      setLeaves((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
    } else {
      load();
    }
  };

  return (
    <Card>
      <Card.Header>
        <Card.Title>{title}</Card.Title>
        <Card.Description>
          {description || 'Pending requests can be edited until they are approved or rejected.'}
        </Card.Description>
      </Card.Header>
      <Card.Content>
        {loading && <p className="text-sm text-stellar-text-muted">Loading…</p>}
        {!loading && leaves.length === 0 && (
          <p className="text-sm text-stellar-text-muted">No leave requests yet.</p>
        )}
        {!loading && leaves.length > 0 && (
          <ul className="divide-y divide-stellar-border">
            {leaves.map((leave) => (
              <li key={leave.id} className="py-stellar-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-start justify-between gap-stellar-2">
                  <div className="min-w-0">
                    <p className="font-medium capitalize text-stellar-text">{leave.type} leave</p>
                    <p className="text-xs text-stellar-text-muted">
                      {formatDate(leave.startDate)} – {formatDate(leave.endDate)} ·{' '}
                      {leave.totalDays} day(s)
                    </p>
                    <p className="mt-stellar-1 break-words text-sm text-stellar-text-muted">
                      {leave.reason}
                    </p>
                    {leave.rejectionReason && leave.status === 'rejected' && (
                      <p className="mt-stellar-1 text-xs text-red-600 dark:text-red-400">
                        {leave.rejectionReason}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-stellar-2">
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase',
                        STATUS_TONE[leave.status] || STATUS_TONE.pending,
                      )}
                    >
                      {leave.status}
                    </span>
                    {leave.status === 'pending' && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setEditing(leave)}
                      >
                        Edit
                      </Button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card.Content>
      {editing && (
        <EditLeaveModal
          key={editing.id}
          leave={editing}
          onClose={() => setEditing(null)}
          onSaved={handleSaved}
        />
      )}
    </Card>
  );
}

export default MyLeaveRequests;
