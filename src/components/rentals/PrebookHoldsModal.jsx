import { useState } from 'react';
import { Link } from 'react-router-dom';
import Modal from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';
import RentalStatusBadge from './RentalStatusBadge.jsx';
import useAuth from '../../hooks/useAuth.js';
import useRentalBasePath from '../../hooks/useRentalBasePath.js';
import { cancelRental } from '../../services/rentalService.js';
import { toast } from '../../lib/toastStore.js';
import { getApiErrorMessage } from '../../utils/userValidation.js';
import { formatDate } from '../../utils/format.js';
import { canCancelPrebookHold } from '../../utils/prebookHolds.js';

const formatWhen = (value) =>
  formatDate(value, { hour: '2-digit', minute: '2-digit' });

const DEFAULT_NO_SHOW_REASON = 'Customer did not pick up — hold released for another booking';

/**
 * Shows the pre-bookings holding stock that the current booking/scan needs, and lets the
 * user cancel a prebook to free its hold. Calls onReleased(rentalId) after each cancel.
 */
function PrebookHoldsModal({ open, ...props }) {
  if (!open) return null;
  // Mounted fresh on every open, so the list and form state start from the latest holds.
  return <PrebookHoldsDialog {...props} />;
}

function PrebookHoldsDialog({ holds = [], title, onClose, onReleased }) {
  const { user } = useAuth();
  const basePath = useRentalBasePath();
  const [items, setItems] = useState(holds);
  const [confirmingId, setConfirmingId] = useState(null);
  const [reason, setReason] = useState('');
  const [cancellingId, setCancellingId] = useState(null);

  // One booking can hold several products — group so it is listed (and cancelled) once.
  const bookings = [];
  items.forEach((h) => {
    const existing = bookings.find((b) => b.rentalId === h.rentalId);
    if (existing) existing.lines.push(h);
    else bookings.push({ ...h, lines: [h] });
  });

  const startConfirm = (booking) => {
    setConfirmingId(booking.rentalId);
    setReason(booking.isNoShow ? DEFAULT_NO_SHOW_REASON : '');
  };

  const handleCancel = async (booking) => {
    const text = reason.trim();
    if (text.length < 3) {
      toast.error('Enter a reason for cancelling this pre-booking');
      return;
    }
    setCancellingId(booking.rentalId);
    try {
      await cancelRental(booking.rentalId, text);
      toast.success(`${booking.rentalNumber} cancelled — held stock released`);
      const remaining = items.filter((h) => h.rentalId !== booking.rentalId);
      setItems(remaining);
      setConfirmingId(null);
      setReason('');
      await onReleased?.(booking.rentalId, remaining);
      if (!remaining.length) onClose?.();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not cancel the pre-booking'));
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <Modal open title={title || 'Stock held by pre-bookings'} onClose={onClose} className="max-w-2xl" scrollBody>
      <div className="space-y-stellar-4">
        <p className="text-sm text-stellar-text-muted">
          These pre-bookings are holding the units you need for the selected dates. Cancel a
          pre-booking (for example a customer who never came to pick up) to release its hold, then
          continue with this booking.
        </p>

        {bookings.length === 0 && (
          <p className="text-sm text-stellar-text-muted">No pre-booking holds remain.</p>
        )}

        {bookings.map((booking) => {
          const canCancel = canCancelPrebookHold(user, booking);
          const isConfirming = confirmingId === booking.rentalId;
          return (
            <div
              key={booking.rentalId}
              className="space-y-stellar-3 rounded-stellar-lg border border-stellar-border p-stellar-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-stellar-2">
                <div>
                  <div className="flex flex-wrap items-center gap-stellar-2">
                    <span className="font-mono text-sm font-semibold text-stellar-text">
                      {booking.rentalNumber}
                    </span>
                    <RentalStatusBadge status={booking.status} />
                    {booking.isNoShow && (
                      <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                        Not picked up
                      </span>
                    )}
                  </div>
                  <p className="mt-stellar-1 text-sm text-stellar-text">
                    {booking.customer?.name || 'Customer'}
                    {booking.customer?.phone ? ` · ${booking.customer.phone}` : ''}
                  </p>
                  <p className="text-xs text-stellar-text-muted">
                    Pickup {formatWhen(booking.scheduledStartAt)} → Return{' '}
                    {formatWhen(booking.scheduledEndAt)}
                    {booking.branch ? ` · ${booking.branch.name || booking.branch.code}` : ''}
                  </p>
                </div>
                <Link
                  to={`${basePath}/${booking.rentalId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm text-stellar-accent hover:underline"
                >
                  Open booking ↗
                </Link>
              </div>

              <ul className="space-y-stellar-1 text-sm">
                {booking.lines.map((line) => (
                  <li key={`${line.rentalId}:${line.product?.id}`} className="text-stellar-text">
                    Holding <strong>{line.quantity}</strong> × {line.product?.name || 'product'}
                    {line.units?.length > 0 && (
                      <span className="font-mono text-xs text-stellar-text-muted">
                        {' '}
                        ({line.units.map((u) => u.uniqueCode || u.serialNumber).join(', ')})
                      </span>
                    )}
                    {!line.units?.length && (
                      <span className="text-xs text-stellar-text-muted"> (serial assigned at pickup)</span>
                    )}
                  </li>
                ))}
              </ul>

              {!canCancel && (
                <p className="text-xs text-stellar-text-muted">
                  This pre-booking belongs to another branch — ask that branch or a super admin to
                  cancel it.
                </p>
              )}

              {canCancel && !isConfirming && (
                <div className="flex justify-end">
                  <Button type="button" variant="danger" size="sm" onClick={() => startConfirm(booking)}>
                    Cancel pre-booking & release hold
                  </Button>
                </div>
              )}

              {canCancel && isConfirming && (
                <div className="space-y-stellar-2 rounded-stellar-md bg-stellar-danger/5 p-stellar-3">
                  <label htmlFor={`cancel-reason-${booking.rentalId}`} className="form-label">
                    Cancellation reason <span className="text-stellar-danger">*</span>
                  </label>
                  <textarea
                    id={`cancel-reason-${booking.rentalId}`}
                    className="input min-h-[70px] w-full resize-y"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g. Customer did not pick up"
                  />
                  <div className="flex flex-col-reverse gap-stellar-2 sm:flex-row sm:justify-end">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setConfirmingId(null)}
                      disabled={cancellingId === booking.rentalId}
                    >
                      Keep booking
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={() => handleCancel(booking)}
                      isLoading={cancellingId === booking.rentalId}
                      disabled={cancellingId === booking.rentalId}
                    >
                      Confirm cancel
                    </Button>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        <div className="flex justify-end">
          <Button type="button" variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default PrebookHoldsModal;
