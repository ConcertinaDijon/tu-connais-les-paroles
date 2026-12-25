"""Jingles originaux de lancement de session (synthèse numpy + scipy) → WAV. Usage : python3 tools/make_jingles.py DOSSIER
   Le jingle E est sons/jingle.mp3 (ffmpeg -i jingle-E.wav -af loudnorm=I=-16:TP=-1.5 -b:a 128k sons/jingle.mp3)."""
import numpy as np, wave, sys, os
SR = 44100
rng = np.random.default_rng(7)

def t_(d): return np.arange(int(d * SR)) / SR
def note(n): return 440 * 2 ** ((n - 69) / 12)   # MIDI → Hz

def lp(x, fc):
    """Passe-bas 1 pôle (fc scalaire ou tableau), deux passes = 12 dB/oct."""
    fc = np.broadcast_to(np.asarray(fc, float), x.shape)
    a = 1 - np.exp(-2 * np.pi * fc / SR)
    for _ in range(2):
        y = np.empty_like(x); s = 0.0
        for i in range(len(x)):
            s += a[i] * (x[i] - s); y[i] = s
        x = y
    return x

def lp_fast(x, fc):
    from scipy.signal import butter, sosfilt
    return sosfilt(butter(2, fc, 'low', fs=SR, output='sos'), x)
def hp(x, fc):
    from scipy.signal import butter, sosfilt
    return sosfilt(butter(2, fc, 'high', fs=SR, output='sos'), x)
def bp(x, lo, hi):
    from scipy.signal import butter, sosfilt
    return sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), x)

def sweep_lp(x, f0, f1):
    """Filtre passe-bas qui s'ouvre (par blocs, rapide)."""
    from scipy.signal import butter, sosfilt, sosfilt_zi
    out = np.zeros_like(x); B = 512; n = len(x)
    zi = None
    for k in range(0, n, B):
        f = f0 * (f1 / f0) ** (k / max(n - 1, 1))
        sos = butter(2, min(f, SR / 2.2), 'low', fs=SR, output='sos')
        if zi is None: zi = sosfilt_zi(sos) * x[0]
        out[k:k + B], zi = sosfilt(sos, x[k:k + B], zi=zi)
    return out

def env(n, a=0.005, d=0.1, s=0.7, r=0.1, hold=None):
    """ADSR sur n échantillons (hold = durée avant relâche)."""
    tt = np.arange(n) / SR; hold = hold if hold is not None else n / SR - r
    e = np.where(tt < a, tt / a, np.where(tt < a + d, 1 - (1 - s) * (tt - a) / d, s))
    rel = np.clip((tt - hold) / r, 0, 1)
    return e * (1 - rel)

def saw(f, d, phase=None):
    tt = t_(d); ph = (f * tt + (rng.random() if phase is None else phase)) % 1
    return 2 * ph - 1

def supersaw(freqs, d, detune=0.18, voices=5):
    """Accord supersaw stéréo."""
    L = np.zeros(int(d * SR)); R = np.zeros_like(L)
    for f in freqs:
        for v in range(voices):
            c = (v - (voices - 1) / 2) / ((voices - 1) / 2)
            ff = f * 2 ** (c * detune / 12)
            s = saw(ff, d)
            pan = 0.5 + 0.45 * c
            L += s * (1 - pan); R += s * pan
    k = 1 / (len(freqs) * voices) * 2.2
    return np.stack([L, R]) * k

def pluck(f, d, bright=6000):
    tt = t_(d)
    s = saw(f, d) * 0.6 + np.sign(np.sin(2 * np.pi * f * tt)) * 0.3
    s = lp_fast(s, bright) * np.exp(-tt * 9)
    return s

def bell(f, d):
    tt = t_(d)
    s = (np.sin(2 * np.pi * f * tt + 1.6 * np.sin(2 * np.pi * f * 3.5 * tt) * np.exp(-tt * 6))
         * np.exp(-tt * 3.5))
    return s * 0.6

def kick(d=0.45, f0=150, f1=45):
    tt = t_(d)
    f = f1 + (f0 - f1) * np.exp(-tt * 28)
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) * np.exp(-tt * 7)
    s[:200] += rng.normal(0, 1, 200) * np.linspace(0.5, 0, 200)
    return np.tanh(s * 1.6)

def snare(d=0.3):
    tt = t_(d)
    n = bp(rng.normal(0, 1, len(tt)), 1500, 9000) * np.exp(-tt * 16)
    tone = np.sin(2 * np.pi * 190 * tt) * np.exp(-tt * 25)
    return n * 0.9 + tone * 0.5

def clap(d=0.3):
    tt = t_(d); n = bp(rng.normal(0, 1, len(tt)), 900, 4000)
    e = np.zeros_like(tt)
    for o in (0, 0.011, 0.022):
        e += np.where(tt >= o, np.exp(-(tt - o) * 60), 0) * (tt >= o)
    e += np.where(tt > 0.03, np.exp(-(tt - 0.03) * 14), 0) * 0.6
    return n * e * 0.8

def crash(d=2.5):
    tt = t_(d); n = hp(rng.normal(0, 1, len(tt)), 5000)
    return n * np.exp(-tt * 3.2) * 0.14

def impact(d=2.0):
    tt = t_(d)
    f = 32 + 60 * np.exp(-tt * 12)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 2.2)
    n = lp_fast(rng.normal(0, 1, len(tt)), 900) * np.exp(-tt * 6) * 0.7
    return np.tanh((s + n) * 1.8)

def riser(d, f0=300, f1=9000):
    n = rng.normal(0, 1, int(d * SR))
    s = sweep_lp(n, f0, f1)
    e = np.linspace(0, 1, len(s)) ** 2.2
    return s * e * 0.6

def tom(f=110, d=0.4):
    tt = t_(d); ff = f * (1 + 0.6 * np.exp(-tt * 20))
    return np.sin(2 * np.pi * np.cumsum(ff) / SR) * np.exp(-tt * 8)

def reverb(st, size=1.6, mix=0.22):
    from scipy.signal import fftconvolve
    n = int(size * SR); tt = np.arange(n) / SR
    out = []
    for ch in range(2):
        ir = rng.normal(0, 1, n) * np.exp(-tt * 4.5 / size)
        ir = lp_fast(ir, 6000); ir[:int(0.012 * SR)] = 0
        ir /= np.sqrt(np.sum(ir ** 2))
        w = fftconvolve(st[ch], ir)[:st.shape[1]]
        out.append(st[ch] + mix * w)
    return np.stack(out)

class Mix:
    def __init__(self, d): self.b = np.zeros((2, int(d * SR)))
    def add(self, s, at, g=1.0, pan=0.0):
        if s.ndim == 1: s = np.stack([s * (1 - pan) ** 0.5 * 1.0, s * (1 + pan) ** 0.5 * 1.0]) / 1.2
        i = int(at * SR); n = min(s.shape[1], self.b.shape[1] - i)
        if n > 0: self.b[:, i:i + n] += s[:, :n] * g
    def out(self, rev=0.22, size=1.6):
        x = reverb(self.b, size, rev)
        x = np.tanh(x / max(1e-9, np.max(np.abs(x))) * 1.3)
        fade = int(0.05 * SR); x[:, -fade:] *= np.linspace(1, 0, fade)
        return x / np.max(np.abs(x)) * 0.95

def chord(root, kind='maj'):
    iv = {'maj': [0, 4, 7, 12], 'min': [0, 3, 7, 12], 'sus': [0, 5, 7, 12], 'add9': [0, 4, 7, 14]}[kind]
    return [note(root + i) for i in iv]

def stab(root, kind, d, f0=900, f1=7000, rel=0.12):
    s = supersaw(chord(root, kind) + [note(root - 12)], d)
    for c in range(2): s[c] = sweep_lp(s[c], f0, f1)
    return s * env(s.shape[1], 0.004, 0.08, 0.75, rel)

# ---------- Jingle A : « Électro pop » (riser + 4 stabs + boom) ----------
def jingle_a():
    bpm = 128; b = 60 / bpm; m = Mix(4.6)
    m.add(riser(1.2), 0, 0.7)
    t0 = 1.2
    seq = [(0, 62, 'maj', 0.75 * b), (0.75 * b, 62, 'maj', 0.5 * b),
           (1.5 * b, 69, 'maj', 0.5 * b), (2.5 * b, 71, 'min', 0.5 * b)]
    for at, r, k, d in seq:
        m.add(stab(r, k, d, 1500, 8000), t0 + at, 0.8)
        m.add(kick(), t0 + at, 0.9)
    m.add(clap(), t0 + 1.0 * b, 0.6); m.add(clap(), t0 + 3.0 * b, 0.6)
    tf = t0 + 3.5 * b
    m.add(stab(67, 'add9', 1.9, 800, 9000, rel=1.2), tf, 1.0)
    m.add(impact(), tf, 0.9); m.add(crash(), tf, 0.8)
    for i, n_ in enumerate([74, 78, 81, 86]):
        m.add(bell(note(n_), 1.2), tf + i * b / 4, 0.25, pan=-0.4 + 0.25 * i)
    return m.out(0.2)

# ---------- Jingle B : « Plateau lumineux » (arpège montant + 4 temps) ----------
def jingle_b():
    bpm = 124; b = 60 / bpm; m = Mix(4.4)
    arp = [60, 64, 67, 72, 62, 65, 69, 74, 64, 67, 71, 76, 65, 69, 72, 77]
    for i, n_ in enumerate(arp):
        at = i * b / 4
        m.add(pluck(note(n_), 0.3, 2500 + 400 * i), at, 0.55, pan=0.5 * np.sin(i))
    for i in range(4):
        m.add(kick(0.35, 130, 50), i * b, 0.7)
        if i % 2: m.add(snare(), i * b, 0.45)
        m.add(hp(rng.normal(0, 1, int(0.05 * SR)), 7000) * np.exp(-t_(0.05) * 70), i * b + b / 2, 0.25)
    m.add(riser(b * 2, 800, 12000), 2 * b, 0.4)
    tf = 4 * b
    m.add(stab(65, 'maj', 0.18), tf - b / 2, 0.6)
    m.add(stab(67, 'maj', 0.18), tf - b / 4, 0.7)
    m.add(stab(72, 'add9', 2.2, 700, 10000, rel=1.4), tf, 1.0)
    m.add(kick(), tf, 1.0); m.add(crash(), tf, 0.9); m.add(impact(1.5), tf, 0.5)
    m.add(bell(note(84), 1.5), tf, 0.3); m.add(bell(note(91), 1.5), tf + 0.08, 0.2)
    return m.out(0.25)

# ---------- Jingle C : « Quiz suspense → éclat » ----------
def jingle_c():
    m = Mix(5.0)
    # pulsation de basse qui accélère + roulement de caisse claire crescendo
    t = 0.0; k = 0; times = []
    while t < 2.6:
        times.append(t); gap = 0.32 * (0.93 ** k) + 0.035; t += gap; k += 1
    for i, at in enumerate(times):
        g = 0.25 + 0.75 * (at / 2.6) ** 1.5
        m.add(snare(0.15), at, 0.5 * g, pan=0.2 * ((i % 2) * 2 - 1))
        if i % 2 == 0:
            bass = lp_fast(saw(note(38 + (i // 8)), 0.18), 400) * np.exp(-t_(0.18) * 10)
            m.add(bass, at, 0.9 * g)
    m.add(riser(2.6, 200, 10000), 0, 0.6)
    tf = 2.7
    m.add(stab(57, 'sus', 0.12), tf - 0.24, 0.6); m.add(stab(57, 'sus', 0.12), tf - 0.12, 0.7)
    m.add(stab(62, 'maj', 2.2, 600, 9000, rel=1.4), tf, 1.0)
    m.add(stab(50, 'maj', 2.2, 300, 3000, rel=1.4), tf, 0.5)
    m.add(impact(), tf, 1.0); m.add(crash(2.3), tf, 0.9); m.add(kick(), tf, 0.8)
    return m.out(0.22, 2.0)

# ---------- Jingle D : « Logo sonore court » (3 notes + accord) ----------
def jingle_d():
    bpm = 120; b = 60 / bpm; m = Mix(3.4)
    mel = [(0, 67), (b / 2, 72), (b, 76)]
    for at, n_ in mel:
        m.add(bell(note(n_ + 12), 1.0), at, 0.5)
        m.add(pluck(note(n_), 0.35, 5000), at, 0.5)
        m.add(snare(0.12), at, 0.2); m.add(kick(0.2, 200, 80), at, 0.3)
    tf = 1.5 * b
    m.add(stab(72, 'add9', 1.9, 1000, 9000, rel=1.2), tf, 0.9)
    m.add(bell(note(91), 1.6), tf, 0.35); m.add(kick(), tf, 0.8); m.add(crash(1.9), tf, 0.6)
    m.add(clap(), tf, 0.5)
    return m.out(0.28)

# ---------- Jingle E : « Fanfare synthé » (ta-ta-taaa + toms) ----------
def brass(freqs, d):
    s = supersaw(freqs, d, detune=0.08, voices=3)
    e = env(s.shape[1], 0.03, 0.15, 0.85, 0.15)
    for c in range(2): s[c] = sweep_lp(s[c] * e, 500, 5000) * e
    return s

def jingle_e():
    bpm = 132; b = 60 / bpm; m = Mix(4.4)
    for i, f in enumerate([180, 150, 120, 100]):
        m.add(tom(f), i * b / 4, 0.6, pan=-0.5 + i / 3)
    t0 = b
    m.add(brass([note(67), note(71), note(74)], b / 3), t0, 0.8)
    m.add(brass([note(67), note(71), note(74)], b / 3), t0 + b / 2, 0.8)
    m.add(brass([note(67), note(71), note(74)], b / 3), t0 + b * 0.75, 0.8)
    m.add(brass([note(72), note(76), note(79), note(84)], 2.0), t0 + b * 1.25, 1.0)
    for at in (t0, t0 + b / 2, t0 + 0.75 * b):
        m.add(kick(0.3), at, 0.6); m.add(snare(0.2), at, 0.35)
    tf = t0 + 1.25 * b
    m.add(kick(), tf, 0.9); m.add(crash(2.2), tf, 0.9); m.add(impact(1.6), tf, 0.6)
    m.add(stab(60, 'maj', 2.0, 300, 2500, rel=1.3), tf, 0.4)
    return m.out(0.25, 1.8)

def write(path, x):
    y = (np.clip(x, -1, 1) * 32767).astype(np.int16).T.copy()
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(y.tobytes())

if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for name, fn in [('A', jingle_a), ('B', jingle_b), ('C', jingle_c), ('D', jingle_d), ('E', jingle_e)]:
        write(os.path.join(out, f'jingle-{name}.wav'), fn()); print('ok', name)
