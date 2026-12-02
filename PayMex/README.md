# PayMex · Envíos México → China (sandbox)

PayMex is a realistic **mock** of a cross-border remittance app that sends money
from Mexico (SPEI, MXN) to mainland China (Alipay, WeChat Pay or a UnionPay bank
account, CNY). The whole transfer journey is rendered as a live neural-network
visualizer: 12 input neurons (transfer data), three 32-neuron hidden layers
(KYC/AML, FX engine, China routing) and 8 output neurons, one per transfer stage.
The highlighted output is always the real current stage of the transfer.

No real money moves and no backend is called. Everything runs in the browser.

## Flow

1. **Cotizar**: live MXN/CNY rate (mean-reverting mock feed), 0.85 % FX spread,
   fixed fee of $49 MXN plus 16 % IVA, 30-minute rate lock.
2. **Destinatario**: Alipay / WeChat Pay / UnionPay with pinyin + hanzi names,
   +86 mobile validation and Luhn-checked UnionPay cards (BIN 62).
3. **Remitente (KYC)**: name, CURP (format-validated), email, phone, SAFE
   purpose and lawful-funds declaration.
4. **Pago SPEI**: a CLABE with a valid Banxico check digit (STP, 646-180),
   numeric reference and concept, each with copy buttons.
5. **Rastreo**: simulated events with realistic latencies — SPEI received
   (tracking key + CEP), AML screening, manual review over $150,000 MXN,
   MXN→CNY conversion, Alipay+/Tenpay/CIPS payout and credit — each shown in
   CDMX and Beijing time. A printable receipt is available when credited.

Transfers are kept in `localStorage` (last 20) and listed in the history panel.

## Visualizer interactions

- Click `Activación: … (click)` on any layer header to cycle Linear → ReLU → Tanh → Sigmoid.
- Hover any neuron to see its activation / probability.
- Every stage change fires a burst of signals through the network.
- Zoom with the mouse wheel, double click or the `− + ⟲ ◎` buttons; drag to pan
  while zoomed. `◎` jumps to the transfer-stage layer and `⤢` hides the send
  panel so the network uses the whole screen.
- On phones the network scrolls horizontally at a legible size.

## Scripts

```bash
npm install
npm run dev        # local dev server
npm test           # unit tests (vitest)
npm run test:coverage
npm run build      # type-check + production build into dist/
```

## Structure

```
src/
  domain/   pure business logic: FX quote, CLABE/CURP/phone/card validators, forms, time zones
  api/      mock backend: rate feed, transfer creation, journey planner, localStorage
  net/      neural network model, layout and canvas renderer
  ui/       sidebar wizard steps, top bar, receipt
  state.ts  minimal immutable store
```

Disclaimer: demo only. PayMex here is not a real or regulated financial entity.
