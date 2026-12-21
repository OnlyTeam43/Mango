# WhatsApp Followups

Vercel handles Google login, business ownership, recipient permissions, lead history and reminders. A single persistent Node 24 worker runs Chromium with whatsapp-web.js. No new SQL is required. Hosted CRM needs PostgreSQL. Local development also works with SQLite.

This connector is unofficial. WhatsApp may interrupt sessions or restrict an account. Connect only a number you manage and contact people who have opted in. The browser has the same access as a linked device. Keep the worker, secrets and its private disk under your control. The tool does not import chat history, send on scan or start bulk campaigns.

## Deploy from a tablet

1. On a Docker host such as Railway, create a service from the Mango GitHub repo. Set **Root Directory** to `/whatsapp-worker`. Use the included Dockerfile, one replica, a public HTTPS service domain and a persistent private volume at `/data`. Allow outbound HTTPS and WebSockets to WhatsApp. Disable sleeping. Check prices first.
2. Generate a random 64-character hexadecimal value with a password manager. Set **MANGO_WA_SECRET** privately on the worker. Set **WA_MAX_CLIENTS** to 1 for a single small business. The default is two browsers. Start the service. Its `/health` URL should return `{"ok":true}`. The QR checks the browser and WhatsApp connection.
3. In Vercel → Mango → Settings → Environment Variables set **MANGO_WA_URL** to the HTTPS worker origin and **MANGO_WA_SECRET** to the same private value. Scope both to Production. For a private pilot set **MANGO_WA_OWNERS** to the comma-separated Google email addresses allowed to use the worker. If omitted all business owners on this deployment can use it. Redeploy Mango. Never put the secret in a browser variable, chat or repository.
4. Sign in as the workspace owner. Open **Tools → WhatsApp Followups → Connect WhatsApp**. On the phone go to **WhatsApp → Linked devices → Link a device** and scan the QR on the tablet. Check the last four digits. After a worker restart tap Connect to resume the saved profile. If WhatsApp has revoked it, scan again.
5. Test with a second number you control. For an open lead, record WhatsApp campaign permission only if granted. Choose that lead and edit the draft or choose a template. Optionally attach a JPEG or PNG greeting up to 2 MB. Review and confirm. Only the label and caption for the greeting image are saved in lead history. Reminders use existing CRM settings.
6. Disconnect inside the tool and verify removal in the phone's Linked devices list. If the worker is unavailable revoke access from WhatsApp.

## Diagnostics

The owner can filter errors and match the short request ID to the beginning of the full `ref` in the worker or Vercel logs. SQLite keeps the last 100 events per business and shows the most recent 40. Request IDs and keyed digests prevent duplicate sends with the same ID for 30 days. Do not resubmit an uncertain delivery as a new draft without checking WhatsApp first.

| Stage | What to check |
| --- | --- |
| Configuration, connection, authentication | Verify the HTTPS URL, health and matching secrets. Errors before reaching the worker are in Vercel logs. |
| Browser, pairing, session | Check available memory, Chromium, network and disk permissions. Reconnect after expiry. |
| Permission, recipient, validation | Verify the current number, opt-in, open stage and file type. |
| Lookup, send, receipt | Submitted means WhatsApp Web returned a message ID. Delivery and read events appear only if received while connected. |
| CRM history | Check the chat first, then the database. A database rollback cannot undo a successful send. |

The Docker container runs Chromium as the node user without its internal sandbox. Use an isolated host with no unrelated credentials, one worker per private volume and HTTPS outside localhost. LocalAuth stores a profile for each business. Optional RemoteAuth archive dependencies are excluded.

For local use set the same MANGO_WA_SECRET privately on both servers. Set MANGO_WA_URL to http://127.0.0.1:3211 in the CRM environment. With Node 24 and Chromium installed, run the following in a separate terminal.

```sh
cd whatsapp-worker
PUPPETEER_SKIP_DOWNLOAD=true npm install
PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium npm start
```
