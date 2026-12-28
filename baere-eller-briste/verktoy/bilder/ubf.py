from PIL import Image, ImageDraw, ImageFilter
T=Image.open('/tmp/u35/test/tegning.png').convert('L'); W,H=T.size; k=H/380; B=(77*k,160*k,457*k,291*k)
for t,m in (('dark','m'),('light','l')):
    a=Image.open(f'/tmp/lab/ub/bilde_{t}.png').convert('RGB'); X,Y,w=(250,290,700); h=int(w*.625); a=a.crop((X,Y,X+w,Y+h)); s=(862-338)/(B[2]-B[0]); d=T.resize((int(W*s),int(H*s)),Image.LANCZOS)
    ox=338-X-B[0]*s; oy=600-Y-B[3]*s; ink=d.point(lambda v: 255 if v<80 else 0 if v>105 else int((105-v)*10.2)); pap=Image.new('RGB',(w,h),(246,243,235)); lin=ImageDraw.Draw(pap)
    for y in range(18,h,22): lin.line([(0,y),(w,y)],fill=(214,222,230),width=1)
    pap.paste((38,44,84),(int(ox),int(oy)),ink); mk=Image.new('L',(w*2,h*2),0); ImageDraw.Draw(mk).polygon([(0,0),(w*2*.56,0),(w*2*.42,h*2),(0,h*2)],fill=255); mk=mk.resize((w,h),Image.LANCZOS)
    sk=Image.new('L',(w,h),0); ImageDraw.Draw(sk).polygon([(0,0),(w*.56+8,0),(w*.42+8,h),(0,h)],fill=110); sk=sk.filter(ImageFilter.GaussianBlur(7)); a.paste((0,0,0),(0,0),sk); a.paste(pap,(0,0),mk); a.resize((480,300),Image.LANCZOS).save(f'/tmp/u35/bilder/bilde-{m}.webp',quality=82,method=6); a.save(f'/tmp/lab/ubf_{m}.png')
