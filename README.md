# Next Reward — Caregiver

An iPhone-first caregiver web app for the existing PushWard reward-timer workflow.

## Layout

* `docs/` — GitHub Pages frontend (no build step, no embedded credentials).
* `backend/` — optional Cloudflare Worker with KV storage, private caregiver access and a GitHub Actions dispatch endpoint.

The frontend can be used before connecting: create, edit, select and delete saved rewards, choose or take photos, enter HTTPS URLs, select minutes or a finish time, and preview the approximate white PushWard card. Local data is saved per browser. No timer can start in preview mode. Once connected, saves are shared through the backend and timers are sent to the existing GitHub workflow. Changes are saved to both the browser and the backend on Save or Start. The active timer on PushWard is not read back by this version. A new Start replaces the old run via the workflow's concurrency configuration.

## 1. Publish the frontend as a separate repository

1. Create a GitHub repository named `reward-caregiver` (public is fine; keep the existing reward-timer repository private if desired).
2. Copy the contents of this folder into the new repository. Keep the `docs/` and `backend/` folders intact. Commit and push to `main`.
3. In GitHub: **Settings → Pages → Build and deployment → Deploy from a branch → main → /docs → Save**.
4. Your URL should be `https://YOUR-GITHUB-USERNAME.github.io/reward-caregiver/`. Open it in Safari. Tap Share → Add to Home Screen for app-like access.

The page is public but contains only source code and generic copy, not credentials or actual reward data.

## 2. Connect the existing reward-timer workflow

Deploy the supplied backend to Cloudflare Workers with Workers KV. You will need an account. Follow the dashboard pricing/usage limits and monitor storage. The backend stores reward records, JPEG artwork, and accepts a private caregiver access key, then dispatches the existing workflow. It does not call PushWard directly, eliminating the need to expose the PushWard key. The existing workflow continues to manage the countdown and chime, and consumes Actions minutes while waiting.

Create a **fine-grained GitHub personal access token** scoped only to the existing reward-timer repository; set Actions: Read and write. Give it an expiration and rotate as needed. Do not paste it into the frontend or commit it. Verify the existing reward-timer workflow filename, branch, and inputs: `reward`, `duration`, `cue`, `image_url`. The workflow should create or update the fixed `reward-timer` slug as already configured.

Install Node and run in the backend folder:

```sh
npm install
npx wrangler login
npx wrangler kv namespace create REWARDS
```

The first command installs the deployment CLI; the second authorizes Cloudflare; the third creates persistent storage. Copy its namespace ID into `wrangler.jsonc`. Set all placeholders in `vars`: FRONTEND_ORIGIN is the Pages site origin **without the /reward-caregiver path**, and GITHUB_REPO is the existing timer repository, not the website repository.

```sh
npx wrangler secret put GITHUB_TOKEN
npx wrangler secret put CAREGIVER_KEY
npx wrangler deploy
```

Paste the GitHub token when prompted for GITHUB_TOKEN. For CAREGIVER_KEY, generate a strong random key (at least 32 random characters), share only with authorized caregivers, and enter it when prompted. For example, generate one with a local password manager. These are server secrets, not public config. Deploy prints a Worker HTTPS URL.

On the iPhone page, tap **Connect** and enter that Worker origin and the caregiver access key (not the GitHub or PushWard token). The key is saved in session storage for the current tab; the Worker URL is saved locally. To remove access, rotate CAREGIVER_KEY on the Worker and distribute the new one only to authorized caregivers.

## 3. Test

- Create a custom reward, select a photo, save it, reload, select it again, edit and save it.
- Connect and use **Start timer** with a short 2-minute timer. A successful workflow dispatch is not confirmation of a delivered Live Activity: check the receiving device and GitHub run.
- Check completion, image delivery, and audio on the recipient's phone.
- Connect another caregiver browser to see the shared saved rewards. Cloudflare KV is eventually consistent; changes may take time to appear on another device. The page pulls the library on connection/reload. A locally saved record not yet synced can be started or saved after connecting.

## Privacy and operational limits

- Public image URLs are necessary for PushWard. Uploaded JPEGs get hard-to-guess public URLs but can be opened by anyone with the link. Upload **only non-sensitive reward pictures**, not people or private information. Current prototype keeps uploaded image objects in KV even if the associated record is deleted, to avoid breaking ongoing cards. Periodic manual cleanup or an explicit retention policy is a follow-up.
- The shared access key is a bearer credential, not individual user accounts. Use a high-entropy secret; revoke/rotate it if lost. For production with multiple caregivers, add per-user login (e.g. Cloudflare Access), rate limits, and audit logs. CORS is a browser protection, not authentication.
- If the backend is disconnected, local deletion only affects local data; a still-existing remote record may reappear on reconnection. Use Delete while connected to remove a shared record.
- The preview is illustrative. PushWard controls the actual fixed layout. The backend does not independently confirm or cancel active timers in v1; a sent request is verified in GitHub and on the recipient's device.
- A private repository may require a paid GitHub plan for Pages; this separate public repository avoids that. GitHub Actions quotas still apply to the existing timer repository.
