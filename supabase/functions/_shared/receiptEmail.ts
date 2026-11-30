// deno-lint-ignore-file no-explicit-any
// Sends the order receipt to the customer by email, with the receipt content in
// the email body (not an attachment). Prefers the Resend HTTP API when
// RESEND_API_KEY is set; otherwise falls back to SMTP against the local Inbucket
// mailbox so it is testable in local dev. Never throws to its caller's critical
// path — the caller logs and moves on.

const NZD = new Intl.NumberFormat('en-NZ', { style: 'currency', currency: 'NZD' });
const money = (cents: number) => NZD.format((cents ?? 0) / 100);

function esc(value: string | null | undefined): string {
  if (!value) return '';
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** "Visa •••• 4242" / "Credit Card" — never the backend provider. */
function paymentMethod(brand: string | null, last4: string | null): string {
  const b = brand ? brand.charAt(0).toUpperCase() + brand.slice(1) : 'Credit Card';
  return last4 ? `${b} •••• ${last4}` : b;
}

function formatDateTime(iso: string | null): string {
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

/** Email-safe (inline-styled, table-based) receipt body. */
function buildReceiptEmailHtml(order: any, items: any[], location: any): string {
  const rows = items
    .map((it) => {
      const opts = (it.selected_options ?? []).length
        ? `<div style="color:#6b7280;font-size:12px;">${esc(
            (it.selected_options ?? []).map((o: any) => o.choiceLabel).join(', '),
          )}</div>`
        : '';
      return `<tr>
        <td style="padding:8px 0;border-bottom:1px solid #e4e0d6;color:#6b7280;">${it.quantity}&times;</td>
        <td style="padding:8px 0;border-bottom:1px solid #e4e0d6;font-weight:600;">${esc(it.name)}${opts}</td>
        <td style="padding:8px 0;border-bottom:1px solid #e4e0d6;text-align:right;white-space:nowrap;">${money(
          it.line_total_cents,
        )}</td>
      </tr>`;
    })
    .join('');

  const pickup = order.pickup_slot ? formatDateTime(order.pickup_slot) : 'As soon as possible';
  const paid = order.paid_at ? formatDateTime(order.paid_at) : 'Pending';
  const method = paymentMethod(order.card_brand ?? null, order.card_last4 ?? null);
  const locationBlock = location
    ? `<p style="margin:0 0 16px;font-size:14px;line-height:1.5;">
         <strong>Pickup:</strong> ${esc(location.place)}<br/>
         <span style="color:#6b7280;">${esc(location.address)}</span><br/>
         Ready: <strong>${esc(pickup)}</strong>
         ${order.phone ? `<br/><span style="color:#6b7280;">Your contact: ${esc(order.phone)}</span>` : ''}
       </p>`
    : '';

  return `<!doctype html>
<html><body style="margin:0;padding:0;background:#f3f1ea;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#22252b;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f1ea;padding:24px 0;">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden;">
        <tr><td style="background:#1F2A44;color:#FBF6EC;padding:24px 28px;">
          <div style="font-size:22px;font-weight:800;">Darjeeling Momo</div>
          <div style="font-size:12px;opacity:0.8;">Himalayan street dumplings · South Auckland</div>
        </td></tr>
        <tr><td style="height:5px;background:#E8A33D;"></td></tr>
        <tr><td style="padding:24px 28px;">
          <p style="margin:0 0 4px;font-size:13px;color:#6b7280;text-transform:uppercase;letter-spacing:0.08em;">Tax Invoice / Receipt</p>
          <p style="margin:0 0 16px;font-size:20px;font-weight:800;">Order ${esc(order.number)}</p>
          <p style="margin:0 0 16px;font-size:13px;color:#6b7280;">
            Ordered ${formatDateTime(order.created_at)} · Paid ${esc(paid)} · ${esc(method)}
          </p>
          ${locationBlock}
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;border-collapse:collapse;">
            ${rows}
          </table>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;margin-top:14px;">
            <tr><td style="color:#6b7280;">Subtotal (excl. GST)</td><td style="text-align:right;color:#6b7280;">${money(
              order.subtotal_cents,
            )}</td></tr>
            <tr><td style="color:#6b7280;">GST (15%)</td><td style="text-align:right;color:#6b7280;">${money(
              order.gst_cents,
            )}</td></tr>
            <tr><td style="font-size:18px;font-weight:800;padding-top:8px;border-top:2px solid #1F2A44;">Total</td>
                <td style="font-size:18px;font-weight:800;text-align:right;padding-top:8px;border-top:2px solid #1F2A44;">${money(
                  order.total_cents,
                )}</td></tr>
          </table>
        </td></tr>
        <tr><td style="background:#FBF6EC;padding:18px 28px;text-align:center;font-size:12px;color:#6b7280;border-top:1px solid #e4e0d6;">
          <div style="color:#C2412D;font-weight:700;font-size:14px;margin-bottom:4px;">Ngā mihi</div>
          Prices include GST. Pickup only. This email is your tax invoice and receipt.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

/**
 * Load the order + items + customer email and send the receipt. Resolves on
 * success; throws on failure (the caller is expected to catch and log).
 */
export async function sendReceiptEmail(admin: any, orderId: string): Promise<void> {
  const { data: order, error } = await admin
    .from('orders')
    .select('*, location:locations_schedule(place, address)')
    .eq('id', orderId)
    .single();
  if (error) throw error;
  if (!order) throw new Error('order not found');

  const { data: items } = await admin
    .from('order_items')
    .select('*')
    .eq('order_id', orderId);

  const { data: profile } = await admin
    .from('profiles')
    .select('email')
    .eq('id', order.user_id)
    .maybeSingle();
  const to = profile?.email as string | undefined;
  if (!to) {
    console.warn('sendReceiptEmail: no email on profile for order', orderId);
    return;
  }

  const html = buildReceiptEmailHtml(order, items ?? [], order.location ?? null);
  const subject = `Your Darjeeling Momo receipt — ${order.number}`;
  const from = Deno.env.get('RECEIPT_FROM_EMAIL') ?? 'Darjeeling Momo <onboarding@resend.dev>';

  const resendKey = Deno.env.get('RESEND_API_KEY');
  if (resendKey) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [to], subject, html }),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
    return;
  }

  // Local dev fallback: deliver to the Supabase local mailbox over plain SMTP.
  // Under `supabase functions serve` the function runs inside the edge-runtime
  // container, which reaches the mail container by its network alias `inbucket`
  // on SMTP port 1025. A tiny raw-socket sender is used on purpose — pulling a
  // full SMTP library in at request time blows the edge runtime's CPU limit.
  await sendViaSmtp(
    Deno.env.get('SMTP_HOST') ?? 'inbucket',
    Number(Deno.env.get('SMTP_PORT') ?? '1025'),
    from,
    to,
    subject,
    html,
  );
}

/** Extract the bare address from a "Name <addr@x>" or plain "addr@x" string. */
function bareAddress(value: string): string {
  const m = value.match(/<([^>]+)>/);
  return (m ? m[1] : value).trim();
}

/**
 * Minimal, dependency-free SMTP delivery for the local mailbox (no auth, no
 * TLS). Not for production — production goes through Resend's HTTP API above.
 */
async function sendViaSmtp(
  host: string,
  port: number,
  from: string,
  to: string,
  subject: string,
  html: string,
): Promise<void> {
  const conn = await Deno.connect({ hostname: host, port });
  const enc = new TextEncoder();
  const dec = new TextDecoder();
  const buf = new Uint8Array(8192);
  const read = async () => {
    const n = await conn.read(buf);
    return n ? dec.decode(buf.subarray(0, n)) : '';
  };
  const cmd = async (line: string) => {
    await conn.write(enc.encode(line + '\r\n'));
    return read();
  };
  try {
    await read(); // server greeting
    await cmd('EHLO darjeeling-momo');
    await cmd(`MAIL FROM:<${bareAddress(from)}>`);
    await cmd(`RCPT TO:<${bareAddress(to)}>`);
    await cmd('DATA');
    const headers =
      `From: ${from}\r\n` +
      `To: ${to}\r\n` +
      `Subject: ${subject}\r\n` +
      'MIME-Version: 1.0\r\n' +
      'Content-Type: text/html; charset=utf-8\r\n';
    // CRLF line endings + SMTP dot-stuffing on the body.
    const body = html.replace(/\r?\n/g, '\r\n').replace(/\r\n\./g, '\r\n..');
    await conn.write(enc.encode(headers + '\r\n' + body + '\r\n.\r\n'));
    await read();
    await cmd('QUIT');
  } finally {
    conn.close();
  }
}
