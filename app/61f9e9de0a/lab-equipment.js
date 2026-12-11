import {EQUIPMENT_COLLECTION,equipmentCategory,equipmentImage,showEquipmentArt} from './equipment-collection.js';

const bagKey='dagger_profile';
const historyKey='dagger_equipment_history_v1';

function read(key){
 const value=JSON.parse(localStorage.getItem(key)??'[]');
 if(!Array.isArray(value))throw Error('Saved equipment could not be read.');
 return value;
}
const carry=club=>Number.isFinite(club.manualCarry)?club.manualCarry:club.carry;
const hasCarry=yards=>Number.isFinite(yards)&&yards>0;
const button=(label,action)=>{
 const node=document.createElement('button');
 node.type='button';node.textContent=label;node.addEventListener('click',action);
 return node;
};

export function mountLabEquipment(container,onSave){
 const list=container.querySelector('#lab-current-equipment');
 const status=container.querySelector('#lab-equipment-status');
 const history=container.querySelector('#lab-former-equipment');
 const dialog=document.getElementById('lab-club-editor');
 const form=dialog.querySelector('form');
 const picker=form.elements.category;
 for(const [slug,label] of Object.entries(EQUIPMENT_COLLECTION))picker.add(new Option(label,slug));
 const preview=equipmentImage(document);
 form.querySelector('fieldset').append(preview);
 const refreshPreview=()=>showEquipmentArt(preview,{name:form.elements.clubName.value,category:picker.value});
 form.elements.clubName.addEventListener('input',refreshPreview);
 picker.addEventListener('change',refreshPreview);
 let draft;
 function render(){
  list.replaceChildren();
  history.replaceChildren();
  try{
   const bag=read(bagKey);
   const archive=read(historyKey);
   [...bag].map((club,index)=>({club,index})).filter(row=>typeof row.club?.name==='string')
    .sort((a,b)=>(carry(b.club)||0)-(carry(a.club)||0)).forEach(({club,index})=>{
     const item=document.createElement('article');
     const title=document.createElement('h3');
     const source=document.createElement('p');
     title.textContent=club.name;
     const yards=carry(club);
     source.textContent=hasCarry(yards)?yards+' yd · '+(Number.isFinite(club.manualCarry)?'Saved carry estimate':club.n>0?'Saved range average':'Saved carry'):'No saved carry';
     const identity=document.createElement('div');
     identity.className='lab-equipment-identity';
     const copy=document.createElement('div');
     copy.append(title,source);
     identity.append(equipmentImage(document,club),copy);
     item.append(identity,button('Edit',()=>open('Edit',index)),button('Replace',()=>open('Replace',index)),button('Retire',()=>open('Retire',index)));
     if(club.n>0&&Number.isFinite(club.manualCarry))item.append(button('Use range average',()=>{
      try{
       const next=read(bagKey);
       if(JSON.stringify(next[index])!==JSON.stringify(club))throw Error('The bag changed. Reopen this club.');
       delete next[index].manualCarry;
       localStorage.setItem(bagKey,JSON.stringify(next));
       status.textContent='Saved range average restored.';
       render();onSave();
      }catch(error){status.textContent=error.message;}
     }));
     list.append(item);
    });
   if(!list.children.length)list.textContent='Add a club and its carry estimate to start your bag.';
   for(const row of archive){
    if(typeof row?.club?.name!=='string')continue;
    const item=document.createElement('li');
    item.append(equipmentImage(document,row.club),document.createTextNode(row.club.name+(hasCarry(carry(row.club))?' · '+carry(row.club)+' yd':'')));
    history.append(item);
   }
   history.parentElement.hidden=!history.children.length;
  }catch(error){status.textContent=error.message;}
 }
 function open(action,index){
  try{
   const raw=localStorage.getItem(bagKey);
   const bag=read(bagKey);
   const club=bag[index];
   draft={action,index,raw,club};
   dialog.querySelector('h2').textContent=action+' club';
   dialog.querySelector('[role=status]').textContent='';
   form.elements.clubName.value=action==='Edit'?club.name:'';
   picker.value=action==='Edit'&&Object.hasOwn(EQUIPMENT_COLLECTION,club.category)?club.category:'';
   refreshPreview();
   form.elements.yards.value=action==='Edit'&&hasCarry(carry(club))?carry(club):'';
   const retire=action==='Retire';
   form.querySelector('fieldset').hidden=retire;
   form.querySelector('fieldset').disabled=retire;
   form.querySelector('[data-equipment-note]').textContent=retire?club.name+' moves to equipment history. Recorded shots are retained.':'';
   form.querySelector('[type=submit]').textContent=action+' club';
   dialog.showModal();
  }catch(error){status.textContent=error.message;}
 }
 form.addEventListener('submit',event=>{
  event.preventDefault();
  const message=dialog.querySelector('[role=status]');
  try{
   const {action,index,raw,club}=draft;
   if(localStorage.getItem(bagKey)!==raw)throw Error('The bag changed while this form was open. Close it and reopen the editor.');
   const next=read(bagKey);
   if(action==='Retire')next.splice(index,1);
   else{
    const name=form.elements.clubName.value.trim();
    const yards=form.elements.yards.valueAsNumber;
    if(!name||!Number.isFinite(yards)||yards<10||yards>400)throw Error('Enter a club name and a carry between 10 and 400 yards.');
    if(next.some((row,i)=>i!==index&&row?.name?.toLowerCase()===name.toLowerCase()))throw Error('A club with that name is already in the bag.');
    const edited=action==='Edit'?
     {...club,name,...(yards===carry(club)?{}:{manualCarry:yards})}:
     {name,carry:yards,manualCarry:yards,n:0,off:15};
    if(Object.hasOwn(EQUIPMENT_COLLECTION,picker.value))edited.category=picker.value;
    else if(equipmentCategory(name)||Object.hasOwn(edited,'category'))delete edited.category;
    if(action==='Add')next.push(edited);
    else next[index]=edited;
   }
   const archiveChange=action==='Retire'||action==='Replace';
   const priorHistory=archiveChange?localStorage.getItem(historyKey):null;
   if(archiveChange){
    const archive=read(historyKey);
    // Preserve the previous record before replacing the active bag.
    localStorage.setItem(historyKey,JSON.stringify([{club,date:new Date().toISOString()},...archive]));
   }
   try{localStorage.setItem(bagKey,JSON.stringify(next));}
   catch(error){
    if(archiveChange){
     if(priorHistory===null)localStorage.removeItem(historyKey);
     else localStorage.setItem(historyKey,priorHistory);
    }
    throw error;
   }
   dialog.close();
   status.textContent='Bag saved on this device.';
   render();
   onSave();
  }catch(error){message.textContent=error.message;}
 });
 container.querySelector('#lab-add-club').addEventListener('click',()=>open('Add'));
 render();
 return render;
}
