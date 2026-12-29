# Shop Cafe & Bakehouse
Deploy from GitHub (drag-and-drop does not build the server functions).
1. Create a NEW GitHub repo and Netlify site for Zara Donuts and push these files.
2. Netlify > Project configuration > Environment variables, add:
   - ADMIN_PASSWORD: at least 12 characters, used nowhere else
   - STAFF_PASSWORD: 12+ characters, for staff who only manage products and pickup codes
   - SESSION_SECRET: 32+ random characters
   - ENCRYPTION_KEY: 32+ random characters (different; if changed, re-enter the Paystack key)
3. Redeploy, open /admin.html, add products.
4. Settings tab: save your Paystack TEST secret key. In Paystack, set the test webhook URL shown there.
5. Make a test purchase, then repeat step 4 with the live key.
Hero video: add it to public/ named banner.mp4. PHONE is also at the top of that file.
Optional platform fee (agree it in writing with the shop owner). Set PLATFORM_FEE (naira per order, e.g. 500), PLATFORM_BANK_CODE, PLATFORM_ACCOUNT_NUMBER (10 digits), PLATFORM_ACCOUNT_NAME and PLATFORM_EMAIL. The store creates the fee account inside the shop's own Paystack or Monnify account on the first order. Remove PLATFORM_FEE to turn it off. Test with a test payment first.
Never put keys or passwords in the code or in GitHub. Turn on 2FA for GitHub, Netlify and Paystack.

## Using this as a template
1. Copy the whole folder.
2. Edit client.json, then run once on the copy: node new-client.mjs
3. Replace public/logo.png, then search for TEMPLATE to change pictures and wording.
## Owner app
Already built in. Nothing to set up. new-client.mjs gives each new store its own key.
