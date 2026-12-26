import { escapeHTML as e } from './store.js?v=20260911-mobile2';
import { noteHref, learnerNextActions } from './learning-overview.js';
import { practicedRows, PRACTICE_CATEGORIES } from './practice-collection-model.js';

// The dashboard only needs dates and ratings. No question, answer or recording payloads.
export async function loadRecallSummary(client, fetchPages, userId, settings) {
  if (!userId || settings?.account_enabled !== true || !settings.show_progress) return {};
  const categories = Object.keys(PRACTICE_CATEGORIES).filter(key => settings['show_'+key]);
  if (!categories.length) return {};
  const {data,error} = await fetchPages(() => client.from('review_curriculum_progress')
    .select('item_id,review_count,last_reviewed_at,self_rating,next_review_at,item:review_curriculum_items!inner(category,active)')
    .eq('student_id',userId).eq('item.active',true).in('item.category',categories).order('item_id'));
  if (error) throw error;
  const rows = practicedRows(data, categories);
  return {
    due: rows.filter(row => Date.parse(row.next_review_at) <= Date.now()).length,
    hard: rows.filter(row => row.self_rating === 'hard').length,
    practiced: rows.length,
  };
}

export function planToday({userId,settings,overview,journey,recall={},cards=[],announcements=[]}) {
  if (!userId || settings?.account_enabled !== true || !settings.show_dashboard) return [];
  const homework = settings.show_homework, progress = settings.show_progress;
  const library = Object.keys(PRACTICE_CATEGORIES).some(key=>settings['show_'+key]);
  const mine = n => n.student_id === userId && n.id && !n.deleted_at;
  const visible = homework ? (overview?.notes||[]).filter(n=>mine(n)&&n.status==='published') : [];
  // Journey returns published notes only. Prefer the current version when both reads are available.
  const points = homework && progress ? (journey?.notes||[]).filter(n=>mine(n)&&(!n.status||n.status==='published')
    && !(overview?.notes||[]).some(o=>o.id===n.id&&(o.version!==n.version||o.deleted_at||o.status!=='published'))) : [];
  const actions = [];
  const add = (kind,title,reason,label,href,extra={}) => {
    if (!actions.some(a=>a.href===href)) actions.push({kind,title,reason,label,href,...extra});
  };
  const revisit = points.find(n=>n.next_revisit);
  if (revisit) add('point',revisit.title,['You marked a point to revisit.','「もう一度」を選んだポイントがあります。'],
    ['Revisit this point','ポイントを復習'],noteHref(revisit.id,revisit.next_revisit),{note:revisit.id});
  const weak = [...points,...(progress?visible:[])].filter(n=>n.practice_review>0).sort((a,b)=>b.practice_review-a.practice_review)[0];
  if (weak) add('review',weak.title,['Try the questions you flagged or missed.','間違えた問題や要復習の問題に再挑戦。'],
    ['Retry practice','苦手に再挑戦'],noteHref(weak.id)+'#lesson-review',{note:weak.id});
  if (progress && library && recall?.practiced>0) {
    const due = recall.due>0, hard = !due && recall.hard>0;
    const count = Math.min(5,due?recall.due:hard?recall.hard:recall.practiced);
    const name = count===1?'card':'cards';
    add('recall',[`Recall ${count} ${name}`,`${count}枚のカードで復習`],
      due ? [`${recall.due} due for review.`,`復習の時期が来た教材が${recall.due}件あります。`] :
      hard ? ['You rated these as hard.','「難しい」と評価した教材です。'] : ['Use your recent practice.','練習済みの教材を使います。'],
      ['Try recall','思い出す練習へ'], '/my-page'+(due?'?practice=due':hard?'?practice=hard':'')+'#practice');
  }
  const notes = progress?visible:visible.map(({id,title,status,viewed_version,version,updated_at,lesson_date})=>({id,title,status,viewed_version,version,updated_at,lesson_date}));
  const next = learnerNextActions({notes,announcements:settings.show_announcements?announcements:[],cards:homework?cards:[]});
  for (const a of next) {
    if (a.kind==='review' || actions.some(x=>x.note&&a.href.startsWith(noteHref(x.note)))) continue;
    const split = text=>text.split(' · ');
    add(a.kind,a.title,split(a.detail),split(a.label),a.href,{noticeId:a.noticeId});
  }
  const unfinished=points.find(n=>n.next_point||n.next_practice);
  if (unfinished&&!actions.some(a=>a.href.startsWith(noteHref(unfinished.id)))) {
    add('continue',unfinished.title,['Continue from your last lesson.','レッスンの続きに取り組みましょう。'],
      ['Continue','続きから'],noteHref(unfinished.id,unfinished.next_point||unfinished.next_practice));
  }
  if (!actions.length && (settings.show_review_lessons || homework))
    add('lessons',['Pick a lesson','レッスンを選ぼう'],['Start with one useful phrase.','言いたいひと言から始めましょう。'],['Browse lessons','レッスン一覧'],'/lessons');
  if (!actions.length && library)
    add('library',['Find a new phrase','新しい英語に出会おう'],['Explore your open levels.','今取り組める教材を見てみましょう。'],['Open library','教材を開く'],'/learn');
  // When a lesson has both a question and a check-in, show a different activity second.
  if (actions[0]?.note && actions[0].note===actions[1]?.note && actions.length>2) actions.splice(2,0,...actions.splice(1,1));
  return actions.slice(0,3);
}

export function todayMarkup(actions, {mode='bilingual',home=false}={}) {
  const text = value => {
    if (!Array.isArray(value)) return e(value);
    const [en,ja]=value;
    return mode==='ja'?e(ja||en):mode==='en'||!ja?e(en):e(en)+' <span lang="ja">'+e(ja)+'</span>';
  };
  const [first,...rest] = actions;
  const heading = mode==='ja'?'今日の練習':"Today’s practice";
  const link = (a,main=false)=>`<a class="${main?'today-start':'today-option'}" href="${e(a.href)}" ${a.noticeId?`data-next-notice="${e(a.noticeId)}"`:''}>
    ${main?text(a.label):`<span><strong>${text(a.title)}</strong><small>${text(a.label)}</small></span>`}<b aria-hidden="true">→</b></a>`;
  const tag=home?'h1':'h2';
  return `<div class="today-plan">
    <div class="today-main">
      <p class="today-kicker">${heading}${mode==='bilingual'?' · 今日の練習':''}</p>
      <${tag}>${first?text(first.title):text(['Your learning space','あなたの学習スペース'])}</${tag}>
      ${first?`<p class="today-reason">${text(first.reason)}</p>${link(first,true)}`:''}
    </div>
    ${home?`<a class="today-more" href="/my-page">${text(['View my plan','学習プランを見る'])} →</a>`:
      rest.length?`<nav class="today-others" aria-label="More practice · ほかの練習">${rest.map(a=>link(a)).join('')}</nav>`:''}
  </div>`;
}
