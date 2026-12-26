import {escapeHTML as e} from './store.js';
import {fetchPracticedCurriculum} from './curriculum-api.js';
import {PRACTICE_CATEGORIES,PRACTICE_RATINGS,practicedRows,filterPractice,curriculumItemHref,
  contentOf,due,ROUND_SIZE,recallDeck,recallRound,recallPrompt} from './practice-collection-model.js';
import {curriculumVisualMarkup} from './curriculum-visuals.js';
import {curriculumAudioSamples} from './curriculum-audio.js';
import {speakText,stopAudio} from './audio.js';

const fields={
  words:[['Kana guide · カナ目安','kanaReading'],['Pronunciation · 発音','pronunciationHint'],['Example · 例文','exampleSentence','exampleJapanese'],['Watch out · よくある間違い','commonMistake']],
  phrases:[['Situation · 場面','situation'],['Natural usage · 自然な使い方','naturalUsage'],['Mini dialogue · ミニ会話','exampleDialogue'],['Watch out · よくある間違い','commonMistake']],
  phonics:[['Target sound · 音','sound'],['Examples · 音の例','examples'],['Japanese guide · 日本語ガイド','japaneseHint'],['Mouth & voice · 口と声','mouthTip'],['Compare · 比較','contrastPairs'],['Practice words · 練習語','practiceWords'],['Practice sentence · 練習文','practiceSentence']],
};
const date=value=>value&&Number.isFinite(Date.parse(value))?new Date(value).toLocaleDateString():'';
async function play(button,sample,output) {
  if(!sample)return;
  button.disabled=true;
  try {
    await speakText(sample.text,{voice:button.dataset.practiceVoice,onStatus:s=>{output.textContent=`${s.messageEn} · ${s.messageJa}`;}});
  } catch { output.textContent='Could not play. Please try again. · 再生できませんでした。'; }
  finally { button.disabled=false; }
}

const instructions={
  fill:'Fill the gap aloud · 空欄を英語で言ってみよう',
  translate:'Say it in English · 英語で言ってみよう',
  speak:'Read aloud · 音を意識して読んでみよう',
};
function recallCard(item,revealed) {
  const prompt=recallPrompt(item);
  if(!revealed) {
    // The accessible name announces a blank even if punctuation is skipped.
    const cue=e(prompt.cue).replaceAll('_____','<span role="img" aria-label="blank · 空欄">_____</span>');
    return `<p class="recall-instruction">${instructions[prompt.mode]}</p>
      <h3 tabindex="-1">${cue}</h3>
      ${prompt.hint&&prompt.hint!==prompt.cue?`<p class="recall-context">${e(prompt.hint)}</p>`:''}
      <div class="recall-buttons"><button type="button" data-recall="show" class="primary-btn">Check · 答えを見る</button></div>`;
  }
  return `<div class="recall-example">
      <div><h3 tabindex="-1" lang="en">${e(prompt.answer)}</h3>
        ${prompt.example?`<p lang="en">${e(prompt.example)}</p>`:''}
        ${prompt.tip?`<p lang="ja">${e(prompt.tip)}</p>`:''}
      </div>
      <figure>${curriculumVisualMarkup(item,item.category,{language:'ja'})}</figure>
    </div>
    <div class="recall-voices">
      <button type="button" data-practice-voice="us">▶ US · Ava</button>
      <button type="button" data-practice-voice="gb">▶ UK · Libby</button>
    </div>
    <p role="status" class="practice-audio-status"></p>
    <div class="recall-buttons">
      <button type="button" class="secondary-btn" data-recall="miss">Try again · あとで再挑戦</button>
      <button type="button" class="primary-btn" data-recall="got">Got it · 言えた</button>
    </div>`;
}

function recallSummary({total,retry,remaining}) {
  return `<h3 tabindex="-1">${total-retry.length} / ${total} · Recalled · 言えたカード</h3>
    <p class="recall-context">${retry.length?'Try these once more. · もう一度、声に出してみよう。':'All recalled! · 全部言えました！'}</p>
    ${retry.length?`<ul class="recall-review">${retry.map(({item})=>`<li>
      <a href="${e(curriculumItemHref(item))}">${e(recallPrompt(item).answer)} <small>Open · 教材へ →</small></a>
    </li>`).join('')}</ul>`:''}
    <div class="recall-buttons">
      ${retry.length?`<button type="button" class="primary-btn" data-recall="retry">Retry ${retry.length} · 再挑戦</button>`:''}
      ${remaining.length?`<button type="button" class="secondary-btn" data-recall="next">Next ${Math.min(ROUND_SIZE,remaining.length)} · 次へ</button>`:''}
      <button type="button" class="quiet-btn" data-recall="close">Finish · 終了</button>
    </div>`;
}

function mountRecall(host) {
  const banner=document.createElement('div');
  banner.className='recall-banner';
  banner.hidden=true;
  banner.innerHTML=`<div><strong>Quick recall · 声に出す復習</strong>
    <p>Due and hard items first · 復習時期と苦手な項目を優先</p></div>
    <button type="button" class="primary-btn" aria-haspopup="dialog"></button>`;
  host.querySelector('.practice-collection-heading').after(banner);
  const start=banner.querySelector('button');
  const dialog=document.createElement('dialog');
  dialog.className='recall-dialog';
  dialog.setAttribute('aria-label','Quick recall · 声に出す復習');
  host.append(dialog);
  let round;
  function render() {
    stopAudio();
    const state=round.state,{index,total,card,revealed}=state;
    dialog.innerHTML=`<div class="recall-top">
        <strong>${card?`${index+1} / ${total} · ${e(PRACTICE_CATEGORIES[card.item.category])} · Lv. ${Number(card.item.level)}`:'Your round · 今回の結果'}</strong>
        <button type="button" data-recall="close" aria-label="Close · 閉じる">×</button>
      </div>
      <progress value="${index}" max="${total}" aria-label="Cards checked · 確認した数"></progress>
      <div class="recall-body">${card?recallCard(card.item,revealed):recallSummary(state)}</div>
      <p class="recall-note">Self-check only · 学習記録や復習予定は変わりません</p>`;
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
    dialog.querySelector('h3').focus({preventScroll:true});
  }
  dialog.onclick=event=>{
    const button=event.target.closest('button');
    if(!button||!round)return;
    if(button.dataset.practiceVoice) {
      const {item}=round.state.card;
      const samples=curriculumAudioSamples(item.category,item);
      const sample=samples.find(s=>s.value===recallPrompt(item).sample)||samples[0];
      void play(button,sample,dialog.querySelector('[role=status]'));
      return;
    }
    switch(button.dataset.recall) {
      case 'close':dialog.close();return;
      case 'show':round.reveal();break;
      case 'got':round.check(true);break;
      case 'miss':round.check(false);break;
      case 'retry':round.retryMisses();break;
      case 'next':round=recallRound(round.state.remaining);break;
      default:return;
    }
    render();
  };
  dialog.onclose=()=>{
    if(dialog.open)return;
    stopAudio();
    dialog.replaceChildren();
    round=null;
  };
  return selected=>{
    if(dialog.open)dialog.close();
    banner.hidden=!selected.length;
    start.textContent=`Start · ${Math.min(selected.length,ROUND_SIZE)}枚で練習 →`;
    start.onclick=selected.length?()=>{round=recallRound(recallDeck(selected));render();}:null;
  };
}
export function practiceCardMarkup(row) {
  const item=row.item,c=contentOf(item),samples=curriculumAudioSamples(item.category,item);
  const details=(fields[item.category]||[]).map(([label,...keys])=>{
    const values=keys.flatMap(key=>Array.isArray(c[key])?c[key].map(v=>Array.isArray(v)?v.join(' · '):v):[c[key]]).filter(v=>typeof v==='string'&&v.trim());
    return values.length?`<dt>${e(label)}</dt>${values.map(v=>`<dd>${e(v)}</dd>`).join('')}`:'';
  }).join('');
  return `<article class="practice-card" data-practice-id="${e(item.id)}" data-rating="${e(row.self_rating||'')}"><figure>${curriculumVisualMarkup(item,item.category)}</figure><div class="practice-card-content"><div class="practice-card-meta"><span>${e(PRACTICE_CATEGORIES[item.category])} · Level ${Number(item.level)}</span><span>${e(PRACTICE_RATINGS[row.self_rating]||'Practiced · 練習済み')}</span></div><h3>${e(c.word||c.phrase||c.phonicsTarget||item.title_en)}</h3><p lang="ja">${e(c.japanese||c.japaneseHint||item.title_ja||'')}</p>${details?`<details><summary>Examples & tips · 例文とヒント</summary><dl>${details}</dl></details>`:''}${samples.length?`<label class="practice-audio-select">Listen to · 再生する内容<select aria-label="Listen to · 再生する内容">${samples.map(s=>`<option value="${e(s.value)}">${e(s.labelEn)} · ${e(s.labelJa)}</option>`).join('')}</select></label><div class="personal-card-actions"><button type="button" class="secondary-btn" data-practice-voice="us">▶ US · Ava</button><button type="button" class="secondary-btn" data-practice-voice="gb">▶ UK · Libby</button></div>`:''}<p class="practice-card-date">${date(row.last_reviewed_at)?`Last practiced · 最終練習 ${e(date(row.last_reviewed_at))}`:''}${due(row)?'<strong>Due now · 復習のタイミング</strong>':''}</p><a class="secondary-btn practice-item-link" href="${e(curriculumItemHref(item))}">Open & practice · 開いて練習 →</a><p role="status" class="practice-audio-status"></p></div></article>`;
}
export function mountPracticeCollection(host,{allowedCategories=Object.keys(PRACTICE_CATEGORIES),load=fetchPracticedCurriculum}={}) {
  let rows=[],loaded=false,disposed=false,request=0,limit=24;
  const filters={category:'all',rating:'all',level:'all',search:''};
  host.innerHTML=`<div class="practice-collection-heading"><div><p class="eyebrow">MY PRACTICE · 学習コレクション</p><h2>The English you've practiced.</h2></div><button type="button" class="quiet-btn" data-refresh-practice title="Refresh collection · 更新" aria-label="Refresh collection · 更新">↻</button></div><div class="catalogue-filters"><label>Search · 検索<input type="search" data-practice-search placeholder="English or Japanese · 英語・日本語"></label><label>Category · 種類<select data-practice-category><option value="all">All · すべて</option>${allowedCategories.map(c=>`<option value="${e(c)}">${e(PRACTICE_CATEGORIES[c])}</option>`).join('')}</select></label><label>Level · レベル<select data-practice-level><option value="all">All levels · 全レベル</option></select></label><label class="practice-due-control"><input type="checkbox" data-practice-due>Due now · 復習時期</label></div><div class="practice-rating-filters" role="group" aria-label="Practice ratings · 自己評価">${Object.entries({all:'All practiced · 練習したすべて',...PRACTICE_RATINGS}).map(([key,label])=>`<button type="button" data-practice-rating="${key}" aria-pressed="${key==='all'}">${e(label)} <span data-rating-count="${key}">0</span></button>`).join('')}</div><p role="status" data-practice-status></p><div class="practice-collection-grid"></div><button type="button" class="secondary-btn" data-practice-more hidden>Show more · もっと見る</button>`;
  const find=s=>host.querySelector(s),list=find('.practice-collection-grid'),status=find('[data-practice-status]');
  const updateRecall=mountRecall(host);
  const draw=()=>{
    const base=filterPractice(rows,{...filters,rating:'all'}).filter(row=>!find('[data-practice-due]').checked||due(row));
    host.querySelectorAll('[data-practice-rating]').forEach(button=>{
      button.setAttribute('aria-pressed',String(button.dataset.practiceRating===filters.rating));
      button.querySelector('span').textContent=base.filter(row=>button.dataset.practiceRating==='all'||row.self_rating===button.dataset.practiceRating).length;
    });
    const selected=base.filter(row=>filters.rating==='all'||row.self_rating===filters.rating);
    updateRecall(selected);
    status.textContent=`${selected.length} practiced items · 練習した項目`;
    list.innerHTML=selected.slice(0,limit).map(practiceCardMarkup).join('')||`<div class="practice-collection-empty"><h3>${rows.length?'No matching practice yet. · 該当する項目はありません。':'Your practice starts here. · ここから学習を始めよう。'}</h3><a href="/learn">Open library · 教材ライブラリ →</a></div>`;
    find('[data-practice-more]').hidden=selected.length<=limit;
    list.querySelectorAll('[data-practice-voice]').forEach(button=>button.onclick=async()=>{
      const card=button.closest('[data-practice-id]'),row=selected.find(r=>r.item_id===card.dataset.practiceId),output=card.querySelector('[role=status]');
      const sample=curriculumAudioSamples(row.item.category,row.item).find(s=>s.value===card.querySelector('select').value);
      await play(button,sample,output);
    });
    if(!selected.length&&rows.length) {
      list.querySelector('a').replaceWith(Object.assign(document.createElement('button'),{
        type:'button',className:'secondary-btn',textContent:'Reset filters · 絞り込みを解除',onclick:()=>setPreset('all'),
      }));
    }
  };
  const refresh=async()=>{
    const token=++request;status.textContent='Loading your practice… · 学習記録を読み込み中…';
    loaded=false;rows=[];updateRecall([]);list.replaceChildren();
    find('[data-practice-more]').hidden=true;
    host.querySelectorAll('[data-rating-count]').forEach(count=>count.textContent='–');
    find('[data-practice-level]').options.length=1;
    host.setAttribute('aria-busy','true');
    try{
      const result=await load();if(disposed||token!==request)return;if(result.error||result.reason)throw result.error||Error(result.reason);
      rows=practicedRows(result.data||[],allowedCategories);loaded=true;limit=24;
      const levels=[...new Set(rows.map(r=>Number(r.item.level)))].sort((a,b)=>a-b);
      find('[data-practice-level]').innerHTML='<option value="all">All levels · 全レベル</option>'+levels.map(l=>`<option value="${l}">Level ${l}</option>`).join('');
      if(filters.level!=='all'&&!levels.includes(Number(filters.level)))filters.level='all';
      find('[data-practice-level]').value=filters.level;draw();
    }catch{if(!disposed&&token===request){status.innerHTML='Could not load your practice. · 学習記録を読み込めませんでした。 <button type="button" class="quiet-btn" data-practice-retry>Retry · 再試行</button>';find('[data-practice-retry]').onclick=refresh;}}
    finally{if(token===request)host.removeAttribute('aria-busy');}
  };
  const change=()=>{limit=24;if(loaded)draw();};
  function setPreset(preset) {
    filters.rating=preset==='hard'?'hard':'all';
    find('[data-practice-due]').checked=preset==='due';
    find('[data-practice-search]').value=filters.search='';
    find('[data-practice-level]').value=filters.level='all';
    find('[data-practice-category]').value=filters.category='all';
    change();
  }
  find('[data-practice-search]').oninput=event=>{filters.search=event.target.value;change();};
  find('[data-practice-category]').onchange=event=>{filters.category=event.target.value;change();};
  find('[data-practice-level]').onchange=event=>{filters.level=event.target.value;change();};
  find('[data-practice-due]').onchange=change;
  host.querySelectorAll('[data-practice-rating]').forEach(button=>button.onclick=()=>{filters.rating=button.dataset.practiceRating;change();});
  find('[data-practice-more]').onclick=()=>{limit+=24;draw();};
  find('[data-refresh-practice]').onclick=refresh;
  setPreset(new URLSearchParams(location.search).get('practice'));
  void refresh();return {refresh,setPreset,dispose:()=>{disposed=true;request++;updateRecall([]);}};
}
