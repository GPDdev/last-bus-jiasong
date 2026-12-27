from test import *
import math
p.set_default_timeout(6000)
def stat():return p.evaluate('qa.info')
def log():
 s=stat()
 print(*(s[k] for k in ('mode','stage','x','z','blocking','focus','fail','ends')),flush=True)
def wait(t=150):p.wait_for_timeout(t)
def key(k='e'):p.keyboard.press(k);wait(90)
def move(x,z,a=0,b=0):
 p.evaluate(f'qa.move({x},{z},{a},{b});qa.advance(1)')
def check(what):
 log()
 assert stat()['blocking']==what
def walk(seconds,run=False):
 p.evaluate("""([sec,run])=>{
 function k(d,c){window.dispatchEvent(new KeyboardEvent(d,{code:c}))}
 k('keydown','KeyW');if(run)k('keydown','ShiftLeft')
 qa.advance(Math.round(sec/.04))
 k('keyup','KeyW');k('keyup','ShiftLeft')
 }""",[seconds,run])
def choose(n=0):
 p.evaluate('document.querySelectorAll("#opts button")['+str(n)+'].click()')
 wait(150)
def play():
 p.click('#start');wait(450);check('')
 shot('bus')
 key('m');check('map');shot('map');key('m')
 walk(3.7);check('');key();check('story');choose();key();wait(1050);check('')
 shot('rain')
 move(19,4.5);shot('phone')
 key();check('story');choose()
 move(12,-8);shot('school')
 walk(3.28);shot('corridor')
 walk(1.6);wait(1000);check('story');choose()
 p.keyboard.down('s');p.evaluate('qa.advance(67)');p.keyboard.up('s')
 assert stat()['state']['passed']
 move(12,-25,-math.pi/2)
 walk(4.07);check('');shot('room');key();check('info');choose()
 move(18.6,-27.78,-.5,.09);shot('board')
 key();check('info');choose()
 p.reload();wait(450);p.click('#start');wait(400);check('');assert stat()['stage']==4
 move(12,-30.7);shot('locker')
 key();check('pin')
 for c in '000':key(c)
 key('Enter');check('pin')
 for c in stat()['code']:key(c)
 key('Enter');check('story');choose()
 p.evaluate('qa.advance(100)');wait(1100);check('caught');choose()
 walk(6.2,True);check('');shot('chase')
 move(19,4.23);key();check('story');choose()
 move(2.72,12.34,1.57)
 for i in [0,1,2]:
  key();check('final')
  choose(i);wait(1050);check('ending')
  if i==0:shot('end')
  choose();wait(390)
 assert len(stat()['ends'])==3
 key('p');check('pause');choose(2);p.click('#collection');check('collection')
 print('ALL PASS',flush=True)
try:play()
except Exception:
 log();print(p.evaluate('document.body.innerText'));raise
finally:
 br.close()
 pw.stop()
