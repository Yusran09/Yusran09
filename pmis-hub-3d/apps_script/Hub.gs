/**
 * ADH PMIS – Hub.gs: two services of the hub that need the Web App of the project.
 *
 *   Decisions     what the weekly review agrees on, with owner and due date, for everyone who signs in.
 *                 Kept in the tab review_decision of the contract workbook (ADH_PMIS_CONTRACT).
 *   Studio voice  the hub sends the sentences it wants to read, the Web App asks Google's speech service for the sound and sends it back,
 *                 so every phone and computer hears the same natural voice. Optional: it needs a key, the decisions do not.
 *
 * Set-up, once:
 *   1. Files › + › Script › name it "Hub" and paste this file. It has to be the LAST file of the list.
 *   2. For the studio voice only: Project Settings › Script Properties › Add script property  VOICE_KEY = your API key.
 *      The key stays there; the hub never sees it.
 *   3. Choose the function setupHub and press Run. Allow the access Google asks for. The log says what was set up.
 *   4. Deploy › Manage deployments › Edit › Version: New version › Deploy. The address of the Web App stays the same.
 *
 * The key can be one of two kinds; setupHub() finds out which one it is:
 *   - Google Cloud Text-to-Speech (voices "Chirp 3 HD"): steady and fast, needs a project with billing.
 *   - Gemini API (Google AI Studio): no billing needed, but only few sentences a day, and Google may use the text of a free key to
 *     improve its products. Not for confidential project data.
 *
 * Script Properties of this file: VOICE_KEY (yours), VOICE_DAILY_CHARS (limit of new characters a day, default 30000),
 * REVIEW_ROLES (roles that may record decisions, separated by commas; default below).
 * The others (VOICE_ENGINE, VOICE_MODEL, VOICE_NAMES, VOICE_FOLDER, VOICE_USED) are written by the script.
 */
var HUB_GS_VERSION = '1.0';
var VOICE_TTS = 'https://texttospeech.googleapis.com/v1/', VOICE_GEN = 'https://generativelanguage.googleapis.com/v1beta/';
var VOICE_LANG = {id: 'id-ID', en: 'en-US'};
var VOICE_LIST = [['Despina', 'F'], ['Sulafat', 'F'], ['Algieba', 'M'], ['Achird', 'M']];          // smooth, warm, smooth, friendly
var VOICE_STYLE = 'Say in a calm, warm and relaxed tone, like a colleague who explains the status in a meeting:\n';
var VOICE_MAX = 1500, VOICE_PER_MIN = 60, VOICE_PART = 90000;
var REVIEW_TAB = 'review_decision', REVIEW_BOOK = 'CONTRACT';
var REVIEW_COLS = ['decision_id', 'contract_id', 'review_date', 'data_date', 'place_ref', 'place_name', 'decision', 'owner', 'due_date', 'status', 'closed_date', 'source', 'updated_by', 'updated_at'];
var REVIEW_WRITERS = 'CO_PMT,ENGINEER,CONTRACT_MGR,ENG_REP,PKG_MGR,CAM,DISC_LEAD,ADMIN';

/** four more actions of the Web App; everything else goes to the router of the project, untouched */
(function hubRegister_() {
  var g = globalThis, next = g.doPost, more = {'voice.status': function () { return voiceState_(); }, 'voice.say': function (p, u) { return voiceSay_(p, u); }, 'review.list': function (p, u) { return reviewList_(p, u); }, 'review.save': function (p, u) { return reviewSave_(p, u); }};
  if (typeof next !== 'function' || next.hub) return;                           // must be the last file of the project
  g.doPost = function (e) {
    var p = null, u = null, out;
    try { p = JSON.parse(e.postData.contents); } catch (x) { return next(e); }
    if (!p || !Object.prototype.hasOwnProperty.call(more, p.action)) return next(e);
    try { u = authUser_(p); } catch (x) { return next(e); }                      // not signed in: the router answers with its own message
    try { out = {ok: true, data: more[p.action](p, u)}; }
    catch (x) { out = {ok: false, error: {code: x.hub || (/^voice/.test(p.action) ? 'VOICE_FAILED' : 'REVIEW_FAILED'), message: String((x && x.message) || x)}}; }
    return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
  };
  g.doPost.hub = true;
})();

/** run once after this file was added, and again after a new key: the tab for the decisions, and the studio voice when there is a key */
function setupHub() {
  if (!doPost.hub) return hubLog_({ok: false, error: 'Hub.gs is not the last file of the project. Move it to the bottom of the file list, save and run setupHub() again.'});
  var out = {ok: true}, had = !!reviewSheet_(false), sh = reviewSheet_(true); out.decisions = 'Tab "' + REVIEW_TAB + '" in ' + sh.getParent().getName() + (had ? ' is in place' : ' was created') + ', ' + Math.max(0, sh.getLastRow() - 1) + ' rows. Roles that can write: ' + reviewWriters_().join(', ');
  out.voice = hubProp_('VOICE_KEY') ? setupVoice_() : 'No key, so the hub reads with the voices of the device. For the studio voice add VOICE_KEY in Script Properties and run setupHub() again.';
  if (out.voice.error) out.ok = false; out.next = 'Deploy › Manage deployments › Edit › Version: New version › Deploy'; return hubLog_(out);
}
/** what is set up and how much of the voice was used today */
function hubStatus() { var sh = reviewSheet_(false), v = voiceState_(); v.limit_per_day = voiceLimit_(); return hubLog_({version: HUB_GS_VERSION, registered: !!doPost.hub, decisions: sh ? Math.max(0, sh.getLastRow() - 1) + ' rows' : 'not set up, run setupHub()', voice: v}); }

function hubLog_(o) { console.log(JSON.stringify(o, null, 2)); return o; }
function hubErr_(code, text) { var e = new Error(text); e.hub = code; return e; }
function hubProp_(k) { return PropertiesService.getScriptProperties().getProperty(k); }

/* ---------------- decisions of the weekly review ---------------- */
function reviewSheet_(make) {
  var ss = ss_(REVIEW_BOOK), sh = ss.getSheetByName(REVIEW_TAB); if (sh || !make) return sh;
  sh = ss.insertSheet(REVIEW_TAB); sh.getRange(1, 1, sh.getMaxRows(), REVIEW_COLS.length).setNumberFormat('@'); sh.getRange(1, 1, 1, REVIEW_COLS.length).setValues([REVIEW_COLS]).setFontWeight('bold'); sh.setFrozenRows(1); return sh;
}
function reviewWriters_() { return String(hubProp_('REVIEW_ROLES') || REVIEW_WRITERS).toUpperCase().split(/[\s,;]+/).filter(Boolean); }
function reviewCan_(u) { return reviewWriters_().indexOf(String(u.role_code || '').toUpperCase()) >= 0; }
/** the tab as objects, found by the names in its first row, so columns can be moved or added by hand */
function reviewRead_(sh) {
  var V = sh.getDataRange().getValues(), H = V[0].map(String), tz = sh.getParent().getSpreadsheetTimeZone(), miss = REVIEW_COLS.filter(function (c) { return H.indexOf(c) < 0; });
  if (miss.length) throw hubErr_('REVIEW_TAB', 'The tab ' + REVIEW_TAB + ' has no column ' + miss.join(', ') + '.');
  var text = function (v) { return v === null || v === undefined ? '' : Object.prototype.toString.call(v) === '[object Date]' ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : String(v).replace(/^'(?=[=+\-@])/, ''); };
  return {H: H, rows: V.slice(1).map(function (r, i) { var o = {}; H.forEach(function (h, j) { if (h) o[h] = text(r[j]); }); return {i: i + 2, o: o}; }).filter(function (r) { return r.o.decision_id; })};
}
function reviewOut_(o) { var q = {}; REVIEW_COLS.forEach(function (c) { q[c] = o[c] || ''; }); return q; }
/** p = {contract: ALL or one of them}; answer = {on, can: this role may write, rows: the open ones and the last 200 closed ones} */
function reviewList_(p, u) {
  var sh = reviewSheet_(false); if (!sh) return {on: false}; var mine = scopeOf_(u), k = String(p.contract || 'ALL');
  var L = reviewRead_(sh).rows.map(function (r) { return r.o; }).filter(function (o) { return mine.indexOf(o.contract_id) >= 0 && (k === 'ALL' || o.contract_id === k) && o.status !== 'CANCELLED'; });
  var shut = L.filter(function (o) { return o.status !== 'OPEN'; }).sort(function (a, b) { return a.closed_date < b.closed_date ? 1 : -1; }).slice(0, 200);
  return {on: true, can: reviewCan_(u), rows: L.filter(function (o) { return o.status === 'OPEN'; }).concat(shut).map(reviewOut_)};
}
/** p = {rows: [{decision_id, and the fields that changed}]}; a new decision brings all of its fields. Answer = the rows as they are stored now */
function reviewSave_(p, u) {
  var sh = reviewSheet_(false); if (!sh) throw hubErr_('REVIEW_OFF', 'The decisions are not set up. Run setupHub() once.');
  if (!reviewCan_(u)) throw hubErr_('REVIEW_ROLE', 'Your role can read the decisions, but not change them.');
  var mine = scopeOf_(u), IN = (p.rows || []).slice(0, 100), day = /^(\d{4}-\d\d-\d\d)?$/, now = new Date(), stamp = Utilities.formatDate(now, sh.getParent().getSpreadsheetTimeZone(), 'yyyy-MM-dd HH:mm:ss'), out = [];
  IN.forEach(function (r) {
    if (!/^RD-\d{8}-[A-Z0-9]{4,8}$/.test(String(r.decision_id || ''))) throw hubErr_('REVIEW_ROW', 'A decision has no valid number.');
    if ('decision' in r && (!String(r.decision).trim() || String(r.decision).length > 500)) throw hubErr_('REVIEW_ROW', 'A decision needs a text of up to 500 characters.');
    if ('status' in r && ['OPEN', 'DONE', 'CANCELLED'].indexOf(r.status) < 0) throw hubErr_('REVIEW_ROW', 'Unknown status of a decision.');
    ['review_date', 'data_date', 'due_date', 'closed_date'].forEach(function (c) { if (c in r && !day.test(String(r[c] || ''))) throw hubErr_('REVIEW_ROW', 'A date is not written as year-month-day.'); });
    if ('contract_id' in r && mine.indexOf(r.contract_id) < 0) throw hubErr_('REVIEW_ROLE', 'Your access does not cover contract ' + r.contract_id + '.');
  });
  var lock = LockService.getScriptLock(); if (!lock.tryLock(8000)) throw hubErr_('REVIEW_BUSY', 'Someone else is saving. Try again in a moment.');
  try {
    var T = reviewRead_(sh), at = {}, add = []; T.rows.forEach(function (r) { at[r.o.decision_id] = r; });
    var line = function (o) { return [T.H.map(function (h) { var v = String(o[h] === undefined || o[h] === null ? '' : o[h]); return /^[=+\-@]/.test(v) ? "'" + v : v; })]; };
    IN.forEach(function (r) {
      var id = r.decision_id, had = at[id], o = had ? had.o : {status: 'OPEN'}, was = {};
      if (had && mine.indexOf(o.contract_id) < 0) throw hubErr_('REVIEW_ROLE', 'Your access does not cover this decision.');
      if (!had && (!r.decision || !r.contract_id)) throw hubErr_('REVIEW_ROW', 'A new decision needs a text and a contract.');
      REVIEW_COLS.forEach(function (c) { if (c in r && c !== 'updated_by' && c !== 'updated_at') { var v = String(r[c] === null || r[c] === undefined ? '' : r[c]).slice(0, 500).trim(); if (had && v !== o[c]) was[c] = [o[c], v]; o[c] = v; } });
      o.updated_by = u.username; o.updated_at = stamp;
      if (had) { if (had.i) sh.getRange(had.i, 1, 1, T.H.length).setValues(line(o)); } else { at[id] = {i: 0, o: o}; add.push(o); }
      out.push(o); try { auditNow_(u.username, had ? 'UPDATE' : 'CREATE', REVIEW_TAB, id, had ? Object.keys(was).join(', ') : '*', null, had ? JSON.stringify(was) : o.decision, 'weekly review'); } catch (x) { /* a project without an audit log */ }
    });
    if (add.length) { var n = sh.getLastRow() + 1, room = n + add.length - 1 - sh.getMaxRows(); if (room > 0) sh.insertRowsAfter(sh.getMaxRows(), room); sh.getRange(n, 1, add.length, T.H.length).setNumberFormat('@').setValues(add.map(function (o) { return line(o)[0]; })); }
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return {rows: out.map(reviewOut_)};
}

/* ---------------- studio voice ---------------- */
function setupVoice_() {
  var P = PropertiesService.getScriptProperties(), key = String(P.getProperty('VOICE_KEY') || '').trim(), log = [];
  var found = voiceFindCloud_(key, log) || voiceFindGemini_(key, log);
  if (!found) { ['VOICE_ENGINE', 'VOICE_MODEL', 'VOICE_NAMES'].forEach(function (k) { P.deleteProperty(k); }); return {error: 'The key was not accepted for speech.', tried: log}; }
  P.setProperty('VOICE_KEY', key); P.setProperty('VOICE_ENGINE', found.engine); P.setProperty('VOICE_MODEL', found.model); P.setProperty('VOICE_NAMES', JSON.stringify(found.names));
  try {                                                                          // sounds that were made once are kept, so the next listener does not wait
    var id = P.getProperty('VOICE_FOLDER'), root = P.getProperty('DRIVE_ROOT_FOLDER_ID') || (typeof cfg_ === 'function' ? cfg_('DRIVE_ROOT_FOLDER_ID', '') : ''), dir = null;
    if (id) { try { dir = DriveApp.getFolderById(id); if (dir.isTrashed()) dir = null; } catch (x) { dir = null; } }
    if (!dir) { dir = (root ? DriveApp.getFolderById(root) : DriveApp.getRootFolder()).createFolder('PMIS Voice'); P.setProperty('VOICE_FOLDER', dir.getId()); }
    log.push('Sounds are kept in the Drive folder "' + dir.getName() + '". It can be emptied at any time.');
  } catch (x) { log.push('Drive is not used: ' + x.message); }
  return {engine: found.engine === 'cloud' ? 'Google Cloud Text-to-Speech, Chirp 3 HD' : 'Gemini API, ' + found.model, voices: found.names.map(function (v) { return v[0]; }).join(', '), limit_per_day: voiceLimit_(), log: log};
}
function voiceLimit_() { var v = Number(hubProp_('VOICE_DAILY_CHARS')); return v > 0 ? v : 30000; }
function voiceToday_() { return Utilities.formatDate(new Date(), 'Etc/UTC', 'yyyy-MM-dd'); }
function voiceUsed_() { var a = String(hubProp_('VOICE_USED') || '').split('|'); return a[0] === voiceToday_() ? Number(a[1]) || 0 : 0; }
function voiceNames_() { try { return JSON.parse(hubProp_('VOICE_NAMES') || '[]'); } catch (x) { return []; } }
function voiceState_() {
  var on = !!(hubProp_('VOICE_KEY') && hubProp_('VOICE_ENGINE'));
  return {on: on, engine: on ? hubProp_('VOICE_ENGINE') : '', voices: on ? voiceNames_() : [], left: Math.max(0, voiceLimit_() - voiceUsed_())};
}

/** p = {text, lang id | en, voice, pace}; answer = {audio base64, mime, kept: it was made before} */
function voiceSay_(p, u) {
  var st = voiceState_(); if (!st.on) throw hubErr_('VOICE_OFF', 'The studio voice is not set up.');
  var text = String(p.text || '').replace(/[<>\[\]{}]/g, ' ').replace(/\s+/g, ' ').trim(), lang = VOICE_LANG[p.lang] ? p.lang : 'id';
  if (!text) throw hubErr_('VOICE_TEXT', 'There is no text to read.');
  if (text.length > VOICE_MAX) throw hubErr_('VOICE_TEXT', 'The text is longer than ' + VOICE_MAX + ' characters.');
  var names = st.voices.map(function (v) { return v[0]; }), name = names.indexOf(p.voice) >= 0 ? p.voice : names[0];
  var pace = Math.round(Math.max(0.8, Math.min(1.25, Number(p.pace) || 1)) * 100) / 100, model = hubProp_('VOICE_MODEL') || '';
  var id = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, [st.engine, model, name, lang, pace, text].join('|'), Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('').slice(0, 40);
  var old = voiceKept_(id); if (old) { old.kept = true; return old; }
  voiceCount_(u, text.length);
  var a = st.engine === 'cloud' ? voiceCloud_(hubProp_('VOICE_KEY'), text, lang, name, pace) : voiceGemini_(hubProp_('VOICE_KEY'), model, text, lang, name, pace);
  voiceKeep_(id, a); return a;
}

/** limits: calls a minute for one user, new characters a day for the project */
function voiceCount_(u, n) {
  var c = CacheService.getScriptCache(), k = 'voice:min:' + (u && u.username) + ':' + Math.floor(Date.now() / 60000), m = Number(c.get(k)) || 0;
  if (m >= VOICE_PER_MIN) throw hubErr_('VOICE_LIMIT', 'Too many requests for the studio voice in one minute.');
  c.put(k, String(m + 1), 90);
  var lock = LockService.getScriptLock(), got = lock.tryLock(3000);
  try {
    var used = voiceUsed_(); if (used + n > voiceLimit_()) throw hubErr_('VOICE_LIMIT', 'The studio voice has reached its limit for today.');
    PropertiesService.getScriptProperties().setProperty('VOICE_USED', voiceToday_() + '|' + (used + n));
  } finally { if (got) lock.releaseLock(); }
}

/** a sound that was made before: six hours in the cache of the script, longer in the Drive folder */
function voiceKept_(id) {
  var c = CacheService.getScriptCache(), h = c.get('voice:' + id);
  if (h) { var a = h.split('|'), n = Number(a[0]), keys = []; for (var i = 0; i < n; i++) keys.push('voice:' + id + ':' + i); var m = c.getAll(keys), s = keys.map(function (k) { return m[k] || ''; }); if (s.every(Boolean)) return {audio: s.join(''), mime: a[1]}; }
  var dir = hubProp_('VOICE_FOLDER'); if (!dir) return null;
  try { var f = DriveApp.getFolderById(dir).getFilesByName('voice-' + id); if (!f.hasNext()) return null; var b = f.next().getBlob(), t = b.getContentType(), o = {audio: Utilities.base64Encode(b.getBytes()), mime: /^audio\/(mpeg|wav)$/.test(t) ? t : 'audio/L16;rate=24000'}; voiceCache_(id, o); return o; }
  catch (x) { return null; }
}
function voiceCache_(id, a) {
  var n = Math.ceil(a.audio.length / VOICE_PART); if (n > 40) return; var m = {};
  for (var i = 0; i < n; i++) m['voice:' + id + ':' + i] = a.audio.substr(i * VOICE_PART, VOICE_PART);
  try { var c = CacheService.getScriptCache(); c.putAll(m, 21600); c.put('voice:' + id, n + '|' + a.mime, 21000); } catch (x) { /* only a shortcut */ }
}
function voiceKeep_(id, a) {
  voiceCache_(id, a); var dir = hubProp_('VOICE_FOLDER'), raw = a.mime === 'audio/L16;rate=24000'; if (!dir || !(raw || /^audio\/(mpeg|wav)$/.test(a.mime))) return;
  try { DriveApp.getFolderById(dir).createFile(Utilities.newBlob(Utilities.base64Decode(a.audio), raw ? 'application/octet-stream' : a.mime, 'voice-' + id)); } catch (x) { /* the sound is sent all the same */ }
}

/** one request to Google; the key travels in the header, so it never stands in an address or a message */
function voiceFetch_(key, url, body) {
  var o = {method: body ? 'post' : 'get', headers: {'X-Goog-Api-Key': key}, muteHttpExceptions: true}; if (body) { o.contentType = 'application/json'; o.payload = JSON.stringify(body); }
  var r = UrlFetchApp.fetch(url, o), code = r.getResponseCode(), j = {};
  try { j = JSON.parse(r.getContentText()); } catch (x) { j = {}; }
  return {ok: code === 200, code: code, json: j, text: code === 200 ? '' : 'Google answered ' + code + ': ' + String((j.error && j.error.message) || 'no reason given').replace(/https?:\/\/\S+/g, '').slice(0, 240)};
}
function voiceFail_(r) { return hubErr_(r.code === 429 ? 'VOICE_BUSY' : 'VOICE_FAILED', r.text); }

/* ---------------- Google Cloud Text-to-Speech, voices "Chirp 3 HD" ---------------- */
function voiceFindCloud_(key, log) {
  var r = voiceFetch_(key, VOICE_TTS + 'voices?languageCode=' + VOICE_LANG.id); if (!r.ok) { log.push('Cloud Text-to-Speech: ' + r.text); return null; }
  var have = {}; (r.json.voices || []).forEach(function (v) { var m = /Chirp3-HD-(\w+)$/.exec(v.name || ''); if (m) have[m[1]] = v.ssmlGender === 'MALE' ? 'M' : 'F'; });
  var names = VOICE_LIST.filter(function (v) { return have[v[0]]; }); if (!names.length) names = Object.keys(have).slice(0, 4).map(function (n) { return [n, have[n]]; });
  if (!names.length) { log.push('Cloud Text-to-Speech has no Chirp 3 HD voice for Indonesian.'); return null; }
  try { voiceCloud_(key, 'Halo.', 'id', names[0][0], 1); } catch (x) { log.push('Cloud Text-to-Speech: ' + x.message); return null; }
  return {engine: 'cloud', model: 'Chirp3-HD', names: names};
}
function voiceCloud_(key, text, lang, name, pace) {
  var ask = function (p) { var a = {audioEncoding: 'MP3'}; if (p !== 1) a.speakingRate = p; return voiceFetch_(key, VOICE_TTS + 'text:synthesize', {input: {text: text}, voice: {languageCode: VOICE_LANG[lang], name: VOICE_LANG[lang] + '-Chirp3-HD-' + name}, audioConfig: a}); };
  var r = ask(pace); if (r.code === 400 && pace !== 1) r = ask(1);                // a voice without a setting for the pace
  if (!r.ok) throw voiceFail_(r);
  if (!r.json.audioContent) throw hubErr_('VOICE_FAILED', 'Google sent no sound.');
  return {audio: r.json.audioContent, mime: 'audio/mpeg'};
}

/* ---------------- Gemini API: the newest speech model the key can use ---------------- */
function voiceFindGemini_(key, log) {
  var r = voiceFetch_(key, VOICE_GEN + 'models?pageSize=1000'); if (!r.ok) { log.push('Gemini API: ' + r.text); return null; }
  var ver = function (n) { var m = /(\d+(?:\.\d+)?)/.exec(n); return m ? Number(m[1]) : 0; };
  var L = (r.json.models || []).filter(function (m) { return /tts/i.test(m.name) && (m.supportedGenerationMethods || []).indexOf('generateContent') >= 0; }).map(function (m) { return m.name.replace(/^models\//, ''); })
    .sort(function (a, b) { return ver(b) - ver(a) || /flash/.test(b) - /flash/.test(a) || a.length - b.length; });
  if (!L.length) { log.push('The Gemini API offers no speech model for this key.'); return null; }
  for (var i = 0; i < Math.min(3, L.length); i++) {
    try { voiceGemini_(key, L[i], 'Halo, ini suara untuk proyek kita.', 'id', VOICE_LIST[0][0], 1); return {engine: 'gemini', model: L[i], names: VOICE_LIST}; } catch (x) { log.push('Gemini API, ' + L[i] + ': ' + x.message); }
  }
  return null;
}
function voiceGemini_(key, model, text, lang, name, pace) {
  var style = pace < 0.97 ? VOICE_STYLE.replace('relaxed tone', 'relaxed tone, without hurry') : pace > 1.05 ? VOICE_STYLE.replace('calm, warm and relaxed', 'clear, brisk') : VOICE_STYLE;
  var r = voiceFetch_(key, VOICE_GEN + 'models/' + model + ':generateContent', {contents: [{parts: [{text: style + text}]}], generationConfig: {responseModalities: ['AUDIO'], speechConfig: {voiceConfig: {prebuiltVoiceConfig: {voiceName: name}}}}});
  if (!r.ok) throw voiceFail_(r);
  var c = (r.json.candidates || [])[0], q = ((c && c.content && c.content.parts) || []).filter(function (x) { return x.inlineData && x.inlineData.data; })[0];
  if (!q) throw hubErr_('VOICE_FAILED', 'Google sent no sound.');
  var mime = q.inlineData.mimeType || '', rate = (/rate=(\d+)/.exec(mime) || [])[1] || 24000;
  return {audio: q.inlineData.data, mime: /mpeg|mp3/i.test(mime) ? 'audio/mpeg' : /wav/i.test(mime) ? 'audio/wav' : 'audio/L16;rate=' + rate};
}
