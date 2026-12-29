# 2回目の時刻を、1回目の音の波形と同じ所をさがして決め直す（2回目が1回目の写しのときだけ。似ていなければ直さない）
# 使い方: python3 scripts/kaisetsu-second.py <音のフォルダ> <回…>   音は <フォルダ>/<回>/<問題>.mp3
import json,sys,subprocess
import numpy as np
from concurrent.futures import ThreadPoolExecutor
D=sys.argv[1]; SR=4000
def load(f): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,np.float32)
def find(x,a,b,lo):
    s=x[int(max(a,0)*SR):int(b*SR)]; y=x[int(lo*SR):]
    if len(s)<800 or len(y)<=len(s): return 0,0
    n=1<<int(np.ceil(np.log2(len(y)+len(s)))); c=np.fft.irfft(np.fft.rfft(y,n)*np.conj(np.fft.rfft(s,n)),n)[:len(y)-len(s)]
    e=np.concatenate([[0],np.cumsum(y.astype(np.float64)**2)]); e=np.sqrt(np.maximum(e[len(s):len(s)+len(c)]-e[:len(c)],1e-6))*np.sqrt((s**2).sum()+1e-9)
    q=c/e; i=int(q.argmax()); return float(q[i]),lo+i/SR
def one(r):
    p=f'public/kaisetsu/{r}.json'; d=json.load(open(p)); out=[]; low=0
    for u,v in d['units'].items():
        x=load(f'{D}/{r}/{u}.mp3')
        for i,l in enumerate(v['lines']):
            if not l['t']: continue
            a,b=l['t'][0]; q,s=find(x,a,b,b)
            if q<.7: low+=1; continue
            n=[round(s,2),round(s+b-a,2)]
            if len(l['t'])<2 or abs(l['t'][1][0]-n[0])>.12 or abs(l['t'][1][1]-n[1])>.12:
                out.append(f'{r} {u} {i} {q:.2f} {l["t"][1:]}→{n} '+' '.join(c[1] for c in l['ch'])[:40])
            l['t']=[[a,b],n]
    json.dump(d,open(p,'w'),ensure_ascii=False,separators=(',',':')); return out+[f'{r} 似ていない {low}']
with ThreadPoolExecutor(4) as p:
    for o in p.map(one,sys.argv[2:]): print('\n'.join(o))
