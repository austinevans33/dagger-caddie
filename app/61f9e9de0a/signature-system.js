const paths={
 clubhouse:'M3 10l9-7 9 7v10H3z M9 20v-6h6v6',
 play:'M6 21V3l13 3-13 5 M3 21h6',
 lab:'M4 20V11m5 9V5m5 15v-8m5 8V8',
 trip:'M6 3h12v5a6 6 0 0 1-12 0z M6 5H3v2a4 4 0 0 0 4 4m11-6h3v2a4 4 0 0 1-4 4m-5 3v5m-4 1h8',
 more:'M4 6h16M4 12h16M4 18h16',
 caddy:'M4 5h16v11H9l-5 4z M8 9h8m-8 3h5',
 money:'M3 5h18v14H3z M7 12h1m8 0h1m-3 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
 arrow:'M4 12h16m-6-6 6 6-6 6',
 ghost:'M4 20V11a8 8 0 0 1 16 0v9l-4-3-4 3-4-3z M9 11h.1m5.9 0h.1'
};
export function signatureIcon(name){
 return `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
}
export function signatureDock(doc,{current,base='./',actions={},icon=signatureIcon,labLabel='Lab'}={}){
 const nav=doc.createElement('nav');
 nav.className='signature-dock';
 nav.setAttribute('aria-label','Dagger Signature navigation');
 const entries=[
  ['clubhouse','Clubhouse',base],
  ['play','Play',base+'?signature=play'],
  ['lab',labLabel,base+'app/61f9e9de0a/performance-lab.html'],
  ['trip','Invitational',base+'?signature=trip'],
  ['more','More',base+'?signature=more']
 ];
 for(const [id,label,href] of entries){
  const control=doc.createElement(actions[id]?'button':'a');
  if(actions[id]){control.type='button';control.addEventListener('click',actions[id]);}
  else control.href=href;
  if(id===current)control.setAttribute('aria-current','page');
  if(id==='lab')control.setAttribute('aria-label','Lab');
  control.innerHTML=icon(id)+'<span>'+label+'</span>';
  nav.append(control);
 }
 return nav;
}
export function applySignature(doc){
 if(doc.getElementById('signature-styles'))return;
 const sheet=doc.createElement('link');
 sheet.id='signature-styles';sheet.rel='stylesheet';
 sheet.href=new URL('./signature-system.css',import.meta.url).href;
 doc.head.append(sheet);
}
