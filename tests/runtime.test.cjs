/* Executes the production worker handler with real local WASM/Python.
   importScripts is adapted to Node filesystem reads; no analysis results are mocked. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {pathToFileURL,fileURLToPath}=require('node:url');
const {loadPyodide}=require('../assets/runtime/pyodide/pyodide.js');
test('real WASM: agents, project cache, invalid input, cleanup and recovery',{timeout:120000},async()=>{
  const replies=[],records=[];let reads=0,py;
  const context={URL,TextEncoder,performance,console,
    location:{href:pathToFileURL(path.resolve('assets/analysis-worker.js')).href},
    postMessage(message){if(message.type!=='progress')replies.push(message);},
    importScripts(url){
      if(url.includes('runtime/pyodide/pyodide.js'))context.loadPyodide=async(options)=>py=await loadPyodide({...options,indexURL:fileURLToPath(options.indexURL)});
      else vm.runInContext(fs.readFileSync(fileURLToPath(new URL(url)),'utf8'),context);
    }};
  context.self=context;vm.createContext(context);vm.runInContext(fs.readFileSync('assets/analysis-worker.js','utf8'),context);
  function filesAt(root){
    const files=[];function walk(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
      if(entry.name==='.pbi'||entry.name.endsWith('.png'))continue;
      const name=path.join(dir,entry.name);if(entry.isDirectory())walk(name);else{
        const content=fs.readFileSync(name);files.push({path:path.relative(root,name).split(path.sep).join('/'),file:{async arrayBuffer(){reads++;return Uint8Array.from(content).buffer;}}});
      }
    }}walk(root);return files;
  }
  const full=filesAt(path.resolve('output/validation/fixtures/ContosoProject'));
  let id=0;
  async function run(agent,projectId,files){await context.onmessage({data:{type:'run',id:++id,agent,projectId,files}});const reply=replies.pop();assert(reply);if(reply.metrics)records.push(reply.metrics);return reply;}
  const lineage=await run('lineage',1,full);assert.equal(lineage.result.status,'ok',JSON.stringify(lineage));
  assert.equal(lineage.result.stats.nodes,93);assert.equal(lineage.result.stats.visuals,48);const firstReads=reads;
  const unused=await run('unused',1,[]);assert.equal(unused.result.stats.totalUnused,11);assert.equal(reads,firstReads);assert.equal(unused.metrics.reusedProjectFiles,true);
  const bpa=await run('bpa',1,[]);assert.equal(bpa.result.stats.passed,58);assert.equal(bpa.result.stats.failed,27);
  assert.equal(py.FS.analyzePath('/app/output').exists,false);
  assert.equal(py.FS.analyzePath('/app/work_model.json').exists,false);
  const bad=await run('lineage',2,[{path:'../escape',file:{arrayBuffer(){throw Error('must not be read');}}}]);assert.equal(bad.type,'error');assert.match(bad.message,/Invalid project file/);
  const broken=await run('lineage',3,filesAt(path.resolve('output/validation/fixtures/CorruptZip')));assert.equal(broken.result.status,'error');
  const recovered=await run('lineage',4,full);assert.equal(recovered.result.stats.nodes,93);
  const zipFiles=filesAt(path.resolve('output/validation/fixtures/ZipProject'));
  const zipped=await run('lineage',5,zipFiles);assert.equal(zipped.result.status,'ok');assert.equal(zipped.result.stats.nodes,93);assert.equal(zipped.result.stats.visuals,48);
  await context.onmessage({data:{type:'clear'}});assert.equal(py.FS.analyzePath('/app/work').exists,false);
  assert.equal(py.FS.analyzePath('/app/work_model.json').exists,false);
  fs.mkdirSync('output/validation',{recursive:true});fs.writeFileSync('output/validation/wasm-results.json',JSON.stringify(records,null,2));
  console.log('WASM measurements (ms): '+JSON.stringify(records));
});
