from playwright.sync_api import sync_playwright
from pathlib import Path
import sys
pw=sync_playwright().start()
br=pw.chromium.launch(channel='msedge',headless=True,args=['--allow-file-access-from-files','--enable-unsafe-swiftshader','--disable-background-timer-throttling'])
p=br.new_page(viewport=dict(width=1280,height=720))
p.on('pageerror',lambda e: print('ERR',e))
p.on('console',lambda m: print(m.type,m.text[:1000]) if m.type in ('warning','error') else None)
p.goto(Path(sys.argv[1] if len(sys.argv)>1 else '../最后一班嘉松线.html').resolve().as_uri()+'?qa')
def shot(name):
 p.wait_for_timeout(650)
 p.screenshot(path=name+'.jpg',quality=90)
if __name__=='__main__':
 shot('start')
 print(p.evaluate('document.body.innerText'))
 br.close()
