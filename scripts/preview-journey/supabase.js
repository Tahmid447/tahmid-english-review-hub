// Cloudflare branch review only. No SDK, remote queries, passwords or persistent writes.
// This file replaces the data adapter in the disposable preview build, never in src/.
const params = new URLSearchParams(location.search);
// Only a guest can load the bundled offline lesson samples without a server.
const guest = params.get('guest') === '1' || params.has('signedOut') || /^\/lesson\/(june-28|june-29)\/?$/.test(location.pathname);
const teaching = !guest && location.pathname.startsWith('/teacher');
const id = value => '10000000-0000-4000-8000-' + String(value).padStart(12, '0');
const at = daysAgo => {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  return date.toISOString();
};
const day = daysAgo => new Date(at(daysAgo)).toLocaleDateString('sv-SE');
const student = id(1), teacher = id(2);
const profile = {
  user_id: student, first_name: 'Hana', last_name: 'Aoki', display_name: 'Hana Aoki',
  age_group: 'adult', native_language: 'Japanese', english_level: 'A2', locale: 'ja',
  learning_goal: 'Invite friends out and make plans in English. 英語で友達を誘い、予定を決めたい。',
  access_scope: 'general', contact_email: 'hana@example.invalid', created_at: at(45),
};
const membership = {
  user_id: student, status: 'active', access_scope: 'general', plan_tier: 'standard',
  starts_at: at(40), expires_at: at(-25),
};
const settings = {
  student_id: student, account_enabled: true, show_music: false, allowed_level_min: 1, allowed_level_max: 22,
};
const session = guest ? null : { user: {
  id: teaching ? teacher : student,
  email: teaching ? 'teacher@example.invalid' : profile.contact_email,
  user_metadata: { display_name: teaching ? 'Teacher' : profile.display_name },
} };
const blocked = () => ({data:null, error:new Error('Preview only. Nothing was sent or saved. · プレビューのため送信・保存はできません。')});
const result = data => ({data:structuredClone(data), error:null});
const subscribe = () => () => {};
export const getStudentSession = async () => teaching ? null : session;
export const getTeacherSession = async () => teaching ? session : null;
export const getStudentProfile = async () => ({profile:guest || teaching ? null : profile, error:null});
export const getStudentMembership = async () => ({
  membership:guest || teaching ? null : membership, active:!guest && !teaching, signedIn:!guest && !teaching, error:null,
});
export const hasStudentAccess = async () => !guest && !teaching;
export const ensureStudentProfile = getStudentProfile;
export const reviewProfileIsComplete = () => !guest;
export const onStudentAuthChange = subscribe, onTeacherAuthChange = subscribe;
export const googleStudentAuthAvailable = async () => false;
export const signOutStudent = async () => result(null), signOutTeacher = signOutStudent;
export const loadUserSettings = async () => ({loaded:false});
export const saveUserSettings = async () => ({saved:false});
export const rememberPendingUserSettings = () => {};
export const fetchAllQueryRows = query => query().range(0, 999);
export const fetchPremiumLessonTasks = async () => ({tasks:[], submissions:[], feedback:[], error:null});
export const premiumRecordingObjectPath = () => '';
export const signInStudent = blocked, signUpStudent = blocked, signInStudentWithGoogle = blocked,
  signInTeacher = blocked, signInTeacherWithGoogle = blocked, persistStudentProfileRow = blocked,
  savePremiumTextSubmission = blocked, submitPremiumRecording = blocked, getPremiumRecordingUrl = blocked,
  redeemStudentAccessCode = blocked, createTeacherAccessCode = blocked, updateTeacherAccessCode = blocked,
  deleteTeacherAccessCode = blocked, reissueTeacherAccessCode = blocked, getTeacherLearnerAuthStatus = blocked,
  saveTeacherSubmissionReview = blocked, saveAttempt = blocked, saveSpeakingActivity = blocked;

// The site's bundled, public offline lessons still work. Only metadata is needed for the catalogue.
const catalogue = [
    {id:'june-28', title:'Café Talk & Polite Answers', titleJa:'カフェでの会話', summaryJa:'カフェでの丁寧な注文を練習しましょう。', lessonDate:'2026-06-28', questionCount:43},
    {id:'june-29', title:'What Did You Hear? Reactions & Position', titleJa:'聞いたことを伝える', summaryJa:'聞いた話を伝え、自然に相づちを打つ練習です。', lessonDate:'2026-06-29', questionCount:37},
].map(row=>({...row, status:'published', audience:'both', isPreview:true, locked:false}));
export const fetchDatabaseLessons = async ({includeQuestions=true} = {}) => ({
  lessons:includeQuestions ? [] : structuredClone(catalogue),
});
export const fetchDatabaseLesson = async () => ({lesson:null});
const lessons = catalogue.map((item,i)=>({
  id:id(40+i),slug:item.id,lesson_date:item.lessonDate,title_en:item.title,title_ja:item.titleJa,
  summary_ja:item.summaryJa,status:item.status,audience:item.audience,is_preview:true,
  review_questions:[{count:item.questionCount}],content:{question_count:item.questionCount},
}));

const phrase = (englishText,japaneseSupport,example) => ({
  type:'useful_phrase', englishText, japaneseSupport, examples:[example],
});
const comparison = (englishText,japaneseSupport,comparisonText,comparisonJapanese) => ({
  type:'comparison', englishText, japaneseSupport, comparisonText, comparisonJapanese,
});
const choice = (englishText,japaneseSupport,choices,answerKey,explanation) => ({
  type:'multiple_choice', englishText, japaneseSupport, choices, answerKey, explanation,
});
function note(key, age, title, focus, summary, tags, content) {
  const status = age === 0 ? 'draft' : 'published';
  const blocks = content.map((item,i) => ({
    id:id(key*10+i), japaneseSupportMode:'short', tags:[], examples:[],
    pronunciation:{enabled:item.type !== 'multiple_choice'}, displayOptions:{studentEditable:false,keyPhrase:i===0},
    ...(item.type === 'multiple_choice' ? {questionId:id(key*10+i+500),acceptedAnswers:[]} : {}),
    ...item,
  }));
  return {
    id:id(key), student_id:student, teacher_id:teacher, lesson_date:day(age), title, focus, summary, tags,
    status, version:1, created_at:at(age), updated_at:at(age), published_at:age ? at(age) : null, deleted_at:null,
    assets:[], seen:[], content_json:{schemaVersion:1, blocks}, allow_student_annotations:true,
    allow_student_suggestions:false, allow_student_images:false, allow_student_comments:false,
    allow_direct_student_edit:false, notify_teacher_on_change:false,
  };
}
const weekend = note(11, 2, 'Making weekend plans', 'Suggest a time and check that it works for your friend.',
  '週末の予定を聞いて、相手の都合を確認しよう。', ['Invitations','Weekend'], [
    phrase('What are you doing this weekend?', '今週末は何をする予定ですか？', 'What are you doing this weekend? I’m going hiking.'),
    comparison('Does Saturday work for you?', '土曜日は都合がいいですか？', 'Do you work on Saturdays?', '土曜日は仕事ですか？'),
    choice('___ Saturday work for you?', '土曜日は都合がいいですか？', ['Do', 'Does', 'Are'], 'Does', 'Saturday is the subject. Use “does” with a single day.'),
  ]);
const cafe = note(12, 4, 'A table by the window', 'Make a polite request in a busy café.',
  'カフェで席をお願いしてみよう。', ['Café','Requests'], [
    phrase('Could we sit by the window?', '窓際に座ってもいいですか？', 'Could we sit outside instead?'),
    phrase('Is this seat taken?', 'この席は空いていますか？', 'Excuse me, is this seat taken?'),
    choice('Could we ___ by the window?', '窓際の席をお願いしましょう。', ['sit', 'sitting', 'sat'], 'sit', 'Use the base form of the verb after “could”.'),
  ]);
const directions = note(13, 1, 'Meeting at the station', 'Find a meeting spot you both know.',
  '駅での待ち合わせ場所を提案しよう。', ['Directions','Travel'], [
    phrase('Let’s meet at the east exit.', '東口で会いましょう。', 'Let’s meet at the east exit at three.'),
    comparison('I’m at the station.', '駅にいます。', 'I’m on the train.', '電車に乗っています。'),
    choice('Let’s meet ___ the east exit.', '東口で会いましょう。', ['on', 'to', 'at'], 'at', 'Use “at” for a specific meeting point.'),
  ]);
const draft = note(14, 0, 'Changing a plan', 'Offer another time.', '別の時間を提案する練習。', ['Invitations'], [
  phrase('Would Sunday be better?', '日曜日のほうがいいですか？', 'Would Sunday morning be better?'),
]);
const published = [directions, weekend, cafe];
const notes = teaching ? [draft,...published] : published;
const reviews = [], attempts = [];
function pointRow(noteId,block,state,date,version=1) {
  const {pronunciation,displayOptions,tags,...block_snapshot} = block;
  return {note_id:noteId,student_id:student,block_id:block.id,block_snapshot,state,version,updated_at:date,created_at:date};
}
function attemptRow(noteId,block,date) {
  return {
    note_id:noteId, student_id:student, block_id:block.id, question_id:block.questionId, question_snapshot:block,
    response_json:{}, version:1, opened_at:date, updated_at:date, completed:false, is_correct:null,
  };
}
function answer(row,index) {
  const block = row.question_snapshot, text = block.choices[index];
  Object.assign(row,{response_json:{choice:index,text},answered_at:row.updated_at,completed:true,is_correct:text===block.answerKey});
}
for (const n of [weekend,cafe]) {
  const [first,second,question] = n.content_json.blocks;
  const date = n.updated_at;
  n.seen.push({note_id:n.id,student_id:student,viewed_version:1,viewed_at:date,reviewed_version:n===cafe?1:0});
  reviews.push(pointRow(n.id,first,'understood',date),pointRow(n.id,second,n===cafe?'understood':'revisit',date));
  const row = attemptRow(n.id,question,n===cafe?at(3):at(1));
  answer(row,0);
  attempts.push(row);
}

function summarize(n) {
  const seen = n.seen[0] || {viewed_version:0,reviewed_version:0};
  const points = n.content_json.blocks.filter(b=>!b.questionId);
  const stateOf = block => reviews.find(r=>r.block_id===block.id)?.state;
  const questions = n.content_json.blocks.filter(b=>b.questionId);
  const answers = attempts.filter(a=>a.note_id===n.id && a.answered_at);
  const next = questions.find(b=>!answers.some(a=>a.block_id===b.id && a.is_correct))?.id;
  const {id,student_id,lesson_date,title,status,version,updated_at,published_at,summary,focus,tags} = n;
  return {
    id,student_id,lesson_date,title,status,version,updated_at,published_at,summary,focus,tags,...seen,
    reviewed:seen.reviewed_version>=version, learning_total:points.length,
    understood:points.filter(b=>stateOf(b)==='understood').length,
    revisit:points.filter(b=>stateOf(b)==='revisit').length,
    unmarked:points.filter(b=>!stateOf(b)||stateOf(b)==='unmarked').length,
    next_point:points.find(b=>!stateOf(b)||stateOf(b)==='unmarked')?.id, next_revisit:points.find(b=>stateOf(b)==='revisit')?.id,
    practice_total:questions.length, practice_completed:answers.length, practice_attempted:answers.length,
    practice_correct:answers.filter(a=>a.is_correct).length, practice_checked:answers.length,
    practice_review:answers.filter(a=>!a.is_correct).length, next_practice:next, next_block:next,
    last_review_at:reviews.find(r=>r.note_id===n.id)?.updated_at, last_practice_at:answers[0]?.updated_at,
    unread_activity:0, pending_suggestions:0,
  };
}
function journey(args) {
  const summaries = published.filter(n=>!args.target_student || args.target_student===n.student_id).map(summarize);
  const totals = {
    lessons:summaries.length, opened:summaries.filter(n=>n.viewed_at).length, reviewed:summaries.filter(n=>n.reviewed).length,
  };
  for(const key of ['learning_total','understood','revisit','practice_total','practice_completed','practice_checked','practice_correct']) {
    totals[key]=summaries.reduce((sum,n)=>sum+n[key],0);
  }
  const days=Array.from({length:7},(_,i)=>({
    day:day(6-i),points:i===2||i===4?2:0,practice:i===3||i===5?1:0,
  }));
  return {
    notes:summaries, totals, days, timezone:args.local_timezone,
    learners:summaries.length?[{...totals,student_id:student,last_active_at:at(1)}]:[],
  };
}

// Original review examples, paired with the existing licensed illustrations and sound diagram.
const items = [
  ['phrases',9,'What are you doing this weekend?', '今週末は何をする予定ですか？', '39aa21bd2be762e3',
    {situation:'友達を誘う前に予定を聞く', exampleDialogue:'A: What are you doing this weekend? B: I’m going hiking.'}],
  ['words',22,'available','都合がつく','5e054055756bc23c',
    {exampleSentence:'Are you available on Saturday?',exampleJapanese:'土曜日は空いていますか？'}],
  ['phonics',6,'Short i','短く力を抜いた「イ」',null,
    {sound:'/ɪ/', examples:['sit','tip','fit'],contrastPairs:[['sit','seat']],mouthTip:'Keep your lips relaxed.', practiceWords:['this','sit','window'],practiceSentence:'Can I sit by the window?'}],
  ['words',14,'ticket','切符','15fba32e3cd75ae8',
    {exampleSentence:'I’ve got a ticket to Kyoto.',exampleJapanese:'京都行きの切符を持っています。'}],
  ['words',14,'train','電車','7df66b0f8c4e1080',
    {exampleSentence:'The next train leaves at two.',exampleJapanese:'次の電車は2時に出発します。'}],
  ['phrases',11,'Maybe next time.', 'また今度ね。', '50ab87c345d06127',
    {situation:'次の機会にしたいとき',exampleDialogue:'A: Do you want to join us? B: I’m busy today. Maybe next time.'}],
].map(([category,level,title_en,title_ja,asset,extra],i)=>({
  id:'preview-'+i,category,level,title_en,title_ja,active:true,is_preview:true,position:i+1,tags:[],required_plan:'free',
  content:{
    [{words:'word',phrases:'phrase',phonics:'phonicsTarget'}[category]]:title_en, japanese:title_ja, ...extra,
    ...(asset?{visual:{src:'/assets/curriculum/'+category+'-'+asset+'.svg',altEn:title_en,altJa:title_ja}}:{}),
  },
}));
const progress = items.map((item,i)=>({
  item,item_id:item.id,student_id:student,self_rating:['hard','hard','good','good','easy','easy'][i],
  status:i<2?'learning':'reviewed',review_count:2,last_reviewed_at:at(i+1),
  next_review_at:at(i<3?1:-3),updated_at:at(i+1),
}));
const cards = [
  {id:id(20),text_en:'Does Saturday work for you?',text_ja:'土曜日は都合がいいですか？',
   source_note_id:weekend.id,source_block_id:weekend.content_json.blocks[1].id,source_lesson_date:weekend.lesson_date},
  {id:id(21),text_en:'How about meeting at three?',text_ja:'3時に会うのはどうですか？',
   teacher_note:'Try another time, then suggest a place. 時間を変えて、場所も提案してみよう。'},
].map(c=>({...c,student_id:student,teacher_id:teacher,category:'phrases',active:true,audio_enabled:true,created_at:at(1),updated_at:at(1)}));
const tables = {
  review_teachers:teaching?[{user_id:teacher,display_name:'Teacher',active:true}]:[],
  review_lessons:lessons,
  review_assignments:[{id:id(50),lesson:lessons[0],lesson_id:lessons[0].id,student_id:student,assigned_by:teacher,
    status:'assigned',created_at:at(4),due_at:at(-2),visible_to_student:true,note:'Practise ordering politely.'}],
  review_profiles:[profile], review_memberships:[membership], review_student_hub_settings:[settings],
  review_site_experience:[{id:true,features:{show_music:false}}],
  review_lesson_notes:notes, review_lesson_note_review_status:notes.flatMap(n=>n.seen),
  review_lesson_note_block_reviews:reviews, review_lesson_note_practice_attempts:attempts,
  review_curriculum_items:items, review_curriculum_progress:progress,
  review_curriculum_favorites:[{student_id:student,item_id:items[1].id,item:items[1],created_at:at(2)}],
  review_curriculum_levels:items.filter((item,i)=>items.findIndex(v=>v.level===item.level&&v.category===item.category)===i)
    .map(({category,level})=>({category,level,position:level,active:true,is_preview:true,title_en:'Level '+level,title_ja:'レベル '+level})),
  review_personal_cards:cards, review_personal_card_favorites:[{card_id:cards[0].id,student_id:student}],
  review_announcements:[{
    id:id(30),teacher_id:teacher,audience:'targeted',active:true,starts_at:at(1),updated_at:at(1),
    title_en:'Our next role-play',title_ja:'次のレッスンでの会話練習',
    body_en:'Bring two ideas for a weekend outing.',body_ja:'週末の行き先を2つ考えてきましょう。',
  }],
};

function from(name) {
  let rows = !guest && Object.hasOwn(tables,name) ? [...tables[name]] : [];
  let one=false, start=0, end=1000, denied=false;
  const read = (row,key) => key.split('.').reduce((value,field)=>value?.[field],row);
  const filter = test => {rows=rows.filter(test);return builder;};
  const rejectWrite = () => {denied=true;return builder;};
  const builder = {
    select(){return builder;},
    eq:(key,value)=>filter(r=>read(r,key)===value),
    is:(key,value)=>filter(r=>read(r,key)===value),
    not:(key,op,value)=>filter(r=>op==='is' && read(r,key)!==value),
    lte:(key,value)=>filter(r=>read(r,key)<=value),
    in:(key,values)=>filter(r=>values.includes(read(r,key))),
    order(key,{ascending=true}={}){
      rows.sort((a,b)=>String(read(a,key)).localeCompare(String(read(b,key)),undefined,{numeric:true})*(ascending?1:-1));
      return builder;
    },
    single(){one=true;return builder;}, maybeSingle(){return builder.single();},
    range(a,b){start=a;end=b+1;return builder;},
    limit(count){end=count;return builder;},
    update:rejectWrite,insert:rejectWrite,delete:rejectWrite,upsert:rejectWrite,
    then(resolve,reject){
      return Promise.resolve(denied?blocked():result(one?rows[start]??null:rows.slice(start,end))).then(resolve,reject);
    },
  };
  return builder;
}

// Only transient learner interactions are simulated. Other writes, including
// teacher publication, are declined so nobody mistakes this for a real save.
async function rpc(name,args={}) {
  if(name==='review_my_experience')return result({features:{show_music:false},welcome:false,campaign:null});
  if(guest)return blocked();
  switch(name){
    case 'review_my_hub_settings':return result(settings);
    case 'review_note_overview':return result({
      notes:notes.map(summarize),new_notes:1,updated_notes:0,unfinished_notes:1,total_notes:notes.length,
    });
    case 'review_note_journey':return result(journey(args));
    case 'review_note_mark':
    case 'review_note_set_reviewed':
    case 'review_save_personal_card':
    case 'review_note_save_phrase':return result(true);
    case 'review_set_curriculum_favorite':{
      const item=items.find(v=>v.id===args.target_item);
      if(!item)return blocked();
      tables.review_curriculum_favorites=tables.review_curriculum_favorites.filter(r=>r.item_id!==item.id);
      if(args.favorite)tables.review_curriculum_favorites.push({student_id:student,item_id:item.id,item,created_at:at(0)});
      return result(args.favorite);
    }
    case 'review_note_annotate_rich':return result({version:args.expected_version+1});
    case 'review_save_curriculum_progress':{
      const row=progress.find(p=>p.item_id===args.target_item);
      return row ? result({...row,status:args.next_status,self_rating:args.next_self_rating}) : blocked();
    }
    case 'review_note_review_point':{
      const row=pointRow(args.target_note,args.expected_block,args.review_state,at(0),args.expected_version+1);
      const prior=reviews.findIndex(r=>r.block_id===row.block_id);
      if(prior===-1)reviews.push(row);else reviews[prior]=row;
      return result(row);
    }
    case 'review_note_practice':{
      const block=args.expected_question;
      let row=attempts.find(a=>a.block_id===block.id);
      if(!row || args.action==='retry'){
        if(row)attempts.splice(attempts.indexOf(row),1);
        row=attemptRow(args.target_note,block,at(0));
        attempts.push(row);
      }
      row.updated_at=at(0);
      if(args.action==='answer'){
        const choice=Number(args.response.choice);
        if(!block.choices[choice])return {error:new Error('Choose an answer · 答えを選んでください')};
        answer(row,choice);
      }
      if(args.action==='reveal')row.answer_revealed=true;
      if(args.action==='complete')row.completed=true;
      row.version++;
      return result(row);
    }
    default:return blocked();
  }
}
const client = {
  auth:{
    getSession:async()=>result({session}), onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),
    resetPasswordForEmail:blocked,
  },
  from, rpc,
  storage:{from:()=>({createSignedUrl:blocked,upload:blocked,download:blocked,remove:blocked})},
};
export const getStudentClient = () => client;
export const getTeacherClient = () => client;
