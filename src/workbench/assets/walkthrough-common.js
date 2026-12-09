const notices = document.getElementById("notifications");
export async function post(path, body) {
  const response = await fetch(path,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});
  const data = await response.json();
  if (!response.ok) throw new Error(response.status === 409 ? "The workspace changed. Reload to see the latest version." : "Could not save this change. Check your input and try again.");
  return data;
}
let hideNotice;
function clearNotice() {
  clearTimeout(hideNotice);
  notices.replaceChildren();
}
export function notify(message) {
  clearNotice();
  const box = document.createElement("div");
  box.className = "notice";
  const icon = document.createElement("span");
  icon.className = "notice-icon";
  icon.setAttribute("aria-hidden","true");
  icon.textContent = "•";
  const text = document.createElement("strong");
  text.textContent = message;
  const close = document.createElement("button");
  close.className = "notice-close";
  close.setAttribute("aria-label","Dismiss notification");
  close.textContent = "×";
  close.onclick = clearNotice;
  box.append(icon,text,close);
  notices.append(box);
  hideNotice = setTimeout(clearNotice,3200);
}
