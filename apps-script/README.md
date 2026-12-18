# AURORA lead sheet: features and setup

Every form on the AURORA website sends its lead to one Google Sheet. The sheet stores the lead, emails you within seconds, and keeps a live dashboard. Everything runs on your own Google account, free, through one script: `Code.gs`.

## What it does

**For every lead**
- **Saved at once.** The lead becomes a new row in the **Leads** tab, with its own ID (AUR-0001, AUR-0002…) and the time in Dubai.
- **Email alert.** You get an email in AURORA colours with the name and four buttons: **Call**, **WhatsApp**, **Reply by email** and **Open in the sheet**, which jumps straight to that lead's row.
  - The subject tells you who and what: `New lead: Sara Ahmed · 2 Bedroom · Investor`.
  - Pressing Reply in your inbox answers the lead directly.
- **Repeat leads.** If the phone number or email was used in an earlier lead, the row says `Yes, see AUR-0001` in gold, and the email subject starts with **Returning lead**.
- **Brokers.** Leads from brokers show their agency and RERA BRN. You can send broker leads to an extra address, for example your broker relations team.
- **WhatsApp link.** Each row has a **Chat** link that opens WhatsApp with the lead. Local numbers such as `050…` become `+971 50…` automatically.
- **Where the lead came from.** Which form on the page, and the campaign details (source, medium, campaign, ad, keyword, Facebook and Google click IDs).
- **Protection.**
  - A hidden spam trap silently drops bots.
  - Leads without a name, phone, email or consent are refused.
  - Text that looks like a formula is stored as plain text.
  - Two leads arriving at the same moment cannot overwrite each other.
  - If the email ever fails, the lead is still saved.

**For the sales team (Leads tab)**
- **Status drop-down**, colour-coded: New → Contacted → Qualified → Viewing booked → Reserved, or Lost.
- **Status changed**: when someone changes a status, the date and time are stamped automatically.
- Columns to fill in: **Assigned to**, **Next follow-up** (a date picker; the cell turns red when the date is due) and **Notes**.
- Name column and heading row stay in place while you scroll. A filter on the heading row lets you sort and filter by status, date, buyer type or source.

**Dashboard tab** (updates by itself)
- All leads, today, last 7 and 30 days.
- Waiting for a first call, follow-ups due, repeat leads, reservations, and the lead-to-reservation rate.
- Leads by status, by buyer (home buyer, investor, broker), by home type, by source and by campaign.

**Morning summary email** (9:00 Dubai time, optional)
- New leads from the last 24 hours.
- Leads still on **New** after a day, meaning nobody has called them yet.
- Follow-ups that are due.
- If there is nothing to report, no email is sent.

**AURORA menu** in the sheet
- **Send a test lead**: adds a TEST row and sends its email, to check everything works.
- **Send the summary email now**.
- **Set up or repair the sheet**: rebuilds the formatting and the dashboard. It never deletes leads.

## How it works

```
Website form ──► Apps Script web app (Code.gs) ──► Leads tab (new row)
                                                 ├─► Email alert to you
                                                 └─► Dashboard (formulas) and 9:00 summary
```

The website posts each form to the script's web address (it ends in `/exec`). The script runs under your Google account, so it writes to your sheet and the emails come from your Gmail.

## Setup (about 15 minutes)

A computer is easiest. On an iPad, use Safari: tap **aA** in the address bar and choose **Request Desktop Website** on every Google page below.

### 1. Make the sheet
1. Go to sheets.google.com and create a **blank** spreadsheet. Name it `AURORA – Leads`.
2. Open **Extensions > Apps Script**.
3. Delete the sample code, paste everything from `Code.gs`, and click **Save** (the disk icon).

### 2. Choose who gets the emails
At the top of the script, in `SETTINGS`:
- `notifyEmails`: the addresses that receive every lead, separated by commas. For example `'you@gmail.com, sales@aurora.ae'`. Leave it as `''` to send them to your own Google account.
- `brokerEmails`: optional, extra addresses for broker leads only.
- `dailySummaryHour`: `9` sends the summary at 9:00. Use `null` to switch it off.

Save again.

### 3. Run setup once
1. In the toolbar, choose the function **setup** from the drop-down, then click **Run**.
2. Google asks for permission. Click **Review permissions**, choose your account, then **Advanced > Go to project (unsafe) > Allow**.
   - Google shows the "unsafe" warning for every personal script that has not been through its review. Here it is your own script, working only in your own sheet and Gmail.
   - It asks to see and edit the sheet, send email as you, and run on a schedule (for the morning summary).
3. Go back to the sheet. It now has the **Leads** and **Dashboard** tabs. Reload the page and the **AURORA** menu appears.

### 4. Publish the web address
1. In Apps Script, click **Deploy > New deployment**.
2. Click the cog icon next to "Select type" and choose **Web app**.
3. Set **Execute as: Me** and **Who has access: Anyone**. The website needs "Anyone" because visitors are not signed in to Google; they can only send leads, never read the sheet.
4. Click **Deploy** and copy the **Web app URL**. It ends in `/exec`.
5. Optional check: open that URL in a new tab. It should say `AURORA lead webhook is running`.

### 5. Test
- In the sheet, choose **AURORA > Send a test lead**. A TEST row appears and the email arrives within a minute (check Spam the first time, and mark it **Not spam**). Delete the TEST row afterwards.
- When the website is connected (paste the `/exec` URL into `SHEET_WEBHOOK_URL` in `index.html`), send a form from the site and check the row and the email.

### 6. Share with the team
Click **Share** in the sheet and add the sales team as **Editors** so they can change statuses and notes. Everyone can install the Google Sheets app on their phone.

## Changing it later

After any change to `Code.gs`, publish the new version **at the same address**: **Deploy > Manage deployments**, click the pencil, set Version to **New version**, then **Deploy**. Choosing *New deployment* instead creates a different URL, and the website would keep sending to the old one.

- **More statuses:** edit `STATUSES` (and `STATUS_COLOURS`), save, then **AURORA > Set up or repair the sheet**.
- **Different summary time:** change `dailySummaryHour` and run **setup** again.
- **A new form field:** add `{ key: 'field_name', label: 'Heading' }` to the end of `COLUMNS`, using the same `name` as the website's form field. Then run setup.

Don't reorder or delete columns in the sheet by hand. The script writes by position, so reorder only in `COLUMNS` and then run setup. Changing the width or the colours of the columns in the sheet is fine.

## Limits to know
- **Email:** a free Gmail account can send about 100 emails a day from scripts; Google Workspace accounts about 1,500. Each lead uses one email per recipient. If the limit is reached, leads are still saved and the alerts resume the next day.
- **Speed:** a lead takes 1 to 3 seconds to save and email.
- **Size:** the sheet comfortably holds tens of thousands of leads.
