/**
 * ZeroMikro — Google Apps Script Web App API
 * Spreadsheet: ZeroMikro_DB
 *
 * Tab wajib:
 * households, users, actions, points_ledger, challenges, badges, observations, config, rekap_rt
 *
 * Catatan CORS:
 * Klien mengirim POST dengan Content-Type: text/plain;charset=utf-8 berisi JSON string
 * { action, token, payload } agar tidak memicu preflight OPTIONS.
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

const ACTION_POINTS_MAP = {
  tas_belanja: 10,
  tumbler: 10,
  wadah_makan: 15,
  lainnya: 5,
};

const ALLOWED_ACTION_TYPES = ['tas_belanja', 'tumbler', 'wadah_makan', 'lainnya'];
const ALLOWED_OBS_TYPES = ['air_got', 'air_hujan', 'udara_pm25'];
const ALLOWED_DOMINANCE = ['serat', 'fragmen', 'film'];
const MAX_PHOTO_BYTES = 500 * 1024; // 500 KB batas aman server (target klien < 200 KB)

/**
 * Jalankan fungsi ini SEKALI dari editor Apps Script untuk membuat semua tab, header,
 * konfigurasi awal, dan rumus otomatis di tab rekap_rt.
 */
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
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
  });

  // Isi default config jika kosong
  const configSheet = ss.getSheetByName('config');
  if (configSheet.getLastRow() <= 1) {
    configSheet.appendRow(['target_rt_persen', '70']);
  }

  // Isi rumus otomatis pada tab rekap_rt untuk RT 01 - RT 05 jika kosong
  const rekapSheet = ss.getSheetByName('rekap_rt');
  if (rekapSheet.getLastRow() <= 1) {
    const rts = ['RT 01', 'RT 02', 'RT 03', 'RT 04', 'RT 05'];
    rts.forEach(function (rt, idx) {
      const rowNum = idx + 2;
      rekapSheet.getRange(rowNum, 1, 1, 6).setValues([
        [
          rt,
          '=COUNTIF(households!B:B, A' + rowNum + ')',
          '=COUNTIFS(households!B:B, A' + rowNum + ', households!F:F, TRUE)',
          '=IF(B' + rowNum + '>0, ROUND((C' + rowNum + '/B' + rowNum + ')*100, 0), 0)',
          '=SUMPRODUCT((actions!$G$2:$G$5000="approved")*(IFERROR(INDEX(households!$B$2:$B$500, MATCH(actions!$B$2:$B$5000, households!$A$2:$A$500, 0)), "")=A' +
            rowNum +
            '))',
          '=SUMPRODUCT((points_ledger!$E$2:$E$5000)*(IFERROR(INDEX(households!$B$2:$B$500, MATCH(points_ledger!$B$2:$B$5000, households!$A$2:$A$500, 0)), "")=A' +
            rowNum +
            '))',
        ],
      ]);
    });
  }
}

/**
 * Helper untuk menghitung SHA-256 hex dari token mentah.
 * Gunakan fungsi ini di Apps Script editor saat menambahkan user baru ke tab `users`.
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

function jsonResponse(ok, data, error) {
  const payload = { ok: ok, data: data === undefined ? null : data };
  if (error) payload.error = String(error);
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function getSheet(name) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sheet) {
    throw new Error('Tab "' + name + '" belum ada. Jalankan setup() terlebih dahulu.');
  }
  return sheet;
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
      obj[headers[j]] = values[i][j];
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
  lock.waitLock(15000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const action = String(params.action || '');
    const token = String(params.token || '');

    const user = authenticate(token);
    if (!user) {
      return jsonResponse(false, null, 'Token tidak valid atau belum masuk.');
    }

    switch (action) {
      case 'whoami':
      case 'login':
        return jsonResponse(true, user);

      case 'listHouseholds':
        return jsonResponse(true, handleListHouseholds(user, params));

      case 'listActions':
        return jsonResponse(true, handleListActions(user, params));

      case 'listPointsLedger':
        return jsonResponse(true, handleListPointsLedger(user, params));

      case 'listChallenges':
        return jsonResponse(true, readTable('challenges'));

      case 'listBadges':
        return jsonResponse(true, readTable('badges'));

      case 'listObservations':
        return jsonResponse(true, handleListObservations(params));

      case 'listConfig':
        return jsonResponse(true, readTable('config'));

      case 'getRtStats':
        return jsonResponse(true, handleGetRtStats());

      default:
        return jsonResponse(false, null, 'Endpoint GET tidak dikenal: ' + action);
    }
  } catch (err) {
    return jsonResponse(false, null, err.message || String(err));
  }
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
      return jsonResponse(false, null, 'Token tidak valid atau belum masuk.');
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
        'Akses ditolak: peran koordinator hanya memiliki hak baca (read-only).'
      );
    }

    switch (action) {
      case 'submitAction':
        return jsonResponse(true, withWriteLock(function () {
          return handleSubmitAction(user, payload);
        }));

      case 'reviewAction':
        return jsonResponse(true, withWriteLock(function () {
          return handleReviewAction(user, payload);
        }));

      case 'submitObservation':
        return jsonResponse(true, withWriteLock(function () {
          return handleSubmitObservation(user, payload);
        }));

      case 'grantBadge':
        return jsonResponse(true, withWriteLock(function () {
          return handleGrantBadge(user, payload);
        }));

      case 'uploadPhoto':
        return jsonResponse(true, handleUploadPhoto(payload));

      default:
        return jsonResponse(false, null, 'Endpoint POST tidak dikenal: ' + action);
    }
  } catch (err) {
    return jsonResponse(false, null, err.message || String(err));
  }
}

function handleListHouseholds(user, params) {
  const rows = readTable('households');
  if (user.role === 'warga') {
    return rows.filter(function (h) {
      return String(h.rt) === user.rt;
    });
  }
  if (user.role === 'kader') {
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

function handleSubmitAction(user, payload) {
  const id = String(payload.id || '').trim();
  const householdId = String(payload.household_id || '').trim();
  const tanggal = String(payload.tanggal || '').trim();
  const jenisAksi = String(payload.jenis_aksi || '').trim();
  const catatan = String(payload.catatan || '').trim();
  const fotoUrl = String(payload.foto_url || '').trim();

  if (!id || !householdId || !tanggal) {
    throw new Error('Field id, household_id, dan tanggal wajib diisi.');
  }
  if (ALLOWED_ACTION_TYPES.indexOf(jenisAksi) === -1) {
    throw new Error('Jenis aksi tidak valid: ' + jenisAksi);
  }
  if (user.role === 'warga' && householdId !== user.household_id) {
    throw new Error('Akses ditolak: warga hanya boleh mengirim aksi untuk KK sendiri.');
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

function handleReviewAction(user, payload) {
  if (user.role !== 'kader') {
    throw new Error('Akses ditolak: hanya Kader RT yang dapat memverifikasi bukti.');
  }

  const actionId = String(payload.action_id || '').trim();
  const decision = String(payload.decision || '').trim();
  const alasanTolak = String(payload.alasan_tolak || '').trim();

  if (!actionId || (decision !== 'approved' && decision !== 'rejected')) {
    throw new Error('Parameter action_id dan decision (approved/rejected) tidak valid.');
  }
  if (decision === 'rejected' && alasanTolak.length < 3) {
    throw new Error('Alasan penolakan wajib diisi minimal 3 karakter.');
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
    throw new Error('Data aksi tidak ditemukan.');
  }

  // Pastikan household berada pada RT yang sama dengan Kader
  const householdId = String(targetRow[idxHh]);
  const hh = readTable('households').filter(function (h) {
    return String(h.id) === householdId;
  })[0];
  if (!hh || String(hh.rt) !== user.rt) {
    throw new Error('Akses ditolak: Kader hanya boleh memverifikasi warga RT sendiri.');
  }

  sheet.getRange(targetRowNum, idxStatus + 1).setValue(decision);
  sheet.getRange(targetRowNum, idxVerifier + 1).setValue(user.id);
  sheet
    .getRange(targetRowNum, idxAlasan + 1)
    .setValue(decision === 'rejected' ? alasanTolak : '');

  if (decision === 'approved') {
    const existingPoint = readTable('points_ledger').filter(function (p) {
      return String(p.ref_action_id) === actionId;
    })[0];
    if (!existingPoint) {
      const jenisAksi = String(targetRow[idxJenis]);
      const poin = ACTION_POINTS_MAP[jenisAksi] || 10;
      const ledgerSheet = getSheet('points_ledger');
      ledgerSheet.appendRow([
        Utilities.getUuid(),
        householdId,
        String(targetRow[idxTanggal]),
        'Aksi pengurangan plastik disetujui',
        poin,
        actionId,
      ]);
    }
  }

  return {
    id: actionId,
    household_id: householdId,
    tanggal: String(targetRow[idxTanggal]),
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
    throw new Error('Field id, rt, dan tanggal pengamatan wajib diisi.');
  }
  if (ALLOWED_OBS_TYPES.indexOf(jenis) === -1) {
    throw new Error('Jenis pengamatan tidak valid: ' + jenis);
  }
  if (ALLOWED_DOMINANCE.indexOf(dominasi) === -1) {
    throw new Error('Dominasi partikel tidak valid: ' + dominasi);
  }
  if (user.role === 'kader' && rt !== user.rt) {
    throw new Error('Akses ditolak: Kader hanya dapat mencatat sampel untuk RT sendiri.');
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
  const pm25 = payload.pm25 === undefined || payload.pm25 === '' ? '' : Number(payload.pm25);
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
    throw new Error('Akses ditolak: hanya Kader RT yang dapat memberikan lencana.');
  }
  const id = String(payload.id || '').trim();
  const householdId = String(payload.household_id || '').trim();
  const kodeLencana = String(payload.kode_lencana || '').trim();
  const tanggal = String(payload.tanggal || '').trim();

  if (!id || !householdId || !kodeLencana || !tanggal) {
    throw new Error('Field id, household_id, kode_lencana, dan tanggal wajib diisi.');
  }
  if (householdId.indexOf('RT ') === 0 && householdId !== user.rt) {
    throw new Error('Akses ditolak: Kader hanya dapat memberi lencana untuk RT sendiri.');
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
    throw new Error('Format foto base64 tidak valid.');
  }

  const mimeType = match[1];
  const bytes = Utilities.base64Decode(match[2]);
  if (bytes.length > MAX_PHOTO_BYTES) {
    throw new Error('Ukuran foto terlalu besar. Pastikan kompresi klien di bawah 200 KB.');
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

  // Idempoten: jika file dengan nama sama sudah ada, kembalikan URL file tersebut
  const existingFiles = folder.getFilesByName(fileName);
  if (existingFiles.hasNext()) {
    const existingFile = existingFiles.next();
    return { url: 'https://drive.google.com/uc?id=' + existingFile.getId() };
  }

  const blob = Utilities.newBlob(bytes, mimeType, fileName);
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return { url: 'https://drive.google.com/uc?id=' + file.getId() };
}
