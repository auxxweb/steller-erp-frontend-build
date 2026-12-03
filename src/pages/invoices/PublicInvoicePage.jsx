import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { fetchPublicInvoice } from '../../services/invoiceService.js';

/**
 * Customer-facing invoice opened from the WhatsApp link — no login needed.
 * The invoice HTML is rendered in a sandboxed iframe so its print styles apply.
 */
function PublicInvoicePage() {
  const { token } = useParams();
  const iframeRef = useRef(null);
  const [state, setState] = useState({ loading: true, error: '', html: '', number: '' });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await fetchPublicInvoice(token);
        if (cancelled) return;
        setState({
          loading: false,
          error: '',
          html: data.data.html,
          number: data.data.invoiceNumber,
        });
        if (data.data.invoiceNumber) document.title = `Invoice ${data.data.invoiceNumber}`;
      } catch (err) {
        if (cancelled) return;
        setState({
          loading: false,
          error:
            err?.response?.status === 404
              ? 'This invoice link is invalid or no longer available.'
              : 'Could not load the invoice. Check your connection and try again.',
          html: '',
          number: '',
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const resizeFrame = () => {
    const frame = iframeRef.current;
    const doc = frame?.contentDocument;
    if (frame && doc?.body) {
      frame.style.height = `${doc.documentElement.scrollHeight + 16}px`;
    }
  };

  if (state.loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white text-sm text-gray-500">
        Loading invoice…
      </div>
    );
  }

  if (state.error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white p-6 text-center">
        <div>
          <p className="text-lg font-semibold text-gray-900">Invoice unavailable</p>
          <p className="mt-2 text-sm text-gray-600">{state.error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <iframe
        ref={iframeRef}
        title={state.number ? `Invoice ${state.number}` : 'Invoice'}
        srcDoc={state.html}
        onLoad={resizeFrame}
        // allow-same-origin lets us size the frame to its content; allow-modals for Print.
        sandbox="allow-same-origin allow-scripts allow-modals allow-popups"
        className="block w-full border-0"
        style={{ minHeight: '100vh' }}
      />
    </div>
  );
}

export default PublicInvoicePage;
