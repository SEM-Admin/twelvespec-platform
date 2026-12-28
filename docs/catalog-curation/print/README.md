# Print catalog owner review
December 28, 2026. This is a draft assortment and testable product card/quote configuration preview for TwelveSpec, starting with print. It does not change the public contact worker, native supplier budgets, real customer access or product publication.
 
## Contents
- Sixteen product families: business cards, postcards, flyers, brochures, booklets, presentation folders, letterhead/envelopes, notepads, roll labels, stickers, hang tags, vinyl and retractable banners, yard signs, rigid signs and posters.
- Original illustrative, people-free mockups in vermilion, using the logo base color #E3421B for the preview interface. No supplier photos copied.
- Search and category filtering, full group-by-group option menus on selected reference styles (when locally prepared), custom requests, quantity, special instructions, an editable multi-line sample quote cart, project details and structured sample export.
- Reference menus preserve source product/option identities where the API gives them. Smartpress disabled-on-default items remain explicitly conditional. For print choices dependent on other selections, source-specific verification and exact pricing remain operator actions. Public-page specification choices have local reference IDs, not real provider IDs.

## Sources and boundaries
- [4over trade API](https://go.4over.com/resources/4over-api-your-connection-to-next-level-growth) and [trade reseller guidance](https://4over.com/why-4over): primary API candidate for an authorized production catalog, subject to credentials, entitlements, pricing/usage terms and current API contract. [Regular](https://4over.com/regular-hang-tags), [silk](https://4over.com/silk-hang-tags) and [foil](https://4over.com/foil-worx-hang-tags) hang tag public specs inform preview menus. These menus do not establish the live variant matrix or string inclusion.
- [SinaLite API documentation](https://api.sinaliteuppy.com/), public sandbox GET /product and GET /product/{id}/9. US store only; 192 source records seen, 176 enabled. Bounded no-key sandbox reads; no auth, pricing, orders or purchases. No sandbox product is represented as a live offer. Raw responses remain outside Git and only visible options enter the preview. Public display/cache rights require confirmation before production use.
- [Smartpress public developer connector](https://smartpress.com/support/ordering-shipping/ordering-print-using-smartpress-mcp-server): anonymous MCP initialize, tools/list, find_products and get_product_config successfully read. Menus for sheet labels, saddle-stitch booklets and hanging banners. Default pricing, estimated delivery, product photos and account data excluded. Conditional options are marked; real config sessions, cart, order, payments and credentials were not used. Reseller-price and redistribution terms remain unconfirmed.
- [Printograph broker program](https://www.printograph.com/user/login): API access described for higher-volume brokers; no authenticated API contract or access was demonstrated. Keep as a manual alternate supplier until authorized.
- [GotPrint print catalog](https://www.gotprint.com/products/marketing-materials/info.html) is browsing inspiration only. Original TwelveSpec design and text; do not copy imagery or competitor price points.

## Build
Run from repository root:
```
node --import tsx scripts/prepare-print-catalog-preview.ts
node --import tsx scripts/build-print-catalog-preview.ts
```
The first command is optional and reads **already retrieved** snapshots from ignored .local storage. It makes no remote requests. Recreate the private evidence using the existing metered SinaLite connector and authorized read-only Smartpress research; do not configure live supplier calls from the frontend. With no prepared snapshot, the preview still uses manually curated custom request preferences. Generated HTML resides in .local/print-catalog-preview/TwelveSpec-Print-Catalog-Preview.html; use only fictitious project information. No network calls or customer request submission in the HTML.

## Production handoff
Reuse the canonical owned-catalog/source-record, reviewed publication, saved quote cart and operator Sales workbench. Do not add a second live quote inbox or client-side vendor calls. Before real activation: review the exact supplier/variant/options combinations, costs, MOQ, lead time, display/media rights and current terms. Next wire reviewed specifications to persistent quote lines with server-side validation and one quote inbox. Approved quote -> QuickBooks invoice is the intended downstream workflow; the website's QuickBooks connection is not implemented by this preview. No automatic purchase/payment (including supplier checkouts).

## Read-only research result
The prepared Dec 28 snapshot contains 41 review-only option sets across all 16 families: 35 SinaLite public sandbox products, 3 anonymous Smartpress menus and 3 public 4over hang-tag spec sets. The extractor counted 1,944 listed selectable option entries (including repeated entries across styles), plus manual dimension fields. The three roll label responses had a distinct option/value schema, so the offline review parser handles those separately without changing the production price connector. These counts are not counts of compatible configurations. Neither supplier live pricing nor a valid-combination matrix has been validated. The owner preview is intentionally isolated from the real quote inbox.
