import { useEffect, useState } from 'react';
import Card from '../ui/Card.jsx';
import Button from '../ui/Button.jsx';
import { updateOrganizationSettings } from '../../services/settingsService.js';
import { toast } from '../../lib/toastStore.js';
import { getApiErrorMessage } from '../../utils/userValidation.js';

/** Mirrors DEFAULT_WHATSAPP_INVOICE_MESSAGE on the server (used when the field is blank). */
export const DEFAULT_WHATSAPP_MESSAGE = [
  'Hello {customerName},',
  '',
  'Thank you for choosing {businessName}. Your invoice {invoiceNumber} dated {invoiceDate} is ready.',
  'Total: {total}',
  'Balance due: {balanceDue}',
  '',
  'View your invoice: {invoiceLink}',
].join('\n');

const PLACEHOLDERS = [
  ['{customerName}', 'Customer name'],
  ['{businessName}', 'Your business name on the invoice'],
  ['{invoiceNumber}', 'Invoice number'],
  ['{invoiceDate}', 'Invoice date (dd/mm/yyyy)'],
  ['{total}', 'Invoice total'],
  ['{balanceDue}', 'Amount still due'],
  ['{invoiceLink}', 'Link to view the invoice'],
];

const SAMPLE = {
  '{customerName}': 'Arjun',
  '{businessName}': 'Steller Rentals',
  '{invoiceNumber}': 'INV-0001',
  '{invoiceDate}': '05/12/2026',
  '{total}': '₹2,500',
  '{balanceDue}': '₹0',
  '{invoiceLink}': `${typeof window !== 'undefined' ? window.location.origin : ''}/invoice/view/…`,
};

const fillSample = (template) => {
  let text = template.replace(/\{\w+\}/g, (m) => SAMPLE[m] ?? m);
  if (!template.includes('{invoiceLink}')) text = `${text}\n\n${SAMPLE['{invoiceLink}']}`;
  return text;
};

function InvoiceShareSettingsForm({ organization, onSaved }) {
  const [message, setMessage] = useState(
    organization?.invoiceShare?.whatsappMessage || DEFAULT_WHATSAPP_MESSAGE,
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setMessage(organization?.invoiceShare?.whatsappMessage || DEFAULT_WHATSAPP_MESSAGE);
  }, [organization]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = message.trim();
    if (trimmed.length > 1000) {
      toast.error('Message cannot exceed 1000 characters');
      return;
    }
    setSaving(true);
    try {
      const { data } = await updateOrganizationSettings({
        // Saving the default text verbatim stores blank, so future default updates apply.
        invoiceShare: { whatsappMessage: trimmed === DEFAULT_WHATSAPP_MESSAGE ? '' : trimmed },
      });
      toast.success('WhatsApp message saved');
      onSaved?.(data.data.organization);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save WhatsApp message'));
    } finally {
      setSaving(false);
    }
  };

  const insert = (token) => setMessage((m) => `${m}${m.endsWith(' ') || !m ? '' : ' '}${token}`);

  return (
    <Card>
      <Card.Header>
        <Card.Title>WhatsApp invoice message</Card.Title>
        <Card.Description>
          Sent when staff tap “Share WhatsApp” on an invoice. The customer gets this message with a
          link to view their invoice online. The link is always added, even if you remove
          {' {invoiceLink}'}.
        </Card.Description>
      </Card.Header>
      <Card.Content>
        <form onSubmit={handleSubmit} className="space-y-stellar-4">
          <div className="form-group">
            <label htmlFor="whatsapp-message" className="form-label">
              Message
            </label>
            <textarea
              id="whatsapp-message"
              className="input min-h-[180px] w-full font-mono text-sm"
              maxLength={1000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
            <p className="mt-stellar-1 text-xs text-stellar-text-muted">
              {message.length}/1000 characters
            </p>
          </div>
          <div>
            <p className="form-label">Insert a placeholder</p>
            <div className="mt-stellar-2 flex flex-wrap gap-stellar-2">
              {PLACEHOLDERS.map(([token, label]) => (
                <button
                  key={token}
                  type="button"
                  title={label}
                  onClick={() => insert(token)}
                  className="rounded-full border border-stellar-border px-3 py-1 font-mono text-xs text-stellar-text-muted hover:border-stellar-accent hover:text-stellar-text"
                >
                  {token}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="form-label">Preview</p>
            <pre className="mt-stellar-2 whitespace-pre-wrap rounded-stellar-lg border border-stellar-border bg-stellar-surface-muted/40 p-stellar-3 text-sm text-stellar-text">
              {fillSample(message.trim() || DEFAULT_WHATSAPP_MESSAGE)}
            </pre>
          </div>
          <div className="flex flex-wrap gap-stellar-2">
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save message'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setMessage(DEFAULT_WHATSAPP_MESSAGE)}
              disabled={saving}
            >
              Reset to default
            </Button>
          </div>
        </form>
      </Card.Content>
    </Card>
  );
}

export default InvoiceShareSettingsForm;
