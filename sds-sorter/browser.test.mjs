// End to end in headless Chrome: real PDFs go in through the file input; the page reads them with PDF.js and sorts them.
import test from 'node:test';
import assert from 'node:assert/strict';
import {serve} from '../tests/helpers.mjs';
import {withChrome} from '../tests/cdp.mjs';

test('page loads three real PDFs and sorts them', {timeout: 120000}, async () => {
  const srv = await serve();
  try {
    await withChrome(async chrome => {
      const page = await chrome.page(srv.base + '/sds-sorter/', 1500);
      await page.eval(`window.__out=null;(async()=>{
        const errs=[];addEventListener('error',e=>errs.push(String(e.message)));addEventListener('unhandledrejection',e=>errs.push(String(e.reason)));
        const dt=new DataTransfer();
        for(const n of ['acetone','glycerin','hand-soap']){const b=await (await fetch('fixtures/'+n+'.pdf')).blob();dt.items.add(new File([b],n+'.pdf',{type:'application/pdf'}));}
        const input=document.querySelector('#files');input.files=dt.files;input.dispatchEvent(new Event('change'));
        document.querySelector('#project').value='Test project';
        document.querySelector('#sort').click();
        for(let i=0;i<200&&!/Done|Stopped/.test(document.querySelector('#status').textContent);i++)await new Promise(r=>setTimeout(r,250));
        window.__out=JSON.stringify({status:document.querySelector('#status').textContent,tiles:[...document.querySelectorAll('.tile')].map(t=>t.textContent),hazard:document.querySelector('#hazard').textContent,removed:document.querySelector('#removed').textContent,review:document.querySelector('#review').textContent,errs});
      })()`);
      let out = null;
      for (let i = 0; i < 100 && !out; i++) { out = await page.eval('window.__out'); if (!out) await new Promise(r => setTimeout(r, 500)); }
      assert.ok(out, 'page did not finish sorting');
      const r = JSON.parse(out);
      assert.match(r.status, /Done/, r.status + ' ' + r.errs.join(';'));
      assert.deepEqual(r.tiles, ['1Hazard list', '0Needs review', '2Removed: no hazard', '3Total files sorted']);
      assert.match(r.hazard, /Acetone/); assert.match(r.hazard, /Flammable liquid/);
      assert.match(r.removed, /Glycerin/); assert.match(r.removed, /Hand soap/);
      assert.deepEqual(r.errs, []);
      assert.ok(!/github\.io|fire.?toolshed/i.test(await page.dom()), 'page carries no link to the tool shed');
      await page.close();
    });
  } finally { await srv.close(); }
});
