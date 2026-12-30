# Montée puis descente de chimes (barres libres : partiels 1, 2,756, 5,404), 3 s, création originale
import numpy as np, wave
sr=44100; n=int(2.95*sr); L=np.zeros(n); rng=np.random.default_rng(7)
N=20; f=1050*2**(np.arange(N)*2.3/N)
def bar(t0,fr,a,d):
    i=int(t0*sr); t=np.arange(n-i)/sr; y=0
    for r,g,k in((1,1,1),(2.756,.45,1.9),(5.404,.16,3.5)):
        if fr*r<17000: y=y+g*np.exp(-t*k/d)*np.sin(2*np.pi*fr*r*t*(1+rng.uniform(-.001,.001))+rng.uniform(0,6))
    y*=1-np.exp(-t*2500); L[i:]+=a*y
for k in range(N): bar(.02+k*.052+rng.uniform(-.008,.008),f[k],.5+.4*k/N,.32)
for k in range(N): bar(1.15+k*.055+rng.uniform(-.008,.008),f[N-1-k],.9-.35*k/N,.34)
L[-int(.35*sr):]*=np.linspace(1,0,int(.35*sr))**1.5
L/=abs(L).max()*1.1; w=wave.open('chimes.wav','wb'); w.setparams((1,2,sr,0,'NONE','')); w.writeframes((L*32767).astype('<i2').tobytes()); w.close()
