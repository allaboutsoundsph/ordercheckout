const SHEET_URL = "https://docs.google.com/spreadsheets/d/1_N3XM7xTmZ34D83eGibWUN2jbT1gXGvfWirAKIOTA6w/edit";
const TAB_ID = 0;

function doPost(e) {
  const lock = LockService.getScriptLock();

  try {
    if (!lock.tryLock(10000)) throw new Error("Server busy");

    const ss = SpreadsheetApp.openByUrl(SHEET_URL);
    const sheet = ss.getSheets().find(s => s.getSheetId() === TAB_ID);
    if (!sheet) throw new Error("Order tab not found");

    const data = e.parameter || {};
    const name = String(data.name || "").trim();
    const phone = String(data.phone || "").trim();
    const address = String(data.address || "").trim();
    const landmark = String(data.landmark || "").trim();
    const orderId = String(data.orderId || "").trim();

    if (!name || !/^(09\\d{9}|\\+639\\d{9})$/.test(phone) || !address || !landmark) {
      throw new Error("Invalid order");
    }
    if (orderId && !/^[A-Za-z0-9-]{8,100}$/.test(orderId)) {
      throw new Error("Invalid order reference");
    }

    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn())
      .getDisplayValues()[0].map(h => h.trim().toUpperCase());

    const fields = {
      DATE: new Date(),
      NAME: "'" + name,
      PHONE: "'" + phone,
      ADDRESS: "'" + address,
      LANDMARK: "'" + landmark
    };

    if (orderId) {
      const idCol = headers.indexOf("ORDER_ID");
      if (idCol < 0) throw new Error("Missing column: ORDER_ID");
      const lastRow = sheet.getLastRow();
      if (lastRow >= 2) {
        const matches = sheet.getRange(2, idCol + 1, lastRow - 1, 1)
          .createTextFinder(orderId).matchEntireCell(true).findNext();
        if (matches) return json({ success: true, duplicate: true });
      }
      fields.ORDER_ID = orderId;
    }

    const row = Array(headers.length).fill("");
    for (const key in fields) {
      const col = headers.indexOf(key);
      if (col < 0) throw new Error("Missing column: " + key);
      row[col] = fields[key];
    }

    sheet.appendRow(row);
    SpreadsheetApp.flush();
    return json({ success: true });

  } catch (error) {
    console.error(error.message);
    return json({ success: false });
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

function json(result) {
  return ContentService.createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}
