export const PRACTICE_CATEGORIES = Object.freeze({words:'Words · 単語',phrases:'Phrases · フレーズ',phonics:'Phonics · フォニックス'});
export const PRACTICE_RATINGS = Object.freeze({hard:'Hard · 難しい',good:'Good · できた',easy:'Easy · 簡単'});
export const contentOf=item=>{
  try {
    const content=typeof item.content==='string'?JSON.parse(item.content):item.content;
    return content&&typeof content==='object'&&!Array.isArray(content)?content:{};
  } catch { return {}; }
};
export const due=(row,now=Date.now())=>Date.parse(row.next_review_at)<=now;

export function practicedRows(rows,allowedCategories=Object.keys(PRACTICE_CATEGORIES)) {
  return rows.filter(row=>row.item?.active!==false && allowedCategories.includes(row.item?.category)
    && (Number(row.review_count)>0||row.last_reviewed_at||PRACTICE_RATINGS[row.self_rating]))
    .sort((a,b)=>String(b.last_reviewed_at||b.updated_at||'').localeCompare(String(a.last_reviewed_at||a.updated_at||''))||String(a.item_id).localeCompare(String(b.item_id)));
}
export function filterPractice(rows,{category='all',rating='all',level='all',search=''}={}) {
  const query=search.trim().normalize('NFKC').toLowerCase();
  return rows.filter(row=>(category==='all'||row.item.category===category)
    &&(rating==='all'||row.self_rating===rating)
    &&(level==='all'||Number(row.item.level)===Number(level))
    &&(!query||`${row.item.title_en} ${row.item.title_ja} ${JSON.stringify(row.item.content||{})}`.normalize('NFKC').toLowerCase().includes(query)));
}
export function curriculumItemHref(item) {
  return `/learn?category=${encodeURIComponent(item.category)}&level=${Number(item.level)}&item=${encodeURIComponent(item.id)}`;
}

// Use only the learner's already-filtered, visible collection. Keep ordering
// stable within each priority so "next five" never repeats an earlier card.
export const ROUND_SIZE=5;
export function recallDeck(selected,now=Date.now()) {
  const priority=row=>(due(row,now)?0:2)+(row.self_rating==='hard'?0:1);
  return selected.slice().sort((a,b)=>priority(a)-priority(b));
}

export function recallPrompt(item) {
  const c=contentOf(item);
  if(item.category==='phonics') {
    const words=Array.isArray(c.practiceWords)?c.practiceWords.join(' · '):'';
    return {
      cue:c.practiceSentence||words||item.title_en, hint:words,
      answer:c.phonicsTarget||item.title_en, example:c.sound,
      tip:c.japaneseHint||item.title_ja, sample:'sentence', mode:'speak',
    };
  }
  const word=item.category==='words';
  const answer=String((word?c.word:c.phrase)||item.title_en||'').trim();
  const example=String((word?c.exampleSentence:c.exampleDialogue)||'');
  const meaning=c.japanese||item.title_ja;
  const tip=word?c.exampleJapanese:c.naturalUsage||c.situation||meaning;
  // Mask whole words, including regular inflections (pack → packed). Mask
  // repeated dialogue turns too. Never show an unmasked example as a clue.
  const target=answer.replace(/[.!?]$/,'').replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const pattern=new RegExp('(^|[^a-z])('+target+(word?'(?:ed|d|es|s)?':'')+')(?![a-z])','gi');
  let missing;
  const masked=target&&example.replace(pattern,(_,prefix,match)=>{
    missing??=match;
    return prefix+'_____';
  });
  return {
    cue:missing?masked:meaning, hint:missing?(word?tip||meaning:meaning):c.situation,
    answer:missing||answer, example, tip:word?meaning:tip,
    mode:missing?'fill':'translate', sample:word?'example':'dialogue',
  };
}

// A self-check here never edits a rating or the server's review schedule.
export function recallRound(deck) {
  const cards=deck.slice(0,ROUND_SIZE), remaining=deck.slice(ROUND_SIZE);
  let index=0, revealed=false, retry=[];
  return {
    get state(){return {index,card:cards[index],total:cards.length,revealed,retry,remaining};},
    reveal(){if(cards[index])revealed=true;},
    check(recalled){
      if(!revealed)return;
      if(!recalled)retry.push(cards[index]);
      index++;
      revealed=false;
    },
    retryMisses(){
      if(cards[index]||!retry.length)return;
      cards.splice(0,cards.length,...retry);
      index=0;
      retry=[];
    },
  };
}
