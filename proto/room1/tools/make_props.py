# Draws the props sheet for the room prototype (calendar pages, binders, umbrellas, the robot
# vacuum, the front door, the view outside, small things) and writes props.js with the rects.
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import base64, io, json, random, math
random.seed(7)
W,H=512,512
im=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(im)
F='/usr/share/fonts/truetype/dejavu/'
def font(sz,b=False): return ImageFont.truetype(F+('DejaVuSans-Bold.ttf' if b else 'DejaVuSans.ttf'),sz)
INK=(58,40,34)
R={}
def put(name,x,y,w,h): R[name]=[x,y,w,h]; return x,y,w,h

def calendar(name,x,y,w,h,month,crossed,circled):
    put(name,x,y,w,h)
    d.rectangle([x,y,x+w-1,y+h-1],fill=(244,238,226),outline=INK,width=2)
    # ring binding along the top
    d.rectangle([x,y,x+w-1,y+12],fill=(70,72,82))
    for rx in range(x+8,x+w-6,10): d.ellipse([rx,y+2,rx+6,y+10],outline=(200,204,214),width=2)
    d.text((x+w-34,y+14),month,fill=(196,58,48),font=font(18,True))
    d.text((x+w-56,y+22),'SMTWTFS'[:0],fill=INK)
    cols=7; gx0=x+6; gy0=y+50; cw=(w-12)/cols; ch=(h-54)/5
    for i,l in enumerate('SMTWTFS'):
        d.text((gx0+i*cw+cw/2-4,y+36),l,fill=(196,58,48) if i==0 else INK,font=font(10,True))
    day=1-2
    for r in range(5):
        for c in range(cols):
            cx=gx0+c*cw; cy=gy0+r*ch
            d.rectangle([cx,cy,cx+cw,cy+ch],outline=(205,196,182),width=1)
            if 1<=day<=31:
                d.text((cx+3,cy+2),str(day),fill=(196,58,48) if c==0 else INK,font=font(10))
                if day in crossed:
                    d.line([cx+4,cy+4,cx+cw-4,cy+ch-3],fill=(205,40,40),width=3)
                    d.line([cx+cw-4,cy+4,cx+4,cy+ch-3],fill=(205,40,40),width=3)
                if day in circled:
                    d.ellipse([cx+1,cy+1,cx+cw-1,cy+ch-1],outline=(40,90,190),width=2)
            day+=1

calendar('cal1',0,0,200,160,'12',[10,11,12],[])
calendar('cal2',200,0,160,160,'12',[10,11,12],[13])
# the back of a page: plain paper with a faint note
put('calback',360,0,152,160)
d.rectangle([360,0,511,159],fill=(222,214,200),outline=INK,width=2)
for yy in range(30,150,14): d.line([372,yy,500,yy],fill=(200,190,176),width=1)

# binders: three spines, label and finger hole
def binders(x,y):
    put('binder',x,y,40,64)
    cols=[(46,74,130),(36,36,44),(150,52,46)]
    for i,c in enumerate(cols):
        sx=x+i*13+ (1 if i else 0)
        d.rectangle([sx,y,sx+12,y+63],fill=c,outline=(20,16,16))
        d.rectangle([sx+2,y+8,sx+10,y+30],fill=(236,232,220))
        for ly in range(12,28,4): d.line([sx+3,y+ly,sx+9,y+ly],fill=(120,116,110))
        d.ellipse([sx+3,y+44,sx+9,y+52],fill=(16,12,12))
binders(0,160)
# folded umbrellas standing in a row, handles up
def umbrellas(x,y):
    put('umbrella',x,y,40,64)
    cols=[(36,46,80),(190,206,214),(28,26,30)]
    for i,c in enumerate(cols):
        cx=x+7+i*13
        d.polygon([(cx-5,y+63),(cx+5,y+63),(cx+3,y+18),(cx-3,y+18)],fill=c,outline=(18,16,20))
        d.line([cx,y+18,cx,y+63],fill=(255,255,255,90) if i!=1 else (150,160,170),width=1)
        d.line([cx,y+4,cx,y+18],fill=(70,60,50),width=2)
        d.arc([cx-6,y,cx+2,y+10],180,360,fill=(120,80,40),width=3)
umbrellas(40,160)
# the robot vacuum from above
put('vac',80,160,64,64)
d.ellipse([81,161,142,222],fill=(52,54,62),outline=(16,16,20),width=2)
d.ellipse([90,170,133,213],fill=(70,72,82))
d.arc([84,164,139,219],200,340,fill=(120,124,136),width=4)
d.ellipse([105,185,118,198],fill=(210,214,222),outline=(30,30,36))
d.rectangle([108,166,115,172],fill=(40,40,46))
# the front door of an apartment: steel, a peephole, the mail slot, a lever
put('door',144,160,56,112)
d.rectangle([144,160,199,271],fill=(122,138,140),outline=(40,46,50),width=2)
d.rectangle([150,168,193,263],outline=(100,114,116),width=2)
d.ellipse([169,186,175,192],fill=(30,30,34))
d.rectangle([156,218,187,224],fill=(70,78,80),outline=(40,44,46))
d.rectangle([181,232,193,236],fill=(198,196,190),outline=(60,60,60))
d.rectangle([183,228,187,240],fill=(160,158,152))
# the view out of the door: the outside corridor, a railing, town lights, rain
def outside(x,y,w,h):
    put('outside',x,y,w,h)
    for yy in range(h):
        t=yy/h; c=(int(18+20*t),int(24+22*t),int(52+30*t))
        d.line([x,y+yy,x+w-1,y+yy],fill=c)
    random.seed(3)
    for i in range(9):
        bx=x+random.randint(-6,w-10); bw=random.randint(12,26); bh=random.randint(20,52)
        d.rectangle([bx,y+h*0.62-bh,bx+bw,y+h*0.62],fill=(30,32,52))
        for wy in range(int(y+h*0.62-bh+4),int(y+h*0.62-3),7):
            for wx in range(bx+3,bx+bw-3,6):
                if random.random()<0.35: d.rectangle([wx,wy,wx+2,wy+3],fill=(255,212,130))
    d.rectangle([x,int(y+h*0.62),x+w-1,y+h-1],fill=(84,86,92))
    d.rectangle([x,int(y+h*0.55),x+w-1,int(y+h*0.62)],fill=(120,124,132))
    for rx in range(x+4,x+w,9): d.line([rx,y+h*0.40,rx,y+h*0.62],fill=(150,156,166),width=2)
    d.line([x,y+h*0.40,x+w,y+h*0.40],fill=(170,176,186),width=3)
    d.ellipse([x+w-30,y+10,x+w-16,y+24],fill=(240,232,210))
    for i in range(40):
        rx=x+random.randint(0,w); ry=y+random.randint(0,int(h*0.8))
        d.line([rx,ry,rx-2,ry+8],fill=(170,190,220),width=1)
outside(200,160,112,112)
# a wall clock at two
put('clock',312,160,32,32)
d.ellipse([313,161,343,191],fill=(240,236,226),outline=(40,34,30),width=3)
for k in range(12):
    a=k/12*math.tau; d.point((328+math.sin(a)*11,176-math.cos(a)*11),fill=INK)
d.line([328,176,328+math.sin(math.tau/6)*7,176-math.cos(math.tau/6)*7],fill=INK,width=2)
d.line([328,176,328,166],fill=INK,width=2)
# a wall calendar with the same three nights crossed out
put('wallcal',344,160,40,52)
d.rectangle([344,160,383,211],fill=(244,238,226),outline=INK)
d.rectangle([344,160,383,170],fill=(196,58,48))
for r in range(5):
    for c in range(7):
        cx=346+c*5.2; cy=173+r*7.5; d.rectangle([cx,cy,cx+4,cy+5],outline=(200,190,176))
for c in (2,3,4):
    cx=346+c*5.2; cy=173+1*7.5; d.line([cx,cy,cx+4,cy+5],fill=(205,40,40),width=1); d.line([cx+4,cy,cx,cy+5],fill=(205,40,40),width=1)
# genkan tiles
put('genkan',384,160,40,40)
d.rectangle([384,160,423,199],fill=(132,128,124))
for gx in (384,404):
    for gy in (160,180):
        d.rectangle([gx,gy,gx+19,gy+19],fill=(140+random.randint(-8,8),136+random.randint(-8,8),130+random.randint(-8,8)),outline=(96,92,90))
# a rug
put('rug',424,160,64,64)
d.rectangle([424,160,487,223],fill=(150,70,64))
d.rectangle([430,166,481,217],outline=(226,200,150),width=3)
for k in range(3): d.rectangle([440+k*7,176+k*7,471-k*7,207-k*7],outline=(120,52,48) if k%2 else (190,120,90),width=2)
# book spines
put('books',0,224,48,32)
random.seed(5)
bx=0
while bx<46:
    bw=random.randint(4,8); c=random.choice([(46,74,130),(120,52,48),(60,90,60),(200,170,100),(90,70,110),(36,36,44)])
    top=random.randint(0,7); d.rectangle([bx,224+top,bx+bw-1,255],fill=c,outline=(20,16,16)); d.line([bx+1,230+top,bx+bw-2,230+top],fill=(230,220,190)); bx+=bw
# letters: envelopes and a flyer
for i,(c,nm) in enumerate([((240,236,226),'mail0'),((214,226,240),'mail1'),((250,222,170),'mail2')]):
    x=48+i*26; put(nm,x,224,24,16)
    d.rectangle([x,224,x+23,239],fill=c,outline=(110,100,90))
    d.line([x,224,x+12,232],fill=(150,140,130)); d.line([x+23,224,x+12,232],fill=(150,140,130))
    if i==2: d.rectangle([x+3,228,x+20,236],fill=(220,90,60))
# laptop screen, a little blue light
put('screen',126,224,24,16)
d.rectangle([126,224,149,239],fill=(150,190,240)); d.rectangle([128,226,147,228],fill=(230,240,255))
for yy in (231,234): d.line([128,yy,144,yy],fill=(110,150,210))
# the photo of the two of them
put('photo2',150,224,24,30)
d.rectangle([150,224,173,253],fill=(238,226,200),outline=(60,44,34))
d.rectangle([152,226,171,245],fill=(150,170,200))
d.ellipse([154,234,162,242],fill=(50,40,40)); d.ellipse([162,232,170,242],fill=(220,180,150))
d.rectangle([162,240,170,245],fill=(120,150,190))
im.save('/home/claude/rp/props/props.png')
b=io.BytesIO(); im.save(b,'PNG',optimize=True)
js='// Props sheet for the room prototype (drawn by tools/make_props.py).\nwindow.NEKO_ROOM_PROPS='+json.dumps({'size':[W,H],'rects':R,'png':'data:image/png;base64,'+base64.b64encode(b.getvalue()).decode()})+';\n'
open('/home/claude/neko-nine/proto/room1/props.js','w').write(js)
print(len(js), sorted(R))
