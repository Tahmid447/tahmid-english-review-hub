import assert from 'node:assert/strict';
import {planToday, todayMarkup, loadRecallSummary} from '../src/today.js';
const settings={account_enabled:true,show_dashboard:true,show_words:true,show_progress:true,show_homework:true};
const point={student_id:'a',id:'one',title:'<lesson>',next_revisit:'block',practice_review:1};
const journey={notes:[{...point,student_id:'other',id:'private'},{...point,status:'draft',id:'draft'},point]};
const input={userId:'a',settings,journey,recall:{due:4,hard:2,practiced:7}};
const actions=planToday(input);
assert.deepEqual(actions.map(a=>a.href),['/my-page/notes/one#block-block','/my-page?practice=due#practice','/my-page/notes/one#lesson-review']);
assert(!todayMarkup(actions).includes('<lesson>'));
assert.equal(planToday({...input,recall:null})[0].kind,'point');
assert.equal(planToday({...input,recall:{hard:1,practiced:4}})[1].href,'/my-page?practice=hard#practice');
for (const flag of ['account_enabled','show_dashboard','show_progress','show_homework']){
  const restricted={...settings,[flag]:false};
  assert(!planToday({...input,settings:restricted}).some(a=>a.href.includes('/notes/')));
}
assert.deepEqual(await loadRecallSummary(null,assert.fail,'a',{...settings,show_progress:false}),{});
console.log('Today passed: priority, hidden features, identity, draft, error and escaping.');
