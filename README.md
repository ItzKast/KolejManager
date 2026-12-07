# KolejManager — Dorm Inventory & Packing List PWA

A modern, mobile-first Progressive Web App built specifically for **iPhone and iPad (iOS / iPadOS Safari)** to track personal supplies in a university dormitory and automatically generate a smart **"Bring From Home"** packing list.

---

## Features

- **Two Tracking Modes per Item**
  - **Exact Count Mode** (clothes, cans, toilet paper rolls, bottles): Large `-` / `+` buttons with customizable minimum threshold alerts (e.g., warn when `< 2`).
  - **Amount / Level Mode** (toothpaste, shower gel, coffee, spices): One-tap 4-step color-coded visual selector — **Full / Plenty** (Green), **Half / Good** (Blue), **Low / Running out** (Orange), and **Empty / Out** (Red).
- **Smart "Bring From Home" Packing List**
  - Any item marked `Low`, `Empty`, or below its minimum count automatically appears in the **Bring List** tab (with live badge count).
  - Manually flag any item with **"Bring next time"** or quick-add one-off items for a single trip home.
  - **One-Tap Restock:** Check off items while packing at home, then tap **Restock Selected to Dorm** when you return — level items reset to `Full / Plenty`, count items increment by the brought quantity, and one-off items clear automatically.
- **Real-Time iPhone ↔ iPad Sync (Supabase)**
  - Instant passwordless pairing via a **Room Code** + optional **4-digit PIN** (no email confirmation required) and one-tap **Pair** link sharing (`/?room=YOUR-CODE`).
  - **Offline-first:** Changes save immediately to `localStorage` and work offline via the Service Worker (`public/sw.js`).
  - **Manual iCloud Drive Backups:** Export/Import `.json` backups straight to Apple Files / iCloud Drive.
- **Native iOS / iPadOS Experience**
  - Automatic Light & Dark mode (`prefers-color-scheme`) with manual override.
  - Safe-area inset padding (`env(safe-area-inset-top)` / `env(safe-area-inset-bottom)`) for iPhone notch, Dynamic Island, and home indicator.
  - Responsive 1-column (iPhone) and 2-column (iPad) layouts with bottom sheets and thumb-friendly 44px+ tap targets.

---

## Project Structure

```text
KolejManager/
├── public/
│   ├── icons/
│   │   ├── apple-touch-icon.png      # 180×180 iOS Home Screen icon
│   │   ├── icon-192.png              # 192×192 PWA icon
│   │   ├── icon-512.png              # 512×512 PWA icon
│   │   ├── icon-512-maskable.png     # 512×512 Maskable icon
│   │   └── icon.svg                  # Vector favicon
│   ├── manifest.json                 # Web App Manifest (standalone PWA)
│   └── sw.js                         # Offline-capable Service Worker
├── src/
│   ├── app/
│   │   ├── globals.css               # Apple Light/Dark tokens & safe-area utilities
│   │   ├── layout.tsx                # iOS meta tags, viewport-fit=cover, SW registrar
│   │   └── page.tsx                  # App entry point
│   ├── components/
│   │   ├── BringListItem.tsx         # Packing list checklist card + qty stepper
│   │   ├── CategoryPills.tsx         # Horizontal scrollable category filters
│   │   ├── InventoryCard.tsx         # Dorm item card (Count & 4-step Level modes)
│   │   ├── ItemFormSheet.tsx         # iOS bottom sheet for adding/editing items
│   │   ├── KolejApp.tsx              # Main app shell, search, tabs & FAB
│   │   ├── ServiceWorkerRegistrar.tsx
│   │   └── SyncSettingsSheet.tsx     # Supabase pairing, Room Code/PIN & JSON backup
│   ├── hooks/
│   │   └── useInventory.ts           # Optimistic state, localStorage & Realtime sync
│   ├── lib/
│   │   ├── storage.ts                # Room key derivation, JSON backup, starter pack
│   │   └── supabase.ts               # Supabase client resolver (env or in-app override)
│   └── types/
│       └── inventory.ts              # Data model & pure restock/formatting helpers
├── supabase/
│   └── schema.sql                    # Complete SQL schema, RLS & Realtime setup
├── .env.example                      # Environment variable template
├── next.config.ts
├── tailwind.config.ts
└── package.json
```

---

## Step 1: Set Up Supabase (Free Tier)

1. Go to [supabase.com](https://supabase.com), sign in, and click **New Project**.
2. Choose a name (e.g., `kolej-manager`), set a database password, pick a region close to you (e.g., Frankfurt / Central EU), and click **Create new project**.
3. Once ready, open **SQL Editor** in the left sidebar and click **New query**.
4. Copy the entire contents of [`supabase/schema.sql`](supabase/schema.sql), paste it into the SQL Editor, and click **Run**.
   - This creates the `inventory_items` table, indexes, `updated_at` trigger, RLS policies for Room-Code syncing, `REPLICA IDENTITY FULL` (so deletes sync in real time), and adds the table to the `supabase_realtime` publication.
5. Open **Project Settings → API** and copy two values:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public** API key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`

---

## Step 2: Run Locally (Optional)

Requires **Node.js 18.18+** (or Node 20/22 LTS).

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env.local
# Edit .env.local and paste your NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY

# 3. Start the development server
npm run dev
```

Open `http://localhost:3000` in your browser. Even without `.env.local`, the app runs fully offline using `localStorage`, and you can also paste Supabase credentials directly inside the in-app **Sync & Backup** sheet.

---

## Step 3: Deploy to Vercel

1. Push this folder to a new GitHub repository (private or public).
2. Go to [vercel.com](https://vercel.com) → **Add New… → Project** and import your `KolejManager` repository.
3. Expand **Environment Variables** and add:
   - `NEXT_PUBLIC_SUPABASE_URL` = your Supabase Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = your Supabase `anon` `public` key
4. Click **Deploy**. In ~1 minute, Vercel gives you a live HTTPS URL (e.g., `https://kolej-manager.vercel.app`) — HTTPS is required for Service Workers and iOS PWA installation.

---

## Step 4: Install on iPhone & iPad and Pair Devices

1. **On your iPhone:**
   - Open your Vercel URL in **Safari**.
   - Tap the **Share** button (square with up arrow) → **Add to Home Screen** → **Add**.
   - Launch **KolejManager** from your Home Screen.
   - Tap the **Local** pill in the top-right corner → tap **Generate Code** (e.g., `DORM-4821`), optionally set a 4-digit **PIN**, and tap **Connect & Sync Room**.
2. **On your iPad:**
   - Tap **Pair** in your iPhone's Sync sheet to AirDrop or iMessage the pairing link to your iPad (or open the same Vercel URL in iPad Safari and add it to the Home Screen).
   - Enter the same **Room Code** (and **PIN** if used) and tap **Connect & Sync Room**.
3. Both devices now stay synchronized in real time! Changes made offline sync automatically when back online, and you can export a `.json` backup to iCloud Drive at any time from **Sync & Backup**.
