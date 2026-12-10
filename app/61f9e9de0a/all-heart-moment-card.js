import {isNicklausAdaptation} from './legendary-adaptations.js';
import {chooseAllHeartMoment} from './all-heart-moments.js';

// A self-contained, opt-in presentation adapter. No score, wager, or Firebase
// writes. Host supplies only source-verified context and a round-scoped history.
export function mountAllHeartMoment({root,context,history={},offeredMoment,hole,accepted=false,onAccept=()=>{},onDismiss=()=>{}}={}){
 if(!root || typeof root.replaceChildren!=='function') return null;
 root.replaceChildren();
 const moment=offeredMoment??chooseAllHeartMoment(context,history);
 if(!moment)return null;
 const doc=root.ownerDocument;
 const card=doc.createElement('section');
 card.className='dcc-all-heart-moment';
 card.setAttribute('aria-label',accepted?'Accepted All Heart challenge':'All Heart Moment');
 const hero=doc.createElement('header');
 hero.className='dcc-heart-hero';
 const typeLabels={legend:'The Legend',dare:'The Dare',grudge:'The Grudge'};
 const nicklaus=isNicklausAdaptation(moment.sourceUrl);
 const art=nicklaus?'all-heart-art/nicklaus.webp':moment.type==='legend'?'record-art/heart.webp':'all-heart-art/green.webp';
 hero.style.setProperty('--heart-art',`url("${new URL('./'+art,import.meta.url).href}")`);
 const eyebrow=doc.createElement('small');eyebrow.textContent=typeLabels[moment.type]??'All Heart';
 const masthead=doc.createElement('strong');masthead.textContent='All Heart';
 hero.append(eyebrow,masthead);
 const body=doc.createElement('div');body.className='dcc-heart-body';
 const title=doc.createElement('h3');title.textContent=moment.title;
 const copy=doc.createElement('p');copy.textContent=moment.description;
 card.append(hero,body);
 body.append(title,copy);
 if(Number.isInteger(hole)&&Number.isInteger(moment.targetStrokes)){
  const objective=doc.createElement('p');
  objective.className='dcc-heart-objective';
  objective.textContent=`Hole ${hole} · Target ${moment.targetStrokes} strokes`;
  body.append(objective);
 }
 if(moment.sourceUrl){
  const source=doc.createElement('a');
  source.href=moment.sourceUrl;source.target='_blank';source.rel='noopener noreferrer';
  source.textContent='View verified source';
  body.append(source);
 }
 if(accepted){
  const status=doc.createElement('strong');
  status.className='dcc-heart-status';
  status.textContent='Challenge accepted';
  body.append(status);
  root.append(card);
  return moment;
 }
 const actions=doc.createElement('div');actions.className='dcc-all-heart-actions';
 const accept=doc.createElement('button');accept.type='button';
 accept.textContent=moment.action==='open-ticket-window'?'Open Ticket Window':'Take the challenge';
 accept.addEventListener('click',()=>{root.replaceChildren();onAccept(moment)});
 const dismiss=doc.createElement('button');dismiss.type='button';
 dismiss.textContent='Not this hole';
 dismiss.addEventListener('click',()=>{root.replaceChildren();onDismiss(moment)});
 actions.append(accept,dismiss);body.append(actions);root.append(card);
 return moment;
}

export function mountAllHeartReceipt(doc,{course,hole,receipt}){
 const item=doc.createElement('li');
 const earned=['beat','matched','won'].includes(receipt.outcome);
 if(earned&&isNicklausAdaptation(receipt.sourceUrl)){
  const art=doc.createElement('img');
  art.src=new URL('./all-heart-art/nicklaus-collectible.webp',import.meta.url).href;
  art.alt='';
  art.loading='lazy';
  item.append(art);
 }
 const details=doc.createElement('div');
 const result=doc.createElement('strong');result.textContent=receipt.headline;
 const score=doc.createElement('p');score.textContent=`${course} · Hole ${hole} · ${receipt.strokes} strokes`;
 details.append(result,score);
 item.append(details);
 return item;
}
