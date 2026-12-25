"""Original non-musical noise effects; fixed developer evidence only.
No external samples, songs, voices, or recording inputs. Writes two local WAVs.
"""
import argparse
import hashlib
import math
from pathlib import Path
import random
import struct
import wave

parser = argparse.ArgumentParser()
parser.add_argument('output', type=Path)
args = parser.parse_args()
args.output.mkdir(parents=True, exist_ok=True)
rate = 44100
for name, duration, cutoff, peak in [('hit', 0.10, 2400, 0.26), ('miss', 0.20, 240, 0.21)]:
    rng = random.Random(105 if name == 'hit' else 205)
    samples = []
    low = 0.0
    alpha = 1 - math.exp(-2 * math.pi * cutoff / rate)
    for i in range(round(duration * rate)):
        time = i / rate
        noise = rng.uniform(-1, 1)
        low += alpha * (noise - low)
        signal = noise - low if name == 'hit' else low
        attack = min(1, time / .007)
        decay = math.exp(-time / (.035 if name == 'hit' else .08))
        end = min(1, (duration - time) / .012)
        samples.append(signal * attack * decay * end)
    maximum = max(map(abs, samples))
    pcm = [round(v / maximum * peak * 32767) for v in samples]
    path = args.output / (name + '.wav')
    with wave.open(str(path), 'wb') as output:
        output.setnchannels(1)
        output.setsampwidth(2)
        output.setframerate(rate)
        output.writeframes(struct.pack('<' + 'h' * len(pcm), *pcm))
    print(name, 'frames', len(pcm), 'peak', max(map(abs, pcm)), 'rms', round(math.sqrt(sum(v*v for v in pcm)/len(pcm)), 2), 'sha256', hashlib.sha256(path.read_bytes()).hexdigest())
