# Human-operated pilot fulfillment handoffs

The initial platform scope is private requests and reviewed quotes. This runbook does not activate real customers, spend money, issue actual invoices or release production. Online payments, automatic purchases, automated customer mail and real carrier labels remain disabled. Approval to activate the customer pilot and authority for actual external business transactions are separate.

## One record and one responsible operator

Use the accepted quote revision and order/request IDs as the common job reference. Assign one responsible operator and a named backup. Record each decision, reviewer, date and external evidence reference in a private CRM activity linked to the contact/request; include quote/order IDs in the note. Keep supporting files in approved private storage. Existing `record_activity` logs a note; it does not send a message or settle an order. Wholesale/production costing never goes in a customer-facing packet.

Use this small handoff packet for every accepted order:

| Gate | Required evidence and human action | Stop condition |
| --- | --- | --- |
| Commercial review | Exact product/variant/SKU, size/color, integer quantity/MOQ, decoration method/location, authorized artwork, verified availability/lead time, freight, tax and accepted quote revision. Target 40% margin; below 30% requires explicit approval. | Unknown costs, outdated stock, changed quote or unexplained margin discrepancy |
| Payment confirmation | Finance verifies actual receipt directly in the approved bank/accounting/payment system; record invoice/receipt reference, amount, currency, date and verifier. First two settled orders prepaid. Net 15 only after explicit credit approval. | Screenshot/email alone, authorization without settlement, short/duplicate payment, mismatched customer/order or missing credit decision |
| Supplier purchasing | Authorized buyer prepares exact supplier/style/color/size quantities, destination, landed cost/freight and required date. Owner or delegated authorized spender approves. Submit once through the approved supplier channel; retain actual acknowledgement/PO reference and reconcile quantities/cost/date. | Unapproved spend, missing payment/credit gate, wrong variant, changed cost or unknown submission outcome. Check the supplier before retrying to prevent duplicate purchases. |
| Artwork release | Customer approves the exact visual/version. Qualified decorator separately approves production format, dimensions, colors, placements, method/material restrictions and tooling/setup. Embroidery requires digitization/stitch count and sew-out approval where applicable; print/engrave requires the producer's actual preflight/profile. Record version/content hash, approval references and releaser. | Preview/mockup alone, changed file/product after approval, unresolved rights, no producer-ready validation or failed sample |
| Shipping and completion | Production operator verifies exact lines/quantities, decoration and quality; packs/checks the actual ship-to address. Approved shipping operator purchases any label externally only within their authority, retains carrier/service/tracking, package/line quantities, freight and dispatch evidence. Human sends status/tracking through the approved business channel. Reconcile partials and delivery exceptions. | Failed QC, excess/duplicate shipment, address uncertainty, missing label authority, undelivered/exception status represented as delivered |
| Reconciliation/repeat | Finance compares actual goods, decoration, setup and freight against the quote; records exceptions/actual costs. Repeat orders use the existing reprice-required cart; recheck stock/cost/art approval. | Lost margin, missing invoice/payment/PO evidence or assumptions that repeat orders retain old supplier pricing |

## Current software limits — do not work around them with simulated authority

- `record_payment_reference`, `record_invoice_reference` and mock reconciliation currently create **MOCKED** references. They are not actual payment verification/accounting entries. Never run mock reconciliation to mark an actual customer's order settled.
- PO preparation/submission currently requires a mock supplier connection. A simulated PO acknowledgement is not an order with a supplier. Do not relabel it as real or enable live supplier credentials to bypass this gate.
- Visual proof approval is operational, but production preflight/release remains blocked without method-specific validation. Never change the readiness flag directly or represent a mockup as a production-ready file.
- Shipment/tracking commands currently record simulated provider events; real carrier-label creation is blocked. Do not use them to claim an actual dispatch/delivery.
- Native job dispatch requires prepaid settlement and exact proof/preflight evidence. A private CRM note records the human review but does not bypass these state controls. Until a separately verified manual evidence-to-native-state bridge exists, any separately approved physical fulfillment remains controlled externally; native orders must not falsely show paid/in-production/shipped.

This runbook prepares human responsibilities/evidence. It does **not** claim that the native platform can yet execute the whole actual payment-to-dispatch lifecycle. The private request/quote pilot can be evaluated independently of full provider automation. An actual fulfillment pilot must approve the external handoff and its customer-status expectations first.

## Escalation

The responsible operator holds the order whenever evidence is incomplete. Record the exception and ask the designated approver for the specific decision; do not silently substitute a product, rebuy after a timeout, change artwork or advance financial/production status. Require renewed customer/financial approval when the agreed scope or price changes. Retain records only in the private workspace, never in a public GitHub issue or CI artifact.
