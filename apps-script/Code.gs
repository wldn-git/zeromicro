/**
 * ZeroMikro — Google Apps Script Web App API
 * Spreadsheet: ZeroMikro_DB
 *
 * Tab wajib:
 * households, users, actions, points_ledger, challenges, badges, observations, config, rekap_rt
 *
 * Catatan CORS & Keamanan:
 * - Seluruh operasi baca/tulis memakai POST Content-Type: text/plain;charset=utf-8
 *   berisi JSON { action, token, payload } agar menghindari preflight OPTIONS &
 *   mencegah token terekspos di URL query string.
 * - doGet hanya digunakan sebagai health check publik tanpa token.
 */

const SHEET_SCHEMAS = {
  households: ['id', 'rt', 'rw', 'nama_keluarga', 'jumlah_anggota', 'aktif'],
  users: ['id', 'household_id', 'nama', 'role', 'rt', 'token_hash'],
  actions: [
    'id',
    'household_id',
    'tanggal',
    'jenis_aksi',
    'catatan',
    'foto_url',
    'status',
    'verifier_id',
    'alasan_tolak',
    'created_at',
  ],
  points_ledger: ['id', 'household_id', 'tanggal', 'alasan', 'poin', 'ref_action_id'],
  challenges: ['id', 'minggu_mulai', 'judul', 'target_hari'],
  badges: ['id', 'household_id', 'kode_lencana', 'tanggal', 'diberikan_oleh'],
  observations: [
    'id',
    'rt',
    'jenis',
    'lat',
    'lng',
    'jumlah_partikel',
    'dominasi',
    'pm25',
    'lokasi_catatan',
    'foto_url',
    'status',
    'tanggal',
  ],
  config: ['kunci', 'nilai'],
  rekap_rt: ['rt', 'total_kk', 'kk_aktif', 'persen_aktif', 'total_aksi_approved', 'total_poin'],
};

const TEXT_COLUMNS = {
  id: true,
  tanggal: true,
  created_at: true,
  minggu_mulai: true,
};

const ACTION_POINTS_MAP = {
  tas_belanja: 10,
  tumbler: 10,
  wadah_makan: 15,
  lainnya: 5,
};

const STREAK_MILESTONES = [
  { days: 3, bonus: 15, label: 'Bonus seri 3 hari' },
  { days: 7, bonus: 35, label: 'Bonus seri 7 hari' },
  { days: 14, bonus: 75, label: 'Bonus seri 14 hari' },
];

const ALLOWED_ACTION_TYPES = ['tas_belanja', 'tumbler', 'wadah_makan', 'lainnya'];
const ALLOWED_OBS_TYPES = ['air_got', 'air_hujan', 'udara_pm25'];
const ALLOWED_DOMINANCE = ['serat', 'fragmen', 'film'];
const MAX_PHOTO_BYTES = 500 * 1024; // 500 KB batas aman server (target klien < 200 KB)

function createApiError(message, status) {
  const err = new Error(message);
  err.status = status || 400;
  return err;
}

/**
 * Mengambil spreadsheet aktif (jika script menempel di Sheet) atau membuka lewat
 * Script Property `SPREADSHEET_ID` (jika standalone Apps Script).
 */
function getSpreadsheet(createIfMissing) {
  let ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss) return ss;

  const props = PropertiesService.getScriptProperties();
  const savedId = props.getProperty('SPREADSHEET_ID');
  if (savedId) {
    return SpreadsheetApp.openById(savedId);
  }

  if (createIfMissing) {
    ss = SpreadsheetApp.create('ZeroMikro_DB');
    props.setProperty('SPREADSHEET_ID', ss.getId());
    Logger.log('Spreadsheet ZeroMikro_DB dibuat otomatis: ' + ss.getUrl());
    return ss;
  }

  throw createApiError(
    'Spreadsheet belum terhubung. Jalankan fungsi setup() di editor Apps Script atau isi SPREADSHEET_ID di Script Properties.',
    503
  );
}

/**
 * Jalankan fungsi ini SEKALI dari editor Apps Script untuk membuat semua tab, header,
 * format teks pada kolom tanggal/id, konfigurasi awal, dan rumus otomatis di rekap_rt.
 */
function setup() {
  const ss = getSpreadsheet(true);
  Object.keys(SHEET_SCHEMAS).forEach(function (name) {
    let sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
    }
    const headers = SHEET_SCHEMAS[name];
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
      sheet.setFrozenRows(1);
    }

    // K3: Paksa kolom id/tanggal/created_at/minggu_mulai sebagai Plain Text ('@')
    headers.forEach(function (h, idx) {
      if (TEXT_COLUMNS[h]) {
        sheet.getRange(2, idx + 1, Math.max(1, sheet.getMaxRows() - 1), 1).setNumberFormat('@');
      }
    });
  });

  const configSheet = ss.getSheetByName('config');
  if (configSheet.getLastRow() <= 1) {
    configSheet.appendRow(['target_rt_persen', '70']);
  }

  // S6: Rumus rekap_rt menghitung KK aktif dari tab actions (approved), bukan kolom manual aktif
  const rekapSheet = ss.getSheetByName('rekap_rt');
  if (rekapSheet.getLastRow() <= 1) {
    const rts = ['RT 01', 'RT 02', 'RT 03', 'RT 04', 'RT 05'];
    rts.forEach(function (rt, idx) {
      const rowNum = idx + 2;
      rekapSheet.getRange(rowNum, 1, 1, 6).setValues([
        [
          rt,
          '=COUNTIF(households!B:B, A' + rowNum + ')',
          '=IFERROR(COUNTUNIQUE(FILTER(actions!$B$2:$B$5000, actions!$G$2:$G$5000="approved", ARRAYFORMULA(IFERROR(VLOOKUP(actions!$B$2:$B$5000, households!$A$2:$B$500, 2, FALSE), ""))=A' +
            rowNum +
            ')), 0)',
          '=IF(B' + rowNum + '>0, ROUND((C' + rowNum + '/B' + rowNum + ')*100, 0), 0)',
          '=IFERROR(ROWS(FILTER(actions!$A$2:$A$5000, actions!$G$2:$G$5000="approved", ARRAYFORMULA(IFERROR(VLOOKUP(actions!$B$2:$B$5000, households!$A$2:$B$500, 2, FALSE), ""))=A' +
            rowNum +
            ')), 0)',
          '=IFERROR(SUM(FILTER(points_ledger!$E$2:$E$5000, ARRAYFORMULA(IFERROR(VLOOKUP(points_ledger!$B$2:$B$5000, households!$A$2:$B$500, 2, FALSE), ""))=A' +
            rowNum +
            ')), 0)',
        ],
      ]);
    });
  }
}

/**
 * Helper untuk menghitung SHA-256 hex dari token mentah.
 */
function hashToken(plainToken) {
  const bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(plainToken || ''),
    Utilities.Charset.UTF_8
  );
  return bytes
    .map(function (b) {
      const v = b < 0 ? b + 256 : b;
      return ('0' + v.toString(16)).slice(-2);
    })
    .join('');
}

function jsonResponse(ok, data, error, status) {
  const payload = { ok: ok, data: data === undefined ? null : data };
  if (error) payload.error = String(error);
  if (status) payload.status = status;
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function getSheet(name) {
  const sheet = getSpreadsheet(false).getSheetByName(name);
  if (!sheet) {
    throw createApiError(
      'Tab "' + name + '" belum ada. Jalankan setup() terlebih dahulu.',
      503
    );
  }
  return sheet;
}

/**
 * K3: Konversi aman setiap nilai Date yang otomatis diubah Google Sheets ke string WIB.
 */
function normalizeCellValue(header, value) {
  if (value instanceof Date) {
    if (header === 'created_at') {
      return Utilities.formatDate(value, 'Asia/Jakarta', "yyyy-MM-dd'T'HH:mm:ss'+07:00'");
    }
    return Utilities.formatDate(value, 'Asia/Jakarta', 'yyyy-MM-dd');
  }
  return value;
}

function readTable(name) {
  const sheet = getSheet(name);
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];
  const headers = values[0];
  const rows = [];
  for (let i = 1; i < values.length; i++) {
    const obj = {};
    for (let j = 0; j < headers.length; j++) {
      obj[headers[j]] = normalizeCellValue(headers[j], values[i][j]);
    }
    rows.push(obj);
  }
  return rows;
}

function authenticate(token) {
  if (!token) return null;
  const targetHash = hashToken(token);
  const users = readTable('users');
  for (let i = 0; i < users.length; i++) {
    if (String(users[i].token_hash) === targetHash) {
      return {
        id: String(users[i].id),
        household_id: String(users[i].household_id || ''),
        nama: String(users[i].nama),
        role: String(users[i].role),
        rt: String(users[i].rt),
      };
    }
  }
  return null;
}

function withWriteLock(fn) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch (e) {
    throw createApiError('Server sedang sibuk (lock). Silakan coba lagi.', 503);
  }
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

/**
 * T7: doGet hanya sebagai health check tanpa menerima token di URL.
 */
function doGet() {
  return jsonResponse(true, {
    service: 'ZeroMikro API',
    status: 'online',
    note: 'Gunakan POST Content-Type text/plain;charset=utf-8 untuk semua endpoint.',
  });
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) || '{}';
    const body = JSON.parse(raw);
    const action = String(body.action || '');
    const token = String(body.token || '');
    const payload = body.payload || {};

    const user = authenticate(token);
    if (!user) {
      return jsonResponse(false, null, 'Token tidak valid atau belum masuk.', 401);
    }

    // Endpoint baca via POST (aman untuk semua peran termasuk koordinator)
    switch (action) {
      case 'whoami':
      case 'login':
        return jsonResponse(true, user);
      case 'listHouseholds':
        return jsonResponse(true, handleListHouseholds(user, payload));
      case 'listActions':
        return jsonResponse(true, handleListActions(user, payload));
      case 'listPointsLedger':
        return jsonResponse(true, handleListPointsLedger(user, payload));
      case 'listChallenges':
        return jsonResponse(true, readTable('challenges'));
      case 'listBadges':
        return jsonResponse(true, readTable('badges'));
      case 'listObservations':
        return jsonResponse(true, handleListObservations(payload));
      case 'listConfig':
        return jsonResponse(true, readTable('config'));
      case 'getRtStats':
        return jsonResponse(true, handleGetRtStats());
      default:
        break;
    }

    if (user.role === 'koordinator') {
      return jsonResponse(
        false,
        null,
        'Akses ditolak: peran koordinator hanya memiliki hak baca (read-only).',
        403
      );
    }

    switch (action) {
      case 'submitAction':
        return jsonResponse(
          true,
          withWriteLock(function () {
            return handleSubmitAction(user, payload);
          })
        );

      case 'reviewAction':
        return jsonResponse(
          true,
          withWriteLock(function () {
            return handleReviewAction(user, payload);
          })
        );

      case 'submitObservation':
        return jsonResponse(
          true,
          withWriteLock(function () {
            return handleSubmitObservation(user, payload);
          })
        );

      case 'grantBadge':
        return jsonResponse(
          true,
          withWriteLock(function () {
            return handleGrantBadge(user, payload);
          })
        );

      case 'uploadPhoto':
        return jsonResponse(true, handleUploadPhoto(payload));

      default:
        return jsonResponse(false, null, 'Endpoint POST tidak dikenal: ' + action, 404);
    }
  } catch (err) {
    const status = err && typeof err.status === 'number' ? err.status : 503;
    return jsonResponse(false, null, (err && err.message) || String(err), status);
  }
}

function handleListHouseholds(user, params) {
  const rows = readTable('households');
  if (user.role === 'warga' || user.role === 'kader') {
    return rows.filter(function (h) {
      return String(h.rt) === user.rt;
    });
  }
  if (params.rt && params.rt !== 'Semua RT') {
    return rows.filter(function (h) {
      return String(h.rt) === String(params.rt);
    });
  }
  return rows;
}

function handleListActions(user, params) {
  const actions = readTable('actions');
  if (user.role === 'warga') {
    return actions.filter(function (a) {
      return String(a.household_id) === user.household_id;
    });
  }
  if (user.role === 'kader') {
    const rtHouseholds = {};
    readTable('households').forEach(function (h) {
      if (String(h.rt) === user.rt) rtHouseholds[String(h.id)] = true;
    });
    return actions.filter(function (a) {
      return Boolean(rtHouseholds[String(a.household_id)]);
    });
  }
  if (params.rt && params.rt !== 'Semua RT') {
    const rtHouseholds = {};
    readTable('households').forEach(function (h) {
      if (String(h.rt) === String(params.rt)) rtHouseholds[String(h.id)] = true;
    });
    return actions.filter(function (a) {
      return Boolean(rtHouseholds[String(a.household_id)]);
    });
  }
  return actions;
}

function handleListPointsLedger(user, params) {
  const rows = readTable('points_ledger');
  if (user.role === 'warga') {
    return rows.filter(function (p) {
      return String(p.household_id) === user.household_id;
    });
  }
  if (user.role === 'kader') {
    const rtHouseholds = {};
    readTable('households').forEach(function (h) {
      if (String(h.rt) === user.rt) rtHouseholds[String(h.id)] = true;
    });
    return rows.filter(function (p) {
      return Boolean(rtHouseholds[String(p.household_id)]);
    });
  }
  if (params.householdId) {
    return rows.filter(function (p) {
      return String(p.household_id) === String(params.householdId);
    });
  }
  return rows;
}

function handleListObservations(params) {
  let rows = readTable('observations');
  if (params.rt && params.rt !== 'Semua RT') {
    rows = rows.filter(function (o) {
      return String(o.rt) === String(params.rt);
    });
  }
  if (params.jenis) {
    rows = rows.filter(function (o) {
      return String(o.jenis) === String(params.jenis);
    });
  }
  return rows;
}

function handleGetRtStats() {
  const households = readTable('households');
  const actions = readTable('actions');
  const ledger = readTable('points_ledger');

  const hhById = {};
  const byRt = {};
  households.forEach(function (h) {
    const rt = String(h.rt);
    hhById[String(h.id)] = rt;
    if (!byRt[rt]) {
      byRt[rt] = {
        rt: rt,
        totalKk: 0,
        activeSet: {},
        totalApprovedActions: 0,
        totalPoints: 0,
      };
    }
    byRt[rt].totalKk += 1;
  });

  actions.forEach(function (a) {
    if (String(a.status) !== 'approved') return;
    const rt = hhById[String(a.household_id)];
    if (!rt || !byRt[rt]) return;
    byRt[rt].totalApprovedActions += 1;
    byRt[rt].activeSet[String(a.household_id)] = true;
  });

  ledger.forEach(function (p) {
    const rt = hhById[String(p.household_id)];
    if (!rt || !byRt[rt]) return;
    byRt[rt].totalPoints += Number(p.poin || 0);
  });

  return Object.keys(byRt).map(function (rt) {
    const item = byRt[rt];
    const activeKk = Object.keys(item.activeSet).length;
    const pct = item.totalKk > 0 ? Math.round((activeKk / item.totalKk) * 100) : 0;
    return {
      rt: rt,
      totalKk: item.totalKk,
      activeKk: activeKk,
      participationPercent: pct,
      totalApprovedActions: item.totalApprovedActions,
      totalPoints: item.totalPoints,
    };
  });
}

function assertKaderOwnsHousehold(user, householdId) {
  const hh = readTable('households').filter(function (h) {
    return String(h.id) === householdId;
  })[0];
  if (!hh || String(hh.rt) !== user.rt) {
    throw createApiError(
      'Akses ditolak: Kader hanya boleh mengelola warga di RT miliknya.',
      403
    );
  }
}

function handleSubmitAction(user, payload) {
  const id = String(payload.id || '').trim();
  const householdId = String(payload.household_id || '').trim();
  const tanggal = String(payload.tanggal || '').trim();
  const jenisAksi = String(payload.jenis_aksi || '').trim();
  const catatan = String(payload.catatan || '').trim();
  const fotoUrl = String(payload.foto_url || '').trim();

  if (!id || !householdId || !tanggal) {
    throw createApiError('Field id, household_id, dan tanggal wajib diisi.', 400);
  }
  if (ALLOWED_ACTION_TYPES.indexOf(jenisAksi) === -1) {
    throw createApiError('Jenis aksi tidak valid: ' + jenisAksi, 400);
  }
  if (user.role === 'warga' && householdId !== user.household_id) {
    throw createApiError(
      'Akses ditolak: warga hanya boleh mengirim aksi untuk KK sendiri.',
      403
    );
  }
  // T1: Pastikan Kader tidak bisa mengirim aksi atas nama KK RT lain
  if (user.role === 'kader') {
    assertKaderOwnsHousehold(user, householdId);
  }

  const sheet = getSheet('actions');
  const existing = readTable('actions').filter(function (a) {
    return String(a.id) === id;
  })[0];
  if (existing) {
    return existing; // Idempoten
  }

  const createdAt = String(payload.created_at || new Date().toISOString());
  const row = [
    id,
    householdId,
    tanggal,
    jenisAksi,
    catatan,
    fotoUrl,
    'pending',
    '',
    '',
    createdAt,
  ];
  sheet.appendRow(row);

  return {
    id: id,
    household_id: householdId,
    tanggal: tanggal,
    jenis_aksi: jenisAksi,
    catatan: catatan,
    foto_url: fotoUrl,
    status: 'pending',
    created_at: createdAt,
  };
}

function addDaysYmd(dateStr, deltaDays) {
  const parts = String(dateStr).split('-');
  const ms = Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]) + deltaDays);
  const d = new Date(ms);
  return (
    d.getUTCFullYear() +
    '-' +
    ('0' + (d.getUTCMonth() + 1)).slice(-2) +
    '-' +
    ('0' + d.getUTCDate()).slice(-2)
  );
}

function computeApprovedStreak(householdId, refDate) {
  const approvedDates = {};
  readTable('actions').forEach(function (a) {
    if (String(a.household_id) === householdId && String(a.status) === 'approved') {
      approvedDates[String(a.tanggal)] = true;
    }
  });
  let streak = 0;
  let cursor = refDate;
  while (approvedDates[cursor]) {
    streak += 1;
    cursor = addDaysYmd(cursor, -1);
  }
  return streak;
}

function handleReviewAction(user, payload) {
  if (user.role !== 'kader') {
    throw createApiError(
      'Akses ditolak: hanya Kader RT yang dapat memverifikasi bukti.',
      403
    );
  }

  const actionId = String(payload.action_id || '').trim();
  const decision = String(payload.decision || '').trim();
  const alasanTolak = String(payload.alasan_tolak || '').trim();

  if (!actionId || (decision !== 'approved' && decision !== 'rejected')) {
    throw createApiError(
      'Parameter action_id dan decision (approved/rejected) tidak valid.',
      400
    );
  }
  if (decision === 'rejected' && alasanTolak.length < 3) {
    throw createApiError('Alasan penolakan wajib diisi minimal 3 karakter.', 400);
  }

  const sheet = getSheet('actions');
  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  const idxId = headers.indexOf('id');
  const idxHh = headers.indexOf('household_id');
  const idxTanggal = headers.indexOf('tanggal');
  const idxJenis = headers.indexOf('jenis_aksi');
  const idxStatus = headers.indexOf('status');
  const idxVerifier = headers.indexOf('verifier_id');
  const idxAlasan = headers.indexOf('alasan_tolak');

  let targetRowNum = -1;
  let targetRow = null;
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][idxId]) === actionId) {
      targetRowNum = i + 1;
      targetRow = values[i];
      break;
    }
  }
  if (!targetRow) {
    throw createApiError('Data aksi tidak ditemukan.', 404);
  }

  const householdId = String(targetRow[idxHh]);
  const tanggal = String(normalizeCellValue('tanggal', targetRow[idxTanggal]));
  const currentStatus = String(targetRow[idxStatus]);

  assertKaderOwnsHousehold(user, householdId);

  // T2: Aksi yang sudah direview bersifat final (idempoten)
  if (currentStatus !== 'pending') {
    return {
      id: actionId,
      household_id: householdId,
      tanggal: tanggal,
      jenis_aksi: String(targetRow[idxJenis]),
      status: currentStatus,
      verifier_id: String(targetRow[idxVerifier] || ''),
      alasan_tolak: String(targetRow[idxAlasan] || ''),
    };
  }

  sheet.getRange(targetRowNum, idxStatus + 1).setValue(decision);
  sheet.getRange(targetRowNum, idxVerifier + 1).setValue(user.id);
  sheet
    .getRange(targetRowNum, idxAlasan + 1)
    .setValue(decision === 'rejected' ? alasanTolak : '');

  if (decision === 'approved') {
    const ledgerRows = readTable('points_ledger');
    const existingPoint = ledgerRows.filter(function (p) {
      return String(p.ref_action_id) === actionId;
    })[0];
    if (!existingPoint) {
      const jenisAksi = String(targetRow[idxJenis]);
      const poin = ACTION_POINTS_MAP[jenisAksi] || 10;
      const ledgerSheet = getSheet('points_ledger');
      ledgerSheet.appendRow([
        Utilities.getUuid(),
        householdId,
        tanggal,
        'Aksi pengurangan plastik disetujui',
        poin,
        actionId,
      ]);

      // T5: Kredit bonus seri otomatis saat mencapai milestone 3/7/14 hari
      const streak = computeApprovedStreak(householdId, tanggal);
      for (let m = 0; m < STREAK_MILESTONES.length; m++) {
        if (STREAK_MILESTONES[m].days === streak) {
          const bonusId =
            'bonus-streak-' + householdId + '-' + streak + '-' + tanggal;
          const alreadyHasBonus = ledgerRows.some(function (p) {
            return String(p.id) === bonusId;
          });
          if (!alreadyHasBonus) {
            ledgerSheet.appendRow([
              bonusId,
              householdId,
              tanggal,
              STREAK_MILESTONES[m].label,
              STREAK_MILESTONES[m].bonus,
              '',
            ]);
          }
          break;
        }
      }
    }
  }

  return {
    id: actionId,
    household_id: householdId,
    tanggal: tanggal,
    jenis_aksi: String(targetRow[idxJenis]),
    status: decision,
    verifier_id: user.id,
    alasan_tolak: decision === 'rejected' ? alasanTolak : '',
  };
}

function handleSubmitObservation(user, payload) {
  const id = String(payload.id || '').trim();
  const rt = String(payload.rt || user.rt).trim();
  const jenis = String(payload.jenis || '').trim();
  const dominasi = String(payload.dominasi || '').trim();
  const tanggal = String(payload.tanggal || '').trim();

  if (!id || !rt || !tanggal) {
    throw createApiError('Field id, rt, dan tanggal pengamatan wajib diisi.', 400);
  }
  if (ALLOWED_OBS_TYPES.indexOf(jenis) === -1) {
    throw createApiError('Jenis pengamatan tidak valid: ' + jenis, 400);
  }
  if (ALLOWED_DOMINANCE.indexOf(dominasi) === -1) {
    throw createApiError('Dominasi partikel tidak valid: ' + dominasi, 400);
  }
  if (user.role === 'kader' && rt !== user.rt) {
    throw createApiError(
      'Akses ditolak: Kader hanya dapat mencatat sampel untuk RT sendiri.',
      403
    );
  }

  const existing = readTable('observations').filter(function (o) {
    return String(o.id) === id;
  })[0];
  if (existing) {
    return existing; // Idempoten
  }

  const sheet = getSheet('observations');
  const lat = Number(payload.lat || 0);
  const lng = Number(payload.lng || 0);
  const jumlahPartikel = Math.max(0, Number(payload.jumlah_partikel || 0));
  const pm25 =
    payload.pm25 === undefined || payload.pm25 === ''
      ? ''
      : Number(payload.pm25);
  const lokasiCatatan = String(payload.lokasi_catatan || '').trim();
  const fotoUrl = String(payload.foto_url || '').trim();

  sheet.appendRow([
    id,
    rt,
    jenis,
    lat,
    lng,
    jumlahPartikel,
    dominasi,
    pm25,
    lokasiCatatan,
    fotoUrl,
    'pending',
    tanggal,
  ]);

  return {
    id: id,
    rt: rt,
    jenis: jenis,
    lat: lat,
    lng: lng,
    jumlah_partikel: jumlahPartikel,
    dominasi: dominasi,
    pm25: pm25 === '' ? undefined : pm25,
    lokasi_catatan: lokasiCatatan,
    foto_url: fotoUrl,
    status: 'pending',
    tanggal: tanggal,
  };
}

function handleGrantBadge(user, payload) {
  if (user.role !== 'kader') {
    throw createApiError(
      'Akses ditolak: hanya Kader RT yang dapat memberikan lencana.',
      403
    );
  }
  const id = String(payload.id || '').trim();
  const householdId = String(payload.household_id || '').trim();
  const kodeLencana = String(payload.kode_lencana || '').trim();
  const tanggal = String(payload.tanggal || '').trim();

  if (!id || !householdId || !kodeLencana || !tanggal) {
    throw createApiError(
      'Field id, household_id, kode_lencana, dan tanggal wajib diisi.',
      400
    );
  }

  // T1: Cek tegas apakah target adalah RT sendiri atau KK di RT sendiri
  if (householdId.indexOf('RT ') === 0) {
    if (householdId !== user.rt) {
      throw createApiError(
        'Akses ditolak: Kader hanya dapat memberi lencana untuk RT sendiri.',
        403
      );
    }
  } else {
    assertKaderOwnsHousehold(user, householdId);
  }

  const existing = readTable('badges').filter(function (b) {
    return String(b.id) === id;
  })[0];
  if (existing) return existing;

  const sheet = getSheet('badges');
  sheet.appendRow([id, householdId, kodeLencana, tanggal, user.id]);
  return {
    id: id,
    household_id: householdId,
    kode_lencana: kodeLencana,
    tanggal: tanggal,
    diberikan_oleh: user.id,
  };
}

function handleUploadPhoto(payload) {
  const id = String(payload.id || Utilities.getUuid()).trim();
  const dataUrl = String(payload.dataUrl || '');
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) {
    throw createApiError('Format foto base64 tidak valid.', 400);
  }

  const mimeType = match[1];
  const bytes = Utilities.base64Decode(match[2]);
  if (bytes.length > MAX_PHOTO_BYTES) {
    throw createApiError(
      'Ukuran foto terlalu besar. Pastikan kompresi klien di bawah 200 KB.',
      400
    );
  }

  const props = PropertiesService.getScriptProperties();
  let folderId = props.getProperty('DRIVE_FOLDER_ID');
  let folder;
  if (folderId) {
    folder = DriveApp.getFolderById(folderId);
  } else {
    const folders = DriveApp.getFoldersByName('ZeroMikro_Photos');
    folder = folders.hasNext()
      ? folders.next()
      : DriveApp.createFolder('ZeroMikro_Photos');
    props.setProperty('DRIVE_FOLDER_ID', folder.getId());
  }

  const ext = mimeType === 'image/png' ? 'png' : 'jpg';
  const fileName = 'zm_' + id + '.' + ext;

  // Idempoten: jika file dengan nama sama sudah ada, kembalikan URL thumbnail stabil
  const existingFiles = folder.getFilesByName(fileName);
  if (existingFiles.hasNext()) {
    const existingFile = existingFiles.next();
    return {
      url: 'https://drive.google.com/thumbnail?id=' + existingFile.getId() + '&sz=w800',
    };
  }

  const blob = Utilities.newBlob(bytes, mimeType, fileName);
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  // T6: Memakai endpoint thumbnail yang stabil untuk tag <img>
  return {
    url: 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w800',
  };
}
