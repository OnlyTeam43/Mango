# Mango business workspace

Mango is a CRM for businesses across industries. Track enquiries from referrals, phone calls, websites, social channels, trade shows and walk-ins. Use contact types for customers, clients, vendors, suppliers, distributors and partners. Instagram is optional.

A tablet-first CRM with separate workspaces and a shared calling team in PostgreSQL mode. City is free text, with Indian rupees, IST scheduling and Indian local phone numbers as defaults. Include the international calling code with a leading + for other countries.

## Run

Use Node.js 24 or later. From this directory run

```sh
npm ci
npm run build
npm start
```

Open http://localhost:3000. With Supabase configured, use Continue with Google. Standalone local servers without Supabase use email and password with local SQLite. New workspaces are empty.

## Daily work

- Create a lead from Leads, share the enquiry form with people who can access this server, or import an Excel or CSV file. The template is in public/Mango-Contacts.xlsx. Each valid new number creates one contact, pipeline lead and follow-up. Up to 10,000 rows per file and 5 MB. Mark Consent for group invitations and Marketing for campaigns independently, only with permission.
- Open a person from Leads, Contacts, Tasks or Pipeline. Call, WhatsApp and SMS shortcuts open the installed app when available. Record the result and paste or summarise the reply. Saving a confirmed sent message schedules checks by default after two and seven days. Recording a reply replaces those checks. A date specified with an update takes priority. Moving a deal to Won or Lost closes all open tasks for that lead.
- Save notes privately within the business or assign them to a lead. Text drafts are kept in the current tab. The app accepts attachments up to 8 MB, subject to hosting limits. Use slash-separated folder paths. Review scheduled work under Tasks. Web Push requires a running server, an active session, HTTPS or localhost, permission and a compatible browser. Enable reminders for the current business on each device.
- WhatsApp provides a personal message list, template library, scheduled manual campaign queues and invitation tracking. Confirm outcomes for these shortcuts manually. The group planner reserves places up to 1,024 including admins. Check the actual group limit and count in WhatsApp.
- [Tools → WhatsApp Followups](whatsapp-worker/README.md) optionally links a business number by QR using a separate persistent worker. Owners can review and send an individual text or greeting image to an opted-in open lead and check recent backend activity.

## Calls

Open Calls → Link phone to generate a device key. Pair a dedicated business line with [Mango Calls](android/README.md). This Android app is separate from the screen bubble. New incoming numbers create Phone leads. A retry does not duplicate the same event. Outgoing calls update known contacts only. The dashboard groups the selected IST day into Missed, Connected and Not connected. Positive duration can include voicemail. Review the outcome with the caller.

Monga schedules immediate missed-call callbacks, one-hour retries and a 15-minute outcome check after a connection. No agreement or marketing permission is inferred. A repeat sync replaces only the relevant automatic callback task. Completed deals are excluded. Android scheduling is best effort.

## Monga

“Plan my day” and “Who should I call?” rank due work locally even when Gemini is configured. A smoothed win rate from at least ten closed deals per source breaks priority ties. This score is not a calibrated probability. “Search notes tractor” runs local TF-IDF similarity over up to 300 recent notes for the selected lead or opted-in personal notes. These paths send no prompt to Gemini.

Use **Settings → AI API key** to test and save a Google Gemini API key for this business. Test connection requests a short Gemini reply with no lead data. Auto tries distinct models on unavailable endpoints or temporary service errors. Selecting a specific model pins that model. Use Monga Brain below to define services, communication style, rules and approved corrections. Without a key the app offers local reports, recent activity and template drafts. Saved preferences and approved lead memory are included as context in later requests. This does not train a model.

Open Monga → Chat to ask general questions, choose a model or use quick actions. Up to 50 turns are kept in the current browser tab for each business and selected lead. New chat clears that thread. Up to 12 earlier exchanges accompany each follow-up. Use Action for editable CRM proposals and Screen for screenshots. Without Gemini only limited local summaries are available.

AI actions send relevant context and selected files to Google. Only submit data you have permission to share. File-only transcription and note summary omit the CRM context. For a selected lead Monga uses recent history and memory. Business-wide prompts include totals, up to 25 matching leads and up to 30 tasks. Matching personal notes require opt-in. Check amounts, dates and drafts before approving. AI suggestions do not independently send messages or edit records. Review usage in Monga Brain.

## Operations and testing

The React/Vite app is served by Express. The server creates and migrates data/mango.sqlite by default. Back up SQLite consistently and retain data/monga.key and data/push.key securely. Keep these files out of source control. A lost encryption key prevents reading saved Gemini keys.

Optional environment variables include PORT, DB_PATH, VAPID_SUBJECT (a contact mailto URI), GEMINI_MODEL (default gemini-flash-latest), and GEMINI_API_KEY (server fallback shared by registered workspaces, with costs billed to that key). Prefer workspace keys on shared servers.

```sh
npm test
node tests/tablet.mjs
node tests/walkthrough.mjs
node tests/chat.mjs
```

Build before browser tests. Set CHROMIUM_PATH if Chromium is not at /usr/bin/chromium. Tests use temporary in-memory databases and a mocked Gemini response. They do not send messages or test live device push.

This is a private pilot. Tools opens Monga Screen and provides the Android setup link. Branded holiday campaigns, public subscription billing and production hosting remain future work.

## Screen assistant

Open Tools → Open screen assistant, or Monga → Screen. Paste a conversation or choose a screenshot. Supporting desktop browsers also offer single-frame capture through the system screen picker. Review and crop private information before upload. Saving a note stores it in the current workspace. Analyse with Gemini sends the chosen input to Google with workspace instructions. A selected lead includes its CRM context. Without a selection Gemini can propose a new lead for the regular editable form, with both consent boxes off. Verify the fields and send replies manually.

### Android preview

The companion in companion/ targets Android 10 and later. Install your test build, then copy the HTTPS Monga address from Tools into Monga Screen. Allow display over other apps, return to the companion and start the bubble. Drag M to reposition it. Tap M to request Android screen capture, choose the desired app if supported and approve one screenshot. Hold M or tap its ongoing notification to stop. Protected screens may be blank. The companion has no internet permission. Android saves the image in Pictures/Monga where photo backup may apply. Select the latest image in Mango using Choose screenshot. Delete the local photo when finished. On devices that restrict overlays or launching the browser, open Mango manually and choose a system screenshot.

For a local test APK use Java 21, Eclipse ECJ 3.39.0, Android platform 35 and Android build tools 35.0.0. Set ECJ and ANDROID_JAR to the absolute jar paths, BUILD_TOOLS to the extracted tools directory, KEYSTORE to your test keystore, KS_PASS in the build environment and APK to your desired absolute output path. Run bash companion/build.sh. Keep signing files outside the repository. A preview signature is only for testing.

### Legacy review

The earlier tree at 9fba4d5 combined an Android overlay, accessibility-based chat extraction, notification listener, group scraping, widget and direct Gemini client with a separate Chrome extension and Next.js CRM. The new companion uses Android MediaProjection with a user prompt, a visible overlay and a single frame per request. The web CRM handles lead selection, memory, AI and confirmation. This release omits continuous monitoring, notification access, automatic chat input, unattended outbound campaigns, group scraping and the old browser extension. The legacy source remains available through Git history.

## Vercel

Import the repository root with Node 24. The checked-in vercel.json selects Vite, builds dist and routes /api calls to api/index.js. Remove any manual Next.js build override in the Vercel dashboard.

Production uses Supabase Google OAuth with PKCE and HttpOnly cookies. Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY and MANGO_SITE_URL to match the project and deployed HTTPS origin. Allow the exact /auth/callback URL in Supabase and enable Google. Keep service credentials server-only. An optional stable MANGO_ENCRYPTION_KEY protects workspace Gemini keys independently of service key rotation. A key change requires re-entering those Gemini keys.

For new deployments follow the [Postgres cutover](POSTGRES.md). The legacy database schema is supabase/migrations/0007_crm_state_snapshot.sql with owner row policies. Existing owner data is retained alongside the new mangoV2 snapshot. On first login the app reads the owner's earlier CRM contacts, deals, notes, tasks, Mango Space leads and documents from available tables, excluding known sample IDs. Legacy imports are a one-time migration. Unsupported legacy fields remain in their original tables.

If the snapshot table is missing, production uses a private Supabase Storage bucket named mango-private-crm-v2 with per-owner paths. The Vercel build verifies this by writing, reading and removing an isolated marker. Without a service role key the older mango-vault bucket requires migration 0003 and its owner policies. Do not switch bucket modes while active. Apply 0007 to transition from private storage to database snapshots on the next visit. Keep the original bucket during the transition and back up before migrations.

Only legacy snapshot mode restores SQLite per request. With MANGO_DATABASE_URL, normal requests use PostgreSQL directly. Writes complete in Supabase before acknowledgement. File uploads and large snapshots are subject to Vercel payload limits. Background Web Push requires an always-on worker and is not supported in this serverless configuration.
