# Pre-render spoken names -> ../voice/<id>.mp3 with sherpa-onnx Matcha (Baker, young female Mandarin) + Vocos.
# usage: python3 tools/voices.py /tmp/tts [--force]
import sys, re, os, subprocess, numpy as np, soundfile as sf, sherpa_onnx
from opencc import OpenCC
base = sys.argv[1]; d = base + '/matcha-icefall-zh-baker/'
cc = OpenCC('t2s')
tts = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(
  model=sherpa_onnx.OfflineTtsModelConfig(matcha=sherpa_onnx.OfflineTtsMatchaModelConfig(
    acoustic_model=d + 'model-steps-3.onnx', vocoder=base + '/vocos-22khz-univ.onnx', lexicon=d + 'lexicon.txt',
    tokens=d + 'tokens.txt', dict_dir=d + 'dict'), num_threads=2),
  rule_fsts=d + 'phone.fst,' + d + 'date.fst,' + d + 'number.fst'))
src = open('src/poke.js', encoding='utf8').read()
items = [(m.group(1), m.group(2)) for m in re.finditer(r"\{ id: (\d+), name: '([^']+)'", src)]
items.append(('wrong', None))
only = [a for a in sys.argv[2:] if not a.startswith('--')]
out_dir = '../voice'; os.makedirs(out_dir, exist_ok=True)
for key, name in items:
    if only and key not in only: continue
    out = f'{out_dir}/{key}.mp3'
    if os.path.exists(out) and '--force' not in sys.argv: continue
    text = '不是我喔！' if name is None else '是' + name + '！'
    text = cc.convert(text).replace('Ｑ', 'Q').replace('喔', '哦')
    a = tts.generate(text, sid=0, speed=1.0)
    x = np.array(a.samples, dtype=np.float32)
    nz = np.where(np.abs(x) > 0.015)[0]
    if len(nz): x = x[max(0, nz[0] - 600): nz[-1] + 3000]
    fade = min(400, len(x) // 4); x[:fade] *= np.linspace(0, 1, fade); x[-fade:] *= np.linspace(1, 0, fade)
    x = x / max(1e-6, np.abs(x).max()) * 0.89
    sf.write('/tmp/v.wav', x, a.sample_rate)
    # slightly brighter, a touch higher, ~6% slower than natural = friendlier; 64 kbps keeps it clean
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', '/tmp/v.wav', '-af',
                    f'asetrate={a.sample_rate}*1.06,aresample=44100,atempo=1/1.06*0.936,highpass=f=90,treble=g=2',
                    '-ac', '1', '-b:a', '64k', out], check=True)
print('done')
