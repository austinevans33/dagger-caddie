// Project an existing archived or active Dagger scorecard by its canonical ID.
// This adapter never creates, completes, or modifies the source scorecard.
export function outdoorSource(record){
 const {card,selection,selectedAt}=record??{};
 const course=selection?.course,tee=selection?.tee;
 if(!card?.identity||card.length!==18||course?.holeCount!==18||
    !course.providerCourseId||!tee?.providerTeeId||!Number.isSafeInteger(selectedAt)||
    card.identity!==[course.providerCourseId,tee.providerTeeId,selectedAt].join('|')||
    !Array.isArray(card.scores)||card.scores.length!==18||
    !card.scores.every(strokes=>Number.isInteger(strokes)&&strokes>=1&&strokes<=15))return null;
 return Object.freeze({sourceId:card.identity,division:'outdoor',courseId:course.providerCourseId,
  teeId:tee.providerTeeId,gross:card.scores.reduce((sum,score)=>sum+score,0),scores:Object.freeze([...card.scores])});
}

export function linkOutdoorResult(entries,edition,record){
 const source=outdoorSource(record);
 if(!source||edition.conditions.courseId!==source.courseId||edition.conditions.teeId!==source.teeId||
    !['challenger','championship','premier'].includes(edition.circuit))
  throw Error('A completed matching outdoor scorecard is required.');
 if(entries.some(row=>row.sourceId===source.sourceId))
  throw Error('This Live Round already counts toward the Tour.');
 const round=1+entries.filter(row=>row.editionId===edition.id).length;
 if(round>edition.rounds)throw Error('The championship already has all of its rounds.');
 return [...entries,Object.freeze({editionId:edition.id,circuit:edition.circuit,round,
  sourceId:source.sourceId,gross:source.gross})];
}
