/**
 * Backend Google Apps Script — Ryan Data App
 * Spreadsheet: 1jCzqZUkb18s0Ssgm0EHkCmSug0upgPuIhhfGBiNG4Us
 *
 * Cara pakai / update deployment:
 * 1. Buka Spreadsheet -> Extensions -> Apps Script
 * 2. Tempel kode ini di Code.gs lalu Simpan (Ctrl+S)
 * 3. Klik Deploy -> New deployment (atau Manage deployments -> Edit -> Version: New version)
 * 4. Type: Web app | Execute as: Me | Who has access: Anyone
 * 5. Salin URL yang berakhiran /exec ke Pengaturan aplikasi Ryan (atau CFG.scriptUrl di index.html)
 */

var CFG = {
  SPREADSHEET_ID: '1jCzqZUkb18s0Ssgm0EHkCmSug0upgPuIhhfGBiNG4Us',
  SHEET_NAME: 'ProductionLine',
  KEY_COLUMN: 0, // indeks 0-based (kolom A = ID)
  LOCK_WAIT_MS: 15000
};

function getSpreadsheet_() {
  try {
    var active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) return active;
  } catch (err) {}
  return SpreadsheetApp.openById(CFG.SPREADSHEET_ID);
}

function getSheet_(ss, name) {
  var target = String(name || CFG.SHEET_NAME || '').trim();
  if (target) {
    var byName = ss.getSheetByName(target);
    if (byName) return byName;
  }
  var fallback = ss.getSheetByName(CFG.SHEET_NAME);
  return fallback || ss.getSheets()[0];
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function parseBody_(e) {
  var p = (e && e.parameter) || {};
  if (p.payload) {
    return JSON.parse(p.payload);
  }
  if (e && e.postData && e.postData.contents) {
    var raw = e.postData.contents;
    try {
      return JSON.parse(raw);
    } catch (err) {
      // Fallback jika dikirim sebagai x-www-form-urlencoded
      var m = raw.match(/(?:^|&)payload=([^&]*)/);
      if (m) return JSON.parse(decodeURIComponent(m[1].replace(/\+/g, ' ')));
      throw err;
    }
  }
  return p;
}

function doGet(e) {
  try {
    var p = (e && e.parameter) || {};
    var action = String(p.action || 'list').toLowerCase();
    var ss = getSpreadsheet_();
    var sheets = ss.getSheets().map(function (s) { return s.getName(); });

    if (action === 'ping') {
      return jsonOut_({
        ok: true,
        spreadsheetTitle: ss.getName(),
        defaultSheet: CFG.SHEET_NAME,
        sheets: sheets,
        timestamp: new Date().toISOString()
      });
    }

    var sh = getSheet_(ss, p.sheet);
    var lastRow = sh.getLastRow();
    var lastCol = sh.getLastColumn();
    if (lastRow < 1 || lastCol < 1) {
      return jsonOut_({ ok: true, sheet: sh.getName(), sheets: sheets, header: [], rows: [] });
    }

    // getDisplayValues menjaga format tanggal & angka persis seperti di Google Sheets
    var values = sh.getRange(1, 1, lastRow, lastCol).getDisplayValues();
    var header = values.shift() || [];
    return jsonOut_({
      ok: true,
      sheet: sh.getName(),
      sheets: sheets,
      header: header,
      rows: values
    });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(CFG.LOCK_WAIT_MS);
  } catch (err) {
    return jsonOut_({ ok: false, error: 'Server sibuk (lock timeout), coba lagi.' });
  }

  try {
    var body = parseBody_(e) || {};
    var action = String(body.action || '').toLowerCase();
    var ss = getSpreadsheet_();
    var sh = getSheet_(ss, body.sheet || (e && e.parameter && e.parameter.sheet));

    if (action === 'ping') {
      return jsonOut_({ ok: true, sheet: sh.getName() });
    }

    if (action === 'append') {
      var newRow = Array.isArray(body.row) ? body.row.slice() : [];
      if (!newRow.length) return jsonOut_({ ok: false, error: 'Data baris kosong' });
      var keyIdx = typeof body.key === 'number' ? body.key : CFG.KEY_COLUMN;
      if (keyIdx >= 0 && (!newRow[keyIdx] || String(newRow[keyIdx]).trim() === '')) {
        newRow[keyIdx] = Utilities.getUuid();
      }
      sh.appendRow(newRow);
      return jsonOut_({ ok: true, sheet: sh.getName(), rowNumber: sh.getLastRow(), keyValue: newRow[keyIdx] });
    }

    var lastRow = sh.getLastRow();
    var lastCol = sh.getLastColumn();
    if (lastRow < 2) return jsonOut_({ ok: false, error: 'Sheet belum memiliki baris data' });

    var keyCol = (typeof body.key === 'number' ? body.key : CFG.KEY_COLUMN) + 1; // 1-based
    var keyVal = body.keyValue !== undefined && body.keyValue !== null ? String(body.keyValue).trim() : '';
    var targetRow = -1;

    // 1) Cari berdasarkan keyValue unik bila tersedia (tidak kosong)
    if (keyVal !== '') {
      var keys = sh.getRange(2, keyCol, lastRow - 1, 1).getDisplayValues();
      for (var i = 0; i < keys.length; i++) {
        if (String(keys[i][0]).trim() === keyVal) {
          targetRow = i + 2;
          break;
        }
      }
    }

    // 2) Fallback aman untuk baris lama yang kolom ID-nya masih kosong: gunakan rowNumber + verifikasi isi baris
    if (targetRow < 2 && body.rowNumber && Number(body.rowNumber) >= 2 && Number(body.rowNumber) <= lastRow) {
      var candidate = Number(body.rowNumber);
      if (Array.isArray(body.matchRow) && body.matchRow.length) {
        var existing = sh.getRange(candidate, 1, 1, Math.min(lastCol, body.matchRow.length)).getDisplayValues()[0];
        var matches = 0, checks = 0;
        for (var c = 1; c < existing.length; c++) {
          var mv = String(body.matchRow[c] || '').trim();
          var ev = String(existing[c] || '').trim();
          if (!mv && !ev) continue;
          checks++;
          if (mv === ev) matches++;
        }
        if (checks === 0 || matches / checks >= 0.6) targetRow = candidate;
      } else {
        targetRow = candidate;
      }
    }

    if (targetRow < 2) {
      return jsonOut_({ ok: false, error: 'Baris kunci tidak ditemukan di tab ' + sh.getName() });
    }

    if (action === 'update') {
      var rowVals = Array.isArray(body.row) ? body.row.slice() : [];
      if (!rowVals.length) return jsonOut_({ ok: false, error: 'Data update kosong' });
      var k0 = keyCol - 1;
      if (k0 >= 0 && (!rowVals[k0] || String(rowVals[k0]).trim() === '')) {
        rowVals[k0] = Utilities.getUuid();
      }
      sh.getRange(targetRow, 1, 1, rowVals.length).setValues([rowVals]);
      return jsonOut_({ ok: true, sheet: sh.getName(), rowNumber: targetRow, keyValue: rowVals[k0] });
    }

    if (action === 'delete') {
      sh.deleteRow(targetRow);
      return jsonOut_({ ok: true, sheet: sh.getName(), deletedRow: targetRow });
    }

    return jsonOut_({ ok: false, error: 'Action tidak dikenal: ' + action });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}
