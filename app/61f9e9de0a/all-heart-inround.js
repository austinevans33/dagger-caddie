import {mountAllHeartMoment, mountAllHeartReceipt} from './all-heart-moment-card.js';
import {allHeartRoundOffer, respondToAllHeart, recordAllHeartScore, reconcileAllHeartScores, allHeartClubRecord, ALL_HEART_DISABLED} from './all-heart-journal.js';
import {confirmedDareRoomPlayers} from './money-room.js?v=ledger-layout-1';

export function mountAllHeartInRound({doc, storage, root, record}) {
  const stylesheet=doc.createElement('link');
  stylesheet.rel='stylesheet';
  stylesheet.href=new URL('./signature-all-heart.css',import.meta.url).href;
  doc.head.append(stylesheet);
  const preference=doc.createElement('label'),toggle=doc.createElement('input');
  toggle.type='checkbox';
  preference.append(toggle,doc.createTextNode(' All Heart Moments'));
  record.append(preference);
  const list=doc.createElement('ul');list.className='dcc-heart-record';record.append(list);
  let current;
  function refresh(active,card) {
    current={active,card};
    root.replaceChildren();
    try {
      toggle.checked=storage.getItem(ALL_HEART_DISABLED)!=='true';
      reconcileAllHeartScores(storage,card);
      const entries=allHeartClubRecord(storage);
      list.replaceChildren(...entries.slice(0,12).map(entry=>{
        return mountAllHeartReceipt(doc,entry);
      }));
      const moneyRoomPlayers=confirmedDareRoomPlayers(card?.identity, card?.hole);
      const offer=allHeartRoundOffer(storage,active,card,{moneyRoomPlayers});
      if(!offer)return;
      if(offer.state==='accepted'){
        mountAllHeartMoment({root,offeredMoment:offer.moment,hole:offer.hole,accepted:true});
        return;
      }
      const answer=accepted=>{
        try {
          if(accepted && offer.moment.action==='open-ticket-window'){
            const openTicket=doc.getElementById('dccGamesTicketWindow');
            const ticketForm=doc.getElementById('dccPropFormWrap');
            const holeField=doc.getElementById('dccPropHole');
            if(!openTicket||!ticketForm||!holeField||
                confirmedDareRoomPlayers(current.card.identity,offer.hole)<2){
              refresh(current.active,current.card);
              return;
            }
            if(!respondToAllHeart(storage,current.card,offer,true))return;
            const alreadyOpen=ticketForm.open;
            root.closest('dialog')?.close();
            openTicket.click();
            if(!alreadyOpen&&!holeField.value)holeField.value=String(offer.hole);
            return;
          }
          if(respondToAllHeart(storage,current.card,offer,accepted)) refresh(current.active,current.card);
        } catch {/* Score entry is independent. */}
      };
      mountAllHeartMoment({root,offeredMoment:offer.moment,hole:offer.hole,onAccept:()=>answer(true),onDismiss:()=>answer(false)});
    } catch {/* All Heart is optional when storage is unavailable. */}
  }
  toggle.addEventListener('change',()=>{
    try {storage.setItem(ALL_HEART_DISABLED,String(!toggle.checked));refresh(current?.active,current?.card);} catch {}
  });
  return {refresh, scored(active,card,hole,scorecard){
    recordAllHeartScore(storage,active,card,hole,scorecard);
  }};
}
