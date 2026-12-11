// Uses the existing paper-scorecard adapter. This supplies stroke inputs to
// compatible engines. It does not write records, award events or settle money.
import {projectPaperScoresIntoGame} from '../../app/61f9e9de0a/round-game-score-adapter.js';

export function projectConfirmedCompetitionScores(room, game) {
  const uids = game?.participantUids;
  if (!room?.id || game?.roundIdentity !== room.id || !Array.isArray(room.seats) ||
      !Array.isArray(uids) || !Array.isArray(game.players) ||
      uids.length !== game.players.length || new Set(uids).size !== uids.length ||
      !Array.isArray(room.holes) || !room.scores) return {status:'incompatible', holes:null};
  const seats = uids.map(uid => typeof uid === 'string' && uid && room.seats.find(seat => seat.uid === uid));
  if (seats.some(seat => !seat)) return {status:'incompatible', holes:null};

  let projected = game;
  for (const [playerIndex, seat] of seats.entries()) {
    const scores = Array.from({length:18},(_, index) => {
      const hole = index + 1;
      const record = room.scores[`${seat.slot}_${hole}`];
      return room.holes.includes(hole) && record?.slot === seat.slot && record?.hole === hole
        ? record.strokes : null;
    });
    const result = projectPaperScoresIntoGame({version:1, identity:room.id, scores}, projected,
      {roundIdentity:room.id, playerIndex});
    if (!result.holes) return {status:result.status, holes:null};
    projected = {...projected, holes:result.holes};
  }
  return {status:'confirmed-inputs', holes:projected.holes, sourceRevision:room.revision, maySettleWagers:false};
}
