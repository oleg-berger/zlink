# Zlink

Zlink builds and inspects [ZIP 321](https://zips.z.cash/zip-0321) payment requests for Zcash mainnet. It runs locally in the browser, with no wallet connection, backend, or payment submission.

**Zcash Build Weekend · Category VI · [Developer Tools & Infrastructure](https://buildz.cash/category/developer-tools-infrastructure)**

## Use

1. Open Create. Enter a Sapling mainnet address beginning with `zs1`, a positive amount in ZEC and an optional text memo.
2. Review the recipient and amount. Copy the URI or save the QR as a PNG.
3. Open Inspect to decode a link. For a quick validation check, append `&amount=1` to a link that already contains an amount. The duplicate blocks export.

**Real funds** can be sent by a wallet opening these links. Verify the complete address and amount independently before paying. Anyone with the link or QR can read the memo. Never enter a seed phrase or private key.

## Run locally

Use Node.js 22.12+ and npm.

```sh
npm install
npm run dev
```

Open the address printed by Vite, normally http://127.0.0.1:5173/. For a standalone offline preview, open `preview.html` directly. The snapshot uses Preact compatibility mode, system fonts and local icons. Use manual paste or copy if the browser blocks clipboard access.

The source uses React, TypeScript, Vite, Tailwind CSS, Motion and Lucide. Run `npm test`, `npm run lint` and `npm run build` for checks and the production bundle. With the development server running, run `npx playwright install chromium` and `npm run e2e` in a second terminal. Set APP_URL if the port changes.

## Supported subset

- One lowercase Sapling mainnet address. Length, padding and Bech32 checksum are checked. Ownership, receiver validity and wallet compatibility are outside this check.
- One positive amount up to 21 million ZEC with at most eight decimal places. Zatoshis use integer arithmetic.
- Optional UTF-8 text memo up to 512 bytes, encoded as unpadded Base64url.
- Testnet, Unified and transparent addresses, multiple recipients and additional parameters are unsupported. Invalid input hides the QR and disables export.

Tests use a public address from [librustzcash](https://github.com/zcash/librustzcash/blob/main/components/zcash_address/src/lib.rs). Do not send funds to fixture addresses. The application starts empty. No payments are made in the tests.
