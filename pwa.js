'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const installButton=$('installApp'), dialog=$('installDialog'), closeDialog=$('closeInstall');
  const toggle=$('openControls'), panel=$('controlsPanel'), backdrop=$('controlsBackdrop'), close=$('closeControls');
  const mobile=matchMedia('(max-width: 800px)');
  const standalone=matchMedia('(display-mode: standalone)');
  let deferredPrompt=null, installed=false, previousFocus=null;

  function setPanel(open, restore=true) {
    open = Boolean(open && mobile.matches);
    if (open) previousFocus=document.activeElement;
    document.body.classList.toggle('controls-open', open);
    toggle.setAttribute('aria-expanded',String(open));
    backdrop.hidden=!open;
    if (mobile.matches) {
      panel.setAttribute('aria-hidden',String(!open));
      panel.inert=!open;
    } else {
      panel.removeAttribute('aria-hidden');
      panel.inert=false;
    }
    if(open) close.focus({preventScroll:true});
    else if(restore&&previousFocus&&mobile.matches)previousFocus.focus({preventScroll:true});
  }
  toggle.addEventListener('click',()=>setPanel(!document.body.classList.contains('controls-open')));
  close.addEventListener('click',()=>setPanel(false));
  backdrop.addEventListener('click',()=>setPanel(false));
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&document.body.classList.contains('controls-open'))setPanel(false)});
  const changeLayout=()=>setPanel(false,false);
  if(mobile.addEventListener)mobile.addEventListener('change',changeLayout);else mobile.addListener(changeLayout);
  // Selecting a landmark or selecting a Julia parameter returns to the canvas.
  $('presets').addEventListener('click',event=>{if(event.target.closest('button'))setPanel(false)});
  $('pick').addEventListener('click',()=>setPanel(false));
  setPanel(false,false);

  function updateInstall(){
    installButton.hidden=installed||standalone.matches||navigator.standalone===true;
  }
  window.addEventListener('beforeinstallprompt',event=>{
    event.preventDefault();deferredPrompt=event;updateInstall();
  });
  window.addEventListener('appinstalled',()=>{deferredPrompt=null;installed=true;updateInstall()});
  if(standalone.addEventListener)standalone.addEventListener('change',updateInstall);else standalone.addListener(updateInstall);
  installButton.addEventListener('click',async()=>{
    if(deferredPrompt){
      try{
        await deferredPrompt.prompt();
        const choice=await deferredPrompt.userChoice;
        if(choice.outcome==='accepted')installed=true;
        deferredPrompt=null;updateInstall();
        return;
      }catch(e){deferredPrompt=null}
    }
    if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
  });
  closeDialog.addEventListener('click',()=>dialog.close());
  $('doneInstall').addEventListener('click',()=>dialog.close());
  updateInstall();

  function connection(){
    const status=$('connectionStatus');
    status.textContent=navigator.onLine?'Online':'Offline';
    status.classList.toggle('is-offline',!navigator.onLine);
  }
  window.addEventListener('online',connection);
  window.addEventListener('offline',connection);
  connection();

  if('serviceWorker' in navigator && window.isSecureContext){
    let offlineReady=false;
    const updateCacheStatus=()=>{
      $('offlineStatus').textContent = offlineReady?'Ready to use offline':'Preparing offline access…';
    };
    updateCacheStatus();
    navigator.serviceWorker.register('./sw.js', {scope:'./'}).then(async registration=>{
      await navigator.serviceWorker.ready;
      offlineReady=true;updateCacheStatus();
      // If an update takes control, notify the user rather than discarding a deep zoom.
      let wasControlled=Boolean(navigator.serviceWorker.controller);
      navigator.serviceWorker.addEventListener('controllerchange',()=>{
        if(wasControlled)$('appUpdate').hidden=false;
        wasControlled=true;
      });
      $('reloadApp').addEventListener('click',()=>location.reload());
    }).catch(()=>{
      $('offlineStatus').textContent='Offline setup unavailable. Open over HTTPS.';
    });
  }else{
    $('offlineStatus').textContent='Offline installation requires HTTPS or localhost.';
  }
})();
