# Mango Business OS

A tablet-friendly pilot with business workspaces, a lead pipeline, an enquiry form, notes, follow-ups and WhatsApp invitation preparation. This independent rebuild lives on rebuild/business-os. The previous product remains on main. There is no migration from the old product.

## Run

Use Node 24 with npm. Run npm ci, npm run build and npm start. Default port is 3000. Set PORT or DB_PATH for a different port or SQLite path. Keep the database on durable local storage. Use one server process. Run npm test for the isolated API tests. After building, run node tests/tablet.mjs with Chromium installed at /usr/bin/chromium or set CHROMIUM_PATH. It uses a disposable database and never sends WhatsApp messages.

## Pilot workflow

The first visit starts a sample workspace. Use fictional information there. Tap Demo workspace and leave demo to register. Account workspaces start empty. Use the business switcher in the side menu to create or switch businesses. Each account owns its workspaces. There are no shared seats or role management in this version.

Create a lead manually or open Leads → Enquiry form. In the private preview, customers cannot open the form. A customer-accessible deployment is required for that. The web form stores enquiries before returning success. Repeated submissions with the same reference are idempotent. A fresh enquiry from an existing number adds a note. For existing contacts, review any new permission request in Activity history. Each new or advanced lead gets a timed task. The delay is configurable in Settings. Marking Won or Lost closes open tasks. Tasks are in-app records, not background notifications. Won value is recorded deal value, not confirmed payment. Dashboard statistics group leads by creation date and use their current stages. Times use Asia/Kolkata.

Notes can be personal or attached to one contact. Choose a note to edit it. Add a time to a contact note to create a separate task. Imported contacts stay outside deals until promoted through their stage field.

## Groups

Open WhatsApp → Import. Use public/Mango-Contacts.xlsx or CSV with Name, Phone, City and Consent. Import customers and owners separately. Use Yes only for documented permission to receive WhatsApp group invitations. Indian mobile numbers only. Maximum 10,000 rows and 5 MB per file. Duplicate numbers are skipped. Existing contacts are not silently opted in.

Create the group in WhatsApp, paste the current invitation link into Add group, and record the member count including admins. Links and QR codes can be forwarded. Enable participant approval in WhatsApp if appropriate. Set the city and audience filter. Prepare invitations queues eligible contacts and reserves space up to 1,024, accounting for entered membership and pending invitations in that group. It does not reserve real seats in WhatsApp. Check the actual limit in your app. The same person may qualify for more than one group. Review before inviting.

Open chat prepares a wa.me message without saving the number. Send it yourself and then mark it sent. Confirm a join only after checking WhatsApp. Confirming increases the local count, so avoid also counting the same join manually. Reconcile actual counts after updating invitations. Skip declined invitations. Updating a contact's permission removes queued invitations. The optional VCF contains eligible queued contacts only. Import it through a compatible contacts app to save those numbers together. Protect and remove downloaded contact files when no longer needed.

## Boundaries

This preview uses local SQLite storage and cookie sessions. It has no live WhatsApp/Instagram provider, automatic group read/write, automated messaging, payment processing, subscriptions, AI or legacy Android/extension integration. Do not expose the pilot as a public SaaS without deployment security review, form abuse controls, account verification/recovery, retention and deletion tools, tested backup and restore, and a durable hosting plan.
