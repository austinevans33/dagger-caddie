import {simulatorScorecards} from '../../app/61f9e9de0a/tour-career.js';
import {simulatorTeeLookup} from './course-ratings.mjs';
import {simulatorIndexHistory} from './index.mjs';

// Calculate from signed records at read time. Rating catalog updates can
// unlock past rounds without changing or replacing the original scorecards.
export function careerSimulatorHandicap(career,conditions,catalog){
 return simulatorIndexHistory(simulatorScorecards(career),simulatorTeeLookup(catalog),conditions);
}
