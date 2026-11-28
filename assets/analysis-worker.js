/* Python and file I/O stay off the UI thread. Only local File objects cross in. */
let runtimePromise=null;
let loadedProject=null;
let runtime=null;
let busy=false;
const base=new URL('.',self.location.href);
const progress=(id,message)=>self.postMessage({id,type:'progress',message});
function safePath(value){
  const path=value.replace(/\\/g,'/');
  if(!path||path.startsWith('/')||path.includes(':')||path.includes('\0')||path.split('/').some(p=>p==='..'))throw new Error('Invalid project file path.');
  return '/app/work/'+path;
}
async function initialize(id){
  if(!runtimePromise){
    runtimePromise=(async()=>{
      progress(id,'Loading the local analysis runtime (first run only)…');
      importScripts(new URL('runtime/pyodide/pyodide.js',base).href);
      const py=await loadPyodide({indexURL:new URL('runtime/pyodide/',base).href});
      progress(id,'Loading the analysis agents…');
      importScripts(new URL('py-bundle.js?v=performance-2',base).href);
      if(!self.PBIP_FILES)throw new Error('The analysis bundle is unavailable.');
      const encode=new TextEncoder();
      for(const [relative,text] of Object.entries(self.PBIP_FILES)){
        const dest='/app/'+relative;
        py.FS.mkdirTree(dest.slice(0,dest.lastIndexOf('/')));py.FS.writeFile(dest,encode.encode(text));
      }
      delete self.PBIP_FILES;
      py.runPython("import sys\n[sys.path.insert(0,p) for p in ('/app','/app/scripts') if p not in sys.path]");
      runtime=py;return py;
    })().catch(error=>{runtimePromise=null;throw error;});
  }
  return runtimePromise;
}
function clearProject(){
  if(runtime)runtime.runPython("import shutil\nfrom pathlib import Path\nshutil.rmtree('/app/work',ignore_errors=True)\nshutil.rmtree('/app/output',ignore_errors=True)\nPath('/app/work_model.json').unlink(missing_ok=True)");
  loadedProject=null;
}
self.onmessage=async({data})=>{
  if(data.type==='clear'){if(!busy)clearProject();return;}
  if(data.type!=='run'||busy)return;
  busy=true;
  const {id,agent,projectId,files}=data;
  const started=performance.now();
  try{
    if(!['lineage','unused','bpa'].includes(agent))throw new Error('Unknown analysis agent.');
    const py=await initialize(id);
    const initialized=performance.now();
    const reused=loadedProject===projectId;
    if(!reused){
      clearProject();py.FS.mkdirTree('/app/work');
      progress(id,'Reading project metadata locally…');
      for(const entry of files){
        const dest=safePath(entry.path);
        py.FS.mkdirTree(dest.slice(0,dest.lastIndexOf('/')));
        py.FS.writeFile(dest,new Uint8Array(await entry.file.arrayBuffer()));
      }
      loadedProject=projectId;
    }
    const copied=performance.now();
    progress(id,'Running '+({lineage:'Data Lineage',unused:'Unused Artifacts',bpa:'Best Practice Analyzer'}[agent])+'…');
    const bridge=py.pyimport('pyagent');let proxy;
    try{
      proxy=bridge.run(agent,'/app/work');
      const result=proxy.toJs({dict_converter:Object.fromEntries});
      const metrics={agent,status:result.status,reusedProjectFiles:reused,initializeMs:Math.round(initialized-started),fileReadMs:Math.round(copied-initialized),analysisMs:Math.round(performance.now()-copied),totalMs:Math.round(performance.now()-started)};
      self.postMessage({id,type:'result',result,metrics});
    }finally{
      proxy?.destroy();bridge.destroy();
      py.runPython("import shutil\nfrom pathlib import Path\nshutil.rmtree('/app/output',ignore_errors=True)\nPath('/app/work_model.json').unlink(missing_ok=True)");
    }
  }catch(error){loadedProject=null;self.postMessage({id,type:'error',message:error.message||String(error)});}
  finally{busy=false;}
};
