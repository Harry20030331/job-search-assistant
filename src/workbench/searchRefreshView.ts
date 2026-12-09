const panel = `<section class="search-refresh" aria-label="Job updates"><div class="search-refresh-copy"><p><span id="search-last-updated">Checking updates…</span><span id="search-new-count"></span></p><p id="search-refresh-message" role="status" aria-live="polite"></p></div><button type="button" id="refresh-jobs" disabled>Refresh jobs <span aria-hidden="true">↻</span></button></section>`;
const styles = `<style>.search-refresh{display:flex;align-items:center;justify-content:space-between;gap:24px;margin:0 0 20px;padding:12px 0;background:#ffffff;border:0;border-radius:0;color:#404040;font:12px/1.7 Inter,Arial,sans-serif}.search-refresh-copy{min-width:0}.search-refresh strong{font-weight:600;font-size:12px}.search-refresh .search-source{font-size:11px;color:#737373;margin-left:10px;text-decoration:none}.search-refresh .search-source:hover{text-decoration:underline}.search-refresh p{margin:4px 0 0;overflow-wrap:anywhere}.search-refresh #search-new-count{color:#404040;margin-left:12px}.search-refresh .search-cadence{color:#737373;font-size:11px}.search-refresh #search-refresh-message{color:#737373}.search-refresh #search-refresh-message:empty{display:none}.search-refresh button{min-height:40px;flex-shrink:0;border:1px solid #d4d4d4;border-radius:8px;background:#f5f5f5;color:#404040;font:550 12px Inter,Arial,sans-serif;padding:8px 12px;cursor:pointer}.search-refresh button:disabled{opacity:.55;cursor:default}.search-refresh button:focus-visible{outline:2px solid #171717;outline-offset:3px}@media(max-width:600px){.search-refresh{align-items:stretch;flex-direction:column;gap:12px;padding:16px}.search-refresh button{align-self:flex-start}.search-refresh #search-new-count{display:block;margin-left:0}}</style>`;
const script = `<script>(()=>{
const button=document.getElementById('refresh-jobs'),message=document.getElementById('search-refresh-message');let busy=false,state=null,requestId=crypto.randomUUID();
function render(d){
  let previous=state?.lastUpdatedAt;
  try{
    const key='careeros:shortlist-update';
    if(!state && sessionStorage.getItem(key)!==null)previous=sessionStorage.getItem(key);
    sessionStorage.setItem(key,d.lastUpdatedAt||'');
  }catch{}
  if(previous!==undefined && d.lastUpdatedAt && previous!==d.lastUpdatedAt){
    window.careerNotice?.(d.newJobs===0?'Shortlist is up to date':d.newJobs+' new '+(d.newJobs===1?'job':'jobs')+' added');
  }
  state=d;button.disabled=busy||(d.manualEnabled===undefined?(d.inProgress||!d.connected||!d.hasPreferences):!d.manualEnabled);button.textContent=d.inProgress?'Updating…':'Refresh jobs ↻';document.getElementById('search-last-updated').textContent=d.lastUpdatedAt?'Last updated '+new Date(d.lastUpdatedAt).toLocaleString():'Not updated yet';document.getElementById('search-new-count').textContent=d.lastUpdatedAt?d.newJobs+' new to shortlist':'';message.textContent=d.message||(!d.hasPreferences?'Set your preferences to refresh jobs.':d.manualBlockedReason||d.pausedReason||(!d.currentProfileMatched&&d.lastUpdatedAt?'Profile changed. Refresh to update matches.':''))}
async function refresh(){try{const r=await fetch('/api/search/refresh');if(!r.ok)throw Error();render(await r.json())}catch{button.disabled=true;message.textContent='Update status is unavailable. Your saved shortlist is still available.'}}
button.addEventListener('click',async()=>{if(button.disabled||!state)return;if([...document.querySelectorAll('form')].some(form=>form.dataset.dirty==='true')){message.textContent='Save your edits before refreshing jobs.';return}busy=true;button.disabled=true;message.textContent='Starting an update…';try{const r=await fetch('/api/search',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({requestId,token:state.contextToken})});const d=await r.json();if(!r.ok)throw Error(d.error==='matching_context_changed'?'Your inputs changed. Wait for the status to refresh, then try again.':d.error==='runner_unavailable'?'Reconnect Codex to refresh jobs.':'Could not start this update. Your saved results are unchanged.');requestId=crypto.randomUUID();busy=false;await refresh()}catch(e){message.textContent=e.message;busy=false;button.disabled=!state.connected||state.inProgress||!state.hasPreferences}});
void refresh();setInterval(()=>{if(!document.hidden&&!busy)void refresh()},3000);
})();</script>`;
export const exampleRefreshMessage = "This example uses five saved jobs. Live search is available in your own workspace.";

export function withSearchRefresh(html: string, walkthrough = false) {
  if (walkthrough) {
    const button = '<button type="button" id="refresh-jobs">Refresh jobs <span aria-hidden="true">↻</span></button>';
    const hint = '<section class="search-refresh" aria-label="Job updates">' + button + '</section>';
    const onClick = '<script>document.getElementById("refresh-jobs")?.addEventListener("click",()=>window.careerNotice?.(' + JSON.stringify(exampleRefreshMessage) + '));</script>';
    return html.replace('<section data-search-refresh-placeholder></section>', hint)
      .replace('</head>', styles + '</head>').replace('</body>', onClick + '</body>');
  }
  if (html.includes('data-search-refresh-placeholder')) html = html.replace('<section data-search-refresh-placeholder></section>', panel);
  else html = html.replace('<section class="lifecycle-guide"', panel + '<section class="lifecycle-guide"');
  return html.replace('</head>', styles+'</head>').replace('</body>', script+'</body>');
}
