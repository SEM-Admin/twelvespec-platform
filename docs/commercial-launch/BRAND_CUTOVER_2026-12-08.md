# TwelveSpec branding and approved website cutover

Deployment subsequently completed and all three public hostnames were verified. See the [hosted phase-2 receipt](HOSTED_PHASE2_2026-12-08.md). The source preparation and immutable digests below remain the deployment record.

The owner approved the apex/www website cutover on December 8 with the explicit condition “with TwelveSpec Branding.” The contact-only candidate now follows the prior approved [design direction](../website-content-studio/02-design-comparison.md) and its [approval record](../website-content-studio/IMPLEMENTATION.md): white/light gray surfaces, charcoal `#17191B`, vermilion `#FF3F1A`, the existing UI sans stack, and the existing four-part mark and TwelveSpec wordmark. The provisional green contact palette and substitute mark are removed.

The mark/wordmark markup is shared with the existing website footer through a pure React component. Its geometry and typography are preserved. Vermilion buttons have charcoal labels; white ordinary text is not placed on vermilion. Body/control text is increased for legibility. This change adds no catalog, registration, order, supplier or payment capability to the contact site.

Desktop/mobile compiled-Worker checks passed with zero detected accessibility violations, no overflow, correct contact links and explicit assertions for the approved palette and four-part mark. Both optimized application builds passed. The separate primary-origin artifact also passed its apex response and canonical www→apex redirect checks.

Prepared immutable artifact digests:

| Application | SHA-256 |
| --- | --- |
| Primary contact website | `345fa4fb13fbb8abfa9522e286a83533d6c0621f476e58a455e50fed11d5467a` |
| Shop contact website, same branding | `3fb590221f30f189c574cec8b78cd7cec136cbeda05f8afbf4ebb9d6ee1dae4f` |

The approved routing change replaces only the existing apex A record and www CNAME with Cloudflare-managed Worker HTTPS domains. www redirects to `https://twelvespec.com`. All email/sender/verification/challenge records and OS routing must remain identical to the saved snapshot. Updating shop presentation uses its existing Worker/custom domain and does not change its DNS record. The original phase-1 artifact and DNS exports remain available privately for rollback.

Before applying, compare the current records with the private approved plan. Deploy only the contact artifact pinned above; this does not deploy the parent branch's account/ordering code. After applying, verify managed TLS, actual browser content at each public hostname, canonical/HTTP redirects, blocked private/write routes and unchanged protected DNS. Record the actual resource IDs and external results privately, then add a public hosted receipt. This source receipt alone does not assert that the cutover has happened.

Rollback: detach only the new apex/www domain bindings, restore the two exact saved web records, verify routing and compare every protected record. A branding regression can instead restore the prior immutable Worker artifact. No zone-wide DNS replacement, mail change, production database rollback or Vercel change belongs to this phase.
