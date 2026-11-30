// deno-lint-ignore-file no-explicit-any
// The SINGLE code path that marks an order paid. The Stripe webhook and the mock
// confirm function both call this, so behaviour is identical in both modes.
// On the FIRST paid transition it also decrements tracked stock, clears the
// customer's cart (so an abandoned/unpaid order never empties the cart) and
// emails the receipt.
import { sendReceiptEmail } from './receiptEmail.ts';

export async function markOrderPaid(
  admin: any,
  opts: {
    orderId: string;
    provider: string;
    paymentIntentId?: string | null;
    cardBrand?: string | null;
    cardLast4?: string | null;
  },
): Promise<void> {
  const { data, error } = await admin
    .from('orders')
    .update({
      paid_at: new Date().toISOString(),
      payment_provider: opts.provider,
      stripe_payment_intent_id: opts.paymentIntentId ?? null,
      card_brand: opts.cardBrand ?? null,
      card_last4: opts.cardLast4 ?? null,
      status: 'received',
    })
    .eq('id', opts.orderId)
    .is('paid_at', null) // idempotent: only the first success sets paid_at
    .neq('status', 'cancelled') // never revive a cancelled order
    .select('id, user_id');
  if (error) throw error;

  // No row updated → already paid or cancelled; nothing more to do.
  const row = (data ?? [])[0];
  if (!row) return;

  // Decrement ready-made stock for this order (atomic; untracked items untouched).
  const { error: stockErr } = await admin.rpc('decrement_stock_for_order', {
    p_order_id: opts.orderId,
  });
  if (stockErr) console.error('decrement_stock_for_order failed', stockErr);

  // Clear the customer's cart now that payment succeeded.
  const { data: cart } = await admin
    .from('carts')
    .select('id')
    .eq('user_id', row.user_id)
    .maybeSingle();
  if (cart) await admin.from('cart_items').delete().eq('cart_id', cart.id);

  // Email the receipt to the customer. Best-effort: a mail failure must never
  // fail the payment (the order is already paid at this point).
  try {
    await sendReceiptEmail(admin, opts.orderId);
  } catch (mailErr) {
    console.error('sendReceiptEmail failed', mailErr);
  }
}
