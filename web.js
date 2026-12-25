// Version web : remplace le pont Android. Données dans IndexedDB, sauvegarde par partage de fichier.
(function(){
 let cache='',base;
 const fail=()=>{document.body.insertAdjacentHTML('afterbegin','<p style="color:#ffb454">Impossible d\u2019ouvrir tes données. Ferme puis rouvre l\u2019appli (pas en navigation privée).</p>')};
 const start=()=>{const s=document.createElement('script');s.src='app.js';document.body.appendChild(s)};
 const put=s=>{const tx=base.transaction('kv','readwrite');tx.objectStore('kv').put(s,'data');
  tx.onerror=tx.onabort=()=>alert("Impossible d'enregistrer : libère de la place sur le téléphone.")};
 window.Android={
  load:()=>cache,
  save:s=>{try{put(s);cache=s;return true}catch(e){return false}},
  exportBackup:async name=>{
   const file=new File([cache],name,{type:'application/json'}),alt=new File([cache],name,{type:'text/plain'});
   const f=navigator.canShare&&[file,alt].find(x=>navigator.canShare({files:[x]}));
   if(f){try{await navigator.share({files:[f]});exported()}catch(e){if(e.name!=='AbortError')alert('La sauvegarde a échoué.')}return}
   const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=name;a.click();exported()},
  importBackup:()=>{const i=document.createElement('input');i.type='file';i.accept='.json,application/json,text/plain';
   i.onchange=async()=>{const f=i.files[0];if(f)imported(await f.text())};i.click()}
 };
 const open=indexedDB.open('mybudget',1);
 open.onupgradeneeded=()=>open.result.createObjectStore('kv');
 open.onerror=fail;
 open.onsuccess=()=>{base=open.result;const r=base.transaction('kv').objectStore('kv').get('data');
  r.onsuccess=()=>{cache=r.result||'';start()};r.onerror=fail};
 if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();
 if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
})();
