"""Packs the chicken sounds into one reel and puts Radio Raasta on the air.

    python tools/sound/murga.py <folder with sfx/ and voice/> public

Writes murga.mp3 and raasta/00-29.mp3, and prints the reel for src/audio.ts.
"""
import subprocess
import sys
from pathlib import Path

import numpy as np

RATE = 44100
# How loud each one sits, before the game mixes it.
LEVEL = {'murmur': .08, 'band': .15, 'flap': .12, 'splat': .2, 'crack': .18, 'umbrella': .12, 'paper': .14, 'bat': .22, 'zap': .2, 'bones': .16, 'bass': .3}
ORDER = ['cluck1', 'cluck2', 'cluck3', 'squawk1', 'squawk2', 'squawk3', 'flap', 'panic', 'murmur', 'crow', 'badroar', 'giant', 'whistle',
         'band', 'splat', 'crack', 'bat', 'zap', 'bones', 'umbrella', 'chirp', 'paper', 'bass']


def read(path, *filters):
    chain = ['-af', ','.join(filters)] if filters else []
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, *chain, '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()


def write(samples, path, rate):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', rate, '-map_metadata', '-1', path],
                   input=samples.astype(np.float32).tobytes(), check=True)


def level(a, want):
    """Match the loud part, then round off whatever is left over."""
    frames = a[:len(a) // 512 * 512].reshape(-1, 512)
    loud = np.sort(np.sqrt((frames ** 2).mean(1)))[-max(4, len(frames) // 4):].mean()
    return np.tanh(a * want / max(loud, 1e-5) * 1.1) / 1.1


source, out = Path(sys.argv[1]), Path(sys.argv[2])
reel, at = [], .05
print('const coop = {')
reel.append(np.zeros(int(at * RATE)))
for name in ORDER:
    a = level(read(source / 'sfx' / f'{name}.mp3'), LEVEL.get(name, .2))
    if name not in ('murmur', 'band'):
        a = a[int(np.argmax(np.abs(a) > .03 * np.abs(a).max())):]
        a[-900:] *= np.linspace(1, 0, 900)
    print(f'  {name}: [{at:.3f}, {len(a) / RATE:.3f}],')
    gap = np.zeros(int(.08 * RATE))
    reel += [a, gap]
    at += (len(a) + len(gap)) / RATE
print('}')
write(np.concatenate(reel), out / 'murga.mp3', '72k')

(out / 'raasta').mkdir(exist_ok=True)
rng = np.random.default_rng(7)
for path in sorted((source / 'voice').glob('*.mp3')):
    # A small speaker, a long way from the mast.
    a = level(read(path, 'highpass=f=340', 'highpass=f=340', 'lowpass=f=3300', 'lowpass=f=4200', 'acompressor=threshold=0.06:ratio=6:attack=4:release=90:makeup=3'), .2)
    hiss = np.convolve(rng.normal(0, .011, len(a) + RATE // 3), np.ones(5) / 5, 'same')
    fade = np.minimum(1, np.minimum(np.arange(len(hiss)), np.arange(len(hiss))[::-1]) / (RATE * .09))
    voice = np.concatenate([np.zeros(RATE // 8), a, np.zeros(len(hiss) - len(a) - RATE // 8)])
    write(np.tanh(voice * 1.5) / 1.5 + hiss * fade, out / 'raasta' / path.name, '40k')
