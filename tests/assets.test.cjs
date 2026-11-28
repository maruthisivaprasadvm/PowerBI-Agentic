const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const read=p=>fs.readFileSync(p,'utf8');
test('browser Python bundle exactly matches every source file',()=>{
  const box={};vm.runInNewContext(read('assets/py-bundle.js'),box);
  const manifest=JSON.parse(read('assets/manifest.json'));
  assert.deepEqual(Object.keys(box.PBIP_FILES).sort(),manifest.slice().sort());
  // Python's text reader normalizes Windows source line endings.
  for(const file of manifest)assert.equal(box.PBIP_FILES[file],read(file).replace(/\r\n/g,'\n'),file);
});
test('Home has no eager runtime, analysis bundle or sample requests',()=>{
  const scripts=[...read('index.html').matchAll(/<script[^>]+src="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(scripts.length,2);assert(scripts.some(s=>s.startsWith('assets/analysis-client.js')));
  assert(!scripts.some(s=>/py-bundle|pyodide|samples\//.test(s)));
  for(const src of scripts)assert(fs.existsSync(src.split('?')[0]));
});
test('each Contoso sample loads independently and shares cached fonts',()=>{
  const manifest=JSON.parse(read('assets/samples/manifest.json'));
  for(const [agent,limit] of Object.entries({lineage:150000,unused:60000,bpa:100000})){
    const file='assets/samples/'+agent+'.js',code=fs.readFileSync(file),box={};
    vm.runInNewContext(code.toString(),box);assert.deepEqual(Object.keys(box.PBIP_SAMPLES),[agent]);
    const html=box.PBIP_SAMPLES[agent].html;
    assert(html.includes('Contoso — Sample data'));assert(!html.includes('data:font/woff2;base64'));
    assert.equal((html.match(/@font-face/g)||[]).length,4);
    assert(code.length<limit,agent+' exceeds sample payload budget');
    assert.equal(code.length,manifest[agent].bytes);
    assert.equal(crypto.createHash('sha256').update(code).digest('hex'),manifest[agent].sha256);
    for(const script of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g))new Function(script[1]);
    assert(!/repDownload|Download HTML|Download lineage JSON|\bdownload\s*=/i.test(html));
  }
});
test('vendored runtime bytes match the pinned integrity manifest',()=>{
  const root='assets/runtime/pyodide/',manifest=JSON.parse(read(root+'manifest.json'));
  assert.equal(manifest.version,'0.26.4');assert(manifest.source.startsWith('https://registry.npmjs.org/pyodide/'));
  for(const [file,expected] of Object.entries(manifest.files)){
    const bytes=fs.readFileSync(root+file);assert.equal(bytes.length,expected.bytes,file);
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),expected.sha256,file);
  }
  assert(Object.keys(manifest.files).some(f=>f.includes('LICENSE-PYODIDE')));
});
test('application and all generated review report scripts parse',()=>{
  for(const file of ['assets/app.js','assets/analysis-client.js','assets/analysis-worker.js'])new Function(read(file));
  for(const file of fs.readdirSync('output/ui-review').filter(f=>/^(canvas|unused|bpa)-(preview|stress|empty)\.html$/.test(f))){
    const html=read('output/ui-review/'+file);
    for(const script of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g))new Function(script[1]);
    assert(!/Download HTML|Download lineage JSON|repDownload/.test(html),file);
  }
});
