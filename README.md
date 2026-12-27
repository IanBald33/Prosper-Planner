# Prosper Paycheck Planner
## Season to Flourish — prototype v1
For personal financial organization. Designed for women in their next chapter, with a calm forest-green, cream and muted-gold palette, large controls and readable typography. Inspired by the supplied *Prosper 2027 Financial Reset Planner*, particularly pages 3 (terms/privacy), 8 (Paycheck Allocation) and 25 (Weekly Money Date).

## Start using it

**Simplest option:** Download `Prosper_Paycheck_Planner_Offline.html` and open it in a current desktop browser. In Chrome, choose File > Open File and select the downloaded HTML file. It contains the entire application and needs no connection or installation.

**Editable source:** Extract the ZIP to one folder (or place `index.html`, `styles.css` and `app.js` together). Open `index.html` in Chrome, Edge, Firefox or Safari. All three must stay in the same directory. There are no build tools, packages, external fonts, icons, images, analytics or backend dependencies.

A developer can optionally serve this directory locally from the terminal:
```sh
python3 -m http.server 8000 --bind 127.0.0.1
```
Then open http://127.0.0.1:8000/index.html on that computer. Stop it with Ctrl+C. This is a local development preview, not production hosting or purchase authorization. Do not run it against a folder containing confidential files.

### Files
- `index.html` — semantic page, inputs, results, legal notices.
- `styles.css` — responsive, accessible, print-specific styles.
- `app.js` — exact-cent calculation, validation, event handlers, privacy controls.
- `Prosper_Paycheck_Planner_Offline.html` — portable single-file build.
- `build_offline.py` — optional Python 3 utility to regenerate the single file after changing a source file.
- `test.js` — no-dependency automated regression tests (Node.js 18+).
- `MANUAL_TEST_CHECKLIST.md` — acceptance testing for real browsers and customer delivery.

## How the planner works
Each entry is **per paycheck**, in US dollars. It is a single-paycheck plan, not a multi-account ledger.

- Enter your take-home pay and frequency: weekly (52), every two weeks (26), twice a month (24), or monthly (12).
- Enter planned allocations in the six categories. The essential-living category combines the PDF's housing/essential bills and groceries/transport categories. Other goals may include investing, giving or additional priorities.
- Blank money fields are zero. Enter digits with up to two decimal places, e.g. 1250.50, 0, or .25. Do not include currency symbols, commas, minus signs or scientific notation. Amounts above $999,999,999.99 are invalid. This deliberately generous bound keeps every supported calculation and annual projection within JavaScript's safe integer range. Invalid money entries suspend allocation totals and annual projections rather than showing misleading totals.
- All amounts are parsed as integer cents. Total allocated = sum of all six categories. Remaining = take-home pay minus total allocated. The remainder is never clamped to zero; valid shortfalls display a minus sign and a plain-language explanation.
- The optional yearly count accepts whole numbers 1–366. Blank uses the frequency's typical count. The override remains when frequency changes until cleared. An invalid count affects annual projections only.
- Annual income = take-home pay × count.
- Annual savings = (emergency savings + sinking funds) × count. Other goals are excluded from the savings subtotal because they can represent several types of spending or saving.
- Annual debt payments = (minimum + extra debt payments) × count.
- Annual unassigned money = remaining pay × count, including a negative value.
- These are simple estimates assuming the same paycheck and allocations repeat. They are not forecasts of investment returns, interest, taxes, actual debt payoff date, bank balances or irregular cashflow. One paycheck's planned allocations are not a record of actual transactions.
- Weekly money date: tick the five tasks, view the completed count and use the separate confirmed checklist reset for the following week.
- Print / Save as PDF opens your browser's print dialog. The print stylesheet substitutes readable text for input fields, removes action buttons and privacy controls, shows current numbers/checkmarks and preserves the educational disclaimer, license and policy. Select PDF as destination if you want a personal copy.
- Reset planner asks for confirmation, then clears the six allocations, paycheck, frequency/override, checklist and this planner's local saved copy; returns frequency to every two weeks and moves focus back to the paycheck. Cancel leaves everything unchanged.

## Privacy and security
No bank credential input, names, emails, account numbers, personal identifiers, external services, analytics, telemetry, cookies, or transmission of financial entries. Calculation takes place entirely in the browser. A restrictive connection/form CSP is included. Browser extensions, autofill, device backups, print spoolers and downloaded/printed copies are outside the app's control.

**Saving is off initially.** If a user explicitly enables Remember my plan on this browser and device, validated amounts, frequency/count and checkmarks are stored in browser localStorage under `season-to-flourish.prosper-paycheck-planner.v1`. No secret or personal identifier is saved by the calculator. It restores only a previously opted-in valid plan. Invalid input is not saved; the previously valid saved plan remains until valid edits replace it or the user deletes it. Local saving may be unavailable or browser-specific for file:// pages or private browsing. In that case live calculations still work and a warning is displayed.

Unchecking Remember my plan, selecting Delete saved data, or confirming Reset removes only this planner's localStorage entry. Delete saved data leaves the current on-screen entries alone so the user can securely finish their work; Reset clears the screen as well. If storage access fails, clear the browser's relevant site data manually. Browser history, back/forward form restoration, OS memory, backups and printed/PDF copies may be outside the app's control.

Do not enable local saving on shared devices. Before leaving, delete saved data, reset and close the browser tab. A local saved plan is not encrypted by the planner. It belongs to the browser profile/device and is not cloud-synced by the app.

## Accessibility and design
- Native labeled text fields, select, checkboxes and buttons, decimal/numeric mobile keyboards, 48px minimum interactive field/button height, 23px checkboxes with large clickable labels.
- Semantic headings, sections, definition lists, skip link, strong focus-visible ring and logical reading/tab order.
- Inline text errors associated via aria-describedby and aria-invalid; a debounced polite live summary; status wording and signed values alongside color.
- Flexible two-column desktop layout, stacked layout under 860px, single-column fields and actions under 520px. Responsive behavior is CSS-based.
- System fonts and Georgia, without external files. No logo asset was separately verified, so a typographic Season to Flourish wordmark is used rather than an invented logo. Replace it with an approved local logo before launch if desired.
- This prototype is not a WCAG certification. Assistive technology, browser rendering, printing, focus order, contrast in actual devices and touch behavior still require manual acceptance testing.

## Test and maintain
After edits:
```sh
python3 build_offline.py
node test.js
```
The 25-test automated suite was run successfully in a Node.js runtime on December 27, 2026. It covers input parsing, exact cents, all frequencies, yearly count overrides, validation, negative results, safe integer extremes, output formatting, event handlers, checklist/reset confirmation, storage opt-in/restore/delete/failure handling, print invocation and mirror values, portable build consistency, and static accessibility/print/responsive source checks. The interaction tests use a minimal DOM adapter rather than an actual browser engine.

Actual browser rendering was not verified in this environment: headless Chrome failed to launch and local-file preview was blocked. Consequently, device-specific visual layout, actual print pagination, keyboard navigation with a real browser, and screen-reader announcements remain **pending**. Follow the manual checklist before selling. Test the real standalone offline file on a computer and on your intended customer devices; mobile file previews may not execute JavaScript. Open in a compatible browser, not a PDF reader or file preview. Test storage behavior separately on Safari and Chrome.

## Future Stan delivery (not connected, published, or configured)

### Option 1 — Offline digital download (recommended for prototype)
1. Finish the manual test checklist privately and approve the brand assets and copy.
2. Create a **Digital Product** in Stan, choose a thumbnail, description and price; display the personal-use license and supplied all-sales-final policy before checkout. Keep it as a draft until ready.
3. Prepare the actual customer download as the standalone HTML (or a small ZIP containing only the HTML plus customer opening instructions if Stan accepts the chosen file type). Confirm supported upload/file handling in the actual account. Keep the developer ZIP/source and test suite private for maintenance unless you intentionally choose to distribute source.
4. Upload using the digital product file option. Verify email and confirmation-page download, extract if zipped, open in a browser, disconnect from the internet and verify formulas, print and privacy.
5. Be explicit that it is a browser-based downloadable tool, not a PDF or a bank-connected service. Test on desktop and mobile before advertising compatible devices.
6. File access after purchase is distribution control, not DRM. A customer can copy or forward an offline file; the personal-use license states what is permitted but cannot technically prevent sharing. Never use a password embedded in HTML/JavaScript as protection.

Stan official documentation: [Sell a Digital Download Product](https://help.stan.store/article/14-sell-a-digital-download-product) and [How to Test Products in Your Store](https://help.stan.store/article/233-testing-products-in-your-store). Stan documents upload or redirect delivery and saving a draft. Verify actual permitted file extension, account plan, size and current delivery flow before release.

### Option 2 — Hosted app with genuine server-side purchase authorization
This requires a future separate backend and hosting implementation; the current static prototype is intentionally **not** access-controlled. A redirect or hidden URL alone is not authorization.

- Use HTTPS for the hosted application. Provide an authenticated sign-in or one-time, expiring purchase-redemption link. Store only minimum necessary purchaser identity/order ID and entitlement data on the server, never paycheck amounts or allocations.
- Verify the purchase using a trusted server-to-server provider event/API or approved integration with verified product ID, completed/paid order status, order ID, buyer identity and authenticity. Do not trust a client-submitted receipt, query string, success redirect, email alone, or a generic new-customer trigger (which may include non-purchasers). Confirm what verified purchase evidence Stan and the chosen service expose on the actual plan. If no reliable integration is available, use manually verified purchase entitlements until one is available.
- Authenticate the integration or validate signatures, guard against replay, make fulfillment idempotent and securely handle duplicates, chargebacks, and refunds required by law. Provision an entitlement only after a verified eligible order.
- Check entitlement server-side for every protected route/resource (not just a UI login screen), deny unauthorized requests, and use secure, HttpOnly, SameSite session cookies with appropriate expiry/revocation. Use rate limits, least-privilege credentials, environment-held secrets and an audit log that excludes calculator inputs. Keep credentials out of the frontend.
- Serve the same client-side calculator to authorized users. No financial fields are sent to the backend, and calculator local saving remains optional on the device. Authentication has separate data/privacy requirements and must be approved before implementation.
- Perform buyer/nonbuyer, wrong product, unpaid, revoked entitlement, duplicate, replay, expired link, logout, mobile and privacy tests. Confirm neither payment credentials nor financial data enter application logs.

Stan currently documents a Zapier integration with a generic New Customer trigger for people who sign up or purchase. That trigger alone cannot establish that a customer paid for Prosper. Verify the exact event and fields available for qualifying purchases, or use manual verification. See [How to Connect Stan with Zapier](https://help.stan.store/article/55-how-to-connect-stan-with-zapier). No integration, payment, hosting, checkout, or publishing has been performed.

## Decisions to approve before launch
- Confirm logo/wordmark, final brand appearance, product name, pricing, and whether the tool is sold alone or bundled with the Prosper PDF.
- Confirm whether other goals belong in the annual savings estimate. Present implementation excludes them and uses emergency + sinking only.
- Confirm default pay frequency (every two weeks), override retention, decimal syntax and the practical upper limits.
- Confirm personal-use terms, copyright year (2027, matching source), and the exact consumer-facing policy at checkout. Review compliance for the relevant jurisdictions; required refunds override the policy.
- Choose offline versus hosted delivery, supported platforms and whether local saving should remain available. Hosted authorization/hosting, analytics/privacy choices, provider costs and customer support require separate approval.
- Complete browser/device, print, keyboard and assistive-technology acceptance tests; test actual Stan delivery only when explicitly authorized.

This tool is for general education and personal organization, not individualized financial, investment, tax or legal advice.
