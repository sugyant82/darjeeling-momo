import { buildReceiptHtml } from '@darjeeling/shared';
import type { Order } from '@darjeeling/shared/types';

export { buildReceiptHtml };

/**
 * Open the receipt in a new window and trigger the print dialog, from which the
 * customer can save a PDF or print. Returns false if the window was blocked.
 */
export function openReceipt(order: Order, appName: string, tagline: string): boolean {
  const html = buildReceiptHtml(order, appName, tagline);
  // NB: `noopener`/`noreferrer` would make window.open return null (per spec),
  // and we need the handle to write the receipt into the new window.
  const win = window.open('', '_blank', 'width=800,height=900');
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
