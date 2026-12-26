import assert from 'node:assert/strict';
import {newNote,newBlock,validateNote,importLessonText} from '../src/lesson-note-model.js';
import {learningSnapshot} from '../src/note-review-model.js';
import {teacherPlanMarkup,warmUpItems,warmUpDraft,importPracticeChecks} from '../src/lesson-note-studio.js';

const row={id:'a',student_id:'hana',title:'<a>Health</a>',lesson_date:'2026-09-12',learning_total:2,practice_total:1};
const data={notes:[
 {...row,id:'unpublished',status:'draft',revisit:1},
 {...row,id:'other',student_id:'yuki',title:'Other learner'},
 {...row,id:'b',lesson_date:'2026-09-08',practice_review:1},
 {...row,id:'c',lesson_date:'2026-09-06',revisit:2,practice_review:1},row,
]};
const all=teacherPlanMarkup(data,null,id=>id);
assert.match(all,/note=c&amp;view=activity/);
assert.match(all,/note=other/);
assert.doesNotMatch(all,/note=b|note=unpublished|<a>Health/);
const selected=teacherPlanMarkup(data,'hana',()=>'<script>');
assert.doesNotMatch(selected,/Other learner|<script>/);
assert.match(selected,/&lt;script&gt;/);
assert.ok(selected.indexOf('note=c')<selected.indexOf('note=b')&&selected.indexOf('note=b')<selected.indexOf('note=a'));
assert.equal(teacherPlanMarkup(data,'no notes',()=>''),'');

const note={...newNote('hana'),title:'Past choices',id:'n',status:'published',teacher_id:'teacher',allow_direct_student_edit:true};
const phrase={...newBlock('useful_phrase'),englishText:'I should have called.',japaneseSupport:'電話すればよかった。'};
const quiz={...newBlock('multiple_choice'),englishText:'Which word fits?',choices:['call','called'],answerKey:'B'};
const other={...newBlock('grammar_point'),englishText:'Not selected'};
const updated={...newBlock('short_answer'),englishText:'New question'};
note.content_json.blocks=[other,phrase,updated,quiz];
const common={note_id:note.id,student_id:note.student_id};
const check={...common,block_id:phrase.id,block_snapshot:learningSnapshot(phrase),state:'revisit'};
const attempt={...common,block_id:quiz.id,question_id:quiz.questionId,question_snapshot:quiz,is_correct:false,response_json:{text:'private answer'}};
const detail={note,block_reviews:[check,
 {...check,block_id:other.id,block_snapshot:learningSnapshot(other),student_id:'yuki'},
 {...check,block_id:other.id,block_snapshot:learningSnapshot(other),note_id:'other'},
 {...check,block_id:other.id,block_snapshot:{...learningSnapshot(other),englishText:'Out of date'}}
],practice_attempts:[attempt,{...attempt,block_id:updated.id,question_id:updated.questionId,question_snapshot:{...updated,englishText:'Old question'}}],
 annotations:[{body:'private note'}],assets:[{id:'private image'}]};
const original=structuredClone(detail);
assert.deepEqual(warmUpItems(detail,'teacher').map(item=>item.block),[phrase,quiz]);
for(const status of ['draft','archived'])assert.equal(warmUpItems({...detail,note:{...note,status}},'teacher').length,0);
assert.equal(warmUpItems({...detail,note:{...note,deleted_at:'today'}},'teacher').length,0);
assert.throws(()=>warmUpDraft(detail,'different teacher'));
const draft=warmUpDraft(detail,'teacher');
assert.equal(draft.student_id,'hana');
assert.equal(draft.status,'draft');
assert.equal(draft.id,null);
assert.equal(draft.allow_direct_student_edit,false);
assert.equal(draft.content_json.blocks.length,3);
assert.equal(draft.content_json.blocks.at(-1).type,'short_answer');
assert.notEqual(draft.content_json.blocks[0].id,phrase.id);
assert.notEqual(draft.content_json.blocks[1].questionId,quiz.questionId);
assert.doesNotMatch(JSON.stringify(draft),/private|Not selected|Old question/);
validateNote({...draft,status:'published'});
draft.content_json.blocks[1].choices[0]='changed';
assert.deepEqual(detail,original);

const imported=importLessonText('### Multiple Choice\nQuestion: Which one?\nA: first\nB: first\nAnswer: C\n### Fill in the Blank\nQuestion: I ___ there.');
assert.deepEqual(importPracticeChecks(imported.blocks).map(c=>c.field),['choices','answerKey','answerKey']);
assert.deepEqual(importPracticeChecks([quiz,{...quiz,answerKey:'Called!'},updated,
 {...newBlock('fill_in_blank'),englishText:'I ___ there.',acceptedAnswers:['went']}]),[]);
assert.deepEqual(importPracticeChecks([newBlock('sentence_reorder')]).map(c=>c.field),['englishText','items','answerKey']);
console.log('Teacher preparation passed: scope, ranking, current snapshots, draft isolation, Quick Import field checks.');
