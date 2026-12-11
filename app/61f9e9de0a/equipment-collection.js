export const EQUIPMENT_COLLECTION=Object.freeze({
 driver:'Driver',mini:'Mini driver',fairway:'Fairway wood',hybrid:'Hybrid',
 iron:'Iron',wedge:'Wedge',putter:'Putter'
});

export function equipmentCategory(club){
 const {name,category}=typeof club==='string'?{name:club}:club??{};
 if(Object.hasOwn(EQUIPMENT_COLLECTION,category))return category;
 if(typeof name!=='string')return null;
 const value=name.normalize('NFKC').trim().toLowerCase();
 if(/\bputter\b/.test(value))return 'putter';
 if(/\bmini[\s-]*(?:driver|drv)\b/.test(value))return 'mini';
 if(/\b(?:wedge|[psalg]w)\b|^(?:4[6-9]|5\d|6[0-4])\s*°?$/.test(value))return 'wedge';
 if(/\b(?:hybrid|rescue)\b|\b[2-9]\s*(?:hy|h)\b/.test(value))return 'hybrid';
 if(/\b(?:fairway|wood)\b|\b[2-9]\s*w\b/.test(value))return 'fairway';
 if(/\biron\b|\b[1-9]\s*i\b/.test(value))return 'iron';
 if(/\bdriver\b/.test(value))return 'driver';
 return null;
}

export function showEquipmentArt(image,club){
 const category=equipmentCategory(club);
 image.hidden=!category;
 if(!category){
  image.removeAttribute('src');
  delete image.dataset.equipmentCategory;
  return;
 }
 image.src=new URL('./equipment-art/'+category+'.webp',import.meta.url).href;
 image.dataset.equipmentCategory=category;
}

export function equipmentImage(doc,club){
 const image=doc.createElement('img');
 image.className='equipment-category-art';
 image.alt='';
 image.width=64;
 image.height=64;
 image.decoding='async';
 showEquipmentArt(image,club);
 return image;
}

export function illustrateClubSelect(select,resolve=name=>name){
 if(!select)return ()=>{};
 const image=equipmentImage(select.ownerDocument);
 select.after(image);
 const update=()=>showEquipmentArt(image,resolve(select.value));
 select.addEventListener('change',update);
 update();
 return update;
}

export function readEquipmentBag(storage=localStorage){
 try{
  const rows=JSON.parse(storage.getItem('dagger_profile')||'[]');
  return Array.isArray(rows)?rows:[];
 }catch{return [];}
}

export function findEquipmentClub(bag,name){
 return bag.find(club=>club?.name===name)??name;
}
