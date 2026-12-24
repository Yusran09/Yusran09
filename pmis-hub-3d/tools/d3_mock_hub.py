"""The services of apps_script/Hub.gs for the test Web App: studio voice (voice.status, voice.say) and shared decisions (review.list, review.save). Both are off until a test switches them on with voice.test and review.test.
Speech comes from espeak-ng where it is installed (else bursts of sound with the same lengths); the pauses between sentences are known, so the hub's captions can be checked.
voice.test {on, mime: mp3 | wav | raw, delay: s, fail: code or ''} counts for the session that sends it, so tests can run side by side; answers carry `truth`, the second at which every sentence begins."""
import base64, io, random, re, shutil, struct, subprocess, time, wave

SAY, FF = shutil.which('espeak-ng'), shutil.which('ffmpeg'); RATE = 22050
ALL, KEPT = {}, {}
NAMES = [['Despina', 'F'], ['Sulafat', 'F'], ['Algieba', 'M'], ['Achird', 'M']]


def one(t, lang, male, pace):
    if SAY:
        b = subprocess.run([SAY, '-v', ('id' if lang == 'id' else 'en-us') + ('+m3' if male else '+f3'), '-s', str(round(150 * pace)), '--stdout', t], capture_output=True, timeout=20).stdout; w = wave.open(io.BytesIO(b)); assert w.getframerate() == RATE
        d = w.readframes(10 ** 8); d = d[:len(d) // 2 * 2]; a = struct.unpack('<%dh' % (len(d) // 2), d); i = next((k for k, v in enumerate(a) if abs(v) > 250), 0); j = next((k for k in range(len(a) - 1, 0, -1) if abs(a[k]) > 250), len(a) - 1); return a[i:j + 1]
    R = random.Random(t); n = int(len(t) / 15 / pace * RATE); return [int(R.uniform(-6000, 6000) * (0.4 if (k // 1800) % 5 == 4 else 1)) for k in range(n)]


def sound(t, lang, voice, pace, mime):
    R = random.Random(t); L = [x for x in re.split(r'(?<=[.?!])\s+', t) if x]; out, truth = [0] * int(RATE * .18), []
    for i, x in enumerate(L):
        if i: out += [R.randint(-12, 12) for _ in range(int(RATE * R.uniform(.34, .6)))]
        truth.append(round(len(out) / RATE, 3)); out += one(x, lang, dict(NAMES).get(voice) == 'M', pace)
    raw = struct.pack('<%dh' % len(out), *[max(-32767, min(32767, v)) for v in out]) + bytes(int(RATE * .3) * 2)
    if mime == 'raw': return raw, 'audio/L16;rate=%d' % RATE, truth
    f = io.BytesIO(); w = wave.open(f, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE); w.writeframes(raw); w.close()
    if mime == 'mp3' and FF: return subprocess.run([FF, '-loglevel', 'error', '-f', 'wav', '-i', 'pipe:0', '-b:a', '48k', '-f', 'mp3', 'pipe:1'], input=f.getvalue(), capture_output=True, timeout=20).stdout, 'audio/mpeg', truth
    return f.getvalue(), 'audio/wav', truth


TAB, WRITERS = {}, 'CO_PMT ENGINEER CONTRACT_MGR ENG_REP PKG_MGR CAM DISC_LEAD ADMIN'.split()


def review(req, m, a):
    """review.test {on, fail, room, rows} belongs to the session that sends it; sessions with the same room share one list"""
    S = ALL.setdefault(('review', req.get('token')), {'on': False, 'fail': '', 'room': req.get('token'), 'calls': []})
    if a == 'review.test':
        S.update({k: v for k, v in req.items() if k in ('on', 'fail', 'room')})
        if 'rows' in req: TAB[S['room']] = {r['decision_id']: r for r in req['rows']}
        c = S['calls']; S['calls'] = [] if req.get('clear') else c; return dict(S, calls=c, rows=list(TAB.get(S['room'], {}).values()))
    if not S['on']: raise m.ApiError('UNKNOWN_ACTION', 'Unknown action ' + a)
    u = m.user_of(req); mine = ['K0', 'K1', 'K2', 'K3', 'K4', 'K5'] if u['contract_scope'] == 'ALL' else u['contract_scope'].split(';'); T = TAB.setdefault(S['room'], {}); S['calls'].append({k: v for k, v in req.items() if k != 'token'})
    if a == 'review.list': return {'on': True, 'can': u['role_code'] in WRITERS, 'rows': [r for r in T.values() if r['contract_id'] in mine and r['status'] != 'CANCELLED' and req.get('contract', 'ALL') in ('ALL', r['contract_id'])]}
    if S['fail']: raise m.ApiError(S['fail'], 'As the test asked.')
    if u['role_code'] not in WRITERS: raise m.ApiError('REVIEW_ROLE', 'Your role can read the decisions, but not change them.')
    out = []
    for r in req['rows']: o = T.setdefault(r['decision_id'], {}); o.update(r); o['updated_by'] = u['username']; o['updated_at'] = time.strftime('%Y-%m-%d %H:%M:%S'); out.append(o)
    return {'rows': out}


def handle(req, m):
    a = req['action']
    if a.startswith('review.'): return review(req, m, a)
    S = ALL.setdefault(req.get('token'), {'on': False, 'mime': 'mp3', 'delay': 0, 'fail': '', 'calls': []})
    if a == 'voice.test': S.update({k: v for k, v in req.items() if k in S}); c = S['calls']; S['calls'] = [] if req.get('clear') else c; return dict(S, calls=c)
    if a not in ('voice.status', 'voice.say'): return None
    m.user_of(req)
    if a == 'voice.status': return {'on': S['on'], 'engine': 'cloud' if S['on'] else '', 'voices': NAMES if S['on'] else [], 'left': 30000}
    S['calls'].append({k: req.get(k) for k in ('text', 'lang', 'voice', 'pace')})
    if not S['on']: raise m.ApiError('VOICE_OFF', 'The studio voice is not set up.')
    if S['fail']: raise m.ApiError(S['fail'], 'As the test asked.')
    k = (req['text'], req.get('lang'), req.get('voice'), req.get('pace'), S['mime']); time.sleep(S['delay']); kept = k in KEPT
    if not kept: KEPT[k] = sound(req['text'], req.get('lang'), req.get('voice'), float(req.get('pace') or 1), S['mime'])
    b, mime, truth = KEPT[k]; return {'audio': base64.b64encode(b).decode(), 'mime': mime, 'kept': kept, 'truth': truth}
