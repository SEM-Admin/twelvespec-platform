# Private customer account recovery

This is a bounded operator-assisted process using the existing identity, verification and audit tables. It adds no mail service, public reset-request endpoint or account registration. Production deployment and actual customer activation are separate release actions.

## Operator procedure

1. Use Commerce OS → Stores → **Customer account recovery**. Sign in through the existing Access and native account layers.
2. Identify the existing buyer through their already-recorded email or a known authorized company contact. Use a pre-existing contact channel. Do not accept a new phone number/address supplied in the reset request as proof. If the registered mailbox may be compromised, stop and verify through the known company contact. Never ask for the buyer's password.
3. Select their company store, enter the registered buyer email, choose the verification method and record a support/call reference. Keep identity documents and payment information out of this reference.
4. Confirm the verification attestation and enter **your own operator password**. Create the recovery link. No email is sent automatically.
5. Share the link only through the verified contact. It appears once, expires after 15 minutes and is replaced by a newly issued link. Revoke it immediately if the destination is uncertain.
6. The buyer opens the link, chooses and confirms a password of at least 12 characters, then signs in normally. Completion invalidates the old password and every existing session. Their company permissions remain unchanged.

Forgot-password help in the storefront directs customers to their usual company administrator. The recipient chooses the password; the operator never selects or sees it. Do not paste recovery links into public issues, screenshots, analytics or shared logs.

## Security boundaries

- Existing owner/store-admin membership, operator password reauthentication, private active store and eligible customer membership are required. Failed reauthentication counts toward the attempt limit; successful issuance is also capped per operator/hour.
- Operator accounts, revoked company members, unknown buyers, and identities with any operator role or another workspace are denied. These exceptions require separate authorized support review; this endpoint cannot reset the owner account.
- Store/issuer authority, exact buyer identity, credential identity/hash and membership revision are checked again at redemption. Recovery cannot undo an access revocation or replace a newer password.
- 256-bit random secrets are held only in the link fragment/client memory and POST body. Only a SHA-256 digest is stored. Pending lists/audit entries never return the link or password. The fragment is removed from browser history; API replies are no-store/no-referrer.
- Transaction locks serialize issuance/revocation/redemption. Exactly one concurrent redemption succeeds. All customer sessions are removed in the same transaction as the password update and link consumption.
- Same-origin checks, bounded JSON, reserved `/recover` routing and the existing synthetic/customer-activation gates apply. No membership or email-verification flag is changed.

## Verification

`tests/integration/customer-recovery.test.ts` exercises native sign-in, old session revocation, expired/replaced/revoked links, privilege/workspace denial, account/membership changes, concurrent redemption, failed-password limiting, synthetic gates and HTTP/body boundaries.

`scripts/test-customer-recovery-browser.ts` exercises the actual OS form and storefront recovery page, mobile layout/accessibility, no-token request URLs, old-password/session denial and restored company access. CI runs it in the disposable company-store browser suite. No real customer or owner credential is reset during testing.
