/* Lazy, single-worker analysis client. No uploads or runtime work on Home. */
(() => {
  class PbipAnalysisClient {
    constructor(url, WorkerType = globalThis.Worker) {
      this.url=url;this.WorkerType=WorkerType;this.worker=null;this.pending=null;this.sequence=0;
    }
    run(input,onProgress=()=>{}) {
      if(this.pending)return Promise.reject(new Error('An analysis is already running.'));
      return new Promise((resolve,reject)=>{
        try{
          if(!this.worker){
            if(!this.WorkerType)throw new Error('This browser does not support background analysis.');
            this.worker=new this.WorkerType(this.url);
            this.worker.onmessage=({data})=>{
              const task=this.pending;if(!task||data.id!==task.id)return;
              if(data.type==='progress'){task.onProgress(data.message);return;}
              clearTimeout(task.timer);this.pending=null;
              if(data.type==='error')task.reject(new Error(data.message));else task.resolve(data);
            };
            this.worker.onerror=event=>{event.preventDefault?.();this.fail('Background analysis could not start. Check that all app assets are available, then retry.');};
            this.worker.onmessageerror=()=>this.fail('The analysis result could not be received. Please retry.');
          }
          const id=++this.sequence;
          const timer=setTimeout(()=>this.fail('Analysis timed out. Try a smaller project or retry.'),600000);
          this.pending={id,resolve,reject,onProgress,timer};
          this.worker.postMessage({...input,id,type:'run'});
        }catch(error){this.fail(error.message);reject(error);}
      });
    }
    clearProject(){this.worker?.postMessage({type:'clear'});}
    fail(message){
      this.worker?.terminate();this.worker=null;
      if(this.pending){clearTimeout(this.pending.timer);this.pending.reject(new Error(message));this.pending=null;}
    }
  }
  globalThis.PbipAnalysisClient=PbipAnalysisClient;
})();
