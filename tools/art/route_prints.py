"""Weather the new fictional shopfronts, fabrics and steelwork. Run from repo root.
Pillow with raqm + NumPy; pass paths to a bold Devanagari face and sans face if needed.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps

root = Path('public')
rng = np.random.default_rng(3901)
w, h = 512, 192
dev = ImageFont.truetype(sys.argv[1], 82) if len(sys.argv) > 1 else ImageFont.truetype('/System/Library/Fonts/Kohinoor.ttc', 82, index=3)
latin = ImageFont.truetype(sys.argv[2] if len(sys.argv) > 2 else '/System/Library/Fonts/Supplemental/Arial Bold.ttf', 35)
atlas = Image.new('RGB', (w*2, h*6))


def grain(file):
    g = Image.open(root / (file+'.webp')).convert('L')
    return np.asarray(ImageOps.autocontrast(g).resize((w, h)), dtype=float) / 255


rust, plaster = grain('kit-rust'), grain('kit-plaster')


def put(tile, index):
    grime = np.roll(rust, 67*index, axis=1)
    chips = np.roll(plaster, 21*index, axis=0)
    noise = rng.random((h, w))
    y, x = np.indices((h, w))
    border = np.minimum.reduce((x, w-1-x, y, h-1-y))
    wear = .47 - grime*.61 - chips*.4 + (noise-.5)*.22
    wear += .35*np.exp(-border*.14) + .13*(y/h)**5
    if index < 8:
        wear -= .19 * (border > 24)
    if index == 8:
        wear += .19 * (y/h)**2
    mix = np.clip(wear * 3.6, 0, .94)
    colour = np.asarray(tile) * (.53 + .41*chips + .33*noise - .19*np.exp(-border*.12))[:, :, None]
    worn = colour * (1-mix[:,:,None]) + np.array([99, 63, 40])*mix[:,:,None]
    im = Image.fromarray(worn.clip(0, 255).astype('uint8'))
    im = im.resize((w-12, h-12), Image.Resampling.LANCZOS)
    padded = np.pad(np.asarray(im), ((6, 6), (6, 6), (0, 0)), 'edge')
    atlas.paste(Image.fromarray(padded), (index%2*w, index//2*h))


for i, (hindi, english, bg, ink) in enumerate([
    ('सर्राफ़ा', 'S A R A F A', '#183449', '#fff2bc'), ('चाँदी गली', 'S I L V E R   L A N E', '#74232e', '#ffce74'),
    ('चाय', 'C H A I', '#bd4820', '#fff2aa'), ('ढाबा', 'R A A S T A   D H A B A', '#17447c', '#ffd46d'),
    ('मटका', 'M A T K A', '#94361d', '#ffe2b2'), ('जलेबी', 'J A L E B I', '#f2ad40', '#631831'),
    ('टोल', 'T O L L', '#055943', '#fff8eb'), ('माल गोदाम', 'G O O D S   Y A R D', '#dfa747', '#1c2027'),
]):
    tile = Image.new('RGB', (w, h), bg)
    draw = ImageDraw.Draw(tile)
    for a in [5, 15]:
        draw.rounded_rectangle((a, a, w-1-a, h-1-a), 10, outline=ink, width=4 if a==5 else 2)
    for x in [34, w-34]:
        draw.polygon([(x,67),(x+10,95),(x,123),(x-10,95)], ink)
    draw.text((256, 84), hindi, font=dev, fill=ink, anchor='mm')
    draw.text((256, 146), english, font=latin, fill=ink, anchor='mm')
    for x in (22, w-22):
        for y in (22, h-22):
            draw.ellipse((x-5,y-5,x+5,y+5), '#38291f')
            draw.ellipse((x-4,y-4,x+2,y+2), '#ccb999')
    put(tile, i)

for i in [8, 9, 10, 11]:
    tile = Image.new('RGB', (w,h), '#e8dfc6')
    draw = ImageDraw.Draw(tile)
    if i==8:  # Concertina shutter.
        for y in range(0,h,12):
            for j, grey in enumerate([53, 123, 241, 198, 179, 170, 164, 154, 143, 124, 109, 82]):
                draw.line((0,y+j,w,y+j), fill=(grey,grey,min(grey+9,255)))
        for x in [0, w-13]:
            draw.rectangle((x,0,x+12,h), '#50463d')
        draw.rectangle((220,158,292,169), '#56432e')
        draw.rectangle((224,158,288,161), '#cebea0')
        draw.rectangle((242,163,270,187), '#43352c')
        draw.ellipse((251,170,260,180), '#161513')
    elif i==9:  # Cotton awning with a printed selvedge.
        for j in range(16):
            x=j*32
            draw.rectangle((x,0,x+31,h), ['#b72b24','#edab47','#113e48','#f6d194'][j%4])
            draw.line((x,0,x,h), '#62391e', 3)
            draw.polygon([(x,154),(x+16,174),(x+31,154)], '#f5d389')
        for y in [18,147,180]:draw.line((0,y,w,y),'#fcda7e',4)
        tex = np.asarray(tile, dtype=float)
        fold = np.sin(np.arange(w)*np.pi/16)
        tile = Image.fromarray(np.clip(tex*(.87+.13*fold[None,:,None]), 0, 255).astype('uint8'))
    elif i==10:  # Hand-painted truck panel.
        for x,c in [(0,'#26747b'), (12,'#ffcb68'), (22,'#b32829'), (30,'#16414f')]:
            draw.rectangle((x,x,w-x,h-x),c)
        for x in range(49,500,59):
            draw.polygon([(x,39),(x+30,96),(x,153),(x-30,96)],'#df6630')
            draw.ellipse((x-14,82,x+14,110),'#ffda82')
            draw.ellipse((x-6,90,x+6,102),'#303537')
    else:
        tile=Image.open(root/'plank.webp').convert('RGB').resize((w,h))
        draw=ImageDraw.Draw(tile)
        for x in range(10,w,31):
            draw.line((x,0,x+8,h),'#231a14',3)
            draw.line((x+4,0,x+11,h),'#de9c56',2)
        for y in range(6,h,10):
            draw.line((0,y,w,y),'#c4884b',3)
    put(tile,i)

atlas.resize((768, 864), Image.Resampling.LANCZOS).save(root/'kit-prints.webp',quality=74,method=6)

# Keep the radio mast and its turquoise halo a reveal for the final level.
# Blend the cloud bank overhead into the halo, then close the narrow
# gap through the treeline with its immediate neighbours.
sky = Image.open(root/'sky-narmada.webp').convert('RGB')
sw, sh = sky.size
v, u = np.indices((sh, sw))
u, v = u / sw, v / sh
mist = np.clip(3.4 - ((u-.512)/.082)**2 - ((v-.19)/.07)**2, 0, 1)
clouds = np.asarray(sky)[(np.abs(v-.211)*sh).astype(int), (u*sw).astype(int)]
sky = Image.composite(Image.fromarray(clouds), sky, Image.fromarray((mist*255).astype('uint8')))
mast = np.clip(2.4 - ((u-.512)/.018)**2 - ((v-.34)/.103)**2, 0, 1)
left = np.roll(np.asarray(sky), round(sw*.062), axis=1)
right = np.roll(np.asarray(sky), -round(sw*.062), axis=1)
hill = Image.composite(Image.fromarray((left*.5+right*.5).astype('uint8')), sky, Image.fromarray((mast*255).astype('uint8')))
hill.save(root/'sky-valley.webp',quality=83,method=6)
hill.resize((1008,432), Image.Resampling.LANCZOS).save(root/'start/sky-valley.webp',quality=65,method=6)
