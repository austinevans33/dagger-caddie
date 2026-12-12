const paths={
 tour:'M5 21h14M12 18v3M7 3h10v7a5 5 0 0 1-10 0zM7 5H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4',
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
  ['tour','The Tour',base+'tour.html'],
  ['lab',labLabel,base+'app/61f9e9de0a/performance-lab.html'],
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
 const existing = doc.getElementById('signature-styles');
 if (existing) return existing;
 const sheet=doc.createElement('link');
 sheet.id='signature-styles';sheet.rel='stylesheet';
 sheet.href=new URL('./signature-system.css?v=visual-shell-3',import.meta.url).href;
 doc.head.append(sheet);
 return sheet;
}

export function signatureBrand(doc, base = './') {
 const brand = doc.createElement('div');
 brand.className = 'signature-hero-brand';
 for (const [file, alt, width, height] of [
  ['dcc-brand-transparent.png', 'Dagger Country Club', 412, 160],
  ['dcc-approved-seal.png', 'Dagger Country Club circular seal', 490, 424]
 ]) {
  const image = doc.createElement('img');
  image.src = base + file;
  image.alt = alt;
  image.width = width;
  image.height = height;
  brand.append(image);
 }
 return brand;
}

export function signatureHero(doc, {title, subtitle, art, account, base} = {}) {
 const header = doc.createElement('header');
 header.className = 'signature-destination-hero';
 const brand = signatureBrand(doc, base);
 if (!account && base) {
  account = doc.createElement('a');
  account.href = base + '?signature=account';
  account.textContent = 'Account';
  account.className = 'signature-hero-account';
 }
 if (account) brand.append(account);
 const heading = doc.createElement('h1');
 heading.textContent = title;
 const kicker = doc.createElement('small');
 kicker.textContent = subtitle;
 kicker.hidden = !subtitle;
 header.append(brand, heading, kicker);
 header.style.setProperty('--signature-hero-art', `url("${new URL(art, import.meta.url).href}")`);
 return header;
}

// Vector paths from the approved executable Clubhouse.
const clubhouseIcons={
 tour:'<path d="M5 21h14M12 18v3M7 3h10v7a5 5 0 0 1-10 0zM7 5H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4"/>',
 caddy:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/>',
 lab:'<path d="M3 20v-7h4v7zM10 20V8h4v12zM17 20V3h4v17z"/>',
 trip:'<path d="M7 3h10v7a5 5 0 0 1-10 0zM7 5H3v3a4 4 0 0 0 4 4m10-7h4v3a4 4 0 0 1-4 4M12 15v5m-5 1h10"/>',
 money:'<circle cx="12" cy="7" r="3"/><path d="M5 21v-3a7 7 0 0 1 14 0v3zM4 5a3 3 0 0 0 0 6m16-6a3 3 0 0 1 0 6M1 20v-4l3-3m19 7v-4l-3-3"/>',
 clubhouse:'<path d="m2 10 10-8 10 8M5 9v12h5v-7h4v7h5V9"/>',
 play:'<path d="M5 22V2l15 6-15 6"/>',
 more:'<path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/>'
};
export function clubhouseIcon(name){
 return '<svg class="signature-icon" viewBox="0 0 24 24" aria-hidden="true">'+clubhouseIcons[name]+'</svg>';
}

export function mountSignatureHeader(header,{base='./',account,cinematic=false}={}){
 if(!header)return;
 const doc=header.ownerDocument;
 applySignature(doc);
 header.classList.add('signature-masthead');
 if(cinematic)header.classList.add('signature-masthead-cinematic');
 if(!cinematic&&!header.querySelector('img[alt*="seal" i]')){
  const seal=doc.createElement('img');
  seal.className='signature-seal';
  seal.src=base+'dcc-approved-seal.png';
  seal.alt='Dagger Country Club seal';
  header.prepend(seal);
 }

 if(!account){
  account=doc.createElement('a');
  account.href=base+'?signature=account';
  account.textContent='Account';
  header.append(account);
 }
 account.classList.add('signature-account-action');
 return header;
}
