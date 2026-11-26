import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { buildReceiptHtml } from '@darjeeling/shared';
import type { Order } from '@darjeeling/shared/types';

/**
 * Render the shared receipt HTML to a PDF and open the native share sheet, from
 * which the customer can save it to Files, AirDrop it or send it on. Returns
 * false if the PDF couldn't be produced or shared.
 */
export async function openReceipt(order: Order, appName: string, tagline: string): Promise<boolean> {
  try {
    const html = buildReceiptHtml(order, appName, tagline);
    const { uri } = await Print.printToFileAsync({ html });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        UTI: 'com.adobe.pdf',
        dialogTitle: `Receipt ${order.number}`,
      });
    }
    return true;
  } catch {
    return false;
  }
}
