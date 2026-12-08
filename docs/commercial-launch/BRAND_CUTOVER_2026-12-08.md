# TwelveSpec branding and approved website cutover

The owner approved the apex/www website cutover on December 8 with the explicit condition “with TwelveSpec Branding.” The contact-only candidate now follows the prior approved [design direction](../website-content-studio/02-design-comparison.md) and its [approval record](../website-content-studio/IMPLEMENTATION.md): white/light gray surfaces, charcoal `#17191B`, vermilion `#FF3F1A`, the existing UI sans stack, and the existing four-part mark and TwelveSpec wordmark. The provisional green contact palette and substitute mark are removed.

The mark/wordmark markup is shared with the existing website footer through a pure React component. Its geometry and typography are preserved. Vermilion buttons have charcoal labels; white ordinary text is not placed on vermilion. Body/control text is increased for legibility. This change adds no catalog, registration, order, supplier or payment capability to the contact site.

Desktop/mobile compiled-Worker checks passed with zero detected accessibility violations, no overflow, correct contact links and explicit assertions for the approved palette and four-part mark. Both optimized application builds passed. The separate primary-origin artifact also passed its apex response and canonical www→apex redirect checks.

Prepared immutable artifact digests:

| Application | SHA-256 |
| --- | --- |
| Primary contact website | `6ac6278ba21e5be5276b632d5ceec5480675a15e3bd695abd5bf4c8100f68aff` |
| Shop contact website, same branding | `4ecdd71072d053acbc90a358d66754d6ba54aba1e63b2866035b2401f70eeedb` |

The approved routing change replaces only the existing apex A record and www CNAME with Cloudflare-managed Worker HTTPS domains. www redirects to `https://twelvespec.com`. All email/sender/verification/challenge records and OS routing must remain identical to the saved snapshot. Updating shop presentation uses its existing Worker/custom domain and does not change its DNS record. The original phase-1 artifact and DNS exports remain available privately for rollback.

Before applying, compare the current records with the private approved plan. Deploy only the contact artifact pinned above; this does not deploy the parent branch's account/ordering code. After applying, verify managed TLS, actual browser content at each public hostname, canonical/HTTP redirects, blocked private/write routes and unchanged protected DNS. Record the actual resource IDs and external results privately, then add a public hosted receipt. This source receipt alone does not assert that the cutover has happened.

Rollback: detach only the new apex/www domain bindings, restore the two exact saved web records, verify routing and compare every protected record. A branding regression can instead restore the prior immutable Worker artifact. No zone-wide DNS replacement, mail change, production database rollback or Vercel change belongs to this phase.
