# FeeFlow

Offline-first fee tracking and one-click WhatsApp reminder Progressive Web App (PWA) built for gyms, fitness clubs, and coaching academies in Pakistan.

## Live Demo

- **Web App:** [https://fluffy-sunburst-ee50d7.netlify.app/](https://fluffy-sunburst-ee50d7.netlify.app/)
- **Demo Data:** Includes synthetic sample members, batches, and payment history (`IronPulse Fitness Club` – `Rawalpindi Branch`) so you can test immediately without entering real records.

## Key Features

- **Member & Batch Management:** Add, edit, search, filter, and sort members by due date, name, fee amount, or batch/slot.
- **Automatic Fee Status & Arrears:** Tracks `Paid`, `Due Soon` (within 5 days), `Unpaid`, and `Overdue` members, including multi-month owed calculations and billing-day-safe month rollovers.
- **One-Click WhatsApp Reminders:** Generates pre-filled Urdu/English-friendly `wa.me` reminder messages with fee amounts and due dates, and logs when a reminder was last opened.
- **Payment Recording & Undo:** Record payments with `Cash`, `Easypaisa`, `JazzCash`, or `Bank transfer`, view payment history, and undo the latest payment if needed.
- **Dashboard & Reports:** Displays active member counts, monthly collection totals, collection percentage, 6-month sparkline/bar reports, and payment-method breakdowns.
- **Multi-Branch Support:** Switch between branches or add/remove branches with isolated member and payment records.
- **Offline Storage & Backup:** Persists data locally via `localStorage` with a Service Worker (`sw.js`) for offline resilience, plus JSON export/import backups.

## Tech Stack

- **Frontend:** HTML5, CSS3, Vanilla JavaScript (`'use strict'`)
- **PWA:** Web App Manifest (`manifest.json`), Service Worker (`sw.js`), `192x192` and `512x512` icons
- **Storage:** Browser `localStorage` + JSON backup/restore

## Project Structure

```text
.
├── index.html
├── app.js
├── manifest.json
├── sw.js
├── icon.png
├── icon-192.png
└── README.md
```

## Local Run & Hosting

1. Serve the folder over HTTP/HTTPS (Service Workers require a secure or local HTTP context):
   ```bash
   python -m http.server 8080
   ```
2. Open `http://localhost:8080` in your browser.
3. For Android packaging, deploy the root folder to an HTTPS host (such as Netlify or GitHub Pages) and run the live URL through PWABuilder.

## Privacy & Data Notes

- All records are stored on the current device; export a JSON backup regularly.
- Any sample names or numbers shown in screenshots or default state are synthetic demo data.
