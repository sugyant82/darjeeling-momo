import { formatNZD, formatSlotTime } from '@darjeeling/shared';
import type { Order } from '@darjeeling/shared/types';

/** Escape a string for safe interpolation into the receipt HTML. */
function esc(value: string | null | undefined): string {
  if (!value) return '';
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleString('en-NZ', {
      timeZone: 'Pacific/Auckland',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '-';
  }
}

/**
 * Build a self-contained, print-ready HTML tax invoice for a paid order. Inline
 * styles only (it opens in a blank window) and A4-friendly, so the browser's
 * "Save as PDF" produces a clean receipt.
 */
export function buildReceiptHtml(order: Order, appName: string, tagline: string): string {
  const paidLabel = order.paid_at ? formatDateTime(order.paid_at) : null;
  const pickup = order.pickup_slot ? formatSlotTime(order.pickup_slot) : 'As soon as possible';
  const method = order.payment_provider
    ? order.payment_provider.charAt(0).toUpperCase() + order.payment_provider.slice(1)
    : 'Card';

  const rows = order.items
    .map((it) => {
      const opts = it.selected_options.length
        ? `<div class="opt">${esc(it.selected_options.map((o) => o.choiceLabel).join(', '))}</div>`
        : '';
      return `<tr>
        <td class="qty">${it.quantity}&times;</td>
        <td class="name">${esc(it.name)}${opts}</td>
        <td class="unit">${formatNZD(it.unit_price_cents)}</td>
        <td class="amt">${formatNZD(it.line_total_cents)}</td>
      </tr>`;
    })
    .join('');

  const locationBlock = order.location
    ? `<div class="block">
         <div class="block-title">Pickup</div>
         <div><strong>${esc(order.location.place)}</strong></div>
         <div class="muted">${esc(order.location.address)}</div>
         <div>Ready: <strong>${esc(pickup)}</strong></div>
         ${order.phone ? `<div class="muted">Contact: ${esc(order.phone)}</div>` : ''}
         ${order.notes ? `<div class="muted">Notes: ${esc(order.notes)}</div>` : ''}
       </div>`
    : '';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Receipt ${esc(order.number)} - ${esc(appName)}</title>
<style>
  :root {
    --indigo: #1F2A44;
    --marigold: #E8A33D;
    --achar: #C2412D;
    --cream: #FBF6EC;
    --ink: #22252b;
    --muted: #6b7280;
    --line: #e4e0d6;
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
    color: var(--ink);
    background: #f3f1ea;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .sheet {
    max-width: 640px;
    margin: 24px auto;
    background: #fff;
    border-radius: 14px;
    overflow: hidden;
    box-shadow: 0 10px 40px rgba(31, 42, 68, 0.12);
  }
  .head {
    background: var(--indigo);
    color: var(--cream);
    padding: 28px 32px;
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
  }
  .brand-name {
    font-size: 24px;
    font-weight: 800;
    letter-spacing: 0.02em;
    margin: 0;
  }
  .brand-tag { margin: 4px 0 0; font-size: 12px; opacity: 0.8; }
  .doc-type {
    text-align: right;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.14em;
  }
  .doc-type strong { display: block; font-size: 16px; letter-spacing: 0.1em; margin-top: 2px; }
  .accent { height: 5px; background: linear-gradient(90deg, var(--marigold), var(--achar)); }
  .body { padding: 28px 32px; }
  .meta {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px 24px;
    margin-bottom: 20px;
  }
  .meta .label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); }
  .meta .value { font-size: 14px; font-weight: 600; }
  .block {
    border: 1px solid var(--line);
    border-radius: 10px;
    padding: 14px 16px;
    margin-bottom: 20px;
    font-size: 13px;
    line-height: 1.5;
  }
  .block-title {
    font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em;
    color: var(--muted); margin-bottom: 6px;
  }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  thead th {
    text-align: left;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--muted);
    border-bottom: 2px solid var(--indigo);
    padding: 0 0 8px;
  }
  thead th.unit, thead th.amt { text-align: right; }
  tbody td { padding: 10px 0; border-bottom: 1px solid var(--line); vertical-align: top; }
  td.qty { width: 40px; color: var(--muted); }
  td.name { font-weight: 600; }
  td.name .opt { font-weight: 400; color: var(--muted); font-size: 12px; margin-top: 2px; }
  td.unit, td.amt { text-align: right; white-space: nowrap; }
  td.unit { color: var(--muted); }
  .totals { margin-top: 14px; margin-left: auto; width: 260px; font-size: 14px; }
  .totals .row { display: flex; justify-content: space-between; padding: 4px 0; }
  .totals .row.muted span { color: var(--muted); }
  .totals .grand {
    border-top: 2px solid var(--indigo);
    margin-top: 6px;
    padding-top: 10px;
    font-size: 18px;
    font-weight: 800;
  }
  .foot {
    background: var(--cream);
    padding: 20px 32px 26px;
    text-align: center;
    font-size: 12px;
    color: var(--muted);
    border-top: 1px solid var(--line);
  }
  .foot .mihi { color: var(--achar); font-weight: 700; font-size: 14px; margin: 0 0 4px; }
  @media print {
    body { background: #fff; }
    .sheet { margin: 0; box-shadow: none; border-radius: 0; max-width: none; }
    @page { margin: 16mm; }
  }
</style>
</head>
<body>
  <div class="sheet">
    <div class="head">
      <div>
        <p class="brand-name">${esc(appName)}</p>
        <p class="brand-tag">${esc(tagline)}</p>
      </div>
      <div class="doc-type">Tax Invoice<strong>Receipt</strong></div>
    </div>
    <div class="accent"></div>
    <div class="body">
      <div class="meta">
        <div><div class="label">Order number</div><div class="value">${esc(order.number)}</div></div>
        <div><div class="label">Status</div><div class="value">${esc(order.status)}</div></div>
        <div><div class="label">Ordered</div><div class="value">${formatDateTime(order.created_at)}</div></div>
        <div><div class="label">${paidLabel ? 'Paid' : 'Payment'}</div><div class="value">${paidLabel ? paidLabel + ' &middot; ' + esc(method) : 'Pending'}</div></div>
      </div>
      ${locationBlock}
      <table>
        <thead>
          <tr>
            <th colspan="2">Item</th>
            <th class="unit">Unit</th>
            <th class="amt">Amount</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="totals">
        <div class="row muted"><span>Subtotal (excl. GST)</span><span>${formatNZD(order.subtotal_cents)}</span></div>
        <div class="row muted"><span>GST (15%)</span><span>${formatNZD(order.gst_cents)}</span></div>
        <div class="row grand"><span>Total</span><span>${formatNZD(order.total_cents)}</span></div>
      </div>
    </div>
    <div class="foot">
      <p class="mihi">Ng&#257; mihi</p>
      <div>Prices include GST. Pickup only. This document is your tax invoice and receipt.</div>
      <div>Generated ${formatDateTime(new Date().toISOString())}</div>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Open the receipt in a new window and trigger the print dialog, from which the
 * customer can save a PDF or print. Returns false if the window was blocked.
 */
export function openReceipt(order: Order, appName: string, tagline: string): boolean {
  const html = buildReceiptHtml(order, appName, tagline);
  const win = window.open('', '_blank', 'noopener,noreferrer,width=800,height=900');
  if (!win) return false;
  win.document.open();
  win.document.write(html);
  win.document.close();
  let printed = false;
  const triggerPrint = () => {
    if (printed) return;
    printed = true;
    try {
      win.focus();
      win.print();
    } catch {
      /* ignore */
    }
  };
  // Let styles/layout settle, then open the print dialog.
  win.addEventListener('load', triggerPrint);
  // Fallback for browsers that fire load before the listener attaches.
  setTimeout(triggerPrint, 600);
  return true;
}
