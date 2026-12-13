# Signal Room — by Black Rabbit

A paid-access manager for a Telegram signal room. Members pay the owner the way they do now; this only manages access.
Black Rabbit hosts and runs it as a monthly service, so the client never gets a file.

```
He adds someone to the group ──► bot saves name, @username, Telegram ID, expiry = 1 month ahead
Every hour ──► anyone past expiry is removed (ban + immediate unban, so he can add them back later)
A few days before ──► he gets a Telegram message listing who is about to expire
Dashboard (installable web app) ──► search, one-tap Renew (with Undo), VIP, history, signal log
```

## What's in v1

| | |
|---|---|
| Join detection | `chat_member` and "new members" updates; duplicates are ignored; bots and the owner/helpers are skipped |
| Automatic removal | hourly; ban for 2 minutes and unban straight away; batches of `MAX_REMOVALS_PER_RUN` (default 15) so the free plan's limits hold, and the rest go on the next run |
| Renew rules | still active → plan added on top of the time left. Removed/expired → new period from today, plus a one-time invite link to send them |
| Plans | 1 week, 1 month (calendar month), 3 months, custom days; the plan new joiners get is a setting |
| Undo | renew, date change, VIP change and manual add. Undo works only while it's the latest thing that happened to that member |
| VIP | never removed |
| History | every join, renew, removal, VIP change and undo, with who did it |
| Expiring this week | on Home, plus a filter in Members |
| Existing members | manual add, bulk import (paste a list), and people the bot spots posting are listed under "Needs a look" so he can give them a date. Imported `@usernames` get linked to their Telegram ID the first time they post |
| Signal log | win/loss/break-even with points; stats, chart, table view. **Rows can't be edited or deleted** (the database refuses). A correction is a new entry that points at the old one, with a reason; both stay visible |
| Sign-in | "Sign in with Telegram" through the bot, which also works in the home-screen app on iPhone and Android. Only the owner and helpers listed for the room get in |
| Your controls | `/admin`: health (hourly check, webhook, last error), pause/resume, test mode, mark the month paid, run a check now, create rooms |
| Alerts to you | errors (at most once an hour per error), bot losing admin rights, a daily "I'm alive" with each room's numbers |
| Late payment | reminder from the due date, `grace_days` (5) grace, then the service pauses on its own. **Pausing never removes members**; it only stops removals and changes. "Mark month paid" switches it back on |
| Many rooms | one bot and one server can run any number of rooms; each has its own owner, helpers and data |

## Test mode (for the demo)

On the admin screen, create the demo room with **Test mode** ticked (or switch it on later). In test mode a day lasts 4 seconds,
so **a month is 2 minutes** and a week 28 seconds. A separate every-minute check handles test rooms, so he can watch a test account
get removed live. The dashboard shows a "Test mode" badge and counts down in minutes and seconds.

## Setting it up (once, about 20 minutes)

You need: Node.js 22, a Cloudflare account (Black Rabbit's), and Telegram.

1. **Create the bot.** In Telegram, message **@BotFather** → `/newbot`. Keep the token private: it goes into Cloudflare as a secret,
   never into a file or a chat.
2. **Install and log in.**
   ```
   cd signal-room
   npm install
   npx wrangler login
   ```
3. **Create the database** and paste the `database_id` it prints into `wrangler.toml`:
   ```
   npx wrangler d1 create signal_room
   ```
4. **Add the secrets** (each command asks for the value):
   ```
   npx wrangler secret put BOT_TOKEN        # from BotFather
   npx wrangler secret put WEBHOOK_SECRET   # any long random string
   npx wrangler secret put SESSION_SECRET   # another long random string
   npx wrangler secret put ADMIN_KEY        # another one, at least 16 characters: your admin password
   npx wrangler secret put OPS_CHAT_ID      # your own Telegram ID (message the bot /start to see it, after step 6)
   ```
   Make random strings with `openssl rand -hex 24`.
5. **Deploy:** `npm run deploy`. Note the address it prints, e.g. `https://signal-room.<you>.workers.dev`.
6. **Connect the bot:** open `https://…workers.dev/admin`, enter the admin key, press **Connect bot**, then **Send test alert**.
7. **Create his room** on the admin screen: name, his Telegram ID (he messages the bot `/start` and it tells him), fee and paid-until date.
   You get a link code.
8. **In his group:** add the bot as an **admin** with **Ban users** and **Invite users via link** switched on, then send
   `/link CODE` in the group. The bot confirms and checks its own permissions.
9. **On his phone:** open the same address, tap **Sign in with Telegram** → Start. Then install it:
   iPhone: Safari → Share → *Add to Home Screen*. Android: Chrome → ⋮ → *Install app*.
10. **Existing members:** the bot can't see people who were already in the group. Use **Members → + → Import a list** with his
    current members and their expiry dates. Anyone he forgets shows up under *Needs a look* when they post.

### Updates go live from your end

Add `CLOUDFLARE_API_TOKEN` (an "Edit Cloudflare Workers" token) and `CLOUDFLARE_ACCOUNT_ID` as GitHub repository secrets.
Every push to `main` that touches `signal-room/` then applies database changes and deploys
(`.github/workflows/deploy-signal-room.yml`). His installed app loads the new version by itself.
Or deploy by hand: `npm run deploy`.

## Running it locally and testing

```
npm test      # 26 end-to-end checks: the real worker + local database + a fake Telegram
```

The test covers joins, duplicate updates, sign-in (including a stranger trying to approve a sign-in), forged cookies,
import and @username linking, search, renew/undo, warnings, removal batches, VIPs, renewing removed members, the signal log's
permanence, helpers, CSV export, pause, missing admin rights, and the late-payment pause.

## Free plan limits

Workers free: 100,000 requests a day and 50 outbound calls per run. Each removal is 2 Telegram calls, so a run removes at most
15 people by default and the rest go next hour. D1 free: 5 GB and 5 million reads a day, far more than one room needs.
The every-minute schedule only does real work while a room is in test mode. Remove `"* * * * *"` from `wrangler.toml` after the demo if you like.

## Files

```
src/index.js     routes requests, runs the schedules
src/bot.js       Telegram webhook: joins, leaves, /link, sign-in, /start
src/members.js   the membership rules: join, renew, undo, VIP, import
src/cron.js      hourly check, removals, warnings, fee reminders, daily heartbeat
src/api.js       dashboard API          src/admin.js   your admin API
src/signals.js   the signal log         src/auth.js    sign-in and sessions
migrations/      database tables        public/        the app, admin screen, icons
docs/            pitch, open questions, agreement template
```

© 2026 Black Rabbit. All rights reserved.
