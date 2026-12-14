#!/usr/bin/env python3
# nekoNine prototype: the room's sounds (proto/room1/se/*.mp3), rendered from Lumina SFX v1.5.0
# recipes (https://github.com/LuminaBench/lumina-sfx; its sound licence allows shipping rendered
# sounds inside a game, no credit needed; the files may not be handed on as a sound pack).
#
#   python3 proto/room1/tools/make_sounds.py /path/to/lumina-sfx
#
# Needs Node 22.12+ (for Lumina SFX), ffmpeg with libmp3lame, and numpy. Each sound is one recipe
# or a few recipes layered (a "design"), then cut, faded and set to the same peak here, so the
# room's code alone decides how loud each one is. Loops are written with half a second of the loop
# before and after it, so the joins stay seamless whatever an MP3 decoder adds at the start
# (sound.js plays them from PRE to PRE+length). The recording credits go to se/CREDITS.txt.
import json, os, subprocess, sys, tempfile, wave
import numpy as np

SR = 44100
PRE = 0.5            # seconds of the loop's end written before it (and of its start after it)
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), 'se')

# ---------------------------------------------------------------- the sounds
# name: what to render, and what to do with it afterwards
#   recipe/params/macros: one Lumina SFX recipe;  design: several layered (Lumina's design JSON)
#   bank: a footstep take from Lumina's recorded footsteps (surface, take file)
#   rate: faster and higher (a cat's paw is lighter than a person's foot); cut: keep this many
#   seconds (the last `fade` of them fading out); fadein; loop: a seamless loop
SOUNDS = {
  # Nine's paws: quiet sneaking steps on the wood floor and the entrance's stone, made quicker and
  # higher; and on a calendar page, the paper's own small crackle
  'paw-wood-1': dict(bank=('hardwood', 'left-0.wav'), rate=1.35, cut=0.15, fade=0.07),
  'paw-wood-2': dict(bank=('hardwood', 'right-1.wav'), rate=1.42, cut=0.15, fade=0.07),
  'paw-wood-3': dict(bank=('hardwood', 'left-6.wav'), rate=1.3, cut=0.15, fade=0.07),
  'paw-wood-4': dict(bank=('hardwood', 'right-5.wav'), rate=1.38, cut=0.15, fade=0.07),
  'paw-stone-1': dict(bank=('concrete', 'left-6.wav'), rate=1.35, cut=0.12, fade=0.06),
  'paw-stone-2': dict(bank=('concrete', 'right-5.wav'), rate=1.42, cut=0.12, fade=0.06),
  'paw-stone-3': dict(bank=('concrete', 'right-1.wav'), rate=1.3, cut=0.12, fade=0.06),
  'paw-paper-1': dict(recipe='field-journal-page-corner-turn', params={'pressure': 0.12}, macros={'speed': 1.25}),
  'paw-paper-2': dict(recipe='field-journal-page-corner-turn', params={'pressure': 0.22}, macros={'speed': 1.4}),
  # landing after a jump: a soft thump on wood or stone, a slap of paper on a page
  'land-wood': dict(recipe='stride-hardwood', params={'gait': 0.5, 'boot': 0, 'weight': 0.6, 'scuff': 0}, macros={'pitchShift': 3, 'size': 0.45}, cut=0.24, fade=0.1),
  'land-stone': dict(recipe='stride-concrete', params={'gait': 0.5, 'boot': 0, 'weight': 0.6, 'scuff': 0}, macros={'pitchShift': 3, 'size': 0.45}, cut=0.2, fade=0.09),
  'land-paper': dict(recipe='field-journal-page-corner-turn', params={'pressure': 0.85}, macros={'size': 0.6}),
  # back on the cushion after a miss: a breath of air that settles as she appears
  'respawn': dict(recipe='clean-title-reveal-with-soft-hit', params={'intensity': 0.45}, cut=1.3, fade=0.3),
  # a calendar page: shivering just before it goes (it grows toward the turn), then the big page
  # sweeping over on its rings and landing flat on the other side
  'page-shiver': dict(recipe='seed-packet-rustle', params={'distance': 0.1}, macros={'fit-seconds': 0.42}, fadein=0.22),
  'page-turn': dict(design={
      'layers': [
        {'id': 'tracing-paper-page-wipe', 'params': {'detail': 0.6}, 'gain': 0.45, 'macros': {'speed': 0.8}},
        {'id': 'book-page-turn', 'params': {'pace': 0.3}, 'gain': 1, 'offsetSec': 0.03},
        {'id': 'field-journal-page-corner-turn', 'params': {'pressure': 0.55}, 'gain': 0.5, 'offsetSec': 0.46}],
      'macros': {'space': 'small_room', 'wetness': 0.2, 'size': 0.65}}),
  # your work binders standing up out of the floor: a quick rush of air, the hard cover's slap as it
  # stops upright, the rings' snap
  'binder-up': dict(design={
      'layers': [
        {'id': 'linen-match-cut', 'params': {'detail': 0.5}, 'gain': 0.55},
        {'id': 'book-cover-shut', 'params': {'pace': 0.7}, 'gain': 1, 'offsetSec': 0.05, 'macros': {'size': 0.72}},
        {'id': 'binder-ring-mechanism-spring-snap-shut', 'params': {'intensity': 0.45}, 'gain': 0.3, 'offsetSec': 0.08, 'durationSec': 0.3}],
      'macros': {'space': 'small_room', 'wetness': 0.18}}, cut=0.6, fade=0.2),
  # the umbrellas in the entrance springing open: the strap's snap and the cloth cracking open
  'umbrella-pop': dict(design={
      'layers': [
        {'id': 'parachute-pull-handle-snap', 'params': {'intensity': 0.6}, 'gain': 0.55, 'durationSec': 0.2},
        {'id': 'parachute-canopy-opening-crack', 'params': {'intensity': 0.5}, 'gain': 1, 'offsetSec': 0.03, 'durationSec': 0.6}],
      'macros': {'space': 'small_room', 'wetness': 0.15}}, cut=0.75, fade=0.25),
  # the robot vacuum: its timer's beep, its motor starting, running (a loop), and its battery
  # running out (two low beeps as the motor dies)
  'vac-wake': dict(recipe='device-connect-beep', params={'edge': 0.4}, cut=0.32, fade=0.05),
  'vac-start': dict(recipe='small-vent-motor-startup', params={'intensity': 0.5}, cut=1.25, fade=0.45),
  'vac-loop': dict(recipe='desk-fan-running-loop', params={'speed': 0.8}, macros={'pitchShift': 4}, loop=True),
  'vac-stop': dict(design={
      'layers': [
        {'id': 'low-battery-double-beep', 'params': {'edge': 0.4}, 'gain': 1},
        {'id': 'robot-motor-stall', 'params': {'strength': 0.4}, 'gain': 0.6, 'offsetSec': 0.02}]}, cut=0.7, fade=0.2),
  # the front door: the latch, then the door swinging out on its hinge
  'door-open': dict(design={
      'layers': [
        {'id': 'door-handle-unlatch', 'params': {'pace': 0.5}, 'gain': 1},
        {'id': 'cupboard-door-creak', 'params': {'pace': 0.55}, 'gain': 0.32, 'offsetSec': 0.2, 'macros': {'pitchShift': -6}}],
      'macros': {'space': 'small_room', 'wetness': 0.2}}, cut=1.6, fade=0.5),
  # rain: on the window in the hall, and in the open corridor outside the front door
  'rain-window': dict(recipe='rain-on-window-loop', params={'drops': 0.5}, loop=True),
  'rain-out': dict(recipe='rainfall-open-air-clean-loop', params={'intensity': 0.5}, loop=True),
  # the clock on the wall above the shelf
  'clock-tick': dict(recipe='slider-detent-tick', params={'pressure': 0.45}, macros={'space': 'small_room', 'wetness': 0.3}, cut=0.14, fade=0.06),
  'clock-tock': dict(recipe='slider-detent-tick', params={'pressure': 0.45}, macros={'space': 'small_room', 'wetness': 0.3, 'pitchShift': -3}, cut=0.14, fade=0.06),
  # the floor cushion lighting up as a place to start again: a soft breath and a small chime
  'cushion': dict(design={
      'layers': [
        {'id': 'linen-match-cut', 'params': {'detail': 0.4}, 'gain': 0.5, 'macros': {'speed': 0.6}},
        {'id': 'quest-accepted-chime', 'params': {'pressure': 0.4}, 'gain': 0.75, 'offsetSec': 0.05}]}),
  # the menus: a wooden detent for buttons, a spring catch opening, cloth and catch closing, a page
  # corner for the story's next line, a page turned for the start
  'ui-tap': dict(recipe='settings-tab-walnut-detent', params={'pressure': 0.5}),
  'ui-open': dict(recipe='menu-confirm-spring-detent', params={'intensity': 0.5}),
  'ui-close': dict(recipe='panel-closed-cloth-and-catch', params={'intensity': 0.5}),
  'ui-page': dict(recipe='field-journal-page-corner-turn', params={'pressure': 0.45}),
  'ui-start': dict(recipe='book-page-turn', params={'pace': 0.5}, macros={'size': 0.55, 'space': 'small_room', 'wetness': 0.15}),
}

# ---------------------------------------------------------------- rendering
def run(cmd, cwd):
    r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    if r.returncode != 0:
        raise SystemExit('failed: %s\n%s%s' % (' '.join(cmd), r.stdout[-800:], r.stderr[-800:]))
    return r.stdout

def last_json(text):
    for line in reversed(text.strip().splitlines()):
        line = line.strip()
        if line.startswith('{'):
            return json.loads(line)
    return {}

def load(path, rate=1.0):
    af = ['-af', 'asetrate=%d,aresample=%d' % (round(SR * rate), SR)] if rate != 1.0 else []
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path] + af + ['-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)

def render(lumina, name, spec, tmp, banks):
    if 'bank' in spec:
        surface, take = spec['bank']
        if surface not in banks:
            d = os.path.join(tmp, 'bank-' + surface)
            os.makedirs(d, exist_ok=True)
            out = run(['npm', 'run', '--silent', 'footsteps', '--', '--surface', surface, '--gait', 'sneak',
                       '--footwear', 'shoe', '--weight', '0.1', '--bank', d], lumina)
            banks[surface] = (d, last_json(out).get('credits', []))
        d, credits = banks[surface]
        return os.path.join(d, take), credits
    rid = 'room-' + name
    if 'design' in spec:
        design = dict(spec['design'], id=rid)
        p = os.path.join(tmp, rid + '.json')
        with open(p, 'w') as f:
            json.dump(design, f)
        cmd = ['node', 'scripts/remix.mjs', '--spec', p]
    else:
        cmd = ['node', 'scripts/remix.mjs', spec['recipe'], '--id', rid, '--params', json.dumps(spec.get('params', {}))]
    for k, v in spec.get('macros', {}).items():
        cmd.append('--%s=%s' % (k, v))
    cmd += ['--format', 'wav', '--dest', tmp]
    info = last_json(run(cmd, lumina))
    if not info.get('pass'):
        raise SystemExit('%s: %s' % (name, info))
    return info['file'], info.get('credits', [])

def post(x, spec):
    if spec.get('loop'):
        n = len(x)
        if n % 147:
            raise SystemExit('loop length %d is not a whole number of samples at 48 kHz' % n)
        k = int(PRE * SR)
        x = np.concatenate([x[n - k:], x, x[:k]])
    else:
        # no silence before the sound: it starts when the game asks
        lead = np.argmax(np.abs(x) > np.max(np.abs(x)) * 0.01)
        x = x[max(0, lead - int(0.001 * SR)):]
        if 'cut' in spec:
            x = x[:int(spec['cut'] * SR)]
        if spec.get('fade'):
            m = min(len(x), int(spec['fade'] * SR))
            x[len(x) - m:] *= np.cos(np.linspace(0, np.pi / 2, m)) ** 2
        if spec.get('fadein'):
            m = min(len(x), int(spec['fadein'] * SR))
            x[:m] *= np.linspace(0.15, 1, m) ** 2
        # a few milliseconds of fade at the very end, so nothing is cut off with a click
        m = min(len(x), int(0.004 * SR))
        x[len(x) - m:] *= np.linspace(1, 0, m)
    peak = np.max(np.abs(x)) or 1
    return x * (10 ** (-1 / 20) / peak)

def write(x, wav, mp3, kbps):
    with wave.open(wav, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-ac', '1', '-ar', str(SR), '-codec:a', 'libmp3lame',
                    '-b:a', '%dk' % kbps, mp3], check=True)

def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__ or 'usage: make_sounds.py /path/to/lumina-sfx [name ...]')
    lumina = os.path.abspath(sys.argv[1])
    only = set(sys.argv[2:])
    os.makedirs(OUT, exist_ok=True)
    credits = {}
    total = 0
    with tempfile.TemporaryDirectory() as tmp:
        banks = {}
        for name, spec in SOUNDS.items():
            if only and name not in only:
                continue
            src, cr = render(lumina, name, spec, tmp, banks)
            x = post(load(src, spec.get('rate', 1.0)), spec)
            mp3 = os.path.join(OUT, name + '.mp3')
            write(x, os.path.join(tmp, name + '.wav'), mp3, 80 if spec.get('loop') else 96)
            size = os.path.getsize(mp3)
            total += size
            for c in cr:
                credits.setdefault((c.get('title'), c.get('author'), c.get('url'), c.get('license')), []).append(name)
            print('%-14s %6.2fs %7d bytes%s' % (name, len(x) / SR, size, '  loop %.2fs' % (len(x) / SR - 2 * PRE) if spec.get('loop') else ''))
    print('total %d bytes' % total)
    if not only:
        with open(os.path.join(OUT, 'CREDITS.txt'), 'w') as f:
            f.write('These sounds were rendered from Lumina SFX v1.5.0 recipes (https://github.com/LuminaBench/lumina-sfx)\n'
                    'by proto/room1/tools/make_sounds.py. Lumina Open Game Audio License 1.0: they may ship inside the game;\n'
                    'they may not be passed on as a sound pack. The recordings the recipes start from:\n\n')
            for (title, author, url, lic), names in sorted(credits.items(), key=lambda kv: str(kv[0][0])):
                f.write('%s by %s (%s) %s\n  used in: %s\n' % (title, author, lic, url, ', '.join(sorted(set(names)))))

main()
