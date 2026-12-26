import { speakText, stopAudio } from './audio.js?v=20260911-mobile2';
import { getSettings, onSettingsChange } from './store.js?v=20260911-mobile2';
import { uiText } from './i18n.js?v=20260911-mobile2';

const scenes = [
  {
    prompt:['Ask for a table by the window.','窓際の席をお願いするなら？'],
    choices:['Could we sit by the window?', 'Could we sit through the window?'],
    answer:0, explanation:['By means next to. Through means from one side to the other.','by は「〜のそばに」。through は「〜を通り抜けて」です。'],
    extend:['Now ask for a table outside.','今度はテラス席をお願いしてみよう。'],
  },
  {
    prompt:['The server asks “What can I get you?” Order a latte.','「ご注文は？」ラテをひとつ頼むなら？'],
    choices:['I like lattes.', 'I’d like a latte, please.'],
    answer:1, explanation:['I like describes a preference. I’d like makes a request.','I like は「好き」。I’d like は「〜をお願いします」と注文する言い方です。'],
    extend:['Now order a cup of tea.','今度は紅茶を注文してみよう。'],
  },
  {
    prompt:['You’re ready to leave. Ask to pay.','そろそろ帰る時間。お会計を頼むなら？'],
    choices:['Could we get the bill, please?', 'Could we get a receipt for yesterday?'],
    answer:0, explanation:['The bill shows what you owe. A receipt shows what you paid.','bill はこれから払う金額の明細。receipt は支払い後の領収書です。'],
    extend:['In the US, try “Could we get the check, please?”','アメリカなら bill を check に替えて言ってみよう。'],
  },
];

export function mountCafe(root) {
  if(!root)return;
  const body=root.querySelector('.cafe-body');
  let step=0, choice=null, generation=0, mode=getSettings().languageMode;
  const text=([en,ja])=>uiText(en,ja,mode);
  function render(focus=false) {
    const scene=scenes[step], solved=choice===scene.answer;
    body.innerHTML=`<div class="cafe-meta"><span>${text(['At the café','カフェでの会話'])}</span>
      <span aria-label="${step+1} / 3">${scenes.map((_,i)=>`<i class="${i<=step?'filled':''}"></i>`).join('')} 0${step+1} / 03</span></div>
      <h2 tabindex="-1">${text(scene.prompt)}</h2>
      ${solved?`<strong class="cafe-answer" lang="en">✓ ${scene.choices[choice]}</strong>`:
      scene.choices.map((line,i)=>`<button type="button" data-answer="${i}" lang="en"><span>${i?'B':'A'}</span>${line}</button>`).join('')}
      <p role="status" class="cafe-hint"></p>
      ${solved?`<p class="cafe-explain">${text(scene.explanation)}</p><p class="cafe-transfer">${text(scene.extend)}</p>
      <div class="cafe-controls">
      <button type="button" data-accent="us" aria-label="Listen in US English · 米音">▶ US</button>
      <button type="button" data-accent="gb" aria-label="Listen in UK English · 英音">▶ UK</button>
      <button type="button" data-next>${step===2?text(['Restart','もう一度']):text(['Next','次へ'])} →</button></div>`:''}`;
    if(focus)body.querySelector('h2').focus({preventScroll:true});
  }
  body.addEventListener('click',async event=>{
    const button=event.target.closest('button');
    if(!button)return;
    const scene=scenes[step], status=body.querySelector('[role=status]');
    if(button.hasAttribute('data-answer')){
      choice=Number(button.dataset.answer);
      if(choice!==scene.answer){
        button.dataset.wrong='true';
        status.textContent=text(scene.explanation)+' '+text(['Try again.','もう一度。']);
        return;
      }
      render();
      body.querySelector('[role=status]').textContent=text(['That works! Say it aloud.','正解！声に出してみよう。']);
      body.querySelector('button').focus({preventScroll:true});
    }else if(button.dataset.accent){
      const token=++generation;
      body.querySelectorAll('[data-accent]').forEach(b=>b.removeAttribute('aria-busy'));
      button.setAttribute('aria-busy','true');
      await speakText(scene.choices[scene.answer],{voice:button.dataset.accent,language:'en',
        onStatus:({messageEn,messageJa})=>{if(token===generation)status.textContent=text([messageEn,messageJa]);}});
      if(token===generation)button.removeAttribute('aria-busy');
    }else{
      generation++;stopAudio();step=(step+1)%scenes.length;choice=null;render(true);
    }
  });
  onSettingsChange(settings=>{if(settings.languageMode!==mode){mode=settings.languageMode;render();}});
  render();
}
