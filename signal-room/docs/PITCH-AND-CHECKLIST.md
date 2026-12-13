# Signal Room: pitch and checklist

## The pitch (about 5 minutes)

1. **Ask:** "How do you keep track of whose month is over?"
2. **The pain:** some people are probably getting your signals free because nobody noticed their month ended, and checking takes up your time.
3. **The fix in one line:** "You keep adding people like you do now. My bot remembers when each person's month ends, removes them on time, and tells you a few days before."
4. **Demo** (test room, test mode: a month is 2 minutes):
   - Add the second test account to the test group while he watches.
   - Open the dashboard: it's already there, counting down from 2:00.
   - About 10 seconds before the end, his phone gets "Expiring soon".
   - At 0:00 the account is removed and he gets "Removed 1".
   - Tap **Renew → 1 month**, send the one-time invite link, and the account is back in.
5. **Bonus:** the signal log. Wins and losses can't be deleted, and corrections show openly, so members can trust it.
6. **Ask:** "Let me run it in your room for two weeks."

### Before the demo
- [ ] Bot created with @BotFather (token kept private)
- [ ] Cloudflare account under Black Rabbit; deployed; `/admin` shows everything green
- [ ] Test group, with the bot as admin (Ban users and Invite users switched on)
- [ ] Second Telegram account for the "member"
- [ ] Demo room created on `/admin` with **Test mode** on and *your own* ID as owner; `/link CODE` sent in the test group
- [ ] Dashboard installed on your phone and signed in
- [ ] Do a full dry run once (join → warning → removal → renew → rejoin)

## Still to find out from him

- [ ] What one month in his room costs, and roughly how many members he has. **This sets our price**: monthly fee ≈ 1–2 memberships
- [ ] His phone: Android or iPhone (the install steps differ, see the README)
- [ ] Whether helpers add people too, and who should get dashboard access (their Telegram IDs)
- [ ] Does anyone get free access forever? These become **VIPs**
- [ ] A list of current members with their expiry dates (the bot can't see people who were already in the group). Format for import: `@username 31/01/2027` per line
- [ ] Product name: his brand or a Black Rabbit name (change `BRAND` in `wrangler.toml` and the name in `public/manifest.webmanifest` / `index.html`)
- [ ] Where to pitch him: face to face (best for the live demo) or over chat (send a screen recording of the demo)
- [ ] The written agreement signed (see `AGREEMENT-TEMPLATE.md`)

## Going live in his room

1. On `/admin`, change the demo room to his details, or create a new room with his Telegram ID as owner. Test mode **off**. Fill in the fee and paid-until date.
2. He adds the bot to his group as admin (Ban users and Invite users switched on), and you or he sends `/link CODE` there.
3. He signs in on his phone and installs the app.
4. Import his current members, and mark the free-forever people as VIP.
5. Watch the first few hourly runs on `/admin` (Last check, Removed).

## Payments (him to Black Rabbit)

- **Setup fee:** half before building for his room, half when it goes live. The demo is free.
- **Monthly fee:** paid in advance. On `/admin`, set *Paid until*; press **Mark month paid** when he pays.
- **Late:** he gets a reminder on the due date and each day after. After 5 days' grace the service pauses on its own. Nobody is ever removed because of non-payment. Pressing **Mark month paid** switches it back on.
