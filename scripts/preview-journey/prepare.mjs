import fs from 'node:fs';

// Run only for the designated review branch. The regular build keeps the real adapter.
export function prepareReview(dist) {
  const write=(name,text)=>fs.writeFileSync(new URL(name,dist),text);
  const read=name=>fs.readFileSync(new URL(name,dist),'utf8');
  write('src/supabase.js',fs.readFileSync(new URL('./supabase.js',import.meta.url),'utf8'));
  write('src/music-policy.js','export async function loadGlobalMusicAvailability(){return false;}\n');
  write('src/reset-password.js','document.querySelector("main").textContent="Preview · パスワードの変更はできません。";\n');
  write('src/config.js',[
    'export const SUPABASE_URL = "https://preview.invalid";',
    'export const SUPABASE_ANON_KEY = "preview";',
    'export const NATURAL_SPEECH_URL = "https://speech.tahmidenglishhub.dpdns.org/api/natural-speech";',''
  ].join('\n'));
  const headers=read('_headers').replace(/ (?:https|wss):\/\/[\w.*-]+\.supabase\.co/g,'')
    .replace("form-action 'self'", "form-action 'none'");
  if(headers.includes('supabase.co') || !headers.includes("connect-src 'self' https://speech.tahmidenglishhub.dpdns.org;"))
    throw new Error('Review environment must block live data.');
  // Pages replaces duplicate wildcard sections. Keep all policies together.
  if (headers.split('\n').filter(line=>line==='/*').length!==1) throw new Error('Expected one global header rule.');
  write('_headers',headers.replace('/*\n','/*\n  X-Robots-Tag: noindex, nofollow\n'));
  const banner=`<aside style="display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:6px 19px;background:#fff1ce;color:#493913;padding:9px 12px;font:600 13px/1.5 system-ui;text-align:center">
    <span>PREVIEW · 架空の例文のみ使用してください。保存・公開不可。発音時は英文を音声サービスへ送信します。</span>
    <a style="text-decoration:underline" href="/?guest=1">体験</a>
    <a style="text-decoration:underline" href="/">ホーム</a>
    <a style="text-decoration:underline" href="/my-page">生徒</a>
    <a style="text-decoration:underline" href="/teacher?studio=insights">先生</a>
  </aside>`;
  for (const file of fs.readdirSync(dist).filter(f=>f.endsWith('.html'))) {
    const html=read(file).replace(/<head>/i,'<head><meta name="robots" content="noindex,nofollow">')
      .replace(/<body\b[^>]*>/i,tag=>tag+banner)
      .replace(/<form id="(?:teacherLoginForm|studentLoginForm|studentSignupForm|accessCodeForm|profileForm|resetRequestForm|newPasswordForm)"/g,
        form=>form+' inert aria-disabled="true"')
      .replace(/<input [^>]*type="(?:password|file)"/g,tag=>tag+' disabled');
    write(file,html);
  }
}
