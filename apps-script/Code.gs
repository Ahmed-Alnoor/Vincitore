/**
 * Aurora Residences: lead webhook for Google Sheets
 * ---------------------------------------------------
 * The landing page posts each enquiry here. This script adds one row to the
 * "Leads" tab with a Dubai timestamp, the form fields and the UTM values.
 *
 * Paste this whole file into Extensions > Apps Script inside the Google Sheet,
 * then deploy it as a Web app (steps in the README).
 */

// The tab that acts as the CRM. It is created automatically if it does not exist.
const SHEET_NAME = 'Leads';

// Column order in the sheet. To add a column, add its form field name here
// (the same name as in the landing page form) and redeploy.
const COLUMNS = [
  'timestamp',
  'full_name',
  'phone',
  'email',
  'unit_interest',
  'consent',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'fbclid',
  'gclid',
  'page_url',
  'lead_status',
  // Added later, so they sit at the end and older rows keep their places
  'buyer_type',     // Home buyer, Investor or Broker
  'agency',         // brokers only: agency name and RERA BRN
  'form_location'   // which form on the page sent the lead
];

/**
 * Runs every time the landing page sends a form.
 * e.parameter holds all the form fields by name.
 */
function doPost(e) {
  // The lock stops two leads that arrive at the same second from overwriting each other
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const data = e.parameter;

    // Spam trap: real people never see the "website" field, bots fill it in.
    // We answer "success" so the bot moves on, but save nothing.
    if (data.website) {
      return reply({ status: 'success' });
    }

    // Server-side check, in case someone posts to the webhook without the page
    if (!data.full_name || !data.phone || !data.email || data.consent !== 'yes') {
      return reply({ status: 'error', message: 'Missing required fields or consent' });
    }

    const row = COLUMNS.map(function (column) {
      if (column === 'timestamp') {
        return Utilities.formatDate(new Date(), 'Asia/Dubai', 'yyyy-MM-dd HH:mm:ss');
      }
      if (column === 'lead_status') {
        return 'New'; // every lead starts as New, the sales team updates it
      }
      return asText(data[column]);
    });

    getLeadsSheet().appendRow(row);
    return reply({ status: 'success' });

  } catch (error) {
    return reply({ status: 'error', message: String(error) });
  } finally {
    lock.releaseLock();
  }
}

/**
 * Open this web app address in a browser to check it is live.
 */
function doGet() {
  return reply({ status: 'ok', message: 'Aurora lead webhook is running' });
}

/**
 * Finds the Leads tab, or creates it with a bold header row the first time.
 */
function getLeadsSheet() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = spreadsheet.getSheetByName(SHEET_NAME);

  if (!sheet) {
    sheet = spreadsheet.insertSheet(SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(COLUMNS);
    sheet.getRange(1, 1, 1, COLUMNS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  } else if (sheet.getLastColumn() < COLUMNS.length) {
    // An older sheet: add the headings of the new columns
    sheet.getRange(1, 1, 1, COLUMNS.length).setValues([COLUMNS]).setFontWeight('bold');
  }
  return sheet;
}

/**
 * Keeps values as plain text. A leading apostrophe stops Google Sheets from
 * dropping the + on phone numbers or treating text that starts with = as a formula.
 */
function asText(value) {
  const text = String(value || '').trim();
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

/**
 * Sends a small JSON answer back to the landing page.
 */
function reply(object) {
  return ContentService
    .createTextOutput(JSON.stringify(object))
    .setMimeType(ContentService.MimeType.JSON);
}
