"""Optional local visual QA for a socket-restricted VM (requires installed Pillow).

Replays the real renderer's Canvas commands. These images are renderer previews,
not evidence that a browser launched. Browser-native shots use shots.json instead.
"""
import copy
import json
import math
import re
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

SCALE = 2
FONT_DIR = Path('/usr/share/fonts/truetype/dejavu')


def render(source):
    data = json.loads(source.read_text())
    image = Image.new('RGBA', (data['width'] * SCALE, data['height'] * SCALE), 'white')
    state = dict(fillStyle='#000000', strokeStyle='#000000', globalAlpha=1,
                 lineWidth=1, textAlign='left', font='400 18px sans-serif',
                 matrix=[1, 0, 0, 1, 0, 0], lineCap='butt')
    stack, path = [], []

    def point(x, y):
        a, b, c, d, e, f = state['matrix']
        return ((a*x+c*y+e)*SCALE, (b*x+d*y+f)*SCALE)

    def color(style):
        raw = style.lstrip('#')
        rgba = tuple(int(raw[i:i+2], 16) for i in range(0, len(raw), 2))
        if len(rgba) == 3:
            rgba += (255,)
        return (*rgba[:3], round(rgba[3] * state['globalAlpha']))

    def paint(callback, force_layer=False):
        nonlocal image
        if not force_layer and state['globalAlpha'] == 1 and len(state['fillStyle']) == 7 and len(state['strokeStyle']) == 7:
            callback(ImageDraw.Draw(image))
            return
        layer = Image.new('RGBA', image.size)
        callback(ImageDraw.Draw(layer))
        image = Image.alpha_composite(image, layer)

    def multiply(m):
        a,b,c,d,e,f = state['matrix']
        g,h,i,j,k,l = m
        state['matrix'] = [a*g+c*h,b*g+d*h,a*i+c*j,b*i+d*j,a*k+c*l+e,b*k+d*l+f]

    for op, *args in data['commands']:
        if op == 'set':
            state[args[0]] = args[1]
        elif op == 'setTransform':
            state['matrix'] = args
        elif op == 'save':
            stack.append(copy.deepcopy(state))
        elif op == 'restore':
            state = stack.pop()
        elif op == 'translate':
            multiply([1,0,0,1,*args])
        elif op == 'scale':
            multiply([args[0],0,0,args[1],0,0])
        elif op == 'beginPath':
            path = []
        elif op in ('moveTo', 'lineTo'):
            path.append(point(*args))
        elif op == 'closePath':
            if path:
                path.append(path[0])
        elif op == 'roundRect':
            x,y,w,h,r = args
            path = []
            for cx,cy,begin in [(x+w-r,y+r,-math.pi/2),(x+w-r,y+h-r,0),
                                (x+r,y+h-r,math.pi/2),(x+r,y+r,math.pi)]:
                for i in range(10):
                    angle = begin + i/9 * math.pi/2
                    path.append(point(cx+math.cos(angle)*r,cy+math.sin(angle)*r))
            path.append(path[0])
        elif op in ('arc','ellipse'):
            if op == 'arc':
                x,y,rx,begin,end = args[:5]
                ry,rotation = rx,0
            else:
                x,y,rx,ry,rotation,begin,end = args[:7]
            for i in range(65):
                angle = begin+(end-begin)*i/64
                dx,dy = math.cos(angle)*rx,math.sin(angle)*ry
                path.append(point(x+dx*math.cos(rotation)-dy*math.sin(rotation),
                                  y+dx*math.sin(rotation)+dy*math.cos(rotation)))
        elif op == 'bezierCurveTo':
            p0 = path[-1]
            p1,p2,p3 = point(*args[:2]),point(*args[2:4]),point(*args[4:6])
            for i in range(1,25):
                t = i/24
                path.append(tuple((1-t)**3*p0[k]+3*(1-t)**2*t*p1[k]+3*(1-t)*t*t*p2[k]+t**3*p3[k] for k in [0,1]))
        elif op == 'fill':
            if len(path) >= 3:
                paint(lambda d: d.polygon(path, fill=color(state['fillStyle'])))
        elif op == 'stroke':
            if len(path) >= 2:
                width = max(1, round(state['lineWidth'] * SCALE))
                def stroke(d):
                    d.line(path, fill=color(state['strokeStyle']), width=width, joint='curve')
                    if state['lineCap'] == 'round':
                        for px,py in [path[0],path[-1]]:
                            d.ellipse((px-width/2,py-width/2,px+width/2,py+width/2),fill=color(state['strokeStyle']))
                paint(stroke)
        elif op == 'fillRect':
            x,y,w,h = args
            corners = [point(x,y),point(x+w,y),point(x+w,y+h),point(x,y+h)]
            paint(lambda d: d.polygon(corners, fill=color(state['fillStyle'])))
        elif op in ('fillText','strokeText'):
            value,x,y = args[:3]
            size = float(re.search(r'([\d.]+)px',state['font'])[1])
            bold = state['font'].startswith(('700','900'))
            font = ImageFont.truetype(str(FONT_DIR/('DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf')),round(size*SCALE))
            anchor = {'left':'lm','center':'mm','right':'rm'}[state['textAlign']]
            if op == 'fillText':
                paint(lambda d: d.text(point(x,y),str(value),font=font,anchor=anchor,fill=color(state['fillStyle'])))
            else:
                paint(lambda d: d.text(point(x,y),str(value),font=font,anchor=anchor,fill=(0,0,0,0),
                                      stroke_width=max(1,round(state['lineWidth']*SCALE)),stroke_fill=color(state['strokeStyle'])) , True)
    result = image.convert('RGB').resize((data['width'],data['height']),Image.Resampling.LANCZOS)
    destination = source.with_suffix('.png')
    result.save(destination)
    if data['height'] == 720:
        number = {'start':1,'play':2,'end':3}[source.stem.split('-')[0]]
        destination = Path('screenshots')/f'{number}-{source.stem.split("-")[0]}.jpg'
        quality = 90
        while True:
            result.save(destination, quality=quality, optimize=True)
            if destination.stat().st_size <= 262144:
                break
            quality -= 5
    print(f'{destination}: {destination.stat().st_size:,} bytes')


for source in sorted(Path('.qa').glob('*.json')):
    render(source)
