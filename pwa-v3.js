(()=>{
 const button=document.getElementById('installPwa');
 if(!button||!('serviceWorker' in navigator)||matchMedia('(display-mode: standalone)').matches)return;
 navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).catch(()=>{});
 const hide=()=>{button.hidden=true;button.style.display='none'};
 window.addEventListener('appinstalled',hide);
 window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();button.hidden=false;button.style.display='flex';
  button.onclick=async()=>{
   hide();await event.prompt();await event.userChoice;
  };
 });
})();
