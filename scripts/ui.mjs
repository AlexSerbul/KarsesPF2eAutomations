export const escapeHTML = value => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

export function attackOutcomeHTML(result){
  const labels={criticalFailure:'Critical Miss',failure:'Miss',success:'Hit',criticalSuccess:'Critical Hit'};
  const label=outcome=>`<span class="kwm-mirror-outcome ${Object.hasOwn(labels,outcome)?outcome:'pending'}">${labels[outcome]??'Pending'}</span>`;
  const changed=result.originalOutcome!==result.outcome;
  const margin=Number.isFinite(result.margin)?` by ${result.margin>=0?'+':''}${result.margin}`:'';
  return `<span class="kwm-mirror-transition">${changed?`<s>${label(result.originalOutcome)}</s> → `:''}${label(result.outcome)}${margin}</span>`;
}


export function renderChatResult(root,html,selector='.kwm-stealth-report:not(.kwm-door-results)'){
  const existing=root.querySelector(selector);
  if(existing){existing.outerHTML=html;return true;}
  if(!html)return false;
  const dice=root.querySelector('.dice-roll');
  if(dice){dice.insertAdjacentHTML('beforebegin',html);return true;}
  const content=root.querySelector('.message-content');
  if(content){content.insertAdjacentHTML('beforeend',html);return true;}
  return false;
}

