/**
 * AURORA by Vincitore: lead sheet and email alerts
 * ---------------------------------------------------
 * The landing page posts every enquiry to this script. For each lead it:
 *   1. adds a row to the "Leads" tab (newest at the bottom, Dubai time),
 *   2. marks repeat leads (same phone or email as an earlier lead),
 *   3. emails you straight away with Call, WhatsApp, Reply and Open-in-sheet buttons.
 * It also keeps a "Dashboard" tab up to date and can email a summary every morning.
 *
 * Setup in short (full steps in apps-script/README.md):
 *   - Paste this file into Extensions > Apps Script in a new Google Sheet.
 *   - Fill in SETTINGS below, choose the "setup" function and press Run.
 *   - Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 *   - Paste the /exec address into SHEET_WEBHOOK_URL in index.html.
 */

/* =====================================================================
   SETTINGS: the only part you need to change
   ===================================================================== */
const SETTINGS = {
  // Who gets the email for every new lead. Separate several addresses with commas.
  // Leave empty ('') to send it to the Google account that owns this sheet.
  notifyEmails: '',

  // Extra people who get the email only when the lead is a broker (optional).
  brokerEmails: '',

  // Morning summary of yesterday's leads and leads still waiting for a call.
  // An hour from 0 to 23 (Dubai time), or null to switch it off.
  dailySummaryHour: 9,

  // Name shown as the sender of the emails.
  senderName: 'AURORA Leads',

  // Country code added to local numbers (050 123 4567) for WhatsApp links.
  countryCode: '971'
};

/* =====================================================================
   THE SHEET LAYOUT
   key:   the form field name sent by the landing page (or a field this script fills)
   label: the column heading in the sheet
   ===================================================================== */
const LEADS_TAB = 'Leads';
const DASHBOARD_TAB = 'Dashboard';
const STATUSES = ['New', 'Contacted', 'Qualified', 'Viewing booked', 'Reserved', 'Lost'];
const STATUS_COLOURS = {
  'New': ['#FBF3DC', '#7D6538'],
  'Contacted': ['#E6EEF7', '#22406E'],
  'Qualified': ['#E3F0EC', '#2F6B5F'],
  'Viewing booked': ['#EDE6F5', '#56407A'],
  'Reserved': ['#D9EFD9', '#1F6B2A'],
  'Lost': ['#EEEEEE', '#8A8A8A']
};

const COLUMNS = [
  { key: 'full_name', label: 'Name', width: 180 },
  { key: 'lead_status', label: 'Status', width: 130 },
  { key: 'timestamp', label: 'Received (Dubai)', width: 150 },
  { key: 'phone', label: 'Phone', width: 145 },
  { key: 'whatsapp', label: 'WhatsApp', width: 90 },
  { key: 'email', label: 'Email', width: 220 },
  { key: 'buyer_type', label: 'I am', width: 105 },
  { key: 'agency', label: 'Agency / RERA BRN', width: 170 },
  { key: 'unit_interest', label: 'Interested in', width: 120 },
  { key: 'repeat', label: 'Repeat lead', width: 120 },
  { key: 'assigned_to', label: 'Assigned to', width: 120 },
  { key: 'next_follow_up', label: 'Next follow-up', width: 120 },
  { key: 'notes', label: 'Notes', width: 280 },
  { key: 'status_changed', label: 'Status changed', width: 150 },
  { key: 'lead_id', label: 'Lead ID', width: 95 },
  { key: 'form_location', label: 'Form', width: 190 },
  { key: 'utm_source', label: 'Source', width: 110 },
  { key: 'utm_medium', label: 'Medium', width: 100 },
  { key: 'utm_campaign', label: 'Campaign', width: 150 },
  { key: 'utm_content', label: 'Ad / content', width: 120 },
  { key: 'utm_term', label: 'Keyword', width: 110 },
  { key: 'fbclid', label: 'Facebook click ID', width: 130 },
  { key: 'gclid', label: 'Google click ID', width: 130 },
  { key: 'page_url', label: 'Page', width: 220 },
  { key: 'consent', label: 'Consent', width: 80 }
];

// Column number (1, 2, 3...) and letter (A, B, C...) of a field
function col(key) {
  const i = COLUMNS.findIndex(function (c) { return c.key === key; });
  if (i < 0) throw new Error('Unknown column: ' + key);
  return i + 1;
}
function letter(key) {
  let n = col(key), s = '';
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

/* =====================================================================
   1. THE WEBHOOK: runs every time the landing page sends a form
   ===================================================================== */
function doPost(e) {
  const data = (e && e.parameter) || {};

  // Spam trap: people never see the "website" field, bots fill it in.
  // Answer "success" so the bot moves on, but save nothing.
  if (data.website) return reply({ status: 'success' });

  // Server-side check, in case someone posts to the webhook without the page
  ['full_name', 'phone', 'email'].forEach(function (k) { data[k] = String(data[k] || '').trim(); });
  if (!data.full_name || !data.phone || !data.email || data.consent !== 'yes') {
    return reply({ status: 'error', message: 'Missing required fields or consent' });
  }

  let lead;
  // The lock stops two leads that arrive at the same moment from overwriting each other
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    lead = saveLead(data);
  } catch (error) {
    console.error(error);
    return reply({ status: 'error', message: String(error) });
  } finally {
    lock.releaseLock();
  }

  // The lead is saved. If the email fails (for example the daily quota is used up),
  // the visitor still sees "thank you" and the lead stays in the sheet.
  try {
    sendLeadEmail(lead);
  } catch (error) {
    console.error('Lead ' + lead.lead_id + ' saved, but the email failed: ' + error);
  }
  return reply({ status: 'success', lead_id: lead.lead_id });
}

// Open the web app address in a browser to check it is live
function doGet() {
  return reply({ status: 'ok', message: 'AURORA lead webhook is running' });
}

function reply(object) {
  return ContentService.createTextOutput(JSON.stringify(object)).setMimeType(ContentService.MimeType.JSON);
}

/* Writes one lead to the Leads tab and returns everything the email needs */
function saveLead(data) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = getLeadsSheet(ss);

  const lead = {};
  COLUMNS.forEach(function (c) { lead[c.key] = String(data[c.key] || '').trim(); });
  lead.buyer_type = lead.buyer_type || 'Home buyer';
  lead.lead_status = 'New';
  lead.timestamp = new Date();
  lead.lead_id = nextLeadId();
  lead.repeat = findRepeat(sheet, lead.phone, lead.email);

  const row = COLUMNS.map(function (c) {
    if (c.key === 'timestamp') return lead.timestamp;
    if (c.key === 'whatsapp') return '';
    if (['lead_status', 'lead_id', 'repeat'].indexOf(c.key) >= 0) return lead[c.key];
    if (c.key === 'phone') return "'" + lead.phone; // always text, so 050... keeps its 0
    return asText(lead[c.key]);
  });
  sheet.appendRow(row);

  lead.row = sheet.getLastRow();
  lead.wa = whatsappNumber(lead.phone);
  if (lead.wa) {
    sheet.getRange(lead.row, col('whatsapp')).setFormula('=HYPERLINK("https://wa.me/' + lead.wa + '","Chat")');
  }
  sheet.getRange(lead.row, col('timestamp')).setNumberFormat('dd mmm yyyy, hh:mm');
  lead.sheetUrl = ss.getUrl() + '#gid=' + sheet.getSheetId() + '&range=A' + lead.row;
  return lead;
}

/* AUR-0001, AUR-0002... The counter is kept by the script, so IDs never repeat even if rows are deleted */
function nextLeadId() {
  const props = PropertiesService.getScriptProperties();
  const n = Number(props.getProperty('lastLeadNumber') || 0) + 1;
  props.setProperty('lastLeadNumber', String(n));
  return 'AUR-' + ('000' + n).slice(-4);
}

/* Finds an earlier lead with the same phone (last 9 digits) or the same email */
function findRepeat(sheet, phone, email) {
  const last = sheet.getLastRow();
  if (last < 2) return '';
  const rows = sheet.getRange(2, 1, last - 1, COLUMNS.length).getValues();
  const p = digits(phone).slice(-9), m = email.toLowerCase();
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i];
    const sameP = p.length >= 7 && digits(r[col('phone') - 1]).slice(-9) === p;
    const sameE = m && String(r[col('email') - 1]).toLowerCase().trim() === m;
    if (sameP || sameE) return 'Yes, see ' + r[col('lead_id') - 1];
  }
  return '';
}

function digits(v) { return String(v || '').replace(/\D/g, ''); }

/* 0501234567 -> 971501234567, +971 50... -> 97150..., 00971... -> 971... */
function whatsappNumber(phone) {
  let d = digits(phone);
  if (!d) return '';
  if (d.indexOf('00') === 0) d = d.slice(2);
  else if (d.charAt(0) === '0') d = SETTINGS.countryCode + d.slice(1);
  return d.length >= 8 ? d : '';
}

/* Keeps visitor text as plain text: a leading apostrophe stops Sheets from dropping
   the + of a phone number or running text that starts with = as a formula */
function asText(value) {
  const text = String(value || '').trim();
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

/* =====================================================================
   2. THE EMAIL FOR EACH NEW LEAD
   ===================================================================== */
function recipients(list) {
  const own = Session.getEffectiveUser().getEmail();
  return (list || own || '').split(',').map(function (s) { return s.trim(); }).filter(String).join(',');
}

function sendLeadEmail(lead) {
  let to = recipients(SETTINGS.notifyEmails);
  if (lead.buyer_type === 'Broker' && SETTINGS.brokerEmails) to += ',' + SETTINGS.brokerEmails;
  if (!to) throw new Error('No email address to send to. Fill in SETTINGS.notifyEmails.');

  const tag = lead.repeat ? 'Returning lead' : 'New lead';
  const subject = tag + ': ' + lead.full_name + ' · ' + (lead.unit_interest || 'Any home') + ' · ' + lead.buyer_type;
  const when = Utilities.formatDate(lead.timestamp, 'Asia/Dubai', "EEE d MMM yyyy, HH:mm 'Dubai time'");

  const rows = [
    ['Name', lead.full_name],
    ['Phone', lead.phone],
    ['Email', lead.email],
    ['I am', lead.buyer_type],
    ['Agency / RERA BRN', lead.agency],
    ['Interested in', lead.unit_interest],
    ['Repeat lead', lead.repeat],
    ['Form', lead.form_location],
    ['Source', [lead.utm_source, lead.utm_medium].filter(String).join(' / ') || 'Direct (no campaign)'],
    ['Campaign', [lead.utm_campaign, lead.utm_content, lead.utm_term].filter(String).join(' / ')],
    ['Received', when],
    ['Lead ID', lead.lead_id]
  ].filter(function (r) { return r[1]; });

  const button = function (href, text, dark) {
    return '<a href="' + esc(href) + '" style="display:inline-block;margin:0 8px 10px 0;padding:12px 18px;font:600 12px Arial,sans-serif;letter-spacing:1.5px;text-transform:uppercase;text-decoration:none;' +
      (dark ? 'background:#22283E;color:#F4EFE6' : 'background:#B79A5B;color:#141826') + '">' + text + '</a>';
  };
  const buttons = [
    button('tel:+' + (lead.wa || digits(lead.phone)), 'Call', false),
    lead.wa ? button('https://wa.me/' + lead.wa, 'WhatsApp', false) : '',
    button('mailto:' + lead.email + '?subject=' + encodeURIComponent('AURORA by Vincitore'), 'Reply by email', true),
    button(lead.sheetUrl, 'Open in the sheet', true)
  ].join('');

  const html =
    '<div style="background:#F4EFE6;padding:28px 12px;font-family:Arial,sans-serif;color:#22283E">' +
    '<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:560px;margin:0 auto;background:#FBF8F2">' +
    '<tr><td style="background:#141826;padding:22px 28px;color:#F4EFE6;font-size:20px;letter-spacing:8px">AURORA' +
    '<span style="font-size:11px;letter-spacing:1px;color:#B79A5B;margin-left:8px">by Vincitore</span></td></tr>' +
    '<tr><td style="height:3px;background:#B79A5B"></td></tr>' +
    '<tr><td style="padding:26px 28px 8px">' +
    '<div style="font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#7D6538">' + tag + (lead.buyer_type === 'Broker' ? ' · Broker' : '') + '</div>' +
    '<div style="font-size:26px;font-weight:300;margin:8px 0 18px">' + esc(lead.full_name) + '</div>' +
    buttons +
    '</td></tr><tr><td style="padding:8px 28px 26px"><table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="font-size:14px">' +
    rows.map(function (r) {
      return '<tr><td style="padding:9px 0;border-top:1px solid #E5DCCB;color:#7A7A85;width:40%;vertical-align:top">' + esc(r[0]) +
        '</td><td style="padding:9px 0;border-top:1px solid #E5DCCB">' + esc(r[1]) + '</td></tr>';
    }).join('') +
    '</table></td></tr>' +
    '<tr><td style="padding:0 28px 24px;font-size:12px;color:#7A7A85">Status is <b>New</b>. Change it in the sheet once the lead has been called.' +
    (lead.page_url ? '<br>Page: ' + esc(lead.page_url) : '') + '</td></tr>' +
    '</table></div>';

  const text = tag + '\n\n' + rows.map(function (r) { return r[0] + ': ' + r[1]; }).join('\n') + '\n\nOpen in the sheet: ' + lead.sheetUrl;

  MailApp.sendEmail({ to: to, subject: subject, htmlBody: html, body: text, name: SETTINGS.senderName, replyTo: lead.email });
}

function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
}

/* =====================================================================
   3. THE MORNING SUMMARY (installed by setup when dailySummaryHour is set)
   ===================================================================== */
function sendDailySummary() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = getLeadsSheet(ss);
  const last = sheet.getLastRow();
  const rows = last < 2 ? [] : sheet.getRange(2, 1, last - 1, COLUMNS.length).getValues();
  const now = new Date(), day = 24 * 3600 * 1000;
  const v = function (r, k) { return r[col(k) - 1]; };

  const recent = rows.filter(function (r) { const t = v(r, 'timestamp'); return t instanceof Date && now - t < day; });
  const waiting = rows.filter(function (r) { const t = v(r, 'timestamp'); return v(r, 'lead_status') === 'New' && t instanceof Date && now - t >= day; });
  const due = rows.filter(function (r) {
    const f = v(r, 'next_follow_up'), s = v(r, 'lead_status');
    return f instanceof Date && f <= now && s !== 'Reserved' && s !== 'Lost';
  });
  if (!recent.length && !waiting.length && !due.length) return; // nothing to report today

  const list = function (title, items) {
    if (!items.length) return '';
    return '<h3 style="font:600 12px Arial;letter-spacing:2px;text-transform:uppercase;color:#7D6538;margin:22px 0 8px">' + title + ' (' + items.length + ')</h3>' +
      items.slice(0, 40).map(function (r) {
        return '<div style="padding:8px 0;border-top:1px solid #E5DCCB;font-size:14px"><b>' + esc(v(r, 'full_name')) + '</b> · ' + esc(v(r, 'phone')) +
          ' · ' + esc(v(r, 'unit_interest') || 'Any home') + ' · ' + esc(v(r, 'buyer_type')) + ' <span style="color:#7A7A85">(' + esc(v(r, 'lead_id')) + ', ' + esc(v(r, 'lead_status')) + ')</span></div>';
      }).join('');
  };
  const counts = STATUSES.map(function (s) { return s + ': ' + rows.filter(function (r) { return v(r, 'lead_status') === s; }).length; }).join(' · ');

  const html = '<div style="background:#F4EFE6;padding:28px 12px;font-family:Arial,sans-serif;color:#22283E"><div style="max-width:600px;margin:0 auto;background:#FBF8F2;padding:26px 28px">' +
    '<div style="font-size:20px;letter-spacing:8px">AURORA</div><div style="font-size:12px;color:#7A7A85;margin:6px 0 4px">Leads summary, ' +
    Utilities.formatDate(now, 'Asia/Dubai', 'EEEE d MMMM yyyy') + '</div><div style="font-size:13px">All leads: ' + rows.length + ' · ' + counts + '</div>' +
    list('New in the last 24 hours', recent) +
    list('Still waiting for a first call', waiting) +
    list('Follow-ups due', due) +
    '<p style="margin-top:22px"><a href="' + ss.getUrl() + '" style="background:#22283E;color:#F4EFE6;padding:12px 18px;text-decoration:none;font:600 12px Arial;letter-spacing:1.5px;text-transform:uppercase">Open the sheet</a></p></div></div>';

  MailApp.sendEmail({
    to: recipients(SETTINGS.notifyEmails),
    subject: 'AURORA leads: ' + recent.length + ' new, ' + waiting.length + ' waiting, ' + due.length + ' follow-ups due',
    htmlBody: html, name: SETTINGS.senderName
  });
}

/* =====================================================================
   4. SETUP: builds the Leads and Dashboard tabs and the morning summary.
   Run it once from the editor (it also asks for Google's permissions).
   Safe to run again: it never deletes leads.
   ===================================================================== */
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.setSpreadsheetTimeZone('Asia/Dubai');
  const sheet = getLeadsSheet(ss);
  styleLeadsSheet(sheet);
  buildDashboard(ss);
  installDailySummary();

  // Remove the empty "Sheet1" Google adds to a new spreadsheet
  const blank = ss.getSheetByName('Sheet1');
  if (blank && blank.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(blank);
  ss.setActiveSheet(sheet);
  try { ss.toast('Leads, Dashboard and email alerts are ready.', 'AURORA', 6); } catch (e) { /* run from the editor */ }
}

function getLeadsSheet(ss) {
  let sheet = ss.getSheetByName(LEADS_TAB);
  if (!sheet) sheet = ss.insertSheet(LEADS_TAB, 0);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(COLUMNS.map(function (c) { return c.label; }));
    styleLeadsSheet(sheet);
  }
  return sheet;
}

function styleLeadsSheet(sheet) {
  const n = COLUMNS.length, max = Math.max(sheet.getMaxRows(), 1000);
  if (sheet.getMaxRows() < max) sheet.insertRowsAfter(sheet.getMaxRows(), max - sheet.getMaxRows());

  sheet.getRange(1, 1, 1, n).setValues([COLUMNS.map(function (c) { return c.label; })])
    .setBackground('#22283E').setFontColor('#F4EFE6').setFontWeight('bold').setVerticalAlignment('middle');
  sheet.setRowHeight(1, 34);
  sheet.setFrozenRows(1);
  sheet.setFrozenColumns(1);
  COLUMNS.forEach(function (c, i) { if (c.width) sheet.setColumnWidth(i + 1, c.width); });
  sheet.getRange(2, 1, max - 1, n).setFontFamily('Arial').setFontSize(10).setVerticalAlignment('middle');
  sheet.getRange(2, col('full_name'), max - 1, 1).setFontWeight('bold');

  // Dates
  sheet.getRange(2, col('timestamp'), max - 1, 1).setNumberFormat('dd mmm yyyy, hh:mm');
  sheet.getRange(2, col('status_changed'), max - 1, 1).setNumberFormat('dd mmm yyyy, hh:mm');
  sheet.getRange(2, col('next_follow_up'), max - 1, 1).setNumberFormat('dd mmm yyyy')
    .setDataValidation(SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(false).setHelpText('Pick a date').build());

  // Status: a drop-down list with a colour for each stage
  sheet.getRange(2, col('lead_status'), max - 1, 1)
    .setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).setAllowInvalid(false).build());

  const statusRange = sheet.getRange(2, col('lead_status'), max - 1, 1);
  const rules = STATUSES.map(function (s) {
    return SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(s)
      .setBackground(STATUS_COLOURS[s][0]).setFontColor(STATUS_COLOURS[s][1]).setRanges([statusRange]).build();
  });
  // Repeat leads in gold; follow-up dates that are due in red (unless Reserved or Lost)
  rules.push(SpreadsheetApp.newConditionalFormatRule().whenCellNotEmpty()
    .setFontColor('#7D6538').setBold(true).setRanges([sheet.getRange(2, col('repeat'), max - 1, 1)]).build());
  const f = letter('next_follow_up'), s = letter('lead_status');
  rules.push(SpreadsheetApp.newConditionalFormatRule()
    .whenFormulaSatisfied('=AND($' + f + '2<>"",$' + f + '2<=TODAY(),$' + s + '2<>"Reserved",$' + s + '2<>"Lost")')
    .setBackground('#F6D9D3').setFontColor('#8C2F1F').setRanges([sheet.getRange(2, col('next_follow_up'), max - 1, 1)]).build());
  sheet.setConditionalFormatRules(rules);

  // A filter on the heading row, for sorting and filtering by status, source or date
  if (!sheet.getFilter()) sheet.getRange(1, 1, max, n).createFilter();
}

/* The Dashboard tab: live formulas that read the Leads tab */
function buildDashboard(ss) {
  let d = ss.getSheetByName(DASHBOARD_TAB);
  if (!d) d = ss.insertSheet(DASHBOARD_TAB, 1);
  d.clear();
  const L = function (k) { return LEADS_TAB + '!$' + letter(k) + '$2:$' + letter(k); };
  const name = L('full_name'), when = L('timestamp'), status = L('lead_status');

  const rows = [
    ['AURORA by Vincitore · Leads dashboard', ''],
    ['Updates by itself as leads arrive. Times are Dubai time.', ''],
    ['', ''],
    ['OVERVIEW', ''],
    ['All leads', '=COUNTA(' + name + ')'],
    ['Today', '=COUNTIFS(' + when + ',">="&TODAY())'],
    ['Last 7 days', '=COUNTIFS(' + when + ',">="&(TODAY()-6))'],
    ['Last 30 days', '=COUNTIFS(' + when + ',">="&(TODAY()-29))'],
    ['Waiting for a first call (New)', '=COUNTIF(' + status + ',"New")'],
    ['Follow-ups due', '=COUNTIFS(' + L('next_follow_up') + ',"<="&TODAY(),' + status + ',"<>Reserved",' + status + ',"<>Lost")'],
    ['Repeat leads', '=COUNTIF(' + L('repeat') + ',"Yes*")'],
    ['Reserved', '=COUNTIF(' + status + ',"Reserved")'],
    ['Lead to reservation rate', '=IFERROR(B12/B5,0)'],
    ['', ''],
    ['BY STATUS', '']
  ];
  STATUSES.forEach(function (s) { rows.push([s, '=COUNTIF(' + status + ',"' + s + '")']); });
  rows.push(['', ''], ['BY BUYER', '']);
  ['Home buyer', 'Investor', 'Broker'].forEach(function (b) { rows.push([b, '=COUNTIF(' + L('buyer_type') + ',"' + b + '")']); });
  rows.push(['', ''], ['BY HOME TYPE', '']);
  ['Studio', '1 Bedroom', '2 Bedroom', 'All home types'].forEach(function (h) { rows.push([h, '=COUNTIF(' + L('unit_interest') + ',"' + h + '")']); });
  rows.push(['', ''], ['BY SOURCE', '']);
  rows.push(['Direct (no campaign)', '=COUNTIFS(' + name + ',"<>",' + L('utm_source') + ',"")']);
  const srcRow = rows.length + 1;
  rows.push(['', '']);
  d.getRange(1, 1, rows.length, 2).setValues(rows);

  // Sources and campaigns, largest first (these lists grow by themselves)
  const src = letter('utm_source'), camp = letter('utm_campaign');
  d.getRange(srcRow, 1).setFormula('=IFERROR(QUERY(' + LEADS_TAB + '!' + src + '2:' + src + ',"select ' + src + ', count(' + src + ') where ' + src + ' <> \'\' group by ' + src + ' order by count(' + src + ') desc label count(' + src + ') \'\'",0),"")');
  d.getRange(1, 4, 2, 1).setValues([['BY CAMPAIGN'], ['']]);
  d.getRange(2, 4).setFormula('=IFERROR(QUERY(' + LEADS_TAB + '!' + camp + '2:' + camp + ',"select ' + camp + ', count(' + camp + ') where ' + camp + ' <> \'\' group by ' + camp + ' order by count(' + camp + ') desc label count(' + camp + ') \'\'",0),"No campaigns yet")');

  // Look
  d.setColumnWidth(1, 260); d.setColumnWidth(2, 90); d.setColumnWidth(3, 30); d.setColumnWidth(4, 220); d.setColumnWidth(5, 70);
  d.getRange(1, 1, 120, 5).setFontFamily('Arial').setFontSize(11).setFontColor('#22283E');
  d.getRange(1, 1).setFontSize(16).setFontWeight('bold');
  d.getRange(2, 1).setFontColor('#7A7A85').setFontSize(10);
  rows.forEach(function (r, i) {
    if (/^[A-Z ]+$/.test(r[0]) && r[0].trim()) d.getRange(i + 1, 1, 1, 2).setFontWeight('bold').setFontColor('#7D6538').setBorder(null, null, true, null, null, null, '#B79A5B', null);
  });
  d.getRange(1, 4).setFontWeight('bold').setFontColor('#7D6538');
  d.getRange(13, 2).setNumberFormat('0%');
  d.getRange(5, 2, 9, 1).setFontWeight('bold');
  d.setHiddenGridlines(true);
}

function installDailySummary() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'sendDailySummary') ScriptApp.deleteTrigger(t);
  });
  if (SETTINGS.dailySummaryHour === null || SETTINGS.dailySummaryHour === '') return;
  ScriptApp.newTrigger('sendDailySummary').timeBased().atHour(Number(SETTINGS.dailySummaryHour))
    .everyDays(1).inTimezone('Asia/Dubai').create();
}

/* =====================================================================
   5. IN THE SHEET: an "AURORA" menu, and the date a status changed
   ===================================================================== */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('AURORA')
    .addItem('Send a test lead', 'sendTestLead')
    .addItem('Send the summary email now', 'sendDailySummary')
    .addSeparator()
    .addItem('Set up or repair the sheet', 'setup')
    .addToUi();
}

// Runs by itself when someone edits the sheet: stamps the time a lead's status changed
function onEdit(e) {
  if (!e || !e.range) return;
  const sheet = e.range.getSheet();
  if (sheet.getName() !== LEADS_TAB || e.range.getRow() < 2) return;
  const c = col('lead_status');
  if (e.range.getColumn() <= c && e.range.getLastColumn() >= c) {
    for (let r = e.range.getRow(); r <= e.range.getLastRow(); r++) {
      sheet.getRange(r, col('status_changed')).setValue(new Date());
    }
  }
}

/* Adds a sample lead marked TEST and sends its email, so you can check everything end to end */
function sendTestLead() {
  const out = doPost({ parameter: {
    full_name: 'TEST Lead', phone: '+971 50 000 0000', email: Session.getEffectiveUser().getEmail() || 'test@example.com',
    buyer_type: 'Investor', unit_interest: '2 Bedroom', consent: 'yes', form_location: 'Test from the AURORA menu',
    utm_source: 'test', utm_medium: 'manual', utm_campaign: 'setup_check', page_url: 'https://ahmed-alnoor.github.io/Vincitore/'
  } });
  const res = JSON.parse(out.getContent());
  const msg = res.status === 'success' ? 'Test lead ' + res.lead_id + ' added. Check your inbox, then delete the row.' : 'Problem: ' + res.message;
  try { SpreadsheetApp.getActiveSpreadsheet().toast(msg, 'AURORA', 8); } catch (e) { console.log(msg); }
}
