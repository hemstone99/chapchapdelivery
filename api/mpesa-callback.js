import supabase from './db-client.js';
import { cors } from './_auth.js';
import { markPaymentPaid, markPaymentFailed } from './mpesa.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const body = req.body || {};
    const stk = body.Body?.stkCallback || body.stkCallback || body;
    const checkout = stk.CheckoutRequestID;
    const resultCode = stk.ResultCode;
    if (!checkout) return res.status(200).json({ ResultCode: 0, ResultDesc: 'Accepted' });

    const { data: pay } = await supabase.from('payments').select('*').eq('checkout_request_id', checkout).maybeSingle();
    if (!pay) return res.status(200).json({ ResultCode: 0, ResultDesc: 'Accepted' });

    if (Number(resultCode) === 0) {
      const items = stk.CallbackMetadata?.Item || [];
      const rec = items.find((i) => i.Name === 'MpesaReceiptNumber');
      const amt = items.find((i) => i.Name === 'Amount');
      await markPaymentPaid(pay, rec?.Value || 'MPESA', {
        via: 'callback',
        amount_confirmed: amt?.Value,
      });
    } else {
      await markPaymentFailed(pay, stk.ResultDesc || `Result ${resultCode}`);
    }
    return res.status(200).json({ ResultCode: 0, ResultDesc: 'Accepted' });
  } catch (err) {
    console.error('mpesa callback', err);
    res.status(200).json({ ResultCode: 0, ResultDesc: 'Accepted' });
  }
}
