import os; from PIL import Image
K=dict(snitt=(196,170,640),oppdrag=(180,170,880),bane=(120,90,1000),krasj=(500,330,600),strikk=(0,60,1100),duell=(100,110,1000),stafett=(270,190,900),moment=(0,105,900),beist=(170,130,910),benk=(168,125,860),bjeller=(100,130,1000),klangtun=(120,160,960),bolge=(66,185,680),lese=(250,95,950),blikk=(60,190,680),dalen=(60,40,1120),dalkonsert=(530,232,660),egen=(100,240,660),elv=(130,180,920),fagverk=(90,225,640),heng=(150,30,900),kjede=(120,150,950),laat=(170,70,800),marsh=(330,200,640),navn=(200,150,800),regn=(100,190,660),spagetti=(200,200,800),oppgave=(834,402,350))
ut='/tmp/u35/bilder'; os.makedirs(ut,exist_ok=True); tot=0
for n,(x,y,w) in K.items():
    for t,k in (('dark','m'),('light','l')):
        f=f'/tmp/lab/ub/{n}_{t}.png'
        if not os.path.exists(f): print('mangler',f); continue
        im=Image.open(f).convert('RGB'); h=w*.625; y2=min(y,im.height-h); im=im.crop((x,int(y2),x+w,int(y2+h)))
        if n=='oppgave': b=Image.new('RGB',im.size,im.getpixel((int(w*.5),4))); b.paste(im.crop((0,0,w,140)),(0,38)); im=b
        im=im.resize((480,300),Image.LANCZOS); o=f'{ut}/{n}-{k}.webp'; im.save(o,quality=80,method=6); tot+=os.path.getsize(o)
print(tot/1e3,'kB')
for k in 'ml':
    L=sorted(K); m=Image.new('RGB',(6*326,4*206),'#777')
    for i,n in enumerate(L[:24]): m.paste(Image.open(f'{ut}/{n}-{k}.webp').convert('RGB').resize((320,200)),((i%6)*326,(i//6)*206))
    m.save(f'/tmp/lab/ubk_{k}.png')
