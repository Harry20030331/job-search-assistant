/** Transient workspace feedback. The server owns all persistent workflow state. */
export const noticeHost = `<div id="workspace-notices"><div id="workspace-toast" role="status" aria-live="polite"></div></div>
<script>(()=>{
  const host=document.getElementById('workspace-notices');
  const toast=document.getElementById('workspace-toast');
  const interviews=document.getElementById('interview-notifications');
  if(interviews)host.append(interviews);
  const flashKey='careeros:flash';
  let timer;
  function show(message){
    if(!message)return;
    clearTimeout(timer);
    const label=document.createElement('span');
    label.textContent=message;
    const close=document.createElement('button');
    close.type='button';close.setAttribute('aria-label','Dismiss notification');close.textContent='×';
    close.onclick=()=>toast.replaceChildren();
    toast.replaceChildren(label,close);
    timer=setTimeout(()=>toast.replaceChildren(),5500);
  }
  window.careerNotice=show;
  window.careerFlash=message=>{try{sessionStorage.setItem(flashKey,message)}catch{}};
  try{const message=sessionStorage.getItem(flashKey);sessionStorage.removeItem(flashKey);show(message)}catch{}
})();</script>`;
