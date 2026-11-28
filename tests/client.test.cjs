const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function setup(){
  class WorkerStub{
    constructor(){this.messages=[];WorkerStub.last=this;}
    postMessage(message){this.messages.push(message);}
    terminate(){this.terminated=true;}
    reply(data){this.onmessage({data});}
  }
  const context={setTimeout,clearTimeout};vm.createContext(context);
  vm.runInContext(fs.readFileSync('assets/analysis-client.js','utf8'),context);
  return {client:new context.PbipAnalysisClient('worker.js',WorkerStub),WorkerStub};
}
test('runtime worker is lazy and clear does not start one',()=>{
  const {client,WorkerStub}=setup();client.clearProject();assert.equal(WorkerStub.last,undefined);
});
test('worker progress, result correlation and re-use',async()=>{
  const {client,WorkerStub}=setup(),progress=[];
  const result=client.run({agent:'lineage'},message=>progress.push(message));const worker=WorkerStub.last;
  worker.reply({id:999,type:'result',result:'wrong'});
  worker.reply({id:1,type:'progress',message:'loading'});worker.reply({id:1,type:'result',result:'ok'});
  assert.equal((await result).result,'ok');assert.deepEqual(progress,['loading']);
  const again=client.run({agent:'bpa'});assert.equal(WorkerStub.last,worker);
  worker.reply({id:2,type:'result',result:'again'});assert.equal((await again).result,'again');
});
test('parallel runs are rejected and do not corrupt the running result',async()=>{
  const {client,WorkerStub}=setup();const first=client.run({});await assert.rejects(client.run({}),/already running/);
  WorkerStub.last.reply({id:1,type:'result',result:1});assert.equal((await first).result,1);
});
test('worker failure releases state and permits retry',async()=>{
  const {client,WorkerStub}=setup();const failed=client.run({});const old=WorkerStub.last;
  old.onerror({preventDefault(){}});await assert.rejects(failed,/could not start/);assert(old.terminated);
  const retried=client.run({});assert.notEqual(WorkerStub.last,old);
  WorkerStub.last.reply({id:2,type:'result',result:2});assert.equal((await retried).result,2);
});
