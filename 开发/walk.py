from test import *
p.set_default_timeout(8000)
ev=p.evaluate
def key(k='e'):p.keyboard.press(k)
def check(block):
 p.wait_for_function('(x)=>qa.info.blocking===x',arg=block,timeout=3500)
def step(points,fast=False,back=False):
 print(ev("""([points,fast,back])=>{
 const k=(down,code)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}))
 for(const [X,Z] of points){
 let {x,z,stage}=qa.info,angle=Math.atan2(x-X,z-Z)+(back?Math.PI:0)
 qa.move(x,z,angle)
 k(1,back?'KeyS':'KeyW');if(fast)k(1,'ShiftLeft')
 qa.advance(Math.round(Math.hypot(x-X,z-Z)/.04/(stage<2?2.18:fast?5.56:2.85)))
 k(0,back?'KeyS':'KeyW');k(0,'ShiftLeft')
 let info=qa.info
 if(Math.hypot(info.x-X,info.z-Z)>.32)throw Error(JSON.stringify({X,Z,info}))
 }return [qa.info.x,qa.info.z,qa.info.focus]
 }""",[points,fast,back]),flush=True)
def action(t):
 key();check(t);key();check('')
try:
 p.click('#start')
 step([[0,11.12]])
 action('story');key();p.wait_for_timeout(940)
 step([[3.85,4.4],[18.86,4.1]])
 action('story')
 step([[15.8,4.2],[12,-10],[12,-19.83]])
 p.keyboard.down('w');ev('qa.advance(22)');p.keyboard.up('w');check('story');key()
 step([[12,-25.05]],back=True)
 step([[18.68,-25.05],[18.68,-27.9],[20.1,-28.21]])
 action('info')
 step([[18.68,-28.21],[18.68,-25.08],[12,-25.08],[12,-30.74]])
 key();check('pin')
 for n in ev('qa.info.code'):key(n)
 key('Enter');check('story');key()
 step([[12,-10],[11,1],[3.88,4.36]],True)
 step([[3.52,11.95]])
 key();check('final');key();check('ending')
 print('PASS walking route',ev('qa.info.ends'))
except Exception:
 print(ev('qa.info'));raise
finally:br.close();pw.stop()
