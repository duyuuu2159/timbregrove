"""Regenerate the 24 pixel landscapes. Optional dev tool; requires Pillow."""
from math import sin, cos, pi
from pathlib import Path
from random import Random
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[1] / 'art'
W, H = 620, 156
# Sky at zenith and horizon, three layers of relief and their dark silhouette,
# key light and lantern light. Each patch has its own terrain and night sky.
PALETTES = [
    '101932 2e667b 547d89 316073 1c4150 0a262e 06171d ffeead ffbe64',
    '172343 8984a4 84799b 635e87 363e65 202749 111932 fff5dc f7a681',
    '122534 a6b57e 748d74 456865 25484a 153331 0a2027 ffe699 ff9848',
    '182339 437096 6188ab 3b6585 24405e 152946 071832 ccf6ff 98dbed',
    '2a213f d9786a a66476 694362 462c4d 2b213b 17162f fff1a8 ff9f60',
    '0a2534 499c8d 438184 36656b 1a424f 0f2d39 061e27 c5fffc 83ffdc',
]

def rgb(s):
    return tuple(bytes.fromhex(s))

def mix(a, b, f):
    f = max(0, min(1, f))
    return tuple(round(x*(1-f)+y*f) for x, y in zip(a,b))

def scene(n):
    group, variant = divmod(n, 6)
    rng = Random(94485+n)
    ri = rng.randint
    top, sky, far, mid, close, land, ink, light, orange = map(
        rgb, PALETTES[(variant+group*2) % 6].split())
    im = Image.new('RGB', (W,H))
    d = ImageDraw.Draw(im)
    dot, line, box = d.point, d.line, d.rectangle
    def disc(x,y,r,c):
        d.ellipse((x-r,y-r,x+r,y+r), fill=c)
    def glow(x,y,r,c,amt):
        for i in range(max(0,x-r),min(W,x+r+1)):
            for j in range(max(0,y-r),min(H,y+r+1)):
                a = (1-((i-x)**2+(j-y)**2)**.5/r)
                if a>0:
                    dot((i,j),mix(im.getpixel((i,j)),c,amt*a*a))
    moon = (482+ri(-16,14), 32+ri(-4,9))
    x0,y0 = moon
    for y in range(H):
        line((0,y,W,y),mix(top,sky,(y/94)**1.25))
    # Cloud banks assembled from stepped horizontal strokes.
    for _ in range(28):
        x,y = ri(0,W), ri(14,76)
        c = mix(im.getpixel((x%W,y)),light,rng.uniform(.025,.115))
        for _ in range(4):
            a,b = x+ri(-18,18),y+ri(-2,2)
            line((a,b,a+ri(6,47),b),c)
    for _ in range(285):
        x,y = ri(0,W-1),ri(0,64)
        c = mix(im.getpixel((x,y)),light,rng.uniform(.15,.83))
        dot((x,y),c)
        if ri(0,20)==1:
            glow(x,y,7,light,.35)
            line((x-1,y,x+1,y),c)
            line((x,y-2,x,y+2),c)
    r = 14 if n==0 else ri(10,17)
    glow(*moon, r*4, light,.42)
    disc(*moon,r+2,mix(light,sky,.46))
    disc(*moon,r,light)
    for _ in range(19):
        x,y = ri(-r,r),ri(-r,r)
        if x*x+y*y < (r-2)**2:
            disc(x0+x,y0+y,ri(1,2),mix(light,sky,.11))
    if (variant+group)%3==2:
        disc(x0-6,y0-4,r-1,mix(top,sky,.43))
    if group==3:
        for i in range(-2,3):
            d.arc((x0-36,y0-8+i,x0+36,y0+8+i),0,180,mix(light,sky,.5))
    for _ in range(5):
        x,y=ri(x0-45,x0+14),ri(y0+7,y0+21)
        line((x,y,x+ri(8,32),y),mix(light,sky,.48))

    def pine(x,y,h,c,lit):
        line((x,y-h,x,y),c)
        for a in range(1,h):
            k = a/h
            w = max(0,round(a*.185*(.71+.28*sin(a*27/h))+rng.uniform(-1,1)))
            yy = y-h+a
            if k < .94:
                line((x-w,yy,x+w,yy),c)
                if h>27:
                    off = -w if x>x0 else w
                    if ri(0,3)==0:
                        line((x+off,yy,x+off//2,yy),lit)
                    for _ in range(w//2):
                        dot((x+ri(-w-1,w+1),yy+ri(0,2)),c)

    horizon = 108
    # Ridgelines mix self-similar slopes, saw cuts and stochastic stone.
    for j,col in enumerate([far,mid,close,land]):
        rnd = [rng.random()*6 for _ in range(6)]
        heights=[]
        for x in range(W):
            v = sum(sin(x/f+rnd[k])*f**.71 for k,f in enumerate([61,31,15,6.5,3.1,1.5]))
            y = round(61+14*j+v*.63-9*cos(x/76)+13*int(j==3))
            if j==3:
                y-=round(max(0,1-min(x/94,(W-x)/89))*42)
            heights.append(y)
            if y<horizon:
                line((x,y,x,horizon),col)
        for x,y in enumerate(heights):
            if y>horizon+4:
                continue
            if j<2:
                if x>1 and (heights[x-1]-y)*(x-x0)>0:
                    for i in range(1,ri(2,11)):
                        a = x+i if x>x0 else x-i
                        if 0<=a<W and heights[a]<=y+i:
                            dot((a,y+i),mix(col,light,rng.uniform(.045,.21)))
                if ri(0,5)==0:
                    line((x,y+ri(1,6),x,y+7),col)
            elif group in (0,2) and ri(0,2)==0:
                pine(x,y+1,ri(3,7+j),col,mix(col,light,.12))
        for _ in range(18):
            x,y=ri(0,W-1),ri(67,106)
            if heights[x]<y:
                line((x,y,x+ri(5,30),y),mix(col,sky,.18))
    if group in (1,3):
        for _ in range(74):
            x,y=ri(0,W),ri(59,93)
            w=ri(5,16)
            box((x,y,x+w,horizon),land)
            if ri(0,3)==0:
                line((x+2,y,x+2,y-10),land)
                dot((x+2,y-10),orange)
            for k in range(x+2,x+w-1,3):
                for a in range(y+3,horizon-4,4):
                    if ri(0,4)==0:
                        line((k,a,k+1,a),mix(land,orange,rng.uniform(.17,.79)))
        if group==1:
            # Gantry cranes
            for x,y in [(547,40),(126,48)]:
                box((x-2,y,x+2,horizon),ink)
                box((x-39,y,x+13,y+2),ink)
                line((x-38,y,x,y-12,x+12,y),ink)
                line((x-26,y,x-26,y+17),ink)
                box((x-28,y+17,x-24,y+20),ink)
                dot((x,y-12),orange)
                glow(x,y-12,6,orange,.45)
    # Lake surface and reflected light.
    for y in range(horizon,H):
        for x in range(W):
            xx=max(0,min(W-1,x+ri(-2,2)))
            yy=2*horizon-y-ri(0,6)
            dot((x,y),mix(im.getpixel((xx,yy)),land,.57))
    for _ in range(340):
        x,y=ri(0,W-1),ri(horizon,H-1)
        c=mix(land,sky,rng.uniform(.12,.47))
        line((x,y,x+ri(2,16),y),c)
    for i in range(75):
        y=ri(110,H)
        x=x0+ri(-24,24)
        line((x,y,x+ri(1,8),y),mix(close,light,rng.uniform(.24,.8)))
    # Foreground banks and silhouettes.
    for x in range(W):
        y=round(138+8*sin(x/38)-max(0,52-min(x,W-x)*.4)+ri(-1,1))
        if y<H:
            line((x,y,x,H),ink)
        if group in (0,2) and ri(0,3)==0:
            pine(x,y,ri(3,14),ink,land)
    if group in (0,2):
        for x,y,h in [(7,133,102),(20,110,78),(38,132,65),(63,122,48),
                      (94,144,58),(542,139,57),(558,131,91),(587,120,106),(610,112,93)]:
            pine(x,y,h+ri(-7,8),ink,mix(land,sky,.22))
        for _ in range(68):
            x,y=ri(1,W-1),ri(43,140)
            if ri(0,3):
                glow(x,y,ri(3,9),orange,.38)
                dot((x,y),mix(orange,light,rng.random()))
    else:
        for x in [33,42,554,593]:
            y=ri(28,74)
            box((x,y,x+5,138),ink)
            line((x-4,y+6,x+10,y+6),ink,2)
            dot((x+2,y),orange)
            glow(x+2,y,9,orange,.48)
            d.arc((x-82,y-15,x+3,y+10),0,140,ink)
    im.save(OUT/f'{n:02d}.png', optimize=True)

if __name__=='__main__':
    OUT.mkdir(exist_ok=True)
    for i in range(24):
        scene(i)
