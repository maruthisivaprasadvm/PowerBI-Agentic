/* Power BI Agentic — online. Runs the Python parsers in-browser via Pyodide.
   Nothing is uploaded: files are read in the page and parsed in WebAssembly. */
(() => {
  const $ = id => document.getElementById(id);
  const assetBase = new URL('.', document.currentScript.src);
  const esc = t => (''+(t==null?'':t)).replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));

  const agentIcon = paths => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
  const AGENTS = [
    { agent:'lineage', icon:agentIcon('<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="15" y="15" width="6" height="6" rx="1"/><path d="M6 9v9h9M9 6h9v9"/>'), cls:'lineage', title:'Data Lineage',
      summary:'Trace dependencies', desc:'Trace sources, tables, measures and visuals. Explore dependencies, security and report bookmarks.' },
    { agent:'unused', icon:agentIcon('<path d="M5 4h14v17H5zM8 8h8M8 12h5M8 16h3"/>'), cls:'unused', title:'Unused Artifacts',
      summary:'Find unused objects', desc:'Find unused model artifacts and review their usage before deciding what to remove.' },
    { agent:'bpa', icon:agentIcon('<path d="M4 20V10h4v10M10 20V4h4v16M16 20V7h4v13"/>'), cls:'bpa', title:'Best Practice Analyzer',
      summary:'Review model quality', desc:'Review best-practice rule outcomes, severity, affected objects and remediation guidance.' },
  ];

  let chosen = [];          // [{path, file}]
  const reports = {};       // agent -> {html, filename, title} — results shown in-page
  const sampleReports = {};
  let reportContext = 'sample';
  const sampleLoads = new Map(), sampleStates = new Map();
  let activeReport = null;
  let currentView = 'home';
  let runningAgent = null;
  let projectLabel = '';
  let selectedAgent = null;
  let projectRevision = 0;
  let projectReady = false;
  const analysis = new PbipAnalysisClient(new URL('analysis-worker.js?v=performance-2', assetBase));
  const frameObservers = new Map();
  const agentMeta = a => AGENTS.find(x=>x.agent===a);
  const frameId = (context, agent) => 'reportFrame-'+context+'-'+agent;
  const currentFrame = () => activeReport ? document.getElementById(frameId(reportContext, activeReport)) : null;
  const reportFor = (context, agent) => (context==='sample'?sampleReports:reports)[agent];

  /* ---------- theme ---------- */
  (function theme(){
    const r=document.documentElement, b=$('themeToggle');
    const paint=()=>{const d=r.getAttribute('data-theme')==='dark';
      b.querySelector('.ico').textContent=d?'☀️':'🌙'; b.querySelector('.lbl').textContent=d?'Light':'Dark';};
    paint();
    b.onclick=()=>{const n=r.getAttribute('data-theme')==='dark'?'light':'dark';
      r.setAttribute('data-theme',n); try{localStorage.setItem('pbai-theme',n);}catch(e){} paint();
      syncFrameTheme(n);};   // keep an open in-page report in step with the app's theme
  })();
  // The report viewer is a same-origin iframe, so we can push theme changes into it live.
  function syncFrameTheme(theme){
    document.querySelectorAll('.report-frame').forEach(f=>{
      try{f.contentDocument.documentElement.setAttribute('data-theme',theme);fitFrame(f);}catch(e){}
    });
  }

  /* ---------- agent cards ---------- */
  $('agents').innerHTML = AGENTS.map(a=>`
    <div class="agent-card" id="agent-${a.agent}" data-agent="${a.agent}">
      <label class="agent-choice">
        <input class="agent-radio" type="radio" name="analysisAgent" value="${a.agent}" aria-labelledby="agent-title-${a.agent}" aria-describedby="agent-desc-${a.agent}">
        <span class="agent-ic ${a.cls}">${a.icon}</span>
        <span class="agent-name" id="agent-title-${a.agent}">${esc(a.title)}</span>
        <span class="agent-desc" id="agent-desc-${a.agent}">${a.summary}</span>
      </label>
      <div class="agent-result"></div>
    </div>`).join('');
  document.querySelectorAll('.agent-radio').forEach(radio=>{
    radio.onchange=()=>{selectedAgent=radio.value;updateLaunchpad();};
  });
  $('runSelected').onclick=()=>runAgent(selectedAgent);
  function updateLaunchpad(){
    document.querySelectorAll('.agent-card').forEach(card=>{
      const selected=card.dataset.agent===selectedAgent;
      card.classList.toggle('is-selected',selected);card.querySelector('.agent-radio').checked=selected;
    });
    $('runSelected').disabled=!projectReady||!selectedAgent||!!runningAgent;
    $('agentRun').disabled=reportContext!=='project'||!projectReady||!!runningAgent;
  }

  /* ---------- file selection ---------- */
  function setChosen(files, label){
    const hadInput=files.length>0;
    // Do not copy images, binaries, Desktop caches or Git history into WASM memory.
    files=files.filter(f=>!/(^|\/)(?:\.pbi|\.git|node_modules|_ProjectBackups)(\/|$)/i.test(f.path.replace(/\\/g,'/'))&&/\.(?:tmdl|json|pbip|pbir|pbism|zip)$/i.test(f.path));
    chosen = files;
    projectRevision++;analysis.clearProject();
    projectReady=files.some(f=>/(^|[\\/])model\.tmdl$/i.test(f.path))||files.some(f=>/\.zip$/i.test(f.path));
    projectLabel = label || '';
    // a new model means a fresh start — show only current data, drop any prior results
    document.querySelectorAll('.agent-result').forEach(el=>el.innerHTML='');
    for(const k in reports) delete reports[k];
    document.querySelectorAll('.report-frame[data-context="project"]').forEach(frame=>{
      frameObservers.get(frame)?.disconnect();frameObservers.delete(frame);frame.remove();
    });
    reportContext=files.length?'project':'sample';
    if(!files.length)selectedAgent=null;
    activeReport=null;
    $('reportView').hidden=true;
    $('clearProject').hidden=!hadInput;
    clearStatus();
    const box=$('chosen');
    $('projectName').textContent=projectLabel||'No project selected';
    $('projectFileCount').hidden=!files.length;
    $('projectFileCount').textContent=files.length?`${files.length} metadata file${files.length!==1?'s':''}`:'';
    if(!files.length){box.hidden=!hadInput;box.textContent=hadInput?'No supported metadata found. Choose a PBIP folder containing model.tmdl, or drop a project ZIP.':'';showView(currentView,false);return;}
    // The agents need the data model (model.tmdl, inside the *.SemanticModel folder).
    // Warn early if the selection has no model — e.g. only the .Report folder was picked.
    // A .zip/.pbip archive is extracted at run time, so we can't inspect it here — don't warn.
    const warn = projectReady ? '' :
      '<b>No data model found.</b> Choose the parent project folder containing the .SemanticModel folder.';
    box.hidden=!warn;box.innerHTML=warn;
    showView(currentView,false);
  }
  const fromInput = list => [...list].map(f=>({path:(f.webkitRelativePath||f.name), file:f}));

  $('pickFolder').onclick=()=>$('folder').click();
  $('folder').onchange=()=>{ const f=fromInput($('folder').files);
    if(f.length) setChosen(f, f[0].path.split('/')[0]||'PBIP project'); };

  /* ---------- single-page navigation / explicit project reset ---------- */
  // Load prebuilt public examples without starting Pyodide or touching uploaded files.
  function loadSamples(agent){
    if(sampleLoads.has(agent))return;
    sampleStates.set(agent,'loading');
    sampleLoads.set(agent,new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=new URL('samples/'+agent+'.js?v=performance-2',assetBase).href;
      script.onload=()=>{
        const data=window.PBIP_SAMPLES;
        if(typeof data?.[agent]?.html!=='string'){
          script.remove();reject(new Error('Sample reports are unavailable.'));return;
        }
        resolve(data[agent]);delete data[agent];
      };
      script.onerror=()=>{script.remove();reject(new Error('Could not load the Contoso samples.'));};
      document.head.appendChild(script);
    }).then(data=>{
      sampleReports[agent]=data;sampleStates.set(agent,'ready');
      if(reportContext==='sample')showView(currentView,false);
    }).catch(()=>{
      sampleLoads.delete(agent);sampleStates.set(agent,'error');
      if(reportContext==='sample')showView(currentView,false);
    }));
  }
  function showView(view, updateLocation=true){
    currentView=agentMeta(view)?view:'home';
    const meta=agentMeta(currentView), home=currentView==='home';
    updateLaunchpad();
    $('homeView').hidden=!home;$('agentView').hidden=home;
    $('workspaceTitle').textContent=home?'':meta.title;
    $('workspaceTitle').hidden=home;$('workspaceDivider').hidden=home;
    document.querySelectorAll('.workspace-rail .rail-link').forEach(link=>{
      const active=link.hash===(home?'#start':'#agent-'+currentView);
      link.classList.toggle('active',active);
      if(active)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
      const agent=link.hash.replace('#agent-','');
      link.classList.toggle('has-report',!!reports[agent]);
    });
    if(!home){
      const sample=reportContext==='sample';
      if(sample&&!reportFor('sample',currentView)&&!sampleStates.has(currentView))loadSamples(currentView);
      const sampleState=sampleStates.get(currentView)||'idle';
      $('agentTitle').textContent=meta.title;$('agentDescription').textContent=meta.desc;
      $('contextSample').setAttribute('aria-pressed',String(sample));
      $('contextProject').setAttribute('aria-pressed',String(!sample));
      $('projectSummary').classList.toggle('sample-summary',sample);
      $('projectSummary').textContent=sample?'Contoso — Sample data':(chosen.length?`${projectLabel} — Your project · ${chosen.length} files`:'Your project — No folder selected');
      $('agentEmptyTitle').textContent=sample?(sampleState==='error'?'Sample unavailable':'Loading Contoso sample…'):(chosen.length?'Ready to analyze':'Choose a project to get started');
      $('agentEmptyText').textContent=sample?(sampleState==='error'?'The sample report could not be loaded. Try again.':'Opening the built-in example; no folder or analysis run is required.'):(chosen.length?`Run ${meta.title} using your selected project.`:'Select your PBIP folder on Home. The same project is shared by all three agents.');
      $('emptyChooseFolder').hidden=sample||!!chosen.length;
      $('retrySample').hidden=!sample||sampleState!=='error';
      $('agentRun').hidden=sample;
      $('agentRun').textContent=(reports[currentView]?'Run again':'Run agent')+' →';
      activeReport=reportFor(reportContext,currentView)?currentView:null;
      $('reportView').hidden=!activeReport;$('agentEmpty').hidden=!!activeReport;
      document.querySelectorAll('.report-frame').forEach(f=>f.hidden=f.dataset.agent!==currentView||f.dataset.context!==reportContext);
      if(activeReport) mountReport(currentView);
    }
    if(updateLocation){
      const hash=home?'#start':'#agent-'+currentView;
      if(location.hash!==hash)history.pushState(null,'',hash);
      window.scrollTo({top:0,behavior:'instant'});
    }
  }
  document.querySelectorAll('.workspace-rail a').forEach(link=>link.onclick=ev=>{
    ev.preventDefault();showView(link.hash.replace('#agent-','').replace('#',''));
  });
  const viewFromHash=()=>showView(location.hash.replace('#agent-','').replace('#',''),false);
  window.addEventListener('hashchange',viewFromHash);
  function resetApp(){
    setChosen([]);
    const fi=$('folder'); if(fi) fi.value='';   // allow re-picking the same folder
    showView('home');
  }
  $('clearProject').onclick=resetApp;
  $('homeBtn').onclick=()=>showView('home');
  $('projectHome').onclick=()=>showView('home');
  $('contextSample').onclick=()=>{reportContext='sample';showView(currentView,false);};
  $('contextProject').onclick=()=>{reportContext='project';showView(currentView,false);};
  $('retrySample').onclick=()=>{sampleStates.delete(currentView);showView(currentView,false);};
  $('emptyChooseFolder').onclick=()=>{showView('home');$('pickFolder').focus();};
  $('agentRun').onclick=()=>runAgent(currentView);
  const brand=$('brandHome');
  brand.onclick=()=>showView('home');
  brand.onkeydown=e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); showView('home'); } };

  const dz=$('drop');
  ['dragenter','dragover'].forEach(e=>dz.addEventListener(e,ev=>{ev.preventDefault();dz.classList.add('drag');}));
  ['dragleave','drop'].forEach(e=>dz.addEventListener(e,ev=>{ev.preventDefault();dz.classList.remove('drag');}));
  dz.addEventListener('drop',ev=>{
    if(runningAgent)return;
    const files=[...(ev.dataTransfer.files||[])];
    if(files.length){ setChosen(files.map(f=>({path:f.name,file:f})), files.length===1?files[0].name:files.length+' files'); }
  });

  /* ---------- status ---------- */
  function status(html, spin){
    const s=$('status'); s.hidden=false;
    s.innerHTML=(spin?'<span class="spin"></span>':'')+html;
  }
  function clearStatus(){ $('status').hidden=true; }

  /* ---------- run ---------- */
  async function runAgent(agent){
    if(runningAgent||!agentMeta(agent))return;
    selectedAgent=agent;reportContext='project';
    showView(agent);
    if(!projectReady){ status('<span class="pill err">No model</span> Choose a valid PBIP project folder on Home first.',false);return; }
    runningAgent=agent;
    updateLaunchpad();
    $('agentView').setAttribute('aria-busy','true');
    document.querySelectorAll('.run,#pickFolder,#clearProject').forEach(b=>b.disabled=true);
    try{
      const response=await analysis.run({agent,projectId:projectRevision,files:chosen},message=>status(esc(message),true));
      const res=response.result;
      console.info('PBAI analysis metrics '+JSON.stringify(response.metrics));
      if(res.status==='ok'){ clearStatus(); showResult(agent, res); openReport(agent, res); }
      else { status('<span class="pill err">Couldn’t run</span> '+esc(res.message||'Unknown error'), false); }
    }catch(e){
      status('<span class="pill err">Error</span> '+esc(e.message||e), false);
    }finally{
      runningAgent=null;
      $('agentView').setAttribute('aria-busy','false');
      document.querySelectorAll('.run,#pickFolder,#clearProject').forEach(b=>b.disabled=false);
      updateLaunchpad();
    }
  }

  function showResult(agent, res){
    const card=document.querySelector(`.agent-card[data-agent="${agent}"] .agent-result`);
    if(!card) return;
    const s=res.stats||{};
    let line='';
    if(agent==='lineage') line=`${s.nodes||0} nodes · ${s.edges||0} edges · ${s.visuals||0} visuals`;
    else if(agent==='unused') line=`${s.totalScanned||0} scanned · ${s.totalUnused||0} unused`;
    else if(agent==='bpa') line=`${s.total||0} rules · ${s.passed||0} passed · ${s.failed||0} failed`;
    card.innerHTML=`<div class="rez">
      <span class="pill ok">done</span>
      <span class="rez-stats">${esc(line)}</span>
      <a class="rep" href="#agent-${agent}">View report →</a>
    </div>`;
    card.querySelector('.rep').onclick=(ev)=>{ev.preventDefault();showReport(agent);};
  }

  /* ---------- in-page report viewer ---------- */
  // store the result and show it in the in-page viewer (no new tab)
  function openReport(agent, res){
    reports[agent]={html:res.html, filename:res.filename, title:agentMeta(agent).title};
    const oldFrame=document.getElementById(frameId('project',agent));
    if(oldFrame){frameObservers.get(oldFrame)?.disconnect();frameObservers.delete(oldFrame);oldFrame.remove();}
    showView(currentView,false);
  }
  function showReport(agent){reportContext='project';showView(agent);}
  function mountReport(agent){
    let f=document.getElementById(frameId(reportContext,agent));
    if(!f){
      f=document.createElement('iframe');f.id=frameId(reportContext,agent);
      f.dataset.agent=agent;f.dataset.context=reportContext;f.className='report-frame';
      f.title=agentMeta(agent).title+(reportContext==='sample'?' — Contoso sample':' — Your project');
      f.style.height='300px';f.onload=()=>setupFrame(f);
      $('reportFrames').appendChild(f);
      let html=reportFor(reportContext,agent).html;
      if(reportContext==='sample')html=html.replace('<head>','<head><base href="'+assetBase.href.replace(/&/g,'&amp;').replace(/"/g,'&quot;')+'">');
      f.srcdoc=html;
    }
    f.hidden=false;
    fitFrame(f);
  }

  // Grow the iframe to fit its content so there is NO inner scrollbar — the whole page
  // scrolls as one. (The reports are standalone full-page docs; embedded, we flatten them.)
  function fitFrame(f){
    if(!f||f.hidden||$('agentView').hidden)return;
    try{
      const d=f.contentDocument; if(!d) return;
      // Root scrollHeight is at least the iframe viewport height. Measuring it
      // and adding padding repeatedly would grow the frame on every view switch.
      const h=d.body?Math.ceil(Math.max(d.body.scrollHeight,d.body.getBoundingClientRect().height)):0;
      if(h&&Math.abs(f.getBoundingClientRect().height-(h+2))>1)f.style.height=(h+2)+'px';
    }catch(e){}
  }

  function setupFrame(f){
    let d; try{ d=f.contentDocument; }catch(e){ return; }
    if(!d) return;
    if(d.querySelector('.rail')) d.documentElement.style.setProperty('--workspace-vh',(window.innerHeight/100)+'px');
    // These lineage panels are sized in viewport units (62/64vh). In a content-tall iframe
    // that would balloon and loop, so pin them to pixels — they keep a small internal scroll
    // while everything else flows into the single page scrollbar.
    if(d.head && !d.getElementById('pbai-embed-fix')){
      const s=d.createElement('style'); s.id='pbai-embed-fix';
      // The host owns cross-agent navigation. Keep report tabs; hide its duplicate rail/header.
      s.textContent=d.querySelector('.rail')?'.rail,body>header{display:none!important}body>.shell,body>.wrap,footer{margin-left:0!important}':'.list{max-height:520px!important}.graphwrap{max-height:560px!important}';
      d.head.appendChild(s);
    }
    fitFrame(f);
    // re-fit whenever the report's own content changes height (tab switch, search, expand/collapse)
    frameObservers.get(f)?.disconnect();
    try{const observer=new ResizeObserver(()=>fitFrame(f));if(d.body)observer.observe(d.body);frameObservers.set(f,observer);}catch(e){}
    try{ d.addEventListener('click',()=>requestAnimationFrame(()=>fitFrame(f))); }catch(e){}
    syncFrameTheme(document.documentElement.getAttribute('data-theme'));
  }
  window.addEventListener('resize',()=>{
    const f=currentFrame();
    try{const d=f&&f.contentDocument;if(d&&d.querySelector('.rail')){d.documentElement.style.setProperty('--workspace-vh',(window.innerHeight/100)+'px');fitFrame(f);}}catch(e){}
  });

  viewFromHash();
})();
