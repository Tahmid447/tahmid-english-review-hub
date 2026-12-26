import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {recallDeck,recallRound,recallPrompt,practicedRows,filterPractice} from '../src/practice-collection-model.js';
import {curriculumAudioSamples} from '../src/curriculum-audio.js';

const items=[];
for(const category of ['words','phrases','phonics']) {
  const source=JSON.parse(await readFile(new URL(`../curriculum/${category}.json`,import.meta.url)));
  for(const level of source.levels)for(const content of level.items) {
    const item={id:content.id,level:content.level,category,content};
    const prompt=recallPrompt(item);
    assert(prompt.answer&&prompt.cue&&prompt.example&&prompt.tip,item.id);
    assert(curriculumAudioSamples(category,item).some(s=>s.value===prompt.sample&&s.text),item.id);
    if(category==='phonics') {
      assert.equal(prompt.mode,'speak');
      assert.equal(prompt.cue,content.practiceSentence);
    } else {
      assert.equal(prompt.mode,'fill',item.id);
      assert(prompt.cue.includes('_____'),item.id);
      assert(!prompt.cue.toLowerCase().includes(prompt.answer.toLowerCase()),item.id);
    }
    items.push(item);
  }
}
assert.equal(items.length,480);
const packed=recallPrompt(items.find(i=>i.content.word==='pack'));
assert.equal(packed.answer,'packed');
assert.equal(packed.cue,'I _____ a light jacket for the trip.');
const fallback=recallPrompt({category:'words',title_en:'day',title_ja:'日',content:'{"exampleSentence":"Today is Monday."}'});
assert.equal(fallback.mode,'translate');
assert.equal(fallback.cue,'日');
assert.equal(recallPrompt({category:'words',title_en:'word',title_ja:'単語',content:'{'}).answer,'word');

const rows=items.slice(0,8).map((item,i)=>({
  item,item_id:item.id,self_rating:i%2?'good':'hard',review_count:1,
  next_review_at:i<4?'2030-01-01':'2020-01-01',
}));
const selected=practicedRows([...rows,{item:null,review_count:1},
  {item:{...items[8],active:false},review_count:1},{item:items.at(-1),review_count:1}],['words']);
assert.equal(selected.length,8);
const now=Date.parse('2025-01-01');
assert(recallDeck(filterPractice(selected,{rating:'hard'}),now).every(row=>row.self_rating==='hard'));
const deck=recallDeck(rows,now);
assert.deepEqual(deck.map(row=>rows.indexOf(row)),[4,6,5,7,0,2,1,3]);
const original=structuredClone(deck);
const round=recallRound(deck);
assert.equal(round.state.total,5);
round.check(true);
assert.equal(round.state.index,0,'Cannot rate before reveal');
for(let i=0;i<5;i++) {
  round.reveal();
  round.check(i!==2);
  assert.equal(round.state.revealed,false);
}
assert.equal(round.state.card,undefined);
assert.deepEqual(round.state.retry,[deck[2]]);
round.retryMisses();
assert.equal(round.state.total,1);
assert.equal(round.state.card,deck[2]);
round.reveal();
round.check(true);
assert.equal(round.state.retry.length,0);
assert.equal(round.state.card,undefined);
assert.deepEqual(round.state.remaining,deck.slice(5));
assert.deepEqual(deck,original,'Self-check must not change stored progress or card order');
console.log('Recall passed: 480 curriculum prompts, both speech sample types and phonics, hidden items, due/hard priority, retries and untouched progress.');
