# Pre-render spoken names with Kokoro (sherpa-onnx, offline) -> voice/<id>.mp3 ; usage: python3 tools/voices.py /tmp/tts
import sys, re, os, subprocess, numpy as np, soundfile as sf, sherpa_onnx
from opencc import OpenCC
base = sys.argv[1]; d = base + '/kokoro-multi-lang-v1_1/'
cc = OpenCC('t2s')
tts = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(
  model=d+'model.onnx', voices=d+'voices.bin', tokens=d+'tokens.txt', data_dir=d+'espeak-ng-data', dict_dir=d+'dict',
  lexicon=d+'lexicon-us-en.txt,'+d+'lexicon-zh.txt'), num_threads=8)))
SID = 33
src = open('src/poke.js', encoding='utf8').read()
items = [(m.group(1), m.group(2)) for m in re.finditer(r"\{ id: (\d+), name: '([^']+)'", src)]
items.append(('wrong', None))
os.makedirs('voice', exist_ok=True)
for key, name in items:
    out = f'voice/{key}.mp3'
    if os.path.exists(out) and '--force' not in sys.argv: continue
    text = '不是我喔！' if name is None else '是' + name + '！'
    text = cc.convert(text).replace('Ｑ', 'Q')
    a = tts.generate(text, sid=SID, speed=0.92)
    x = np.array(a.samples, dtype=np.float32)
    nz = np.where(np.abs(x) > 0.01)[0]
    if len(nz): x = x[max(0, nz[0] - 800): nz[-1] + 2400]
    x = x / max(1e-6, np.abs(x).max()) * 0.9
    sf.write('/tmp/v.wav', x, a.sample_rate)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', '/tmp/v.wav', '-ac', '1', '-ar', '22050', '-b:a', '40k', out], check=True)
print(len(items), 'clips')
