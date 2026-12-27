"""Page modules inside the hub file: deflate, then five characters for four bytes (base 85). The 85 characters need no escape in HTML or in a script string.
Used by the build and by the checks; src/unzip.js is the other end. Files of version 1.9 used base64: they are still read."""
import base64, re, zlib
try: import zopfli.zlib as _z                                                  # optional, about 4% smaller: pip install zopfli
except ImportError: _z = None

ABC = ''.join(chr(c) for c in range(33, 126) if chr(c) not in '"$&\'<>\\`'); NUM = {c: i for i, c in enumerate(ABC)}; assert len(ABC) == 85
CALL = re.compile(r'HUB\.un(?:zip|pack)\("([^"]+)"\)')


def b85(b):
    pad = -len(b) % 4; b += bytes(pad); out = []
    for i in range(0, len(b), 4):
        v = int.from_bytes(b[i:i + 4], 'big'); q = ''
        for _ in range(5): v, r = divmod(v, 85); q = ABC[r] + q
        out.append(q)
    return ''.join(out)[:-pad or None]


def un85(s):
    pad = -len(s) % 5; s += ABC[84] * pad; out = bytearray()
    for i in range(0, len(s), 5):
        v = 0
        for c in s[i:i + 5]: v = v * 85 + NUM[c]
        out += v.to_bytes(4, 'big')
    return bytes(out[:-pad or None])


def pack(js):
    b = js.encode(); c = zlib.compressobj(9, zlib.DEFLATED, -15, 9); d = c.compress(b) + c.flush()
    if _z:
        e = _z.compress(b, numiterations=15)[2:-4]; d = min(d, e, key=len)
    assert zlib.decompress(d, -15) == b; return b85(d)


def unpack(s): return zlib.decompress(base64.b64decode(s) if re.fullmatch(r'[A-Za-z0-9+/]+=*', s) else un85(s), -15).decode()
