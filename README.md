# Mango business workspace

A tablet-first pilot for one owner managing multiple businesses. City is free text, with Indian rupees, IST scheduling and Indian local phone numbers as defaults. Include the international calling code with a leading + for other countries.

## Run

Use Node.js 24 or later. From this directory run

```sh
npm ci
npm run build
npm start
```

Open http://localhost:3000. The first visit starts a sample business. Choose **Demo workspace → Leave demo · Sign in or register** to create an account. Demo access expires with its session. Use fictional data in the demo.

## Daily work

- Create a lead from Leads, share the enquiry form with people who can access this server, or import an Excel or CSV file. The template is in public/Mango-Contacts.xlsx. Each valid new number creates one contact, pipeline lead and follow-up. Up to 10,000 rows per file and 5 MB. Mark Consent for group invitations and Marketing for campaigns independently, only with permission.
- Open a person from Leads, Contacts, Tasks or Pipeline. Call, WhatsApp and SMS shortcuts open the installed app when available. Record the result and paste or summarise the reply. Saving a confirmed sent message schedules checks by default after two and seven days. Recording a reply replaces those checks. A date specified with an update takes priority. Moving a deal to Won or Lost closes all open tasks for that lead.
- Save notes privately within the business or assign them to a lead. Text drafts are kept in the current tab. Attachments up to 8 MB each are stored in SQLite. Use slash-separated folder paths. Review scheduled work under Tasks. Web Push requires a running server, an active session, HTTPS or localhost, permission and a compatible browser. Enable reminders for the current business on each device.
- WhatsApp provides a personal message list, template library, scheduled manual campaign queues and invitation tracking. Mango cannot read WhatsApp, verify delivery, sync members or send in the background. Confirm actual outcomes manually. The group planner reserves places up to 1,024 including admins. Check the actual group limit and count in WhatsApp.

## Monga

In a registered account use **Settings → Monga Brain** to enter a Google Gemini API key and define services, communication style, rules and approved corrections. Without a key the app offers local reports, recent activity and template drafts. Saved preferences and approved lead memory are included as context in later requests. This does not train a model.

AI actions send relevant context and selected files to Google. Only submit data you have permission to share. File-only transcription and note summary omit the CRM context. For a selected lead Monga uses recent history and memory. Business-wide prompts include totals, up to 25 matching leads and up to 30 tasks. Matching personal notes require opt-in. Check amounts, dates and drafts before approving. AI suggestions do not independently send messages or edit records. Review usage in Monga Brain.

## Operations and testing

The React/Vite app is served by Express. The server creates and migrates data/mango.sqlite by default. Back up SQLite consistently and retain data/monga.key and data/push.key securely. Keep these files out of source control. A lost encryption key prevents reading saved Gemini keys.

Optional environment variables include PORT, DB_PATH, VAPID_SUBJECT (a contact mailto URI), GEMINI_MODEL (default gemini-2.5-flash), and GEMINI_API_KEY (server fallback shared by registered workspaces, with costs billed to that key). Prefer workspace keys on shared servers.

```sh
npm test
node tests/tablet.mjs
node tests/walkthrough.mjs
```

Build before browser tests. Set CHROMIUM_PATH if Chromium is not at /usr/bin/chromium. Tests use temporary in-memory databases and a mocked Gemini response. They do not send messages or test live device push.

This is a private pilot. The Tools tab is reserved for later work. Branded holiday campaigns, public subscription billing and production hosting remain future work.
