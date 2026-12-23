import pathlib; pathlib.Path("evidence").mkdir(exist_ok=True)
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.getenv('CHROME'),args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':844})
 errors=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 def shot(n):
  assert p.evaluate('document.body.scrollWidth')<=390
  p.screenshot(path='evidence/'+n+'.png',full_page=True)
 def hit(t):p.locator('[data-to="'+t+'"]').first.click(timeout=3000)
 def check(t):assert t in p.locator('body').inner_text(),t
 def submit():p.locator('form button').click()
 p.goto('http://127.0.0.1:8765');p.wait_for_selector('h1',timeout=4000);shot('welcome');hit('signin');submit();hit('Morning');shot('home');hit('Evening');check('Evening study kit')
 hit('borrow');hit('take0');shot('normal');p.wait_for_timeout(12300);check('Choose a pickup');shot('hesitation')
 for i in range(3):submit()
 check('Select a building');shot('contrast');p.click('#contrast')
 p.select_option('select',label='Building A');submit();check('Nothing has been sent');shot('empty');hit('review');shot('review');hit('send');hit('track');check('Pending');shot('requests')
 hit('reminder');hit('return');check('Returned');hit('home');hit('offer');hit('publish');hit('offers');hit('decline');check('Still available');hit('offers');hit('publish');hit('offers');hit('accept');check('Calculator reserved');shot('reserved')
 hit('home');hit('browse');shot('browse');hit('picker');hit('help0');hit('reply');submit();hit('confirm');check('130 points');shot('score');p.click('#log');p.wait_for_selector('.entry');check('hesitation');check('auto contrast');shot('activity')
 p.reload();p.wait_for_selector('h1');hit('signin');submit();check('130 points');hit('track');check('Pending')
 assert not errors,errors
 print('PASS')
