/* First Words: Home Assistant sidebar panel.
 *
 * Ported from the approved Apps Script UI (Index.html + App.html). The markup,
 * CSS and the recording / trim / WAV / chunked-upload logic are kept as they
 * were; what changed is the transport (hass.fetchWithAuth instead of
 * google.script.run), identity (the HA user instead of a PIN and picker), and
 * an offline queue in IndexedDB for when HA or the NAS can't be reached.
 *
 * Plain web component, no build step. The CSS and markup are joined string
 * arrays, not template literals, so the file contains no backticks at all.
 */
(function () {
'use strict';
var VERSION = '0.11.0';
/* The element is named per version: a browser can't redefine a custom element, so an
 * unversioned name kept the OLD code running in the HA app until a full reload. HA asks
 * for the name matching the installed manifest version (see __init__.py). */
var TAG = 'first-words-panel-' + VERSION.replace(/\./g, '-');
if (customElements.get(TAG)) return;

var CSS = [
':host{',
'  --bg:#F6F4EF; --card:#FFFFFF; --line:#ECE8DF; --line2:#D8D3C8;',
'  --ink:#1E2A3A; --muted:#5B6472; --label:#4A5260; --soft:#C9D2E0;',
'  --gold:#E9A23B; --gold-soft:#F6DDB0; --gold-ink:#6B4200;',
'  --teal-soft:#DDEFEA; --teal-ink:#1F5A4E; --blue-soft:#E4E8F6; --blue-ink:#2D3E7A;',
'  --danger:#A3261B;',
'  --display:"Bricolage Grotesque",system-ui,sans-serif;',
'  --safe-b:env(safe-area-inset-bottom,0px);',
'  display:block;position:relative;height:calc(100vh - var(--fw-top,0px));height:calc(100dvh - var(--fw-top,0px));overflow:hidden;transform:translateZ(0);',
'  background:var(--bg);color:var(--ink);color-scheme:light;',
'}',
'*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}',
'.scroller{padding-left:var(--house-l,0px);height:100%;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;margin:0;background:var(--bg);color:var(--ink);font:16px/1.4 Inter,system-ui,-apple-system,sans-serif}',
'button,input,textarea{font:inherit;color:inherit}',
'button{cursor:pointer}',
'a{color:var(--ink)}',
'[hidden]{display:none!important}',
'.app{max-width:520px;margin:0 auto;min-height:100%;position:relative}',
'.view{padding-bottom:calc(150px + var(--safe-b))}',
'#v-list{padding-bottom:calc(var(--house-b,0px) + 84px)}#v-saved,#v-detail{padding-bottom:calc(var(--house-b,0px) + 32px)}',
'.topbar{display:flex;align-items:center;gap:8px;padding:16px 12px 8px}',
'.topbar h1{margin:0;font:800 22px/1.1 var(--display);flex:1}',
'.icon-btn{width:44px;height:44px;border-radius:22px;border:none;background:transparent;display:flex;align-items:center;justify-content:center;flex:0 0 44px}',
'.icon-btn.ring{background:var(--card);border:1px solid var(--line2)}',
'.icon-btn svg{width:22px;height:22px}',
'.eyebrow{font-size:13px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}',
'.sub{font-size:14px;color:var(--muted)}',
'.hero{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding:20px 24px 8px}',
'.hero h1{margin:2px 0;font:800 34px/1.05 var(--display)}',
'.hero .lead{display:flex;align-items:flex-start;gap:4px;min-width:0}',
'.banner{margin:8px 16px 0;padding:12px 14px;border-radius:14px;background:var(--warn);color:var(--danger);font-size:14px;font-weight:600;line-height:1.35}',
'.banner.info{background:var(--gold-soft);color:var(--gold-ink)}',
'',
'/* list */',
'.month{margin:18px 24px 8px;font-size:13px;font-weight:600;color:var(--muted)}',
'.words{list-style:none;margin:0 16px;padding:0;display:flex;flex-direction:column;gap:8px}',
'.wcard{background:var(--card);border:1px solid var(--line);border-radius:18px;display:flex;align-items:center;gap:10px;padding:10px 12px 10px 10px}',
'.play{width:44px;height:44px;border-radius:22px;border:none;background:var(--ink);display:flex;align-items:center;justify-content:center;flex:0 0 44px}',
'.play svg{width:18px;height:18px;fill:#fff}',
'.play.off{background:var(--line2)}',
'.play.off svg{fill:#8A8F98}',
'.wopen{flex:1;min-width:0;display:flex;align-items:center;gap:8px;border:none;background:none;text-align:left;padding:4px 0;min-height:44px}',
'.wtext{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}',
'.wword{font:600 22px/1.1 var(--display);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
'.wmeta{font-size:13px;color:var(--muted)}',
'.chip{font-size:12px;font-weight:600;padding:5px 10px;border-radius:999px;white-space:nowrap;background:var(--blue-soft);color:var(--blue-ink)}',
'.chip.c0{background:var(--teal-soft);color:var(--teal-ink)}',
'.chip.both{background:linear-gradient(90deg,var(--teal-soft),var(--blue-soft));color:var(--ink)}',
'.chip.first{background:var(--gold-soft);color:var(--gold-ink)}',
'.chip.pending{background:var(--seg);color:var(--label)}',
'.empty{margin:48px 32px;text-align:center;color:var(--muted)}',
'.empty strong{display:block;font:800 24px/1.2 var(--display);color:var(--ink);margin-bottom:6px}',
'',
'/* bottom bar */',
'.bottombar{position:fixed;left:0;right:0;bottom:0;padding:14px 20px calc(18px + var(--safe-b));background:var(--bg);border-top:1px solid var(--line2);z-index:5}',
'.bottombar .inner{max-width:480px;margin:0 auto;display:flex;flex-direction:column;gap:6px}',
'.cta{height:60px;border-radius:30px;border:none;background:var(--gold);color:var(--on);display:flex;align-items:center;justify-content:center;gap:10px;font-weight:600;font-size:17px;width:100%;text-decoration:none}',
'.cta svg{width:22px;height:22px}',
'.cta.dark{background:var(--deep);color:#fff;height:56px}',
'.cta:disabled{opacity:.6}',
'.helper{font-size:12px;color:var(--muted);text-align:center}',
'.quick{height:44px;border:none;background:none;font-size:15px;font-weight:600;color:var(--ink);text-decoration:underline;text-underline-offset:3px}',
'.play.cap{background:var(--gold-soft)}',
'.play.cap svg{fill:none;stroke:var(--gold-ink);width:20px;height:20px}',
'.capture{display:flex;align-items:center;gap:12px;background:var(--bg);border:none;border-radius:20px;padding:10px 14px 10px 10px;text-align:left;width:100%;color:var(--ink)}',
'.capture .pbtn svg{fill:none;stroke:var(--ink);width:22px;height:22px}',
'.capture .tx{display:flex;flex-direction:column;gap:2px;min-width:0}',
'.capture b{font-size:16px;font-weight:600}',
'.capture small{font-size:13px;color:var(--muted)}',
'.form.attach>:not(#keep-wrap){display:none!important}',
'',
'/* clip card */',
'.clip{margin:4px 16px 0;background:var(--deep);color:#fff;border-radius:24px;padding:20px;display:flex;flex-direction:column;align-items:center;gap:14px}',
'.clip .status{font-size:13px;font-weight:600;color:var(--soft)}',
'.clip .timer{font:600 40px/1 var(--display)}',
'.recbtn{width:84px;height:84px;border-radius:42px;border:4px solid #fff;background:var(--gold);display:flex;align-items:center;justify-content:center}',
'.recbtn svg{width:32px;height:32px}',
'.recbtn .stop{width:26px;height:26px;border-radius:6px;background:var(--on)}',
'.ghost{height:44px;padding:0 16px;border-radius:22px;border:1px solid #4A5A73;background:transparent;color:#fff;font-size:15px;font-weight:600;display:inline-flex;align-items:center;gap:8px}',
'.ghost svg{width:18px;height:18px}',
'.livewave{width:100%;height:48px;display:block}',
'.clip video{width:100%;max-height:240px;border-radius:14px;background:#000;display:block;object-fit:contain}',
'.trim{width:100%;display:flex;flex-direction:column;gap:10px}',
'.ov{position:relative;height:36px;border-radius:8px;background:#263449;touch-action:none;overflow:hidden}',
'.ov canvas,.dt canvas{position:absolute;inset:0;width:100%;height:100%;display:block}',
'.ov .win{position:absolute;top:0;bottom:0;border:2px solid var(--gold);border-radius:8px;background:rgba(233,162,59,.18)}',
'.dt{position:relative;height:84px;border-radius:12px;background:#263449;touch-action:none}',
'.dt .sel{position:absolute;top:0;bottom:0;background:rgba(233,162,59,.22);border-top:2px solid var(--gold);border-bottom:2px solid var(--gold)}',
'.dt .h{position:absolute;top:-6px;bottom:-6px;width:44px;margin-left:-22px;display:flex;justify-content:center;touch-action:none}',
'.dt .h::before{content:"";width:6px;border-radius:3px;background:var(--gold)}',
'.dt .ph{position:absolute;top:0;bottom:0;width:2px;background:#fff;pointer-events:none}',
'.trimrow{display:flex;align-items:center;gap:10px;width:100%}',
'.trimrow .len{flex:1;font-size:13px;color:var(--soft);font-variant-numeric:tabular-nums}',
'.pbtn{width:52px;height:52px;border-radius:26px;border:none;background:var(--gold);display:flex;align-items:center;justify-content:center;flex:0 0 52px}',
'.pbtn svg{width:20px;height:20px;fill:var(--on)}',
'.tiny{font-size:12px;color:var(--soft);text-align:center}',
'',
'/* form */',
'.form{padding:16px 20px 0;display:flex;flex-direction:column;gap:12px}',
'.field{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:600;color:var(--label)}',
'.field input,.field textarea{border-radius:14px;border:1px solid var(--line2);background:var(--card);padding:0 14px;height:48px;font-size:16px;font-weight:400;color:var(--ink);width:100%;-webkit-appearance:none;appearance:none}',
'.field input.big{font-size:20px;font-weight:600}',
'.field textarea{height:auto;min-height:72px;padding:12px 14px;resize:vertical}',
'.grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}',
'.seg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}',
'.seg button{height:44px;border-radius:14px;border:1px solid var(--line2);background:var(--card);font-size:15px;font-weight:600}',
'.seg button[aria-pressed="true"]{background:var(--deep);border-color:var(--deep);color:#fff}',
'.toggle{display:flex;align-items:center;gap:12px;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 14px;font-size:15px}',
'.toggle input{width:22px;height:22px;accent-color:var(--ink);flex:0 0 22px}',
'',
'/* detail */',
'.dcard{margin:8px 16px 0;background:var(--card);border:1px solid var(--line);border-radius:28px;padding:28px 22px 22px;display:flex;flex-direction:column;gap:20px}',
'.dword{font:800 72px/.95 var(--display);letter-spacing:-.02em;word-break:break-word}',
'.dsound{font-size:16px;color:var(--muted);margin-top:6px}',
'.player{display:flex;align-items:center;gap:12px;background:var(--bg);border-radius:20px;padding:10px 14px 10px 10px}',
'.player canvas{flex:1;height:40px;min-width:0;display:block}',
'.player .t{font-size:13px;font-weight:600;color:var(--label);font-variant-numeric:tabular-nums}',
'.facts{margin:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 12px}',
'.facts dt{font-size:12px;font-weight:600;color:var(--muted)}',
'.facts dd{margin:2px 0 0;font-size:16px;font-weight:500}',
'.notes{margin:0;font-size:15px;line-height:1.45;white-space:pre-wrap}',
'.lbl{font-size:12px;font-weight:600;color:var(--muted);margin-bottom:4px}',
'.linkcard{margin:12px 16px 0;background:var(--card);border:1px solid var(--line);border-radius:18px;padding:14px 16px;display:flex;align-items:center;gap:12px;text-decoration:none;width:calc(100% - 32px);text-align:left}',
'.linkcard .ic{width:40px;height:40px;border-radius:12px;background:var(--teal-soft);display:flex;align-items:center;justify-content:center;flex:0 0 40px}',
'.linkcard .ic svg{width:20px;height:20px}',
'.linkcard .tx{display:flex;flex-direction:column;gap:2px;min-width:0}',
'.linkcard b{font-size:15px;font-weight:600}',
'.linkcard small{font-size:12px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
'.dvideo{margin:12px 16px 0;width:calc(100% - 32px);max-height:60vh;border-radius:18px;background:#000;display:block}',
'',
'/* saved */',
'.folder{margin:8px 16px 0;background:var(--deep);color:#fff;border-radius:24px;padding:20px;display:flex;flex-direction:column;gap:14px}',
'.folder .row{display:flex;align-items:center;gap:12px}',
'.folder .ic{width:44px;height:44px;border-radius:14px;background:var(--gold);display:flex;align-items:center;justify-content:center;flex:0 0 44px}',
'.folder small{color:var(--soft);font-size:13px;word-break:break-all}',
'.h2{margin:22px 24px 8px;font-size:13px;font-weight:600;color:var(--muted)}',
'.actions{margin:0 16px;display:flex;flex-direction:column;gap:8px}',
'.action{height:52px;border-radius:16px;background:var(--card);border:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;padding:0 16px;font-size:15px;font-weight:600;text-decoration:none;color:var(--ink);width:100%}',
'.action svg{width:18px;height:18px}',
'.result{margin:8px 16px 0;font-size:14px}',
'.fine{margin:20px 24px;font-size:13px;line-height:1.45;color:var(--muted)}',
'.linkbtn{border:none;background:none;padding:0;text-decoration:underline;color:var(--ink);font-size:13px;font-weight:600}',
'',
'/* dialog, toast, upload bar */',
'dialog{border:none;border-radius:24px;padding:0;width:min(440px,calc(100% - 24px));background:var(--bg);color:var(--ink);font:16px/1.4 Inter,system-ui,-apple-system,sans-serif}',
'dialog::backdrop{background:rgba(20,26,36,.45)}',
'.dlg{padding:18px 18px 20px;display:flex;flex-direction:column;gap:12px}',
'.dlg .head{display:flex;align-items:center;justify-content:space-between}',
'.dlg h2{margin:0;font:800 20px var(--display)}',
'.dlg .sect{font-size:13px;font-weight:600;color:var(--muted);margin-top:6px}',
'.dlg .action{height:48px}',
'.dlg .action.warn{color:var(--danger)}',
'.danger{height:48px;border-radius:14px;border:1px solid var(--line2);background:var(--card);color:var(--danger);font-weight:600}',
'.toast{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(110px + var(--safe-b));background:var(--deep);color:#fff;padding:12px 16px;border-radius:14px;font-size:14px;max-width:calc(100% - 32px);z-index:20;box-shadow:0 6px 24px rgba(0,0,0,.2);font-family:Inter,system-ui,sans-serif}',
'.upbar{position:fixed;left:12px;right:12px;bottom:calc(12px + var(--up-lift, 0px) + var(--safe-b));z-index:15;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:12px 14px;box-shadow:0 6px 24px rgba(0,0,0,.12);display:flex;flex-direction:column;gap:8px;font-size:14px;max-width:496px;margin:0 auto;font-family:Inter,system-ui,sans-serif}',
'.upbar .bar{height:6px;border-radius:3px;background:var(--line);overflow:hidden}',
'.upbar .bar i{display:block;height:100%;width:0;background:var(--gold);transition:width .3s}',
'.upbar .row{display:flex;justify-content:space-between;align-items:center;gap:8px}',
'.spin{width:22px;height:22px;border:3px solid #4A5A73;border-top-color:var(--gold);border-radius:50%;animation:sp 1s linear infinite}',
'@keyframes sp{to{transform:rotate(360deg)}}',
'',
'/* wide: a laptop, beside HA\'s sidebar. Sized by the panel\'s own width, not the window\'s. */',
'.scroller{container-type:inline-size;container-name:fw}',
'@container fw (min-width: 760px){',
'  .app{max-width:none}',
'  #v-list{max-width:1040px;margin:0 auto}',
'  #v-add,#v-detail,#v-saved{max-width:600px;margin:0 auto}',
'  .hero{padding:32px 32px 8px}',
'  .month{margin:24px 32px 10px}',
'  .words{margin:0 24px;display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:10px}',
'  .banner{margin:8px 24px 0}',
'  .wcard:hover{border-color:var(--line2)}',
'  .empty{max-width:520px;margin:64px auto}',
'  .bottombar .inner{max-width:420px}',
'  .dword{font-size:88px}',
'}',
'',
'/* ---- 0.5: the shared house kit (Kitchen, Climate) — one font, fills not outlines ---- */',
':host{--on:#1E2A3A;--deep:#1E2A3A;--warn:#FBE9E7;--seg:#EFE8DA;--bg:#FBF6EE;--line:#F1ECE2;--gold:#F0A23B;--gold-soft:#FBE7C6;--display:Inter,system-ui,-apple-system,sans-serif}',
'.eyebrow{letter-spacing:0;text-transform:none}',
'.hero h1{font-size:34px;letter-spacing:-.02em}',
'.icon-btn.ring{border:0}',
'.summary{margin:16px 16px 0;padding:18px 20px;border-radius:20px;background:var(--card);display:flex;align-items:center;gap:16px}',
'.sum-n{font:800 56px/1 var(--display);letter-spacing:-.04em;font-variant-numeric:tabular-nums}',
'.sum-tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}',
'.sum-tx b{font-size:17px}.sum-tx span{font-size:13px;color:var(--muted)}',
'.sum-bars{display:flex;align-items:flex-end;gap:4px;height:40px}',
'.sum-bars i{width:8px;border-radius:3px;background:var(--gold-soft)}',
'.sum-bars i.cur{background:var(--gold)}.sum-bars i.zero{background:var(--line2)}',
'.month{display:flex;justify-content:space-between;font-size:15px;font-weight:700;color:var(--ink);margin:22px 24px 8px}',
'.words{background:var(--card);border-radius:20px;gap:0;overflow:hidden}',
'.wcard{border:0;border-radius:0;background:none;padding:10px 14px 10px 12px}',
'.wcard+.wcard{border-top:1px solid var(--line)}',
'.wword{font-weight:700;font-size:20px}',
'.play{background:var(--gold)}.play svg{fill:var(--on)}',
'.play.cap{background:none;border:1.5px dashed var(--line2)}',
'.bottombar{border-top:0;background:linear-gradient(transparent,var(--bg) 28%)}',
'.cta{font-weight:700}',
'.quick{text-decoration:none}',
'.quickpill{position:fixed;z-index:5;left:calc(50% + var(--house-l,0px) / 2);transform:translateX(-50%);bottom:calc(var(--house-b,0px) + 10px + var(--up,0px));height:46px;padding:0 20px 0 14px;border:0;border-radius:23px;background:var(--card);color:var(--ink);font-size:15px;font-weight:650;display:flex;align-items:center;gap:8px;box-shadow:0 8px 24px -8px rgba(30,20,0,.35),0 0 0 1px var(--line)}',
'.quickpill svg{width:20px;height:20px;color:var(--gold)}',
'.field input,.field textarea{border:0}',
'.field input.big{border:2px solid var(--gold);height:60px;font-size:26px;font-weight:800;letter-spacing:-.01em}',
'.seg{background:var(--seg);border-radius:14px;padding:3px;gap:0}',
'.seg button{border:0;background:none;border-radius:11px;height:40px;color:var(--muted)}',
'.seg button[aria-pressed="true"]{background:var(--card);color:var(--ink);box-shadow:0 1px 2px rgba(30,36,51,.1)}',
'.datechips{display:flex;gap:8px;flex-wrap:wrap}',
'.datechips button,.dpick{height:40px;padding:0 16px;border:0;border-radius:999px;background:var(--card);font-size:15px;font-weight:600;color:var(--ink);display:inline-flex;align-items:center;position:relative}',
'.datechips button[aria-pressed="true"],.dpick.on{background:var(--deep);color:#fff}',
'.dpick input{position:absolute;inset:0;opacity:0;width:100%;height:100%;border:0;padding:0;cursor:pointer}',
'.toggle{border:0}',
'.dcard{border:0;border-radius:24px;gap:18px}',
'.facts{display:block}',
'.facts>div{display:flex;justify-content:space-between;gap:12px;padding:11px 0;border-top:1px solid var(--line)}',
'.facts>div:first-child{border-top:0}',
'.facts dt{font-size:15px;font-weight:500;color:var(--muted)}',
'.facts dd{margin:0;font-size:15px;font-weight:600;text-align:right}',
'.linkcard{border:0}',
'#d-audio-link{background:none;padding:6px 8px;margin-top:10px;gap:8px}',
'#d-audio-link .ic{width:20px;height:20px;flex-basis:20px;background:none}',
'#d-audio-link .ic svg{width:16px;height:16px}',
'#d-audio-link b{font-size:13px;font-weight:600;color:var(--teal-ink)}',
'#d-audio-link small{display:none}',
'.action,.folder{border:0}',
':host([dark]) .cta.dark{background:var(--gold);color:var(--on)}',
':host([dark]){--bg:#15120D;--card:#211C15;--line:#2F281E;--line2:#463B2B;--ink:#F6EEE1;--muted:#B5A995;--label:#CFC4B2;--gold-soft:#4A3516;--gold-ink:#FFD694;--teal-soft:#1D3A33;--teal-ink:#A5E0CF;--blue-soft:#262F4E;--blue-ink:#BAC8FF;--danger:#FF9A8C;--warn:#3A1F1A;--seg:#2A241B;--deep:#3B3020;color-scheme:dark}',
'@container fw (min-width: 760px){',
'  .summary{margin:16px 24px 0}',
'  .words{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:0 20px;padding:0 6px}',
'  .wcard+.wcard{border-top:0}.wcard{border-bottom:1px solid var(--line)}',
'}'
].join('\n');

var I_MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/></svg>';
var I_BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
var I_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
var I_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z"/></svg>';
var I_VIDEO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/></svg>';
var I_CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="#1F5A4E" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>';

var HTML = [
'<div class="scroller" id="scroller"><div class="app">',

'  <section id="v-list" class="view" hidden>',
'    <div class="hero">',
'      <div class="lead"><div>',
'        <span class="eyebrow">First words</span>',
'        <h1 id="list-title"></h1>',
'        <span class="sub" id="list-sub">Loading…</span>',
'      </div></div>',
'      <button class="icon-btn ring" type="button" data-go="saved" aria-label="Where it\'s saved">',
'        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 9.5a4 4 0 0 1-.5 8.5Z"/><path d="m9.5 13.5 2 2 3.5-3.5"/></svg>',
'      </button>',
'    </div>',
'    <div class="banner" id="banner" hidden role="alert"></div>',
'    <div id="summary"></div>',
'    <div id="list"></div>',
'    <button class="quickpill" type="button" data-go="quick"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Just add a word</button>',
'  </section>',

'  <section id="v-add" class="view" hidden>',
'    <div class="topbar">',
'      <button class="icon-btn" type="button" id="add-close" aria-label="Close">' + I_X + '</button>',
'      <h1 id="add-title">New word</h1>',
'    </div>',
'    <div class="clip" id="clip-card">',
'      <div id="c-empty" style="display:flex;flex-direction:column;align-items:center;gap:14px">',
'        <span class="status">Catch it while it\'s fresh</span>',
'        <button class="recbtn" type="button" id="rec-start" aria-label="Start recording">',
'          <svg viewBox="0 0 24 24" fill="none" stroke="#1E2A3A" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/></svg>',
'        </button>',
'        <span class="tiny">Tap to record sound only</span>',
'        <label class="ghost" for="cam-in">' + I_VIDEO + 'Record a video</label>',
'        <label class="ghost" for="file-in">' + I_VIDEO + 'Use a video or voice memo</label>',
'        <input id="file-in" type="file" accept="video/*,audio/*" style="position:absolute;width:1px;height:1px;opacity:0;pointer-events:none">',
'        <input id="cam-in" type="file" accept="video/*" capture="environment" style="position:absolute;width:1px;height:1px;opacity:0;pointer-events:none">',
'      </div>',
'      <div id="c-rec" hidden style="width:100%;display:flex;flex-direction:column;align-items:center;gap:14px">',
'        <span class="status">Recording</span>',
'        <span class="timer" id="rec-time">0:00</span>',
'        <canvas class="livewave" id="live" aria-hidden="true"></canvas>',
'        <button class="recbtn" type="button" id="rec-stop" aria-label="Stop recording"><span class="stop"></span></button>',
'        <span class="tiny">Tap to stop</span>',
'      </div>',
'      <div id="c-load" hidden style="display:flex;flex-direction:column;align-items:center;gap:12px;padding:24px 0">',
'        <div class="spin" aria-hidden="true"></div>',
'        <span class="status" id="load-msg">Getting the audio…</span>',
'      </div>',
'      <div id="c-trim" class="trim" hidden>',
'        <video id="vid" playsinline preload="auto" hidden></video>',
'        <audio id="aud" preload="auto" hidden></audio>',
'        <div class="ov" id="ov" hidden aria-label="Whole video. Drag to find the moment."><canvas id="ov-c"></canvas><div class="win" id="ov-win"></div></div>',
'        <div class="dt" id="dt">',
'          <canvas id="dt-c"></canvas>',
'          <div class="sel" id="sel"></div>',
'          <div class="ph" id="ph"></div>',
'          <div class="h" id="h-start" role="slider" tabindex="0" aria-label="Clip start"></div>',
'          <div class="h" id="h-end" role="slider" tabindex="0" aria-label="Clip end"></div>',
'        </div>',
'        <div class="trimrow">',
'          <button class="pbtn" type="button" id="sel-play" aria-label="Play the clip">' + I_PLAY + '</button>',
'          <span class="len" id="sel-len">—</span>',
'          <button class="ghost" type="button" id="redo">Redo</button>',
'        </div>',
'        <span class="tiny" id="trim-hint">Drag the gold edges to keep just the word</span>',
'      </div>',
'    </div>',
'    <div class="form" id="add-form">',
'      <label class="field"><span id="f-word-lbl">What did they say?</span>',
'        <input id="f-word" class="big" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="60">',
'      </label>',
'      <div>',
'        <label class="field">How it sounded',
'          <input id="f-sounded" type="text" autocomplete="off" autocapitalize="none" placeholder="e.g. baw" maxlength="60">',
'        </label>',
'      </div>',
'      <div class="field" role="group" aria-labelledby="date-lbl">',
'        <span id="date-lbl">When</span>',
'        <div class="datechips" id="date-chips">',
'          <button type="button" data-ago="0">Today</button>',
'          <button type="button" data-ago="1">Yesterday</button>',
'          <label class="dpick"><span>Another day</span><input id="f-date" type="date" aria-label="Pick a date"></label>',
'        </div>',
'      </div>',
'      <div class="field" role="group" aria-labelledby="heard-lbl">',
'        <span id="heard-lbl">Who heard it</span>',
'        <div class="seg" id="heard-seg"></div>',
'        <input id="f-heard-other" type="text" placeholder="Who?" hidden maxlength="40">',
'      </div>',
'      <label class="field">Notes',
'        <textarea id="f-notes" rows="2" placeholder="What was happening?" maxlength="1000"></textarea>',
'      </label>',
'      <label class="toggle" id="keep-wrap" hidden>',
'        <input type="checkbox" id="f-keep" checked>',
'        <span id="keep-label">Keep the full video too</span>',
'      </label>',
'    </div>',
'    <div class="bottombar"><div class="inner">',
'      <button class="cta dark" type="button" id="save">Save word</button>',
'      <span class="helper" id="save-helper"></span>',
'    </div></div>',
'  </section>',

'  <section id="v-detail" class="view" hidden>',
'    <div class="topbar">',
'      <button class="icon-btn" type="button" data-go="list" aria-label="Back to all words">' + I_BACK + '</button>',
'      <span class="sub" style="flex:1;text-align:center;font-weight:600" id="d-pos"></span>',
'      <button class="icon-btn" type="button" id="d-edit" aria-label="Edit">',
'        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/></svg>',
'      </button>',
'    </div>',
'    <div class="dcard">',
'      <div><div class="dword" id="d-word"></div><div class="dsound" id="d-sound"></div></div>',
'      <div class="player" id="d-player">',
'        <button class="pbtn" type="button" id="d-play" aria-label="Play recording">' + I_PLAY + '</button>',
'        <canvas id="d-wave" aria-hidden="true"></canvas>',
'        <span class="t" id="d-time"></span>',
'      </div>',
'      <button class="capture" type="button" id="d-capture" hidden>',
'        <span class="pbtn" aria-hidden="true">' + I_MIC + '</span>',
'        <span class="tx"><b>Capture it</b><small id="d-capture-sub">Record it, or pull it from a video</small></span>',
'      </button>',
'      <dl class="facts">',
'        <div><dt>Said on</dt><dd id="d-date"></dd></div>',
'        <div id="d-age-wrap"><dt id="d-age-lbl">Age</dt><dd id="d-age"></dd></div>',
'        <div><dt>Heard by</dt><dd id="d-heard"></dd></div>',
'        <div hidden><dt>Added by</dt><dd id="d-added"></dd></div>',
'      </dl>',
'      <div id="d-notes-wrap"><div class="lbl">Notes</div><p class="notes" id="d-notes"></p></div>',
'    </div>',
'    <div class="linkcard" id="d-audio-link">',
'      <span class="ic">' + I_CHECK + '</span>',
'      <span class="tx"><b id="d-saved-title">Saved</b><small id="d-audio-name"></small></span>',
'    </div>',
'    <button class="linkcard" type="button" id="d-video-link" hidden>',
'      <span class="ic" style="background:var(--gold-soft)"><svg viewBox="0 0 24 24" fill="none" stroke="#6B4200" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/></svg></span>',
'      <span class="tx"><b>Watch the video</b><small id="d-video-name">Plays here</small></span>',
'    </button>',
'    <p class="fine" id="d-video-full-wrap" hidden style="margin:8px 24px 0">The full video is kept too. <button class="linkbtn" type="button" id="d-video-full">Watch the full video</button></p>',
'    <video class="dvideo" id="d-video" controls playsinline preload="metadata" hidden></video>',
'  </section>',

'  <section id="v-saved" class="view" hidden>',
'    <div class="topbar">',
'      <button class="icon-btn" type="button" data-go="list" aria-label="Back to all words">' + I_BACK + '</button>',
'      <h1>Where it\'s saved</h1>',
'    </div>',
'    <div class="folder">',
'      <div class="row">',
'        <span class="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1E2A3A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/></svg></span>',
'        <span style="display:flex;flex-direction:column;gap:2px;min-width:0"><b style="font-size:17px" id="s-nas"></b><small id="s-folder-name"></small></span>',
'      </div>',
'      <div style="display:flex;align-items:center;gap:8px;font-size:14px">',
'        <svg id="s-ok" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#8FD3BF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>',
'        <span id="s-status"></span>',
'      </div>',
'    </div>',
'    <div class="h2">Keep it forever</div>',
'    <div class="actions">',
'      <button class="action" type="button" id="s-zip">Make a backup .zip',
'        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
'      </button>',
'      <button class="action" type="button" id="s-book">Make a printable keepsake',
'        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 9V4h10v5M7 17H5a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M7 14h10v6H7Z"/></svg>',
'      </button>',
'    </div>',
'    <div class="result" id="s-result"></div>',
'    <p class="fine"><span id="s-fine"></span> You\'re signed in as <b id="s-who"></b>. <span id="s-ver"></span></p>',
'  </section>',
'</div></div>',

'<dialog id="edit">',
'  <form class="dlg" method="dialog" id="edit-form">',
'    <div class="head"><h2>Edit word</h2><button class="icon-btn" type="button" id="e-close" aria-label="Close">' + I_X + '</button></div>',
'    <label class="field">Word<input id="e-word" class="big" type="text" maxlength="60" autocapitalize="none"></label>',
'    <div class="grid2">',
'      <label class="field">How it sounded<input id="e-sounded" type="text" maxlength="60" autocapitalize="none"></label>',
'      <label class="field">Date<input id="e-date" type="date"></label>',
'    </div>',
'    <label class="field">Heard by<input id="e-heard" type="text" maxlength="40"></label>',
'    <label class="field">Notes<textarea id="e-notes" rows="3" maxlength="1000"></textarea></label>',
'    <button class="cta dark" type="button" id="e-save">Save changes</button>',
'    <div class="sect" id="e-media-h">Recording &amp; video</div>',
'    <button class="action" type="button" id="e-recut">Re-cut the clip<span id="e-recut-src"></span></button>',
'    <button class="action" type="button" id="e-replace">Replace the recording or video</button>',
'    <button class="action" type="button" id="e-vtrim">Trim the video</button>',
'    <button class="action warn" type="button" id="e-vremove">Remove the video</button>',
'    <button class="danger" type="button" id="e-delete">Delete this word</button>',
'  </form>',
'</dialog>',
'<div class="upbar" id="upbar" hidden role="status">',
'  <div class="row"><span id="up-text">Saving video…</span><span class="row"><button class="linkbtn" type="button" id="up-retry" hidden>Retry</button><button class="linkbtn" type="button" id="up-cancel">Cancel</button></span></div>',
'  <div class="bar"><i id="up-fill"></i></div>',
'</div>',
'<div class="toast" id="toast" hidden role="status"></div>'
].join('\n');

/* Fonts: @import inside a shadow root is unreliable, so load them in the document. */
function ensureFonts() {
  if (document.getElementById('first-words-fonts')) return;
  var l = document.createElement('link');
  l.id = 'first-words-fonts';
  l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=Inter:wght@400;500;600&display=swap';
  document.head.appendChild(l);
}

/* ================================================================ offline queue (IndexedDB) */
var Q = (function () {
  var dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise(function (resolve, reject) {
      if (!window.indexedDB) return reject(new Error('no indexedDB'));
      var r = indexedDB.open('first-words', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('queue', { keyPath: 'key' }); };
      r.onsuccess = function () { resolve(r.result); };
      r.onerror = function () { reject(r.error); };
    });
    dbp.catch(function () { dbp = null; });
    return dbp;
  }
  function tx(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (resolve, reject) {
        var t = d.transaction('queue', mode), s = t.objectStore('queue'), out;
        var r = fn(s);
        if (r) r.onsuccess = function () { out = r.result; };
        t.oncomplete = function () { resolve(out); };
        t.onerror = t.onabort = function () { reject(t.error || new Error('IndexedDB failed')); };
      });
    });
  }
  return {
    put: function (item) { return tx('readwrite', function (s) { return s.put(item); }); },
    del: function (key) { return tx('readwrite', function (s) { return s.delete(key); }); },
    all: function () { return tx('readonly', function (s) { return s.getAll(); }).then(function (r) { return r || []; }); }
  };
})();

/* ================================================================ the app */
function createApp(host, root) {
var $ = function (id) { return root.getElementById(id); };
var C = { child: '', birthday: '', people: [], storageName: 'the NAS', offsite: '' };
function nas() { return C.storageName || 'the NAS'; }
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
var S = { words: [], view: '', current: null, upload: null, loaded: false, storage: null, user: '', pending: [] };
var A = { mode: 'empty', clip: null, heard: '', previewing: false, raf: 0 };
var MIN_SEL = 0.2;
var WIN = 8;
var CHUNK = 256 * 1024 * 16; // 4 MB video chunks: well under HA's 16 MB request cap
var PLAY_SVG = I_PLAY;
var PAUSE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function uuid() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16);
  });
}

/* ---- transport */
/* A promise that settles within ms: resolves `fallback` (or rejects, if fallback is an Error). */
function within(p, ms, fallback) {
  return new Promise(function (resolve, reject) {
    var t = setTimeout(function () { fallback instanceof Error ? reject(fallback) : resolve(fallback); }, ms);
    p.then(function (v) { clearTimeout(t); resolve(v); }, function (e) { clearTimeout(t); reject(e); });
  });
}
/* Every request has a deadline: a fetch that never answers (a phone dropping off Wi-Fi
 * mid-upload) must surface as a retryable failure, never as a bar that sits for ever. */
function req(method, path, body, headers, ms) {
  var init = { method: method, headers: headers || {} };
  if (body !== undefined) init.body = body;
  var ac = window.AbortController ? new AbortController() : null;
  if (ac) init.signal = ac.signal;
  var limit = ms || ((body instanceof Blob || body instanceof ArrayBuffer) ? 120000 : 30000);
  return Promise.resolve().then(function () {
    return within(host.hass.fetchWithAuth('/api/first_words' + path, init), limit, new Error('timeout'))
      .catch(function (e) { if (ac) try { ac.abort(); } catch (x) {} throw e; });
  }).then(function (r) {
    return r.text().then(function (t) {
      var j = null;
      try { j = t ? JSON.parse(t) : null; } catch (e) {}
      if (!r.ok) {
        var err = new Error((j && j.error) || ('Home Assistant answered ' + r.status + '.'));
        err.status = r.status; err.data = j;
        err.retryable = r.status >= 502 || r.status === 0 || (j && j.storage === 'unavailable');
        throw err;
      }
      return j;
    });
  }, function (e) {
    var err = new Error("Can't reach Home Assistant.");
    err.retryable = true; err.offline = true;
    throw err;
  });
}
function jsonReq(method, path, obj) {
  return req(method, path, JSON.stringify(obj), { 'Content-Type': 'application/json' });
}

var toastTimer = 0;
function toast(msg, ms) {
  var t = $('toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { t.hidden = true; }, ms || 3400);
}

/* ---- dates */
function todayStr() {
  var d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function parseD(s) {
  var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
}
function fmtDate(s, opts) {
  var d = parseD(s);
  return d ? d.toLocaleDateString('en-US', opts) : s;
}
function ageText(dateStr) {
  var b = parseD(C.birthday), d = parseD(dateStr);
  if (!b || !d || d < b) return '';
  var months = (d.getFullYear() - b.getFullYear()) * 12 + (d.getMonth() - b.getMonth());
  if (d.getDate() < b.getDate()) months--;
  var anchor = new Date(b.getFullYear(), b.getMonth() + months, b.getDate());
  var weeks = Math.floor((d - anchor) / (7 * 864e5));
  if (months < 1) return Math.floor((d - b) / (7 * 864e5)) + ' weeks';
  if (months < 24) return months + ' months' + (weeks > 0 ? ', ' + weeks + (weeks === 1 ? ' week' : ' weeks') : '');
  var y = Math.floor(months / 12), mo = months % 12;
  return y + ' years' + (mo ? ', ' + mo + ' months' : '');
}
function clock(sec) {
  sec = Math.max(0, Math.round(sec || 0));
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}
function clockTenths(sec) {
  sec = Math.max(0, sec || 0);
  var m = Math.floor(sec / 60), s = sec - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
}
function mb(bytes) { var m = bytes / 1048576; return m < 10 ? m.toFixed(1) + ' MB' : Math.round(m) + ' MB'; }

/* ---- audio context (resumed inside taps so iPhones allow sound) */
var actx = null;
function getCtx() {
  // iOS mutes Web Audio while the ring switch is on silent unless the page asks to be
  // treated as media playback (Safari 17+). Without this, clips play silently.
  try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) {}
  if (!actx) {
    var AC = window.AudioContext || window.webkitAudioContext;
    actx = new AC();
  }
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
function decode(ab) {
  return new Promise(function (resolve, reject) {
    var p = getCtx().decodeAudioData(ab, resolve, reject);
    if (p && p.then) p.then(resolve, reject);
  });
}
/* ---- pull the sound track out of an MP4 / QuickTime (.mov) file ourselves.
 * WebKit (iPhone Safari, the HA app) refuses decodeAudioData on any .mov, though
 * the sound inside is something it handles once unwrapped:
 *   - ordinary iPhone videos carry AAC  -> rewrapped as ADTS and decoded
 *   - Live Photo videos carry plain PCM -> copied straight into an AudioBuffer
 * Handles moov first or last, stco/co64, esds direct or inside QuickTime's 'wave',
 * and QuickTime sound descriptions v0/v1/v2 (lpcm, sowt, twos, in24, in32, fl32, fl64). */
function mp4Sound(ab) {
  var dv = new DataView(ab), u8 = new Uint8Array(ab);
  var fourcc = function (o) { return String.fromCharCode(u8[o], u8[o + 1], u8[o + 2], u8[o + 3]); };
  var boxes = function (start, end) {
    var out = [], o = start;
    while (o + 8 <= end) {
      var size = dv.getUint32(o), type = fourcc(o + 4), hdr = 8;
      if (size === 1) { size = dv.getUint32(o + 8) * 4294967296 + dv.getUint32(o + 12); hdr = 16; }
      else if (size === 0) size = end - o;
      if (size < hdr || o + size > end) break;
      out.push({ type: type, start: o, body: o + hdr, end: o + size });
      o += size;
    }
    return out;
  };
  var child = function (box, type) {
    var b = boxes(box.body, box.end);
    for (var i = 0; i < b.length; i++) if (b[i].type === type) return b[i];
    return null;
  };
  var path = function (box, types) {
    for (var i = 0; box && i < types.length; i++) box = child(box, types[i]);
    return box;
  };
  var moov = boxes(0, ab.byteLength).filter(function (b) { return b.type === 'moov'; })[0];
  if (!moov) return null;
  var traks = boxes(moov.body, moov.end).filter(function (b) { return b.type === 'trak'; });
  for (var t = 0; t < traks.length; t++) {
    var hdlr = path(traks[t], ['mdia', 'hdlr']);
    if (!hdlr || fourcc(hdlr.body + 8) !== 'soun') continue;
    var stbl = path(traks[t], ['mdia', 'minf', 'stbl']);
    var stsd = stbl && child(stbl, 'stsd');
    var stsz = stbl && child(stbl, 'stsz'), stsc = stbl && child(stbl, 'stsc');
    var co = stbl && (child(stbl, 'stco') || child(stbl, 'co64'));
    if (!stsd || !stsz || !stsc || !co) continue;
    var e = stsd.body + 8;  // first sample entry
    return {
      dv: dv, u8: u8, fourcc: fourcc, entry: e, entryEnd: e + dv.getUint32(e), format: fourcc(e + 4),
      fixedSize: dv.getUint32(stsz.body + 4), count: dv.getUint32(stsz.body + 8),
      sizeAt: function (i) { return dv.getUint32(stsz.body + 12 + 4 * i); },
      chunks: (function () {
        var n = dv.getUint32(co.body + 4), wide = co.type === 'co64', out = [];
        var nsc = dv.getUint32(stsc.body + 4), sc = [];
        for (var k = 0; k < nsc; k++) sc.push([dv.getUint32(stsc.body + 8 + 12 * k), dv.getUint32(stsc.body + 12 + 12 * k)]);
        for (var c = 0, r = 0; c < n; c++) {
          while (r + 1 < sc.length && sc[r + 1][0] <= c + 1) r++;
          out.push({ off: wide ? dv.getUint32(co.body + 8 + 8 * c) * 4294967296 + dv.getUint32(co.body + 12 + 8 * c)
                               : dv.getUint32(co.body + 8 + 4 * c), samples: sc.length ? sc[r][1] : 0 });
        }
        return out;
      })()
    };
  }
  return null;
}
/* AAC -> ArrayBuffer of ADTS frames (decodeAudioData accepts it everywhere), or null. */
function mp4AudioToAdts(ab) {
  try {
    var s = mp4Sound(ab);
    if (!s || s.format !== 'mp4a') return null;
    var u8 = s.u8, esds = -1;
    for (var k = s.entry + 16; k + 4 <= s.entryEnd; k++) if (s.fourcc(k) === 'esds') { esds = k + 8; break; }
    if (esds < 0) return null;
    var q = esds;
    var desc = function () { var tag = u8[q++], len = 0, c; do { c = u8[q++]; len = (len << 7) | (c & 0x7f); } while (c & 0x80); return tag; };
    if (desc() !== 3) return null;
    var fl = u8[q + 2]; q += 3;
    if (fl & 0x80) q += 2; if (fl & 0x40) q += 1 + u8[q]; if (fl & 0x20) q += 2;
    if (desc() !== 4) return null;
    q += 13;
    if (desc() !== 5) return null;
    var aot = u8[q] >> 3, sfi = ((u8[q] & 7) << 1) | (u8[q + 1] >> 7), ch = (u8[q + 1] >> 3) & 15;
    if (aot < 1 || aot > 4 || sfi > 12 || ch < 1 || ch > 7) return null;
    var size = function (i) { return s.fixedSize || s.sizeAt(i); };
    var total = 0;
    for (var z = 0; z < s.count; z++) total += size(z) + 7;
    var out = new Uint8Array(total), w = 0, sample = 0;
    for (var c = 0; c < s.chunks.length && sample < s.count; c++) {
      var off = s.chunks[c].off;
      for (var j = 0; j < s.chunks[c].samples && sample < s.count; j++, sample++) {
        var sz = size(sample), fl7 = sz + 7;
        if (off + sz > ab.byteLength) return null;
        out[w] = 0xFF; out[w + 1] = 0xF1;
        out[w + 2] = ((aot - 1) << 6) | (sfi << 2) | (ch >> 2);
        out[w + 3] = ((ch & 3) << 6) | (fl7 >> 11);
        out[w + 4] = (fl7 >> 3) & 0xFF;
        out[w + 5] = ((fl7 & 7) << 5) | 0x1F;
        out[w + 6] = 0xFC;
        out.set(u8.subarray(off, off + sz), w + 7);
        w += fl7; off += sz;
      }
    }
    return sample ? out.buffer.slice(0, w) : null;
  } catch (err) { return null; }
}
/* Uncompressed PCM (Live Photos) -> AudioBuffer, or null. No decoder involved at all. */
function mp4Pcm(ab) {
  try {
    var s = mp4Sound(ab);
    if (!s) return null;
    var dv = s.dv, e = s.entry, f = s.format, ver = dv.getUint16(e + 16);
    var rate, ch, bits, isFloat = false, big = false;
    if (ver === 2) {
      rate = dv.getFloat64(e + 40); ch = dv.getUint32(e + 48); bits = dv.getUint32(e + 56);
      var flags = dv.getUint32(e + 60);
      isFloat = !!(flags & 1); big = !!(flags & 2);
      if (f !== 'lpcm') { isFloat = f === 'fl32' || f === 'fl64'; big = f !== 'sowt'; }
    } else {
      ch = dv.getUint16(e + 24); bits = dv.getUint16(e + 26); rate = dv.getUint32(e + 32) / 65536;
      if (f === 'sowt') big = false;
      else if (f === 'twos') big = true;
      else if (f === 'in24') { bits = 24; big = true; }
      else if (f === 'in32') { bits = 32; big = true; }
      else if (f === 'fl32') { bits = 32; isFloat = true; big = true; }
      else if (f === 'fl64') { bits = 64; isFloat = true; big = true; }
      else return null;
      // 'wave'/'enda' atom can say little-endian
      for (var k = e + 36; k + 4 <= s.entryEnd; k++) if (s.fourcc(k) === 'enda') { big = dv.getUint16(k + 4) === 0; break; }
    }
    if (['lpcm', 'sowt', 'twos', 'in24', 'in32', 'fl32', 'fl64'].indexOf(f) < 0) return null;
    if (!(rate >= 8000 && rate <= 192000) || ch < 1 || ch > 8 || [16, 24, 32, 64].indexOf(bits) < 0) return null;
    var bps = bits / 8, bpf = bps * ch, frames = 0, parts = [];
    for (var c = 0; c < s.chunks.length; c++) {
      // For uncompressed sound QuickTime counts a "sample" as one frame (size 1 or one frame's bytes).
      var n = s.chunks[c].samples, bytes = (s.fixedSize === 1 || s.fixedSize === bpf || !s.fixedSize) ? n * bpf : n * s.fixedSize;
      if (s.chunks[c].off + bytes > ab.byteLength) bytes = Math.max(0, ab.byteLength - s.chunks[c].off);
      parts.push([s.chunks[c].off, Math.floor(bytes / bpf)]);
      frames += Math.floor(bytes / bpf);
    }
    if (!frames) return null;
    var buf = getCtx().createBuffer(ch, frames, rate), data = [];
    for (var cc = 0; cc < ch; cc++) data.push(buf.getChannelData(cc));
    var le = !big, at = 0;
    var read = bits === 16 ? function (o) { return dv.getInt16(o, le) / 32768; }
      : bits === 24 ? function (o) {
          var b0 = dv.getUint8(o), b1 = dv.getUint8(o + 1), b2 = dv.getUint8(o + 2);
          var v = le ? (b2 << 16) | (b1 << 8) | b0 : (b0 << 16) | (b1 << 8) | b2;
          return (v & 0x800000 ? v - 0x1000000 : v) / 8388608; }
      : bits === 32 ? (isFloat ? function (o) { return dv.getFloat32(o, le); } : function (o) { return dv.getInt32(o, le) / 2147483648; })
      : function (o) { return dv.getFloat64(o, le); };
    for (var p = 0; p < parts.length; p++) {
      var o = parts[p][0];
      for (var fr = 0; fr < parts[p][1]; fr++, at++) {
        for (var cn = 0; cn < ch; cn++, o += bps) data[cn][at] = read(o);
      }
    }
    return buf;
  } catch (err) { return null; }
}
function decodeMedia(ab, isVideo) {
  var unwrap = function () {
    var pcm = mp4Pcm(ab);
    if (pcm) return Promise.resolve(pcm);
    var adts = mp4AudioToAdts(ab);
    return adts ? decode(adts) : Promise.reject(new Error('decode'));
  };
  // Videos: unwrap first (small, and works in every engine); the browser's own decoder is the fallback.
  if (isVideo) return unwrap().catch(function () { return decode(ab); });
  // Audio files (voice memos are .m4a): the browser first; unwrap if it refuses.
  return decode(ab.slice(0)).catch(unwrap);
}
function monoSlice(buf, s, e) {
  var sr = buf.sampleRate, a = Math.max(0, Math.floor(s * sr)), b = Math.min(buf.length, Math.floor(e * sr));
  var n = Math.max(0, b - a), out = new Float32Array(n), chs = buf.numberOfChannels;
  for (var c = 0; c < chs; c++) {
    var d = buf.getChannelData(c);
    for (var i = 0; i < n; i++) out[i] += d[a + i] / chs;
  }
  var fade = Math.min(Math.floor(sr * 0.012), Math.floor(n / 2));
  for (var j = 0; j < fade; j++) { var g = j / fade; out[j] *= g; out[n - 1 - j] *= g; }
  return out;
}
function encodeWav(samples, sr) {
  var n = samples.length, view = new DataView(new ArrayBuffer(44 + n * 2));
  function str(o, s) { for (var i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i)); }
  str(0, 'RIFF'); view.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, sr, true); view.setUint32(28, sr * 2, true); view.setUint16(32, 2, true);
  view.setUint16(34, 16, true); str(36, 'data'); view.setUint32(40, n * 2, true);
  for (var i = 0, o = 44; i < n; i++, o += 2) {
    var v = clamp(samples[i], -1, 1);
    view.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true);
  }
  return new Blob([view], { type: 'audio/wav' });
}
function makePeaks(buf, pps) {
  var n = Math.max(1, Math.ceil(buf.duration * pps)), out = new Float32Array(n), step = buf.sampleRate / pps;
  for (var c = 0; c < buf.numberOfChannels; c++) {
    var d = buf.getChannelData(c);
    for (var i = 0; i < n; i++) {
      var m = out[i], a = Math.floor(i * step), b = Math.min(d.length, Math.floor((i + 1) * step));
      for (var j = a; j < b; j += 2) { var v = d[j] < 0 ? -d[j] : d[j]; if (v > m) m = v; }
      out[i] = m;
    }
  }
  var max = 0.05;
  for (var k = 0; k < n; k++) if (out[k] > max) max = out[k];
  for (var q = 0; q < n; q++) out[q] /= max;
  return out;
}
function peakAt(peaks, pps, t0, t1) {
  var a = Math.floor(t0 * pps), b = Math.max(a + 1, Math.ceil(t1 * pps)), m = 0;
  for (var i = a; i < b && i < peaks.length; i++) if (i >= 0 && peaks[i] > m) m = peaks[i];
  return m;
}
function fitCanvas(cv) {
  var dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  }
  var g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  return { g: g, w: w, h: h };
}
function bar(g, x, w, h, H, color) {
  var y = (H - h) / 2;
  g.fillStyle = color;
  if (g.roundRect) { g.beginPath(); g.roundRect(x, y, w, h, w / 2); g.fill(); }
  else g.fillRect(x, y, w, h);
}

/* ================================================================ playback of saved clips */
var P = { src: null, id: null, raf: 0, onEnd: null };
var fallbackEl = new Audio();
var clipCache = new Map();

/* Without navigator.audioSession (an http:// page, e.g. the HA app on its internal URL —
 * confirmed from the app's own log, secure=false) the ring switch mutes Web Audio, and a
 * looping silent <audio> alongside did NOT lift it inside the app (v0.3.1). A media element
 * playing the sound itself is never muted, so there the selection is rendered to a WAV and
 * played through one. Web Audio stays the path wherever audioSession exists. */
var elWav = { buf: null, from: -1, to: -1, url: '' };
function viaElement() { return !navigator.audioSession; }
function wavUrl(buf, from, to) {
  if (elWav.buf !== buf || elWav.from !== from || elWav.to !== to) {
    if (elWav.url) URL.revokeObjectURL(elWav.url);
    elWav = { buf: buf, from: from, to: to, url: URL.createObjectURL(encodeWav(monoSlice(buf, from, to), buf.sampleRate)) };
  }
  return elWav.url;
}

function stopPlay() {
  if (P.src) { try { P.src.onended = null; P.src.stop(); } catch (e) {} P.src = null; }
  try { fallbackEl.pause(); } catch (e) {}
  fallbackEl.onended = null;
  cancelAnimationFrame(P.raf);
  var cb = P.onEnd; P.id = null; P.onEnd = null;
  if (cb) cb();
}
function playBuffer(buf, from, to, id, onTick, onEnd) {
  stopPlay();
  var dur = Math.max(0.01, to - from);
  if (viaElement()) {
    P.id = id; P.onEnd = onEnd;
    fallbackEl.setAttribute('playsinline', '');
    fallbackEl.src = wavUrl(buf, from, to);
    fallbackEl.onended = function () { if (P.id === id) stopPlay(); };
    var pr = fallbackEl.play();
    if (pr && pr.catch) pr.catch(function (e) { diag('play via element refused: ' + (e && e.name)); if (P.id === id) stopPlay(); });
    (function tick() {
      if (P.id !== id) return;
      if (onTick) onTick(from + Math.min(fallbackEl.currentTime || 0, dur));
      P.raf = requestAnimationFrame(tick);
    })();
    return;
  }
  var c = getCtx(), s = c.createBufferSource();
  s.buffer = buf; s.connect(c.destination);
  P.src = s; P.id = id; P.onEnd = onEnd;
  var t0 = c.currentTime;
  s.onended = function () { if (P.src === s) { P.src = null; stopPlay(); } };
  s.start(0, from, dur);
  (function tick() {
    if (P.src !== s) return;
    if (onTick) onTick(from + Math.min(c.currentTime - t0, dur));
    P.raf = requestAnimationFrame(tick);
  })();
}
function playEntry(entry, id, onFrac, onEnd) {
  if (entry.buf) {
    playBuffer(entry.buf, 0, entry.buf.duration, id, function (t) { if (onFrac) onFrac(t / entry.buf.duration); }, onEnd);
    return;
  }
  stopPlay();
  P.id = id; P.onEnd = onEnd;
  fallbackEl.src = entry.url;
  fallbackEl.onended = function () { if (P.id === id) stopPlay(); };
  fallbackEl.play().catch(function () { if (P.id === id) stopPlay(); });
  (function tick() {
    if (P.id !== id) return;
    if (onFrac && fallbackEl.duration && isFinite(fallbackEl.duration)) onFrac(fallbackEl.currentTime / fallbackEl.duration);
    P.raf = requestAnimationFrame(tick);
  })();
}
function decodeEntry(blob) {
  return blob.arrayBuffer().then(function (ab) {
    return decode(ab.slice(0)).then(function (buf) {
      return { buf: buf, peaks: makePeaks(buf, 100) };
    }, function () {
      return { buf: null, peaks: null, url: URL.createObjectURL(blob) };
    });
  });
}
function loadSaved(w) {
  if (clipCache.has(w.id)) return clipCache.get(w.id);
  var p;
  if (w._pending) {
    p = w._audio ? decodeEntry(w._audio) : Promise.reject(new Error('No recording.'));
  } else {
    p = Promise.resolve().then(function () {
      return host.hass.fetchWithAuth('/api/first_words/audio/' + encodeURIComponent(w.id));
    }).then(function (r) {
      if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) {
        throw new Error(j.error || "Couldn't load the recording.");
      });
      return r.blob();
    }, function () { throw new Error("Can't reach Home Assistant."); }).then(decodeEntry);
  }
  clipCache.set(w.id, p);
  p.catch(function () { clipCache.delete(w.id); });
  return p;
}
function setPlayIcon(btn, playing) {
  if (!btn) return;
  btn.innerHTML = playing ? PAUSE_SVG : PLAY_SVG;
  btn.setAttribute('aria-label', playing ? 'Pause' : 'Play recording');
}

/* ================================================================ navigation */
function show(v) {
  ['list', 'add', 'detail', 'saved'].forEach(function (n) { $('v-' + n).hidden = n !== v; });
  S.view = v;
  if (host._app) host._menu();
  $('scroller').scrollTop = 0;
  if (!$('upbar').hidden) liftUp();
}
function go(v) {
  stopPlay();
  stopDetailVideo();
  if (v === 'add') {
    openAdd('new');
    // On a phone the button goes straight to the camera, so every word gets a video.
    // Backing out of the camera leaves the add screen: sound only, a file, or nothing.
    if (window.matchMedia && matchMedia('(pointer: coarse)').matches) $('cam-in').click();
    return;
  }
  if (v === 'quick') return openAdd('quick');
  if (v === 'saved') { renderSaved(); return show('saved'); }
  if (v === 'list') { leaveAdd(); renderList(); return show('list'); }
}
root.addEventListener('click', function (e) {
  var t = e.target.closest('[data-go]');
  if (t) go(t.getAttribute('data-go'));
});
function onBeforeUnload(e) {
  if (S.upload || recState) { e.preventDefault(); e.returnValue = ''; }
}
function onResize() {
  if (S.view === 'add' && A.mode === 'trim') drawTrim();
  if (S.view === 'detail') drawDetailWave(lastFrac);
}
function onVisible() {
  if (document.visibilityState !== 'visible') return;
  flushQueue();
  if (!S.synced || (S.loaded && S.view === 'list')) refresh();
}
function onOnline() { flushQueue(); if (!S.synced) refresh(); }
window.addEventListener('beforeunload', onBeforeUnload);
window.addEventListener('resize', onResize);
window.addEventListener('online', onOnline);
document.addEventListener('visibilitychange', onVisible);
var flushTimer = setInterval(function () {
  if (document.visibilityState !== 'visible') return;
  if (S.pending.length) flushQueue();
  else if (!S.synced) refresh();
}, 30000);

/* ================================================================ boot */
function me() {
  var n = String(S.user || '').toLowerCase();
  if (!n) return null;
  return C.people.filter(function (p) {
    var pn = p.name.toLowerCase();
    return pn === n || n.indexOf(pn) === 0 || pn.indexOf(n) === 0;
  })[0] || null;
}
function applyBootstrap(r) {
  S.synced = true;
  C = r.config || C;
  S.words = (r.words || []).slice();
  S.storage = r.storage || null;
  S.user = r.user || (host.hass && host.hass.user && host.hass.user.name) || '';
  S.loaded = true;
  mergePending();
  $('list-title').textContent = C.child;
  if (host._app) host._menu();
  $('f-word-lbl').textContent = 'What did ' + C.child + ' say?';
  $('d-age-lbl').textContent = C.child + "'s age";
  $('save-helper').textContent = saveHelper();
}
function boot() {
  $('list-title').textContent = '';
  show('list'); renderList();
  loadQueue().then(function () {
    return req('GET', '/words');
  }).then(function (r) {
    applyBootstrap(r);
    if (S.view === 'list') renderList();
    flushQueue();
  }).catch(function (e) {
    S.loaded = true;
    mergePending();
    renderList();
    $('list-sub').textContent = e.message;
  });
}
function refresh() {
  return req('GET', '/words').then(function (r) {
    applyBootstrap(r);
    if (S.view === 'list') renderList();
    else if (S.view === 'detail' && byId(S.current)) renderDetail();
  }).catch(function () {});
}

/* ================================================================ list */
function sortWords() {
  S.words.sort(function (a, b) { return (b.date + b.savedAt).localeCompare(a.date + a.savedAt); });
}
function firstWordId() {
  return S.words.length ? S.words[S.words.length - 1].id : null;
}
function clipLen(w) {
  var a = parseFloat(w.clipStart), b = parseFloat(w.clipEnd);
  return isFinite(a) && isFinite(b) && b > a ? b - a : null;
}
function hasAudio(w) { return !!(w.audioFile || w._audio); }
function renderBanner() {
  var b = $('banner'), st = S.storage, n = S.pending.length;
  if (st && !st.mounted) {
    b.className = 'banner';
    b.textContent = cap(nas()) + " isn't connected to Home Assistant right now. New words are kept on this phone and upload when it's back.";
    b.hidden = false;
  } else if (st && st.error) {
    b.className = 'banner'; b.textContent = st.error; b.hidden = false;
  } else if (n) {
    b.className = 'banner info';
    b.textContent = n + (n === 1 ? ' item is' : ' items are') + ' saved on this phone, waiting to upload.';
    b.hidden = false;
  } else {
    b.hidden = true;
  }
}
function isoAgo(days) {
  var d = new Date(); d.setDate(d.getDate() - days);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function syncDateChips() {
  var v = $('f-date').value, hit = false;
  $('date-chips').querySelectorAll('[data-ago]').forEach(function (b) {
    var on = v === isoAgo(+b.getAttribute('data-ago'));
    b.setAttribute('aria-pressed', on ? 'true' : 'false'); hit = hit || on;
  });
  var pick = $('date-chips').querySelector('.dpick');
  pick.classList.toggle('on', !hit && !!v);
  pick.querySelector('span').textContent = !hit && v ? fmtDate(v, { month: 'short', day: 'numeric' }) : 'Another day';
}
$('date-chips').addEventListener('click', function (e) {
  var b = e.target.closest('[data-ago]');
  if (!b) return;
  $('f-date').value = isoAgo(+b.getAttribute('data-ago'));
  syncDateChips();
});
$('f-date').addEventListener('input', syncDateChips);
$('f-date').addEventListener('change', syncDateChips);
// The count, the age and this month: arithmetic nobody wants to do by scrolling.
// A month with no new words says so; it is not drawn as an empty bar.
function renderSummary() {
  var el = $('summary'), n = S.words.length;
  if (!S.loaded || !n) { el.innerHTML = ''; return; }
  var now = new Date(), months = [];
  for (var i = 3; i >= 0; i--) {
    var d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    var key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    months.push({ key: key, label: fmtDate(key + '-01', { month: 'long' }),
      n: S.words.filter(function (w) { return String(w.date || '').slice(0, 7) === key; }).length });
  }
  var max = Math.max.apply(null, months.map(function (m) { return m.n; })) || 1;
  var cur = months[3], age = ageText(todayStr()).split(',')[0];
  var line = (age ? 'at ' + age + ' · ' : '') +
    (cur.n ? cur.n + ' new in ' + cur.label : 'no new words in ' + cur.label + ' yet');
  el.innerHTML = '<section class="summary">' +
    '<div class="sum-n">' + n + '</div>' +
    '<div class="sum-tx"><b>' + (n === 1 ? 'word' : 'words') + ' so far</b><span>' + esc(line) + '</span></div>' +
    '<div class="sum-bars" role="img" aria-label="' + esc(months.map(function (m) { return m.label + ' ' + m.n; }).join(', ')) + '">' +
      months.map(function (m, i) {
        return '<i class="' + (i === 3 ? 'cur' : '') + (m.n ? '' : ' zero') + '" style="height:' + (m.n ? Math.max(6, Math.round(m.n / max * 40)) : 3) + 'px"></i>';
      }).join('') +
    '</div></section>';
}
function renderList() {
  var list = $('list');
  renderBanner();
  renderSummary();
  if (!S.loaded) { $('list-sub').textContent = 'Loading…'; list.innerHTML = ''; return; }
  var n = S.words.length;
  $('list-sub').textContent = n ? '' : 'No words yet';
  $('list-sub').hidden = !!n;
  if (!n) {
    list.innerHTML = '<div class="empty"><strong>Listening…</strong>When ' + esc(C.child || 'they') + ' says a word, tap the button below to record it or pull the sound from a video. Words from before? Use “Just add a word” and capture them later.</div>';
    return;
  }
  var first = firstWordId(), html = '', month = '';
  S.words.forEach(function (w) {
    var m = fmtDate(w.date, { month: 'long', year: 'numeric' });
    if (m !== month) {
      if (month) html += '</ul>';
      html += '<h2 class="month">' + esc(m) + '</h2><ul class="words">';
      month = m;
    }
    var len = clipLen(w), au = hasAudio(w), cap = !au && !w._pending;
    /* No clip is said by the mic button on the row; the line said it again (2026-12-05). */
    var meta = fmtDate(w.date, { month: 'short', day: 'numeric' }) +
      (au ? ' · ' + (len ? clock(len) + ' clip' : 'clip') : '') + (w.videoFile || w._video ? ' · video' : '');
    var c0 = C.people[0] && w.heardBy === C.people[0].label ? ' c0' : (bothLabel() && w.heardBy === bothLabel() ? ' both' : '');
    html += '<li class="wcard">' +
      (cap
        ? '<button type="button" class="play cap" data-capture="' + esc(w.id) + '" aria-label="Capture ' + esc(w.word) + '">' + I_MIC + '</button>'
        : '<button type="button" class="play' + (au ? '' : ' off') + '" data-play="' + esc(w.id) + '" aria-label="' +
          (au ? 'Play ' + esc(w.word) : 'No recording for ' + esc(w.word)) + '"' + (au ? '' : ' disabled') + '>' + PLAY_SVG + '</button>') +
      '<button type="button" class="wopen" data-open="' + esc(w.id) + '">' +
        '<span class="wtext"><span class="wword">' + esc(w.word) + '</span><span class="wmeta">' + esc(meta) + '</span></span>' +
        (w._pending ? '<span class="chip pending">On this phone</span>' : '') +
        (w.id === first ? '<span class="chip first">First word</span>' : '') +
        (w.heardBy ? '<span class="chip' + c0 + '">' + esc(w.heardBy) + '</span>' : '') +
      '</button></li>';
  });
  html += '</ul>';
  list.innerHTML = html;
}
$('list').addEventListener('click', function (e) {
  var cb = e.target.closest('[data-capture]');
  if (cb) { stopPlay(); openAdd('attach', cb.getAttribute('data-capture')); return; }
  var pb = e.target.closest('[data-play]');
  if (pb) {
    var id = pb.getAttribute('data-play');
    if (P.id === id) { stopPlay(); return; }
    var w = byId(id);
    if (!w || !hasAudio(w)) return;
    getCtx();
    stopPlay();
    pb.style.opacity = '.6';
    loadSaved(w).then(function (entry) {
      pb.style.opacity = '';
      setPlayIcon(pb, true);
      playEntry(entry, id, null, function () { setPlayIcon(pb, false); });
    }).catch(function (err) { pb.style.opacity = ''; toast(err.message); });
    return;
  }
  var ob = e.target.closest('[data-open]');
  if (ob) openDetail(ob.getAttribute('data-open'));
});
function byId(id) {
  for (var i = 0; i < S.words.length; i++) if (S.words[i].id === id) return S.words[i];
  return null;
}
function replaceWord(w) {
  var found = false;
  for (var i = 0; i < S.words.length; i++) if (S.words[i].id === w.id) { S.words[i] = w; found = true; break; }
  if (!found) S.words.push(w);
  sortWords();
  if (S.view === 'detail' && S.current === w.id) renderDetail();
  if (S.view === 'list') renderList();
}

/* ================================================================ add: form */
/* kind: 'new' (record or trim, then the details), 'quick' (details only; capture later),
 * 'attach' (a clip for a word that was written down earlier). */
function openAdd(kind, wordId) {
  resetClip();
  var w = wordId ? byId(wordId) : null;
  if ((kind === 'attach' || kind === 'recut' || kind === 'vtrim') && !w) kind = 'new';
  A.kind = kind; A.target = w ? w.id : null;
  $('f-word').value = ''; $('f-sounded').value = ''; $('f-notes').value = '';
  $('f-date').value = todayStr(); $('f-date').max = todayStr(); syncDateChips();
  var p = me();
  A.heard = p ? p.label : (C.people[0] ? C.people[0].label : '');
  $('f-heard-other').value = ''; renderHeard();
  var fromSaved = kind === 'recut' || kind === 'vtrim';
  $('add-title').textContent = kind === 'quick' ? 'Add a word'
    : kind === 'attach' ? (hasAudio(w) ? 'Replace “' + w.word + '”' : 'Capture “' + w.word + '”')
    : kind === 'recut' ? 'Re-cut “' + w.word + '”'
    : kind === 'vtrim' ? 'Trim the video'
    : 'New word';
  $('clip-card').hidden = kind === 'quick';
  $('add-form').classList.toggle('attach', kind === 'attach' || fromSaved);
  $('redo').hidden = fromSaved;
  $('save').textContent = kind === 'attach' ? 'Save recording' : kind === 'recut' ? 'Save clip'
    : kind === 'vtrim' ? 'Save trimmed video' : 'Save word';
  $('save-helper').textContent = kind === 'quick' ? 'Add the recording later from the word\'s page'
    : kind === 'attach' ? (hasAudio(w) ? 'The old clip is kept in the share\'s .trash folder'
      : 'Adds the clip to “' + w.word + '” from ' + fmtDate(w.date, { month: 'short', day: 'numeric' }))
    : kind === 'recut' ? 'The old clip is kept in the share\'s .trash folder'
    : kind === 'vtrim' ? 'Cuts a copy on ' + nas() + '. The full video is kept.'
    : saveHelper();
  show('add');
  if (fromSaved) loadSaved_(w, kind);
}
/* Open the trimmer on a file already on the share: the video for a trim or (if there is one)
 * a re-cut, otherwise the clip itself. */
function loadSaved_(w, kind) {
  var useVideo = kind === 'vtrim' || !!w.videoFile;
  setMode('load');
  $('load-msg').textContent = useVideo ? 'Getting the video from ' + nas() + '…' : 'Getting the clip from ' + nas() + '…';
  var id = w.id;
  Promise.resolve().then(function () {
    return host.hass.fetchWithAuth('/api/first_words/' + (useVideo ? 'video/' : 'audio/') + encodeURIComponent(id));
  }).then(function (r) {
    if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) { throw new Error(j.error || "Couldn't load it from " + nas() + '.'); });
    return r.blob();
  }, function () { throw new Error("Can't reach Home Assistant."); }).then(function (blob) {
    if (A.target !== id || (A.kind !== 'recut' && A.kind !== 'vtrim')) return;
    var sel = null, a = parseFloat(w.clipStart), b = parseFloat(w.clipEnd);
    if (kind === 'vtrim') {
      var ts = parseFloat(w.videoTrimStart), te = parseFloat(w.videoTrimEnd);
      if (isFinite(ts) && isFinite(te) && te > ts) sel = { start: ts, end: te };
      else if (isFinite(a) && isFinite(b) && b > a) sel = { start: a - 2, end: b + 2, pad: true };
    } else if (useVideo && isFinite(a) && isFinite(b) && b > a) {
      sel = { start: a, end: b };
    } else if (!useVideo) {
      sel = { start: 0, end: 1e9 };
    }
    if (useVideo && !/^video\//.test(blob.type)) blob = new Blob([blob], { type: 'video/' + (/\.mov$/i.test(w.videoFile) ? 'quicktime' : 'mp4') });
    loadClip(blob, useVideo ? 'file' : 'saved', sel);
  }).catch(function (e) {
    toast(e.message, 5000);
    if (A.target === id) { leaveAdd(); openDetail(id); }
  });
}
function saveHelper() { return 'Saves to ' + nas() + (C.offsite ? ' · ' + C.offsite : ''); }
function leaveAdd() {
  stopRec(true);
  stopPreview();
  if (S.view === 'add') resetClip();
}
$('add-close').addEventListener('click', function () {
  if ((A.kind === 'attach' || A.kind === 'recut' || A.kind === 'vtrim') && A.target && byId(A.target)) { var id = A.target; leaveAdd(); openDetail(id); return; }
  go('list');
});
/* "Both" = every person heard it, stored readably as e.g. "Mama & Dada". */
function bothLabel() {
  if (C.people.length < 2) return '';
  var l = C.people.map(function (p) { return p.label; });
  return l.length === 2 ? l[0] + ' & ' + l[1] : l.slice(0, -1).join(', ') + ' & ' + l[l.length - 1];
}
function renderHeard() {
  var labels = C.people.map(function (p) { return p.label; }).concat(bothLabel() ? ['Both'] : []).concat(['Other']);
  var other = labels.indexOf(A.heard) === -1 || A.heard === 'Other';
  $('heard-seg').style.gridTemplateColumns = 'repeat(' + Math.min(labels.length, 4) + ',minmax(0,1fr))';
  $('heard-seg').innerHTML = labels.map(function (l) {
    var on = l === 'Other' ? other : l === A.heard;
    return '<button type="button" data-heard="' + esc(l) + '" aria-pressed="' + on + '">' + esc(l) + '</button>';
  }).join('');
  $('f-heard-other').hidden = !other;
}
$('heard-seg').addEventListener('click', function (e) {
  var b = e.target.closest('[data-heard]');
  if (!b) return;
  A.heard = b.getAttribute('data-heard');
  renderHeard();
  if (A.heard === 'Other') $('f-heard-other').focus();
});
function heardValue() {
  if (A.heard === 'Both' && bothLabel()) return bothLabel();
  if (A.heard === 'Other' || C.people.every(function (p) { return p.label !== A.heard; })) {
    return $('f-heard-other').value.trim() || 'Other';
  }
  return A.heard;
}

/* ================================================================ add: clip states */
function setMode(m) {
  A.mode = m;
  $('c-empty').hidden = m !== 'empty';
  $('c-rec').hidden = m !== 'rec';
  $('c-load').hidden = m !== 'load';
  $('c-trim').hidden = m !== 'trim';
}
function resetClip() {
  stopPreview();
  var c = A.clip;
  A.clip = null;
  if (c && c.url && !(S.upload && S.upload.file === c.blob)) URL.revokeObjectURL(c.url);
  ['vid', 'aud'].forEach(function (id) { var el = $(id); el.pause(); el.removeAttribute('src'); el.load(); });
  $('vid').hidden = true; $('ov').hidden = true; $('keep-wrap').hidden = true;
  $('file-in').value = '';
  setMode('empty');
}
$('redo').addEventListener('click', resetClip);

/* ---- recording */
var recState = null;
$('rec-start').addEventListener('click', startRec);
$('rec-stop').addEventListener('click', function () { stopRec(false); });

function pickMime() {
  if (!window.MediaRecorder || !MediaRecorder.isTypeSupported) return '';
  var types = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
  for (var i = 0; i < types.length; i++) if (MediaRecorder.isTypeSupported(types[i])) return types[i];
  return '';
}
function startRec() {
  var c = getCtx();
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
    // No microphone API (an http:// page, e.g. the HA app on its internal URL): record a
    // video with the camera instead — its sound track is the clip, same path as an upload.
    $('cam-in').click();
    if (!window.isSecureContext) toast('Recording with the camera — the microphone needs the https address.', 4000);
    return;
  }
  navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } })
    .then(function (stream) {
      var mime = pickMime();
      var rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      var chunks = [];
      var an = c.createAnalyser(); an.fftSize = 1024;
      var node = c.createMediaStreamSource(stream); node.connect(an);
      recState = { rec: rec, stream: stream, an: an, node: node, t0: performance.now(), raf: 0, hist: [], cancel: false };
      rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = function () {
        var st = recState; recState = null;
        stream.getTracks().forEach(function (t) { t.stop(); });
        try { node.disconnect(); } catch (e) {}
        if (st) cancelAnimationFrame(st.raf);
        if (st && st.cancel) return;
        var blob = new Blob(chunks, { type: rec.mimeType || mime || 'audio/webm' });
        if (blob.size < 500) { setMode('empty'); toast('Nothing was recorded. Try again.'); return; }
        loadClip(blob, 'rec');
      };
      rec.start(200);
      setMode('rec');
      requestAnimationFrame(drawLive);
    })
    .catch(function () {
      toast('The microphone is blocked here. Allow it for the Home Assistant app in Settings, or use a video or voice memo.', 5000);
    });
}
function stopRec(cancel) {
  if (!recState) return;
  recState.cancel = !!cancel;
  if (recState.rec.state !== 'inactive') recState.rec.stop();
}
function drawLive() {
  var st = recState;
  if (!st) return;
  var el = (performance.now() - st.t0) / 1000;
  $('rec-time').textContent = clock(el);
  if (el > 90) { stopRec(false); return; }
  var data = new Float32Array(st.an.fftSize);
  st.an.getFloatTimeDomainData(data);
  var sum = 0;
  for (var i = 0; i < data.length; i++) sum += data[i] * data[i];
  st.hist.push(Math.min(1, Math.sqrt(sum / data.length) * 6));
  var f = fitCanvas($('live')), nb = Math.floor(f.w / 6);
  if (st.hist.length > nb) st.hist.splice(0, st.hist.length - nb);
  for (var k = 0; k < st.hist.length; k++) {
    bar(f.g, f.w - (st.hist.length - k) * 6, 4, Math.max(4, st.hist[k] * f.h), f.h, '#E9A23B');
  }
  st.raf = requestAnimationFrame(drawLive);
}

/* ---- file (video or voice memo) */
$('cam-in').addEventListener('change', function () {
  var f = this.files && this.files[0];
  this.value = '';
  if (f) { getCtx(); loadClip(f, 'file'); }
});
$('file-in').addEventListener('change', function () {
  var f = this.files && this.files[0];
  if (f) { getCtx(); loadClip(f, 'file'); }
});

function mediaReady(el) {
  return new Promise(function (resolve, reject) {
    if (el.readyState >= 1 && isFinite(el.duration) && el.duration > 0) return resolve();
    var done = false;
    function ok() { if (!done) { done = true; cleanup(); resolve(); } }
    function bad() { if (!done) { done = true; cleanup(); reject(new Error('media')); } }
    function cleanup() { el.removeEventListener('loadedmetadata', ok); el.removeEventListener('error', bad); }
    el.addEventListener('loadedmetadata', ok); el.addEventListener('error', bad);
    setTimeout(bad, 20000);
  });
}
function once(el, ev, ms) {
  return new Promise(function (resolve) {
    var t = setTimeout(done, ms);
    function done() { clearTimeout(t); el.removeEventListener(ev, done); resolve(); }
    el.addEventListener(ev, done);
  });
}

function loadClip(blob, kind, sel) {
  var isVideo = kind === 'file' && (/^video\//.test(blob.type) ||
    (!blob.type && /\.(mov|mp4|m4v|webm|3gp)$/i.test(blob.name || '')));
  setMode('load');
  $('load-msg').textContent = isVideo ? 'Opening the video…' : 'Getting the audio…';
  var clip = { blob: blob, kind: kind, isVideo: isVideo, url: URL.createObjectURL(blob), buf: null, peaks: null,
    pps: 200, dur: 0, start: 0, end: 0, v0: 0, v1: 0 };
  clip.el = isVideo ? $('vid') : $('aud');
  var tooBig = blob.size > 250 * 1024 * 1024;

  var decoding = tooBig ? Promise.resolve(null)
    : blob.arrayBuffer().then(function (ab) { return decodeMedia(ab, isVideo); }).catch(function () { return null; });

  return decoding.then(function (buf) {
    clip.buf = buf;
    clip.el.src = clip.url;
    if (isVideo || !buf) return mediaReady(clip.el).catch(function () { if (!buf) throw new Error('open'); });
  }).then(function () {
    clip.dur = clip.buf ? clip.buf.duration : clip.el.duration;
    if (!isFinite(clip.dur) || clip.dur <= 0) throw new Error('open');
    if (clip.buf) clip.peaks = makePeaks(clip.buf, clip.pps);
    if (kind === 'rec' && clip.peaks) {
      var tr = autoTrim(clip); clip.start = tr[0]; clip.end = tr[1];
    } else if (clip.dur <= 6) {
      clip.start = 0; clip.end = clip.dur;
    } else {
      clip.start = 0; clip.end = Math.min(clip.dur, 3);
    }
    var span = Math.min(clip.dur, WIN);
    clip.v0 = 0; clip.v1 = span;
    if (clip.dur <= WIN * 1.25) { clip.v1 = clip.dur; }
    if (sel) {  // reopening a saved clip or video: start from what was chosen before
      var s0 = clamp(sel.start, 0, clip.dur), e0 = clamp(sel.end, 0, clip.dur);
      if (e0 - s0 < MIN_SEL) { s0 = 0; e0 = Math.min(clip.dur, 3); }
      clip.start = s0; clip.end = e0;
      if (clip.v1 < clip.dur) {
        span = Math.min(clip.dur, Math.max(WIN, e0 - s0 + 1));
        clip.v0 = clamp(s0 - (span - (e0 - s0)) / 2, 0, clip.dur - span);
        clip.v1 = clip.v0 + span;
      }
    }
    A.clip = clip;
    $('vid').hidden = !isVideo;
    $('ov').hidden = clip.v1 >= clip.dur;
    $('keep-wrap').hidden = !isVideo || A.kind === 'recut' || A.kind === 'vtrim';
    if (isVideo) {
      $('keep-label').textContent = 'Keep the full video too (' + mb(blob.size) + ')';
      $('f-keep').checked = blob.size < 300 * 1024 * 1024;
    }
    $('trim-hint').textContent = !clip.peaks
      ? 'No waveform for this file. Play it and drag the gold edges.'
      : ($('ov').hidden ? 'Drag the gold edges to keep just the word'
        : 'Drag the top strip to find the moment, then the gold edges');
    if (tooBig) toast('Big video: it may take a while to save on cellular.', 4500);
    setMode('trim');
    requestAnimationFrame(function () { drawTrim(); if (isVideo) seek(clip.start || 0.01, true); });
  }).catch(function () {
    resetClip();
    toast("Couldn't open that file. Try another video or voice memo.", 4500);
  });
}
function autoTrim(clip) {
  var p = clip.peaks, th = 0.12, a = -1, b = -1;
  for (var i = 0; i < p.length; i++) if (p[i] > th) { if (a < 0) a = i; b = i; }
  if (a < 0) return [0, clip.dur];
  var s = Math.max(0, a / clip.pps - 0.2), e = Math.min(clip.dur, (b + 1) / clip.pps + 0.25);
  if (e - s < MIN_SEL) return [0, clip.dur];
  return [s, e];
}

/* ---- trim drawing */
function tToX(t, W) { var c = A.clip; return (t - c.v0) / (c.v1 - c.v0) * W; }
var drawQueued = false;
function queueDraw() {
  if (drawQueued) return;
  drawQueued = true;
  requestAnimationFrame(function () { drawQueued = false; drawTrim(); });
}
function drawTrim() {
  var c = A.clip;
  if (!c || A.mode !== 'trim') return;
  var f = fitCanvas($('dt-c')), W = f.w, step = 5, nb = Math.floor(W / step), span = c.v1 - c.v0;
  for (var i = 0; i < nb; i++) {
    var t0 = c.v0 + i / nb * span, t1 = c.v0 + (i + 1) / nb * span;
    var amp = c.peaks ? peakAt(c.peaks, c.pps, t0, t1) : 0.18;
    var inSel = t1 > c.start && t0 < c.end;
    bar(f.g, i * step + 0.5, 3, Math.max(3, amp * (f.h - 12)), f.h, inSel ? '#E9A23B' : '#5E6E88');
  }
  var xs = tToX(c.start, W), xe = tToX(c.end, W);
  $('sel').style.left = xs + 'px';
  $('sel').style.width = Math.max(0, xe - xs) + 'px';
  $('h-start').style.left = xs + 'px';
  $('h-end').style.left = xe + 'px';
  $('h-start').setAttribute('aria-valuetext', clockTenths(c.start));
  $('h-end').setAttribute('aria-valuetext', clockTenths(c.end));
  $('sel-len').textContent = clockTenths(c.start) + ' – ' + clockTenths(c.end) + ' · ' + (c.end - c.start).toFixed(1) + ' s';
  if (!$('ov').hidden) {
    var o = fitCanvas($('ov-c')), on = Math.floor(o.w / 3);
    for (var k = 0; k < on; k++) {
      var a0 = k / on * c.dur, a1 = (k + 1) / on * c.dur;
      var am = c.peaks ? peakAt(c.peaks, c.pps, a0, a1) : 0.25;
      bar(o.g, k * 3, 2, Math.max(2, am * (o.h - 8)), o.h, '#7F8DA6');
    }
    $('ov-win').style.left = (c.v0 / c.dur * 100) + '%';
    $('ov-win').style.width = ((c.v1 - c.v0) / c.dur * 100) + '%';
  }
}
function showPh(t) {
  var c = A.clip;
  if (!c) return;
  var W = $('dt').clientWidth, x = tToX(t, W);
  $('ph').hidden = x < 0 || x > W;
  $('ph').style.left = x + 'px';
}
function hidePh() { $('ph').hidden = true; }
hidePh();

/* ---- video scrubbing */
var seekBusy = false, seekNext = null, seekTimer = 0;
function seek(t, precise) {
  var c = A.clip;
  if (!c || !c.isVideo) return;
  var el = c.el;
  if (seekBusy && !precise) { seekNext = t; return; }
  seekBusy = true;
  clearTimeout(seekTimer);
  seekTimer = setTimeout(seekDone, 400);
  if (!precise && el.fastSeek) el.fastSeek(t); else el.currentTime = t;
}
function seekDone() {
  seekBusy = false;
  if (seekNext != null) { var t = seekNext; seekNext = null; seek(t); }
}
$('vid').addEventListener('seeked', seekDone);

/* ---- trim gestures: zoomed waveform */
var drag = null;
var dt = $('dt');
dt.addEventListener('pointerdown', function (e) {
  var c = A.clip;
  if (!c) return;
  stopPreview();
  var r = dt.getBoundingClientRect(), x = e.clientX - r.left, W = r.width;
  var xs = tToX(c.start, W), xe = tToX(c.end, W), kind;
  if (e.target === $('h-start')) kind = 'start';
  else if (e.target === $('h-end')) kind = 'end';
  else if (Math.abs(x - xs) < 22 && Math.abs(x - xs) <= Math.abs(x - xe)) kind = 'start';
  else if (Math.abs(x - xe) < 22) kind = 'end';
  else if (x > xs && x < xe) kind = 'move';
  else kind = 'tap';
  drag = { kind: kind, x0: x, W: W, s0: c.start, e0: c.end, span: c.v1 - c.v0, moved: false, t: c.v0 + x / W * (c.v1 - c.v0) };
  try { dt.setPointerCapture(e.pointerId); } catch (err) {}
  e.preventDefault();
});
dt.addEventListener('pointermove', function (e) {
  if (!drag || !A.clip) return;
  var c = A.clip, r = dt.getBoundingClientRect(), x = e.clientX - r.left, dx = x - drag.x0;
  if (Math.abs(dx) > 3) drag.moved = true;
  if (!drag.moved) return;
  var d = dx / drag.W * drag.span;
  if (drag.kind === 'start') { c.start = clamp(drag.s0 + d, 0, c.end - MIN_SEL); seek(c.start); }
  else if (drag.kind === 'end') { c.end = clamp(drag.e0 + d, c.start + MIN_SEL, c.dur); seek(c.end); }
  else if (drag.kind === 'move') {
    var len = drag.e0 - drag.s0, ns = clamp(drag.s0 + d, 0, c.dur - len);
    c.start = ns; c.end = ns + len; seek(c.start);
  }
  keepInView();
  queueDraw();
});
function endDrag() {
  if (!drag || !A.clip) { drag = null; return; }
  var c = A.clip;
  if (drag.kind === 'tap' && !drag.moved) {
    var len = c.end - c.start, ns = clamp(drag.t, 0, Math.max(0, c.dur - len));
    c.start = ns; c.end = Math.min(c.dur, ns + len);
    queueDraw();
  }
  var k = drag.kind;
  drag = null;
  seek(k === 'end' ? c.end : c.start, true);
}
dt.addEventListener('pointerup', endDrag);
dt.addEventListener('pointercancel', endDrag);
function keepInView() {
  var c = A.clip, span = c.v1 - c.v0;
  if (span >= c.dur) return;
  var kind = drag ? drag.kind : '';
  if (kind !== 'end' && c.start < c.v0) {
    c.v0 = Math.max(0, c.start - 0.3); c.v1 = c.v0 + span;
  } else if (kind !== 'start' && c.end > c.v1) {
    c.v1 = Math.min(c.dur, c.end + 0.3); c.v0 = c.v1 - span;
  }
}
['h-start', 'h-end'].forEach(function (id) {
  $(id).addEventListener('keydown', function (e) {
    var c = A.clip;
    if (!c) return;
    var d = e.key === 'ArrowLeft' ? -0.05 : e.key === 'ArrowRight' ? 0.05 : 0;
    if (!d) return;
    e.preventDefault();
    if (id === 'h-start') c.start = clamp(c.start + d, 0, c.end - MIN_SEL);
    else c.end = clamp(c.end + d, c.start + MIN_SEL, c.dur);
    keepInView(); queueDraw(); seek(id === 'h-start' ? c.start : c.end, true);
  });
});

/* ---- trim gestures: whole-video strip */
var odrag = null;
var ov = $('ov');
ov.addEventListener('pointerdown', function (e) {
  var c = A.clip;
  if (!c) return;
  stopPreview();
  var r = ov.getBoundingClientRect(), x = e.clientX - r.left, t = x / r.width * c.dur, span = c.v1 - c.v0;
  if (t < c.v0 || t > c.v1) {
    var nv0 = clamp(t - span / 2, 0, c.dur - span), d = nv0 - c.v0;
    c.v0 = nv0; c.v1 = nv0 + span;
    var len = c.end - c.start;
    c.start = clamp(c.start + d, 0, c.dur - len); c.end = c.start + len;
    seek(c.start); queueDraw();
  }
  odrag = { x0: x, W: r.width, v00: c.v0, s0: c.start, e0: c.end, span: span };
  try { ov.setPointerCapture(e.pointerId); } catch (err) {}
  e.preventDefault();
});
ov.addEventListener('pointermove', function (e) {
  if (!odrag || !A.clip) return;
  var c = A.clip, r = ov.getBoundingClientRect(), x = e.clientX - r.left;
  var nv0 = clamp(odrag.v00 + (x - odrag.x0) / odrag.W * c.dur, 0, c.dur - odrag.span), d = nv0 - odrag.v00;
  c.v0 = nv0; c.v1 = nv0 + odrag.span;
  var len = odrag.e0 - odrag.s0;
  c.start = clamp(odrag.s0 + d, 0, c.dur - len); c.end = c.start + len;
  seek(c.start); queueDraw();
});
function endODrag() { if (odrag && A.clip) seek(A.clip.start, true); odrag = null; }
ov.addEventListener('pointerup', endODrag);
ov.addEventListener('pointercancel', endODrag);

/* ---- preview the selection */
$('sel-play').addEventListener('click', function () {
  if (A.previewing) { stopPreview(); return; }
  var c = A.clip;
  if (!c) return;
  getCtx();
  A.previewing = true;
  setPlayIcon($('sel-play'), true);
  if (c.buf) {
    // Play the sound we decoded ourselves. For a video, the picture runs alongside, muted:
    // browsers that can show a Live Photo often can't play its PCM sound, so the element
    // itself may be silent even though the clip has audio.
    if (c.isVideo) {
      var v = c.el;
      v.muted = true;
      try { v.currentTime = c.start; } catch (e) {}
      var vp = v.play(); if (vp && vp.catch) vp.catch(function () {});
    }
    playBuffer(c.buf, c.start, c.end, 'preview', showPh, function () {
      A.previewing = false; setPlayIcon($('sel-play'), false); hidePh();
      if (c.isVideo) { c.el.pause(); try { c.el.currentTime = c.start; } catch (e) {} }
    });
    return;
  }
  var el = c.el;
  el.muted = false;
  el.currentTime = c.start;
  var p = el.play();
  if (p && p.catch) p.catch(function () { stopPreview(); });
  (function tick() {
    if (!A.previewing) return;
    if (el.currentTime >= c.end || el.ended) { stopPreview(); el.currentTime = c.start; return; }
    showPh(el.currentTime);
    A.raf = requestAnimationFrame(tick);
  })();
});
$('vid').addEventListener('click', function () { $('sel-play').click(); });
function stopPreview() {
  if (!A.previewing) return;
  A.previewing = false;
  cancelAnimationFrame(A.raf);
  var c = A.clip;
  if (c && (c.isVideo || !c.buf)) c.el.pause();
  if (P.id === 'preview') stopPlay();
  setPlayIcon($('sel-play'), false);
  $('sel-play').setAttribute('aria-label', 'Play the clip');
  hidePh();
}

/* ---- cut the clip */
function exportClip() {
  var c = A.clip;
  if (!c) return Promise.resolve(null);
  if (c.buf) {
    return Promise.resolve({ blob: encodeWav(monoSlice(c.buf, c.start, c.end), c.buf.sampleRate), ext: 'wav' });
  }
  return captureRealtime(c).then(function (blob) {
    var mime = (blob.type || 'audio/webm').split(';')[0];
    var ext = /mp4|aac|m4a/.test(mime) ? 'm4a' : /ogg/.test(mime) ? 'ogg' : 'webm';
    return { blob: blob, ext: ext };
  });
}
/** Fallback when the phone can't decode the file: play the selection and record it. */
function captureRealtime(c) {
  if (!window.MediaRecorder) return Promise.reject(new Error("This phone can't cut audio from that file."));
  $('save').textContent = 'Cutting the clip…';
  var ac = getCtx(), el = c.el;
  if (!el._fwSrc) { el._fwSrc = ac.createMediaElementSource(el); el._fwSrc.connect(ac.destination); }
  var dest = ac.createMediaStreamDestination();
  el._fwSrc.connect(dest);
  var mime = pickMime();
  var rec = mime ? new MediaRecorder(dest.stream, { mimeType: mime }) : new MediaRecorder(dest.stream);
  var chunks = [];
  rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
  var finished = new Promise(function (resolve) {
    rec.onstop = function () {
      try { el._fwSrc.disconnect(dest); } catch (e) {}
      resolve(new Blob(chunks, { type: rec.mimeType || mime || 'audio/webm' }));
    };
  });
  el.pause();
  el.currentTime = c.start;
  return once(el, 'seeked', 1500).then(function () {
    rec.start();
    el.muted = false;
    return el.play();
  }).then(function () {
    (function tick() {
      if (el.currentTime >= c.end || el.ended) { el.pause(); if (rec.state !== 'inactive') rec.stop(); }
      else requestAnimationFrame(tick);
    })();
    return finished;
  });
}

/* ---- save */
function postWord(meta, audio, ext) {
  var fd = new FormData();
  fd.append('meta', JSON.stringify(meta));
  if (audio) fd.append('audio', audio, 'clip.' + (ext || 'wav'));
  return req('POST', '/words', fd);
}
function postAudio(wordId, meta, audio, ext) {
  var fd = new FormData();
  fd.append('meta', JSON.stringify(meta));
  fd.append('audio', audio, 'clip.' + (ext || 'wav'));
  return req('POST', '/audio/' + encodeURIComponent(wordId), fd);
}
function saveAttach() {
  var c = A.clip, id = A.target, w0 = byId(id);
  if (!c) { toast('Record it, or pick a video or voice memo first.'); return; }
  if (recState) { toast('Stop the recording first.'); return; }
  getCtx();
  stopPreview();
  var btn = $('save');
  btn.disabled = true; btn.textContent = 'Saving…';
  var meta = { clipStart: Math.round(c.start * 100) / 100, clipEnd: Math.round(c.end * 100) / 100 };
  var video = A.kind === 'attach' && c.isVideo && $('f-keep').checked ? c.blob : null;
  var out = null;
  exportClip().then(function (audio) {
    out = audio;
    return postAudio(id, meta, audio.blob, audio.ext);
  }).then(function (w) {
    clipCache.delete(w.id);
    cacheLocalClip(w, c);
    replaceWord(w);
    resetClip();
    openDetail(w.id);
    toast(A.kind === 'recut' || w0.audioFile ? 'New clip saved. The old one is in .trash.' : 'Captured “' + w.word + '”', 3500);
    if (video) uploadVideo(video, w.id);
  }).catch(function (e) {
    if (!e.retryable || !out) { toast(e.message || 'Could not save. Try again.', 5000); return; }
    var item = { key: 'c_' + id, type: 'clip', wordId: id, meta: meta, audio: out.blob, ext: out.ext,
      video: video, queuedAt: new Date().toISOString() };
    return Q.put(item).then(function () {
      S.pending = S.pending.filter(function (x) { return x.key !== item.key; }).concat([item]);
      var w = Object.assign({}, w0, { _audio: item.audio, _clipPending: true, clipStart: meta.clipStart, clipEnd: meta.clipEnd });
      clipCache.delete(id);
      cacheLocalClip(w, c);
      replaceWord(w);
      resetClip();
      openDetail(id);
      toast(e.offline ? 'Saved on this phone. Will upload when home.'
        : 'Saved on this phone. Will upload when ' + nas() + ' is back.', 5000);
    }, function () {
      toast("Couldn't save, and this phone couldn't hold it either. Try again in a moment.", 6000);
    });
  }).then(function () { btn.disabled = false; btn.textContent = A.kind === 'recut' ? 'Save clip' : 'Save recording'; });
}
function saveTrim() {
  var c = A.clip, id = A.target;
  if (!c) { toast('Wait for the video to load.'); return; }
  if (c.end - c.start < 0.5) { toast('Pick at least half a second.'); return; }
  stopPreview();
  var btn = $('save');
  btn.disabled = true; btn.textContent = 'Trimming on ' + nas() + '…';
  jsonReq('POST', '/video/' + encodeURIComponent(id) + '/trim',
    { start: Math.round(c.start * 100) / 100, end: Math.round(c.end * 100) / 100 })
    .then(function (w) {
      replaceWord(w);
      resetClip();
      openDetail(w.id);
      toast('Trimmed video saved. The full video is kept too.', 4000);
    }).catch(function (e) { toast(e.message || "Couldn't trim the video.", 6000); })
    .then(function () { btn.disabled = false; btn.textContent = 'Save trimmed video'; });
}
$('save').addEventListener('click', function () {
  if (A.kind === 'vtrim') { saveTrim(); return; }
  if (A.kind === 'attach' || A.kind === 'recut') { saveAttach(); return; }
  var word = $('f-word').value.trim();
  if (!word) { $('f-word').focus(); toast('Type the word ' + (C.child || 'they') + ' said.'); return; }
  if (recState) { toast('Stop the recording first.'); return; }
  getCtx();
  stopPreview();
  var btn = $('save'), c = A.kind === 'quick' ? null : A.clip;
  btn.disabled = true; btn.textContent = 'Saving…';
  var meta = {
    id: uuid(),
    word: word, sounded: $('f-sounded').value.trim(), date: $('f-date').value || todayStr(),
    heardBy: heardValue(), notes: $('f-notes').value.trim(),
    clipStart: c ? Math.round(c.start * 100) / 100 : null, clipEnd: c ? Math.round(c.end * 100) / 100 : null
  };
  var video = c && c.isVideo && $('f-keep').checked ? c.blob : null;
  var clipOut = null;
  exportClip().then(function (audio) {
    clipOut = audio;
    btn.textContent = 'Saving…';
    return postWord(meta, audio && audio.blob, audio && audio.ext);
  }).then(function (w) {
    cacheLocalClip(w, c);
    replaceWord(w);
    resetClip();
    openDetail(w.id);
    toast('Saved “' + w.word + '”');
    if (video) uploadVideo(video, w.id);
  }).catch(function (e) {
    if (!e.retryable || !clipOutReady(clipOut, c)) {
      toast(e.message || 'Could not save. Check your connection and try again.', 5000);
      return;
    }
    // HA or the NAS is unreachable: keep it on the phone and send it later.
    var item = { key: meta.id, type: 'word', meta: meta, audio: clipOut ? clipOut.blob : null,
      ext: clipOut ? clipOut.ext : '', video: video, videoName: video ? (video.name || 'video.mp4') : '',
      queuedAt: new Date().toISOString(), by: S.user };
    return Q.put(item).then(function () {
      S.pending.push(item);
      var w = pendingWord(item);
      cacheLocalClip(w, c);
      replaceWord(w);
      resetClip();
      openDetail(w.id);
      toast(e.offline ? 'Saved on this phone. Will upload when home.'
        : 'Saved on this phone. Will upload when ' + nas() + ' is back.', 5000);
    }, function () {
      toast("Couldn't save, and this phone couldn't hold it either. Try again in a moment.", 6000);
    });
  }).then(function () { btn.disabled = false; btn.textContent = 'Save word'; });
});
function clipOutReady(out, c) { return !c || !!out; }
function cacheLocalClip(w, c) {
  if (c && c.buf && hasAudio(w)) {
    var s = monoSlice(c.buf, c.start, c.end), b = getCtx().createBuffer(1, Math.max(1, s.length), c.buf.sampleRate);
    b.getChannelData(0).set(s);
    clipCache.set(w.id, Promise.resolve({ buf: b, peaks: makePeaks(b, 100) }));
  }
}

/* ---- offline queue */
function pendingWord(item) {
  var m = item.meta;
  return { id: m.id, word: m.word, sounded: m.sounded, date: m.date, heardBy: m.heardBy, notes: m.notes,
    addedBy: item.by || S.user, audioFile: '', videoFile: '', clipStart: m.clipStart, clipEnd: m.clipEnd,
    savedAt: item.queuedAt, _pending: true, _audio: item.audio, _video: !!item.video };
}
function mergePending() {
  S.pending.forEach(function (item) {
    if (item.type === 'word' && !byId(item.meta.id)) S.words.push(pendingWord(item));
    if (item.type === 'clip') {
      var w = byId(item.wordId);
      if (w && !w.audioFile) {
        w._audio = item.audio; w._clipPending = true;
        w.clipStart = item.meta.clipStart; w.clipEnd = item.meta.clipEnd;
      }
    }
  });
  sortWords();
}
function loadQueue() {
  return Q.all().then(function (items) { S.pending = items; }, function () { S.pending = []; });
}
var flushing = null;
function flushQueue() {
  if (flushing || !S.pending.length) return flushing || Promise.resolve();
  flushing = S.pending.slice().reduce(function (p, item) {
    return p.then(function () {
      if (item.type === 'word') {
        return postWord(item.meta, item.audio, item.ext).then(function (w) {
          var old = byId(w.id);
          if (old && old._pending) clipCache.delete(w.id);
          return Q.del(item.key).then(function () {
            S.pending = S.pending.filter(function (x) { return x.key !== item.key; });
            replaceWord(w);
            if (item.video) {
              var v = { key: 'v_' + w.id, type: 'video', wordId: w.id, video: item.video, queuedAt: item.queuedAt };
              return Q.put(v).catch(function () {}).then(function () { S.pending.push(v); });
            }
          });
        }, function (e) {
          if (e.retryable) throw e;  // still unreachable: stop, try the rest later
          // Refused outright (bad data): keep it on the phone, say so, and move on.
          toast('“' + item.meta.word + '” could not upload: ' + e.message, 6000);
        });
      }
      if (item.type === 'clip') {
        return postAudio(item.wordId, item.meta, item.audio, item.ext).then(function (w) {
          clipCache.delete(w.id);
          return Q.del(item.key).then(function () {
            S.pending = S.pending.filter(function (x) { return x.key !== item.key; });
            replaceWord(w);
            if (item.video) {
              var v = { key: 'v_' + w.id, type: 'video', wordId: w.id, video: item.video, queuedAt: item.queuedAt };
              return Q.put(v).catch(function () {}).then(function () { S.pending.push(v); });
            }
          });
        }, function (e) {
          if (e.retryable) throw e;
          if (e.status === 404) {  // the word was deleted meanwhile: nothing to attach to
            return Q.del(item.key).then(function () {
              S.pending = S.pending.filter(function (x) { return x.key !== item.key; });
            });
          }
          toast('A recording could not upload: ' + e.message, 6000);
        });
      }
      if (item.type === 'video' && !S.upload) {
        return new Promise(function (resolve) {
          uploadVideo(item.video, item.wordId, item.token, resolve);
        });
      }
    });
  }, Promise.resolve()).then(function () {
    if (!S.pending.length) toast('Everything on this phone is uploaded.');
  }, function () { /* still unreachable; try again later */ }).then(function () {
    flushing = null;
    renderBanner();
    if (!S.synced) refresh();
  });
  return flushing;
}

/* ---- video upload, in chunks, after the word is safely saved */
function liftUp() {
  // Sit above the open view's bottom bar (the list's add button), never over its header.
  var lift = 0;
  root.querySelectorAll('.bottombar').forEach(function (b) { if (b.offsetParent !== null) lift = Math.max(lift, b.offsetHeight); });
  if (!lift) lift = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--house-b')) || 0) + (S.view === 'list' ? 64 : 0);
  $('upbar').style.setProperty('--up-lift', lift + 'px');
}
/* Upload steps go to HA's own log over the websocket — a different road from the fetch
 * that carries the upload — so a stall on the phone can be read from the server side. */
function diag(msg) {
  try {
    host.hass.callService('system_log', 'write', { level: 'warning', logger: 'first_words.panel',
      message: 'v' + VERSION + ' ' + msg + ' [secure=' + window.isSecureContext + ' online=' + navigator.onLine + ']' })
      .catch(function () {});
  } catch (e) {}
}
function setUp(frac, text) {
  $('upbar').hidden = false;
  liftUp();
  $('up-fill').style.width = Math.round(frac * 100) + '%';
  $('up-text').textContent = text || ('Saving video ' + Math.round(frac * 100) + '% · keep this open');
}
function rememberVideo(file, wordId, token) {
  var key = 'v_' + wordId, item = { key: key, type: 'video', wordId: wordId, video: file, token: token || '',
    queuedAt: new Date().toISOString() };
  S.pending = S.pending.filter(function (x) { return x.key !== key; }).concat([item]);
  // Keeping a copy on the phone is a safety net, not a step: WebKit can take for ever (or
  // never finish) copying a large camera video into IndexedDB, so it gets a few seconds.
  return within(Q.put(item).catch(function () {}), 4000);
}
function forgetVideo(wordId) {
  var key = 'v_' + wordId;
  S.pending = S.pending.filter(function (x) { return x.key !== key; });
  return Q.del(key).catch(function () {});
}
function uploadVideo(file, wordId, token, done) {
  var up = S.upload = { file: file, wordId: wordId, token: token || '' };
  var t0 = Date.now(), stage = 'queue', ticker = 0;
  var secs = function () { return Math.round((Date.now() - t0) / 1000); };
  var live = function () { if (S.upload !== up) { var e = new Error('cancelled'); e.cancelled = true; throw e; } };
  var step = function (name) { stage = name; diag('upload ' + wordId + ': ' + name + ' at ' + secs() + 's (' + mb(file.size) + ', ' + (file.type || 'no type') + ')'); };
  $('up-retry').hidden = true;
  setUp(0, 'Starting video upload…');
  step('start');
  var offset = 0, tries = 0;
  function begin() {
    live();
    step('contacting');
    var c0 = Date.now();
    clearInterval(ticker);
    ticker = setInterval(function () {
      if (S.upload !== up || stage !== 'contacting') return clearInterval(ticker);
      var w = Math.round((Date.now() - c0) / 1000);
      setUp(0, 'Contacting Home Assistant… ' + w + 's');
    }, 1000);
    setUp(0, 'Contacting Home Assistant…');
    if (S.upload.token) {
      return req('GET', '/upload/' + S.upload.token).then(function (r) { offset = r.received; }, function (e) {
        if (e.status === 404) { S.upload.token = ''; return begin(); }
        throw e;
      });
    }
    return jsonReq('POST', '/video/' + encodeURIComponent(wordId) + '/start',
      { name: file.name || 'video.mp4', mime: file.type || 'video/mp4', size: file.size })
      .then(function (r) { live(); S.upload.token = r.token; rememberVideo(file, wordId, r.token); });
  }
  /* Each piece is read into memory and sent as plain bytes. Inside the HA app (WKWebView)
   * a fetch whose body is a slice of a picked or IndexedDB-stored File never went out —
   * the bar sat at 0% while the server had already answered the start (v0.3.4 log). */
  function readPiece(blob) {
    if (blob.arrayBuffer) return blob.arrayBuffer();
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(fr.result); };
      fr.onerror = function () { reject(fr.error || new Error('read')); };
      fr.readAsArrayBuffer(blob);
    });
  }
  var piece = 0;
  function next() {
    live();
    if (stage === 'contacting') { clearInterval(ticker); stage = 'sending'; setUp(0, 'Sending video… 0%'); }
    if (offset >= file.size) { step('finishing'); return req('POST', '/upload/' + S.upload.token + '/finish'); }
    var end = Math.min(file.size, offset + CHUNK), first = piece === 0;
    piece++;
    if (first) step('reading piece 1');
    return within(readPiece(file.slice(offset, end)), 30000,
                  new Error("This phone couldn't read the video back. Cancel, then attach it again."))
      .then(function (ab) {
        live();
        if (first) step('sending piece 1 (' + mb(ab.byteLength) + ')');
        return req('PUT', '/upload/' + S.upload.token + '?offset=' + offset, ab,
          { 'Content-Type': 'application/octet-stream' });
      })
      .then(function (r) {
        if (first) step('piece 1 landed');
        offset = r.received; tries = 0;
        setUp(offset / file.size);
        return next();
      }, function (e) {
        if (e.status === 409 && e.data && typeof e.data.received === 'number') {
          offset = e.data.received; return next();
        }
        if (e.retryable && tries < 3) {
          tries++;
          return new Promise(function (r) { setTimeout(r, 1500 * tries); }).then(next);
        }
        throw e;
      });
  }
  rememberVideo(file, wordId, token)
    .then(begin)
    .then(next)
    .then(function (r) {
      live();
      clearInterval(ticker);
      step('done');
      S.upload = null;
      $('upbar').hidden = true;
      if (r && r.word) replaceWord(r.word);
      return forgetVideo(wordId).then(function () { toast('Video saved'); });
    })
    .catch(function (e) {
      clearInterval(ticker);
      if (e.cancelled) return;
      diag('upload ' + wordId + ': FAILED during ' + stage + ' at ' + secs() + 's: ' + (e.message || e) + (e.status ? ' (HTTP ' + e.status + ')' : ''));
      setUp(file.size ? offset / file.size : 0, 'Video upload stopped. ' + (e.message || ''));
      $('up-retry').hidden = false;
    })
    .then(function () { if (done) done(); });
}
$('up-retry').addEventListener('click', function () {
  if (S.upload) uploadVideo(S.upload.file, S.upload.wordId, S.upload.token);
});
$('up-cancel').addEventListener('click', function () {
  var up = S.upload;
  S.upload = null;  // the running upload sees this at its next step and stands down
  $('upbar').hidden = true;
  if (!up) return;
  diag('upload ' + up.wordId + ': cancelled by the user');
  forgetVideo(up.wordId).then(function () { renderBanner(); });
  toast('Video upload cancelled. Attach it again from Edit → Recording & video.', 5000);
});

/* ================================================================ detail */
var lastFrac = 0;
function openDetail(id) {
  stopPlay();
  stopDetailVideo();
  S.current = id;
  lastFrac = 0;
  renderDetail();
  show('detail');
  requestAnimationFrame(function () { drawDetailWave(0); });
  var w = byId(id);
  if (w && hasAudio(w)) loadSaved(w).then(function (entry) {
    if (S.current !== id) return;
    if (entry.buf) $('d-time').textContent = clock(entry.buf.duration);
    drawDetailWave(0);
  }).catch(function () {});
}
function renderDetail() {
  var w = byId(S.current);
  if (!w) { go('list'); return; }
  var chrono = S.words.length - S.words.indexOf(w);
  $('d-pos').textContent = 'Word ' + chrono + ' of ' + S.words.length;
  $('d-word').textContent = w.word;
  $('d-sound').textContent = w.sounded ? 'sounded like “' + w.sounded + '”' : '';
  $('d-sound').hidden = !w.sounded;
  $('d-player').hidden = !hasAudio(w);
  $('d-capture').hidden = hasAudio(w) || !!w._pending;
  $('d-capture-sub').textContent = 'Record it next time you hear it, or pull it from a video';
  var len = clipLen(w);
  $('d-time').textContent = len ? clock(len) : '';
  setPlayIcon($('d-play'), false);
  $('d-date').textContent = fmtDate(w.date, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  $('d-heard').textContent = w.heardBy || '—';
  var age = ageText(w.date);
  $('d-age').textContent = age;
  $('d-age-wrap').hidden = !age;
  $('d-added').textContent = w.addedBy || '—';
  $('d-notes').textContent = w.notes || '';
  $('d-notes-wrap').hidden = !w.notes;
  $('d-edit').hidden = !!w._pending;
  var folder = (S.storage && S.storage.path ? S.storage.path.split('/').pop() : 'First Words');
  if (w._pending || w._clipPending) {
    $('d-saved-title').textContent = w._pending ? 'Saved on this phone' : 'Recording saved on this phone';
    $('d-audio-name').textContent = 'Uploads to ' + nas() + ' when Home Assistant is reachable';
  } else {
    $('d-saved-title').textContent = 'Saved on ' + nas() + (w.addedBy ? ' · added by ' + w.addedBy : '');
    $('d-audio-name').textContent = w.audioFile ? folder + ' / ' + w.audioFile.replace('/', ' / ') : 'Details saved in the First Words log';
  }
  $('d-video-link').hidden = !w.videoFile;
  var trimmed = !!(w.videoFile && w.videoTrimFile);
  $('d-video-link').querySelector('b').textContent = trimmed ? 'Watch the moment' : 'Watch the video';
  if (w.videoFile) $('d-video-name').textContent = trimmed
    ? 'Trimmed copy · ' + clock(parseFloat(w.videoTrimEnd) - parseFloat(w.videoTrimStart))
    : folder + ' / ' + w.videoFile.replace('/', ' / ');
  $('d-video-full-wrap').hidden = !trimmed;
}
function drawDetailWave(frac) {
  lastFrac = frac || 0;
  var w = byId(S.current), cv = $('d-wave');
  if (!w || !hasAudio(w) || !cv.clientWidth) return;
  var f = fitCanvas(cv), step = 5, nb = Math.floor(f.w / step);
  var entryP = clipCache.get(w.id);
  function paint(peaks) {
    f = fitCanvas(cv);
    for (var i = 0; i < nb; i++) {
      var amp = peaks ? peaks[Math.floor(i / nb * peaks.length)] || 0 : 0.2;
      bar(f.g, i * step, 3, Math.max(4, amp * f.h), f.h, i / nb < lastFrac ? '#E9A23B' : '#B9B3A6');
    }
  }
  paint(null);
  if (entryP) entryP.then(function (e) { if (S.current === w.id) paint(e.peaks); }).catch(function () {});
}
$('d-capture').addEventListener('click', function () {
  var w = byId(S.current);
  if (w) openAdd('attach', w.id);
});
$('d-play').addEventListener('click', function () {
  var w = byId(S.current);
  if (!w || !hasAudio(w)) return;
  if (P.id === 'd_' + w.id) { stopPlay(); return; }
  getCtx();
  stopPlay();
  var btn = $('d-play');
  btn.style.opacity = '.6';
  loadSaved(w).then(function (entry) {
    btn.style.opacity = '';
    setPlayIcon(btn, true);
    playEntry(entry, 'd_' + w.id, drawDetailWave, function () { setPlayIcon(btn, false); drawDetailWave(0); });
  }).catch(function (e) { btn.style.opacity = ''; toast(e.message); });
});
/* Videos can be large, so stream them with a short-lived signed URL instead of fetching a blob. */
function signedUrl(path) {
  return host.hass.callWS({ type: 'auth/sign_path', path: path, expires: 3600 }).then(function (r) {
    var base = (host.hass.auth && host.hass.auth.data && host.hass.auth.data.hassUrl) || '';
    return base + r.path;
  });
}
function stopDetailVideo() {
  var v = $('d-video');
  if (!v.hidden) { v.pause(); v.removeAttribute('src'); v.load(); v.hidden = true; }
}
function playDetailVideo(full) {
  var w = byId(S.current);
  if (!w || !w.videoFile) return;
  stopPlay();
  var trim = !full && w.videoTrimFile;
  signedUrl('/api/first_words/video/' + encodeURIComponent(w.id) + (trim ? '?v=trim' : '')).then(function (url) {
    var v = $('d-video');
    v.src = url; v.hidden = false;
    var p = v.play(); if (p && p.catch) p.catch(function () {});
    v.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }).catch(function () { toast("Couldn't open the video."); });
}
$('d-video-link').addEventListener('click', function () { playDetailVideo(false); });
$('d-video-full').addEventListener('click', function () { playDetailVideo(true); });

/* ---- edit / delete */
var delArmed = 0;
$('d-edit').addEventListener('click', function () {
  var w = byId(S.current);
  if (!w || w._pending) return;
  stopPlay();
  $('e-word').value = w.word; $('e-sounded').value = w.sounded || ''; $('e-date').value = w.date;
  $('e-heard').value = w.heardBy || ''; $('e-notes').value = w.notes || '';
  $('e-delete').textContent = 'Delete this word'; delArmed = 0;
  $('e-recut').hidden = !w.audioFile && !w.videoFile;
  $('e-recut-src').textContent = w.videoFile ? ' · from its video' : '';
  $('e-replace').textContent = w.audioFile || w.videoFile ? 'Replace the recording or video' : 'Add a recording';
  $('e-vtrim').hidden = !w.videoFile;
  $('e-vtrim').textContent = w.videoTrimFile ? 'Trim the video again' : 'Trim the video';
  $('e-vremove').hidden = !w.videoFile;
  $('e-vremove').textContent = 'Remove the video'; vremArmed = 0;
  $('edit').showModal();
});
var vremArmed = 0;
function fromDialog(kind) {
  var id = S.current;
  $('edit').close();
  stopDetailVideo();
  openAdd(kind, id);
}
$('e-recut').addEventListener('click', function () { fromDialog('recut'); });
$('e-replace').addEventListener('click', function () { fromDialog('attach'); });
$('e-vtrim').addEventListener('click', function () { fromDialog('vtrim'); });
$('e-vremove').addEventListener('click', function () {
  var btn = $('e-vremove');
  if (Date.now() - vremArmed > 4000) { vremArmed = Date.now(); btn.textContent = 'Tap again to remove the video'; return; }
  btn.disabled = true;
  stopDetailVideo();
  req('DELETE', '/video/' + encodeURIComponent(S.current)).then(function (w) {
    replaceWord(w);
    $('edit').close();
    toast("Video removed. It's kept in the share's .trash folder.", 4500);
  }).catch(function (e) { toast(e.message); })
    .then(function () { btn.disabled = false; });
});
$('e-close').addEventListener('click', function () { $('edit').close(); });
$('e-save').addEventListener('click', function () {
  var btn = $('e-save');
  btn.disabled = true; btn.textContent = 'Saving…';
  jsonReq('PATCH', '/words/' + encodeURIComponent(S.current), {
    word: $('e-word').value, sounded: $('e-sounded').value, date: $('e-date').value,
    heardBy: $('e-heard').value, notes: $('e-notes').value
  }).then(function (w) {
    replaceWord(w);
    $('edit').close();
    toast('Changes saved');
  }).catch(function (e) { toast(e.message); })
    .then(function () { btn.disabled = false; btn.textContent = 'Save changes'; });
});
$('e-delete').addEventListener('click', function () {
  var btn = $('e-delete');
  if (Date.now() - delArmed > 4000) {
    delArmed = Date.now();
    btn.textContent = 'Tap again to delete it and its recording';
    return;
  }
  btn.disabled = true;
  var id = S.current;
  req('DELETE', '/words/' + encodeURIComponent(id)).then(function () {
    S.words = S.words.filter(function (w) { return w.id !== id; });
    clipCache.delete(id);
    $('edit').close();
    go('list');
    toast("Deleted. The files are kept in the share's .trash folder.", 4500);
  }).catch(function (e) { toast(e.message); })
    .then(function () { btn.disabled = false; });
});

/* ================================================================ saved / backup */
function renderSaved() {
  var n = S.words.filter(function (w) { return !w._pending; }).length, st = S.storage;
  $('s-folder-name').textContent = st && st.path ? st.path : '';
  $('s-nas').textContent = cap(nas());
  $('s-fine').textContent = 'Clips are ordinary audio files and the log is a plain JSON file on ' + nas() +
    (C.offsite ? ' (' + C.offsite + ')' : '') + ', so they still open if this app goes away. ' +
    "Deleted words go to the share's .trash folder.";
  var ok = st && st.mounted && !st.error;
  $('s-ok').style.display = ok ? '' : 'none';
  $('s-status').textContent = !ok
    ? "Not connected right now. New words wait on this phone."
    : n ? 'All ' + n + (n === 1 ? ' word' : ' words') + ' saved · newest ' + fmtDate(S.words[0].date, { month: 'short', day: 'numeric' })
      : 'Ready. Nothing saved yet.';
  $('s-who').textContent = S.user || 'you';
  $('s-ver').textContent = 'v' + VERSION;
  $('s-result').innerHTML = '';
}
function makeFile(kind, btn, label) {
  var old = btn.firstChild.textContent;
  btn.disabled = true; btn.firstChild.textContent = 'Working… ';
  req('POST', '/make/' + kind).then(function (r) {
    return signedUrl(r.url).then(function (url) {
      $('s-result').innerHTML = '<a class="linkcard" style="margin:0;width:100%" target="_blank" rel="noopener" href="' + esc(url) + '">' +
        '<span class="ic">' + I_CHECK + '</span>' +
        '<span class="tx"><b>' + esc(label) + '</b><small>' + esc(r.name) + ' · in the share\'s exports folder</small></span></a>';
    });
  }).catch(function (e) { toast(e.message); })
    .then(function () { btn.disabled = false; btn.firstChild.textContent = old; });
}
$('s-zip').addEventListener('click', function () { makeFile('export', this, 'Backup .zip is ready'); });
$('s-book').addEventListener('click', function () { makeFile('keepsake', this, 'Keepsake is ready to print'); });

var houseBar = null;
boot();

return {
  /* The house bar. This app has one page and one thing to do, so "said something new"
     takes the middle of it; it steps aside while a word is being added. */
  bar: function () {
    if (!window.PurdyHouse) return;
    var dark = host.hasAttribute('dark'), off = S.view === 'add';
    if (off) { if (houseBar) { houseBar.remove(); houseBar = null; } return; }
    var who = (C && C.child) || '';
    var o = {
      root: root, hass: host.hass, dark: dark, accent: '#F0A23B', goInk: '#1E2A3A', surface: dark ? '#211C15' : '#FFFFFF', z: 10, current: '',
      tabs: [{ key: 'add', label: 'New word', long: who ? who + ' said something' : 'Said something new', icon: I_VIDEO.replace('<svg ', '<svg class="ln" '), go: true }],
      onTab: function () { go('add'); },
      onHA: function () { host.dispatchEvent(new Event('hass-toggle-menu', { bubbles: true, composed: true })); }
    };
    if (houseBar) houseBar.update(o); else houseBar = window.PurdyHouse.bar(o);
  },
  destroy: function () {
    if (houseBar) { houseBar.remove(); houseBar = null; }
    window.removeEventListener('beforeunload', onBeforeUnload);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('online', onOnline);
    document.removeEventListener('visibilitychange', onVisible);
    clearInterval(flushTimer);
  },
  _debug: { S: S, A: A, P: P, Q: Q, flush: flushQueue, el: fallbackEl }
};
}

class FirstWordsPanel extends HTMLElement {
  set hass(h) {
    this._hass = h;
    if (!this._app && this.isConnected) this._start();
    else if (this._app) this._menu();
  }
  _menu() {
    var h = this._hass, dark = !!(h && h.themes && h.themes.darkMode);
    if (dark !== this.hasAttribute('dark')) this.toggleAttribute('dark', dark);
    this._app.bar();
  }
  get hass() { return this._hass; }
  set narrow(n) { this._narrow = n; if (this._app) this._menu(); }
  get narrow() { return this._narrow; }
  set panel(p) { this._panel = p; }
  set route(r) { this._route = r; }
  connectedCallback() { if (!this._app && this._hass) this._start(); }
  disconnectedCallback() {
    if (this._onFit) window.removeEventListener('resize', this._onFit);
    if (this._app) { this._app.destroy(); this._app = null; this.shadowRoot.innerHTML = ''; }
  }
  _fit() {
    var top = Math.max(0, Math.round(this.getBoundingClientRect().top));
    if (top !== this._top) { this._top = top; this.style.setProperty('--fw-top', top + 'px'); }
  }
  _start() {
    var self = this;
    this._onFit = this._onFit || function () { self._fit(); };
    window.addEventListener('resize', this._onFit);
    requestAnimationFrame(this._onFit);
    setTimeout(this._onFit, 300);
    ensureFonts();
    var root = this.shadowRoot || this.attachShadow({ mode: 'open' });
    root.innerHTML = '<style>' + CSS + '</style>' + HTML;
    this._app = createApp(this, root);
    this._menu();
  }
}
customElements.define(TAG, FirstWordsPanel);
// Unversioned alias for the dev harness and anything else that wants "whatever is loaded".
if (!customElements.get('first-words-panel')) customElements.define('first-words-panel', class extends FirstWordsPanel {});
})();

/* house-nav v3 BEGIN — canonical copy lives in purdy-cards/house/house-nav.js.
 * Every house app pastes this block verbatim; edit it there and re-sync
 * (node house/sync.mjs <app file>...). purdy-cards carries it in its bundle.
 *
 * One way around the house. Three pieces, drawn the same in every app and on
 * the dashboard, each in the app's own colours:
 *
 *   PurdyHouse.bar({ root, app, tabs, current, onTab, onHA, hass, ... })
 *       phone: a bar along the bottom, Home on the left (back to the page you
 *       left, at the spot you left it), the app's own tabs, Apps on the right.
 *       wide: a rail down the left, Home, the app's tabs, the other apps,
 *       Home Assistant. Returns { update(o), remove() }.
 *   PurdyHouse.tray({ hass, onHA })   the app drawer on its own.
 *   PurdyHouse.tile(app, fact)        one icon card, for the dashboard's tray.
 *
 * The bar publishes what it covers as --house-l and --house-b on :root, so an
 * app pads its page with them and never restates a size.
 *
 * The list of apps comes from the dashboard, which writes it to localStorage
 * ("purdy-house-nav"); every app is same-origin, so panels and ingress frames
 * both read it. Nothing published yet: Apps opens HA's own menu instead, so
 * the button can never strand anyone.
 */
(function () {
  "use strict";
  var W = typeof window !== "undefined" ? window : null;
  if (!W || (W.PurdyHouse && W.PurdyHouse.v >= 3)) return;
  var KEY = "purdy-house-nav";
  var FRESH_MS = 15 * 60 * 1000;
  var WIDE = 760, DESK = 1100;
  var ICONS = {"mdi:home-variant-outline":"M9,13H15V19H18V10L12,5.5L6,10V19H9V13M4,21V9L12,3L20,9V21H4Z","mdi:weather-night":"M17.75,4.09L15.22,6.03L16.13,9.09L13.5,7.28L10.87,9.09L11.78,6.03L9.25,4.09L12.44,4L13.5,1L14.56,4L17.75,4.09M21.25,11L19.61,12.25L20.2,14.23L18.5,13.06L16.8,14.23L17.39,12.25L15.75,11L17.81,10.95L18.5,9L19.19,10.95L21.25,11M18.97,15.95C19.8,15.87 20.69,17.05 20.16,17.8C19.84,18.25 19.5,18.67 19.08,19.07C15.17,23 8.84,23 4.94,19.07C1.03,15.17 1.03,8.83 4.94,4.93C5.34,4.53 5.76,4.17 6.21,3.85C6.96,3.32 8.14,4.21 8.06,5.04C7.79,7.9 8.75,10.87 10.95,13.06C13.14,15.26 16.1,16.22 18.97,15.95M17.33,17.97C14.5,17.81 11.7,16.64 9.53,14.5C7.36,12.31 6.2,9.5 6.04,6.68C3.23,9.82 3.34,14.64 6.35,17.66C9.37,20.67 14.19,20.78 17.33,17.97Z","mdi:thermostat":"M16.95,16.95L14.83,14.83C15.55,14.1 16,13.1 16,12C16,11.26 15.79,10.57 15.43,10L17.6,7.81C18.5,9 19,10.43 19,12C19,13.93 18.22,15.68 16.95,16.95M12,5C13.57,5 15,5.5 16.19,6.4L14,8.56C13.43,8.21 12.74,8 12,8A4,4 0 0,0 8,12C8,13.1 8.45,14.1 9.17,14.83L7.05,16.95C5.78,15.68 5,13.93 5,12A7,7 0 0,1 12,5M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12C22,6.47 17.5,2 12,2Z","mdi:play-box-outline":"M19,19H5V5H19M19,3H5A2,2 0 0,0 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V5C21,3.89 20.1,3 19,3M10,8V16L15,12L10,8Z","mdi:view-grid-outline":"M3 11H11V3H3M5 5H9V9H5M13 21H21V13H13M15 15H19V19H15M3 21H11V13H3M5 15H9V19H5M13 3V11H21V3M19 9H15V5H19Z","mdi:chef-hat":"M12.5,1.5C10.73,1.5 9.17,2.67 8.67,4.37C8.14,4.13 7.58,4 7,4A4,4 0 0,0 3,8C3,9.82 4.24,11.41 6,11.87V19H19V11.87C20.76,11.41 22,9.82 22,8A4,4 0 0,0 18,4C17.42,4 16.86,4.13 16.33,4.37C15.83,2.67 14.27,1.5 12.5,1.5M12,10.5H13V17.5H12V10.5M9,12.5H10V17.5H9V12.5M15,12.5H16V17.5H15V12.5M6,20V21A1,1 0 0,0 7,22H18A1,1 0 0,0 19,21V20H6Z","mdi:car-wrench":"M20.96 16.45C20.97 16.3 21 16.15 21 16V16.5L20.96 16.45M11 16C11 16.71 11.15 17.39 11.42 18H6V19C6 19.55 5.55 20 5 20H4C3.45 20 3 19.55 3 19V11L5.08 5C5.28 4.42 5.84 4 6.5 4H17.5C18.16 4 18.72 4.42 18.92 5L21 11V16C21 13.24 18.76 11 16 11S11 13.24 11 16M8 13.5C8 12.67 7.33 12 6.5 12S5 12.67 5 13.5 5.67 15 6.5 15 8 14.33 8 13.5M19 10L17.5 5.5H6.5L5 10H19M22.87 21.19L18.76 17.08C19.17 16.04 18.94 14.82 18.08 13.97C17.18 13.06 15.83 12.88 14.74 13.38L16.68 15.32L15.33 16.68L13.34 14.73C12.8 15.82 13.05 17.17 13.93 18.08C14.79 18.94 16 19.16 17.05 18.76L21.16 22.86C21.34 23.05 21.61 23.05 21.79 22.86L22.83 21.83C23.05 21.65 23.05 21.33 22.87 21.19Z","mdi:account-voice":"M9,5A4,4 0 0,1 13,9A4,4 0 0,1 9,13A4,4 0 0,1 5,9A4,4 0 0,1 9,5M9,15C11.67,15 17,16.34 17,19V21H1V19C1,16.34 6.33,15 9,15M16.76,5.36C18.78,7.56 18.78,10.61 16.76,12.63L15.08,10.94C15.92,9.76 15.92,8.23 15.08,7.05L16.76,5.36M20.07,2C24,6.05 23.97,12.11 20.07,16L18.44,14.37C21.21,11.19 21.21,6.65 18.44,3.63L20.07,2Z","mdi:bell-ring-outline":"M10,21H14A2,2 0 0,1 12,23A2,2 0 0,1 10,21M21,19V20H3V19L5,17V11C5,7.9 7.03,5.17 10,4.29C10,4.19 10,4.1 10,4A2,2 0 0,1 12,2A2,2 0 0,1 14,4C14,4.1 14,4.19 14,4.29C16.97,5.17 19,7.9 19,11V17L21,19M17,11A5,5 0 0,0 12,6A5,5 0 0,0 7,11V18H17V11M19.75,3.19L18.33,4.61C20.04,6.3 21,8.6 21,11H23C23,8.07 21.84,5.25 19.75,3.19M1,11H3C3,8.6 3.96,6.3 5.67,4.61L4.25,3.19C2.16,5.25 1,8.07 1,11Z","mdi:home-assistant":"M21.8,13H20V21H13V17.67L15.79,14.88L16.5,15C17.66,15 18.6,14.06 18.6,12.9C18.6,11.74 17.66,10.8 16.5,10.8A2.1,2.1 0 0,0 14.4,12.9L14.5,13.61L13,15.13V9.65C13.66,9.29 14.1,8.6 14.1,7.8A2.1,2.1 0 0,0 12,5.7A2.1,2.1 0 0,0 9.9,7.8C9.9,8.6 10.34,9.29 11,9.65V15.13L9.5,13.61L9.6,12.9A2.1,2.1 0 0,0 7.5,10.8A2.1,2.1 0 0,0 5.4,12.9A2.1,2.1 0 0,0 7.5,15L8.21,14.88L11,17.67V21H4V13H2.25C1.83,13 1.42,13 1.42,12.79C1.43,12.57 1.85,12.15 2.28,11.72L11,3C11.33,2.67 11.67,2.33 12,2.33C12.33,2.33 12.67,2.67 13,3L17,7V6H19V9L21.78,11.78C22.18,12.18 22.59,12.59 22.6,12.8C22.6,13 22.2,13 21.8,13M7.5,12A0.9,0.9 0 0,1 8.4,12.9A0.9,0.9 0 0,1 7.5,13.8A0.9,0.9 0 0,1 6.6,12.9A0.9,0.9 0 0,1 7.5,12M16.5,12C17,12 17.4,12.4 17.4,12.9C17.4,13.4 17,13.8 16.5,13.8A0.9,0.9 0 0,1 15.6,12.9A0.9,0.9 0 0,1 16.5,12M12,6.9C12.5,6.9 12.9,7.3 12.9,7.8C12.9,8.3 12.5,8.7 12,8.7C11.5,8.7 11.1,8.3 11.1,7.8C11.1,7.3 11.5,6.9 12,6.9Z","mdi:application-outline":"M21 2H3C1.9 2 1 2.9 1 4V20C1 21.1 1.9 22 3 22H21C22.1 22 23 21.1 23 20V4C23 2.9 22.1 2 21 2M21 20H3V6H21V20Z","mdi:close":"M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z","mdi:weather-partly-cloudy":"M12.74,5.47C15.1,6.5 16.35,9.03 15.92,11.46C17.19,12.56 18,14.19 18,16V16.17C18.31,16.06 18.65,16 19,16A3,3 0 0,1 22,19A3,3 0 0,1 19,22H6A4,4 0 0,1 2,18A4,4 0 0,1 6,14H6.27C5,12.45 4.6,10.24 5.5,8.26C6.72,5.5 9.97,4.24 12.74,5.47M11.93,7.3C10.16,6.5 8.09,7.31 7.31,9.07C6.85,10.09 6.93,11.22 7.41,12.13C8.5,10.83 10.16,10 12,10C12.7,10 13.38,10.12 14,10.34C13.94,9.06 13.18,7.86 11.93,7.3M13.55,3.64C13,3.4 12.45,3.23 11.88,3.12L14.37,1.82L15.27,4.71C14.76,4.29 14.19,3.93 13.55,3.64M6.09,4.44C5.6,4.79 5.17,5.19 4.8,5.63L4.91,2.82L7.87,3.5C7.25,3.71 6.65,4.03 6.09,4.44M18,9.71C17.91,9.12 17.78,8.55 17.59,8L19.97,9.5L17.92,11.73C18.03,11.08 18.05,10.4 18,9.71M3.04,11.3C3.11,11.9 3.24,12.47 3.43,13L1.06,11.5L3.1,9.28C3,9.93 2.97,10.61 3.04,11.3M19,18H16V16A4,4 0 0,0 12,12A4,4 0 0,0 8,16H6A2,2 0 0,0 4,18A2,2 0 0,0 6,20H19A1,1 0 0,0 20,19A1,1 0 0,0 19,18Z","mdi:calendar-month-outline":"M7 11H9V13H7V11M21 5V19C21 20.11 20.11 21 19 21H5C3.89 21 3 20.1 3 19V5C3 3.9 3.9 3 5 3H6V1H8V3H16V1H18V3H19C20.11 3 21 3.9 21 5M5 7H19V5H5V7M19 19V9H5V19H19M15 13V11H17V13H15M11 13V11H13V13H11M7 15H9V17H7V15M15 17V15H17V17H15M11 17V15H13V17H11Z","mdi:calendar-week":"M6 1H8V3H16V1H18V3H19C20.11 3 21 3.9 21 5V19C21 20.11 20.11 21 19 21H5C3.89 21 3 20.1 3 19V5C3 3.89 3.89 3 5 3H6V1M5 8V19H19V8H5M7 10H17V12H7V10Z","mdi:silverware-fork-knife":"M11,9H9V2H7V9H5V2H3V9C3,11.12 4.66,12.84 6.75,12.97V22H9.25V12.97C11.34,12.84 13,11.12 13,9V2H11V9M16,6V14H18.5V22H21V2C18.24,2 16,4.24 16,6Z","mdi:book-open-variant":"M12 21.5C10.65 20.65 8.2 20 6.5 20C4.85 20 3.15 20.3 1.75 21.05C1.65 21.1 1.6 21.1 1.5 21.1C1.25 21.1 1 20.85 1 20.6V6C1.6 5.55 2.25 5.25 3 5C4.11 4.65 5.33 4.5 6.5 4.5C8.45 4.5 10.55 4.9 12 6C13.45 4.9 15.55 4.5 17.5 4.5C18.67 4.5 19.89 4.65 21 5C21.75 5.25 22.4 5.55 23 6V20.6C23 20.85 22.75 21.1 22.5 21.1C22.4 21.1 22.35 21.1 22.25 21.05C20.85 20.3 19.15 20 17.5 20C15.8 20 13.35 20.65 12 21.5M12 8V19.5C13.35 18.65 15.8 18 17.5 18C18.7 18 19.9 18.15 21 18.5V7C19.9 6.65 18.7 6.5 17.5 6.5C15.8 6.5 13.35 7.15 12 8M13 11.5C14.11 10.82 15.6 10.5 17.5 10.5C18.41 10.5 19.26 10.59 20 10.78V9.23C19.13 9.08 18.29 9 17.5 9C15.73 9 14.23 9.28 13 9.84V11.5M17.5 11.67C15.79 11.67 14.29 11.93 13 12.46V14.15C14.11 13.5 15.6 13.16 17.5 13.16C18.54 13.16 19.38 13.24 20 13.4V11.9C19.13 11.74 18.29 11.67 17.5 11.67M20 14.57C19.13 14.41 18.29 14.33 17.5 14.33C15.67 14.33 14.17 14.6 13 15.13V16.82C14.11 16.16 15.6 15.83 17.5 15.83C18.54 15.83 19.38 15.91 20 16.07V14.57Z","mdi:cart-outline":"M17,18A2,2 0 0,1 19,20A2,2 0 0,1 17,22C15.89,22 15,21.1 15,20C15,18.89 15.89,18 17,18M1,2H4.27L5.21,4H20A1,1 0 0,1 21,5C21,5.17 20.95,5.34 20.88,5.5L17.3,11.97C16.96,12.58 16.3,13 15.55,13H8.1L7.2,14.63L7.17,14.75A0.25,0.25 0 0,0 7.42,15H19V17H7C5.89,17 5,16.1 5,15C5,14.65 5.09,14.32 5.24,14.04L6.6,11.59L3,4H1V2M7,18A2,2 0 0,1 9,20A2,2 0 0,1 7,22C5.89,22 5,21.1 5,20C5,18.89 5.89,18 7,18M16,11L18.78,6H6.14L8.5,11H16Z","mdi:calendar-blank-outline":"M19 3H18V1H16V3H8V1H6V3H5C3.89 3 3 3.9 3 5V19C3 20.11 3.9 21 5 21H19C20.11 21 21 20.11 21 19V5C21 3.9 20.11 3 19 3M19 19H5V9H19V19M19 7H5V5H19V7Z","mdi:history":"M13.5,8H12V13L16.28,15.54L17,14.33L13.5,12.25V8M13,3A9,9 0 0,0 4,12H1L4.96,16.03L9,12H6A7,7 0 0,1 13,5A7,7 0 0,1 20,12A7,7 0 0,1 13,19C11.07,19 9.32,18.21 8.06,16.94L6.64,18.36C8.27,20 10.5,21 13,21A9,9 0 0,0 22,12A9,9 0 0,0 13,3","mdi:cog-outline":"M12,8A4,4 0 0,1 16,12A4,4 0 0,1 12,16A4,4 0 0,1 8,12A4,4 0 0,1 12,8M12,10A2,2 0 0,0 10,12A2,2 0 0,0 12,14A2,2 0 0,0 14,12A2,2 0 0,0 12,10M10,22C9.75,22 9.54,21.82 9.5,21.58L9.13,18.93C8.5,18.68 7.96,18.34 7.44,17.94L4.95,18.95C4.73,19.03 4.46,18.95 4.34,18.73L2.34,15.27C2.21,15.05 2.27,14.78 2.46,14.63L4.57,12.97L4.5,12L4.57,11L2.46,9.37C2.27,9.22 2.21,8.95 2.34,8.73L4.34,5.27C4.46,5.05 4.73,4.96 4.95,5.05L7.44,6.05C7.96,5.66 8.5,5.32 9.13,5.07L9.5,2.42C9.54,2.18 9.75,2 10,2H14C14.25,2 14.46,2.18 14.5,2.42L14.87,5.07C15.5,5.32 16.04,5.66 16.56,6.05L19.05,5.05C19.27,4.96 19.54,5.05 19.66,5.27L21.66,8.73C21.79,8.95 21.73,9.22 21.54,9.37L19.43,11L19.5,12L19.43,13L21.54,14.63C21.73,14.78 21.79,15.05 21.66,15.27L19.66,18.73C19.54,18.95 19.27,19.04 19.05,18.95L16.56,17.95C16.04,18.34 15.5,18.68 14.87,18.93L14.5,21.58C14.46,21.82 14.25,22 14,22H10M11.25,4L10.88,6.61C9.68,6.86 8.62,7.5 7.85,8.39L5.44,7.35L4.69,8.65L6.8,10.2C6.4,11.37 6.4,12.64 6.8,13.8L4.68,15.36L5.43,16.66L7.86,15.62C8.63,16.5 9.68,17.14 10.87,17.38L11.24,20H12.76L13.13,17.39C14.32,17.14 15.37,16.5 16.14,15.62L18.57,16.66L19.32,15.36L17.2,13.81C17.6,12.64 17.6,11.37 17.2,10.2L19.31,8.65L18.56,7.35L16.15,8.39C15.38,7.5 14.32,6.86 13.12,6.62L12.75,4H11.25Z","mdi:car-pickup":"M16,6H10.5V10H1V15H3A3,3 0 0,0 6,18A3,3 0 0,0 9,15H15A3,3 0 0,0 18,18A3,3 0 0,0 21,15H23V12C23,10.89 22.11,10 21,10H19L16,6M12,7.5H15.5L17.46,10H12V7.5M6,13.5A1.5,1.5 0 0,1 7.5,15A1.5,1.5 0 0,1 6,16.5A1.5,1.5 0 0,1 4.5,15A1.5,1.5 0 0,1 6,13.5M18,13.5A1.5,1.5 0 0,1 19.5,15A1.5,1.5 0 0,1 18,16.5A1.5,1.5 0 0,1 16.5,15A1.5,1.5 0 0,1 18,13.5Z","mdi:car-side":"M16,6L19,10H21C22.11,10 23,10.89 23,12V15H21A3,3 0 0,1 18,18A3,3 0 0,1 15,15H9A3,3 0 0,1 6,18A3,3 0 0,1 3,15H1V12C1,10.89 1.89,10 3,10L6,6H16M10.5,7.5H6.75L4.86,10H10.5V7.5M12,7.5V10H17.14L15.25,7.5H12M6,13.5A1.5,1.5 0 0,0 4.5,15A1.5,1.5 0 0,0 6,16.5A1.5,1.5 0 0,0 7.5,15A1.5,1.5 0 0,0 6,13.5M18,13.5A1.5,1.5 0 0,0 16.5,15A1.5,1.5 0 0,0 18,16.5A1.5,1.5 0 0,0 19.5,15A1.5,1.5 0 0,0 18,13.5Z","mdi:plus":"M19,13H13V19H11V13H5V11H11V5H13V11H19V13Z","mdi:format-list-bulleted-square":"M3,4H7V8H3V4M9,5V7H21V5H9M3,10H7V14H3V10M9,11V13H21V11H9M3,16H7V20H3V16M9,17V19H21V17H9","mdi:clipboard-check-outline":"M19,3H14.82C14.4,1.84 13.3,1 12,1C10.7,1 9.6,1.84 9.18,3H5A2,2 0 0,0 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V5A2,2 0 0,0 19,3M12,3A1,1 0 0,1 13,4A1,1 0 0,1 12,5A1,1 0 0,1 11,4A1,1 0 0,1 12,3M7,7H17V5H19V19H5V5H7V7M7.5,13.5L9,12L11,14L15.5,9.5L17,11L11,17L7.5,13.5Z","mdi:account-group-outline":"M12,5A3.5,3.5 0 0,0 8.5,8.5A3.5,3.5 0 0,0 12,12A3.5,3.5 0 0,0 15.5,8.5A3.5,3.5 0 0,0 12,5M12,7A1.5,1.5 0 0,1 13.5,8.5A1.5,1.5 0 0,1 12,10A1.5,1.5 0 0,1 10.5,8.5A1.5,1.5 0 0,1 12,7M5.5,8A2.5,2.5 0 0,0 3,10.5C3,11.44 3.53,12.25 4.29,12.68C4.65,12.88 5.06,13 5.5,13C5.94,13 6.35,12.88 6.71,12.68C7.08,12.47 7.39,12.17 7.62,11.81C6.89,10.86 6.5,9.7 6.5,8.5C6.5,8.41 6.5,8.31 6.5,8.22C6.2,8.08 5.86,8 5.5,8M18.5,8C18.14,8 17.8,8.08 17.5,8.22C17.5,8.31 17.5,8.41 17.5,8.5C17.5,9.7 17.11,10.86 16.38,11.81C16.5,12 16.63,12.15 16.78,12.3C16.94,12.45 17.1,12.58 17.29,12.68C17.65,12.88 18.06,13 18.5,13C18.94,13 19.35,12.88 19.71,12.68C20.47,12.25 21,11.44 21,10.5A2.5,2.5 0 0,0 18.5,8M12,14C9.66,14 5,15.17 5,17.5V19H19V17.5C19,15.17 14.34,14 12,14M4.71,14.55C2.78,14.78 0,15.76 0,17.5V19H3V17.07C3,16.06 3.69,15.22 4.71,14.55M19.29,14.55C20.31,15.22 21,16.06 21,17.07V19H24V17.5C24,15.76 21.22,14.78 19.29,14.55M12,16C13.53,16 15.24,16.5 16.23,17H7.77C8.76,16.5 10.47,16 12,16Z","mdi:percent-outline":"M18.5 3.5L20.5 5.5L5.5 20.5L3.5 18.5L18.5 3.5M7 4C8.66 4 10 5.34 10 7C10 8.66 8.66 10 7 10C5.34 10 4 8.66 4 7C4 5.34 5.34 4 7 4M17 14C18.66 14 20 15.34 20 17C20 18.66 18.66 20 17 20C15.34 20 14 18.66 14 17C14 15.34 15.34 14 17 14M7 6C6.45 6 6 6.45 6 7C6 7.55 6.45 8 7 8C7.55 8 8 7.55 8 7C8 6.45 7.55 6 7 6M17 16C16.45 16 16 16.45 16 17C16 17.55 16.45 18 17 18C17.55 18 18 17.55 18 17C18 16.45 17.55 16 17 16Z","mdi:check-decagram-outline":"M23 12L20.6 9.2L20.9 5.5L17.3 4.7L15.4 1.5L12 3L8.6 1.5L6.7 4.7L3.1 5.5L3.4 9.2L1 12L3.4 14.8L3.1 18.5L6.7 19.3L8.6 22.5L12 21L15.4 22.5L17.3 19.3L20.9 18.5L20.6 14.8L23 12M18.7 16.9L16 17.5L14.6 19.9L12 18.8L9.4 19.9L8 17.5L5.3 16.9L5.5 14.1L3.7 12L5.5 9.9L5.3 7.1L8 6.5L9.4 4.1L12 5.2L14.6 4.1L16 6.5L18.7 7.1L18.5 9.9L20.3 12L18.5 14.1L18.7 16.9M16.6 7.6L18 9L10 17L6 13L7.4 11.6L10 14.2L16.6 7.6Z","mdi:magnify":"M9.5,3A6.5,6.5 0 0,1 16,9.5C16,11.11 15.41,12.59 14.44,13.73L14.71,14H15.5L20.5,19L19,20.5L14,15.5V14.71L13.73,14.44C12.59,15.41 11.11,16 9.5,16A6.5,6.5 0 0,1 3,9.5A6.5,6.5 0 0,1 9.5,3M9.5,5C7,5 5,7 5,9.5C5,12 7,14 9.5,14C12,14 14,12 14,9.5C14,7 12,5 9.5,5Z","mdi:home-thermometer-outline":"M19 8C20.11 8 21 8.9 21 10V16.76C21.61 17.31 22 18.11 22 19C22 20.66 20.66 22 19 22C17.34 22 16 20.66 16 19C16 18.11 16.39 17.31 17 16.76V10C17 8.9 17.9 8 19 8M19 9C18.45 9 18 9.45 18 10V11H20V10C20 9.45 19.55 9 19 9M12 5.69L7 10.19V18H14.1L14 19L14.1 20H5V12H2L12 3L16.4 6.96C15.89 7.4 15.5 7.97 15.25 8.61L12 5.69Z","mdi:calendar-clock-outline":"M6 1V3H5C3.89 3 3 3.89 3 5V19C3 20.1 3.89 21 5 21H11.1C12.36 22.24 14.09 23 16 23C19.87 23 23 19.87 23 16C23 14.09 22.24 12.36 21 11.1V5C21 3.9 20.11 3 19 3H18V1H16V3H8V1M5 5H19V7H5M5 9H19V9.67C18.09 9.24 17.07 9 16 9C12.13 9 9 12.13 9 16C9 17.07 9.24 18.09 9.67 19H5M16 11.15C18.68 11.15 20.85 13.32 20.85 16C20.85 18.68 18.68 20.85 16 20.85C13.32 20.85 11.15 18.68 11.15 16C11.15 13.32 13.32 11.15 16 11.15M15 13V16.69L18.19 18.53L18.94 17.23L16.5 15.82V13Z","mdi:radar":"M19.07,4.93L17.66,6.34C19.1,7.79 20,9.79 20,12A8,8 0 0,1 12,20A8,8 0 0,1 4,12C4,7.92 7.05,4.56 11,4.07V6.09C8.16,6.57 6,9.03 6,12A6,6 0 0,0 12,18A6,6 0 0,0 18,12C18,10.34 17.33,8.84 16.24,7.76L14.83,9.17C15.55,9.9 16,10.9 16,12A4,4 0 0,1 12,16A4,4 0 0,1 8,12C8,10.14 9.28,8.59 11,8.14V10.28C10.4,10.63 10,11.26 10,12A2,2 0 0,0 12,14A2,2 0 0,0 14,12C14,11.26 13.6,10.62 13,10.28V2H12A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12C22,9.24 20.88,6.74 19.07,4.93Z","mdi:waves":"M20,12H22V14H20C18.62,14 17.26,13.65 16,13C13.5,14.3 10.5,14.3 8,13C6.74,13.65 5.37,14 4,14H2V12H4C5.39,12 6.78,11.53 8,10.67C10.44,12.38 13.56,12.38 16,10.67C17.22,11.53 18.61,12 20,12M20,6H22V8H20C18.62,8 17.26,7.65 16,7C13.5,8.3 10.5,8.3 8,7C6.74,7.65 5.37,8 4,8H2V6H4C5.39,6 6.78,5.53 8,4.67C10.44,6.38 13.56,6.38 16,4.67C17.22,5.53 18.61,6 20,6M20,18H22V20H20C18.62,20 17.26,19.65 16,19C13.5,20.3 10.5,20.3 8,19C6.74,19.65 5.37,20 4,20H2V18H4C5.39,18 6.78,17.53 8,16.67C10.44,18.38 13.56,18.38 16,16.67C17.22,17.53 18.61,18 20,18Z","mdi:clock-outline":"M12,20A8,8 0 0,0 20,12A8,8 0 0,0 12,4A8,8 0 0,0 4,12A8,8 0 0,0 12,20M12,2A10,10 0 0,1 22,12A10,10 0 0,1 12,22C6.47,22 2,17.5 2,12A10,10 0 0,1 12,2M12.5,7V12.25L17,14.92L16.25,16.15L11,13V7H12.5Z","mdi:gamepad-variant-outline":"M6,9H8V11H10V13H8V15H6V13H4V11H6V9M18.5,9A1.5,1.5 0 0,1 20,10.5A1.5,1.5 0 0,1 18.5,12A1.5,1.5 0 0,1 17,10.5A1.5,1.5 0 0,1 18.5,9M15.5,12A1.5,1.5 0 0,1 17,13.5A1.5,1.5 0 0,1 15.5,15A1.5,1.5 0 0,1 14,13.5A1.5,1.5 0 0,1 15.5,12M17,5A7,7 0 0,1 24,12A7,7 0 0,1 17,19C15.04,19 13.27,18.2 12,16.9C10.73,18.2 8.96,19 7,19A7,7 0 0,1 0,12A7,7 0 0,1 7,5H17M7,7A5,5 0 0,0 2,12A5,5 0 0,0 7,17C8.64,17 10.09,16.21 11,15H13C13.91,16.21 15.36,17 17,17A5,5 0 0,0 22,12A5,5 0 0,0 17,7H7Z","mdi:bell-outline":"M10 21H14C14 22.1 13.1 23 12 23S10 22.1 10 21M21 19V20H3V19L5 17V11C5 7.9 7 5.2 10 4.3V4C10 2.9 10.9 2 12 2S14 2.9 14 4V4.3C17 5.2 19 7.9 19 11V17L21 19M17 11C17 8.2 14.8 6 12 6S7 8.2 7 11V18H17V11Z","mdi:chart-line":"M16,11.78L20.24,4.45L21.97,5.45L16.74,14.5L10.23,10.75L5.46,19H22V21H2V3H4V17.54L9.5,8L16,11.78Z","mdi:play-circle-outline":"M12,20C7.59,20 4,16.41 4,12C4,7.59 7.59,4 12,4C16.41,4 20,7.59 20,12C20,16.41 16.41,20 12,20M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M10,16.5L16,12L10,7.5V16.5Z"};
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function read() {
    try { var j = JSON.parse(W.localStorage.getItem(KEY)); return j && j.v === 1 && Array.isArray(j.apps) ? j : null; } catch (e) { return null; }
  }
  /* Where Home goes: the dashboard last open in this browser, on the page it
     was left on. The page is dropped after two hours. */
  function homePath() {
    try {
      var j = JSON.parse(W.localStorage.getItem("purdy-house-home"));
      if (j && /^\/[\w-]+(\/[\w-]+)?(#[\w~-]+)?$/.test(j.path)) return Date.now() - j.at < 7200000 ? j.path : j.path.split("#")[0];
    } catch (e) {}
    return "/skylight-phone";
  }
  function topWin() { try { if (W.top && W.top.document) return W.top; } catch (e) {} return W; }
  /* In an ingress frame the parent is same-origin, so HA's live hass is one
     property away: the facts stay live there too. */
  function liveHass(h) {
    if (h && h.states) return h;
    try { var ha = topWin().document.querySelector("home-assistant"); return ha && ha.hass && ha.hass.states ? ha.hass : null; } catch (e) { return null; }
  }
  function live(H, ids) {
    return [].concat(ids || []).map(function (id) { return H && H.states ? H.states[id] : null; }).filter(function (s) { return s && !/^(unknown|unavailable)$/.test(s.state); });
  }
  /* One fact per app: a thermostat's goal, a positive count with its unit, an
     attribute, a temperature, else the state. A missing reading is "". */
  function hint(a, H) {
    if (!a.hint || !H) return null;
    var st = live(H, a.hint);
    if (!st.length) return "";
    if (a.hint_attr) {
      var at = st[0].attributes || {}, ks = [].concat(a.hint_attr);
      for (var i = 0; i < ks.length; i++) { var v = at[ks[i]]; if (v !== null && v !== undefined && String(v).trim() !== "") return String(v).trim(); }
      return "";
    }
    var cl = st.filter(function (s) { return /^(climate|weather)\./.test(s.entity_id); })[0];
    if (/^weather\.|temp/.test(String([].concat(a.hint)[0]))) {
      var t0 = Number(/^weather\./.test(st[0].entity_id) ? st[0].attributes.temperature : st[0].state);
      return isFinite(t0) ? Math.round(t0) + "\u00b0" : "";
    }
    if (cl) { var t = Number(cl.attributes.temperature); return isFinite(t) && cl.attributes.temperature !== null ? Math.round(t) + "\u00b0" + (a.hint_unit || "") : ""; }
    var nums = st.map(function (s) { return Number(s.state); });
    if (nums.every(function (x) { return isFinite(x); })) { var sum = nums.reduce(function (p, x) { return p + x; }, 0); return sum > 0 ? Math.round(sum) + (a.hint_unit || "") : ""; }
    var s = String(st[0].state).trim();
    return /^(none|nothing\b.*|)$/i.test(s) ? "" : s;
  }
  function icon(name, color) {
    if (name && name.charAt(0) === "<") return name;
    var p = ICONS[name] || (/^M[\d\s.,-]/.test(name || "") ? name : "");
    if (p) return '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="' + esc(color || "currentColor") + '" d="' + p + '"></path></svg>';
    if (W.customElements && W.customElements.get("ha-icon")) return '<ha-icon icon="' + esc(name) + '"></ha-icon>';
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5" fill="' + esc(color || "currentColor") + '"></circle></svg>';
  }
  /* Panels move HA's router; an ingress frame moves its parent's. */
  function go(path) {
    var T = topWin();
    try {
      T.history.pushState(null, "", path);
      var ev = new T.Event("location-changed", { bubbles: true, composed: true });
      ev.detail = { replace: false };
      T.dispatchEvent(ev);
    } catch (e) { try { T.location.href = path; } catch (e2) { W.location.href = path; } }
  }
  function here() { try { return topWin().location.pathname; } catch (e) { return W.location.pathname; } }
  function isHere(p) { var h = here(); return h === p || h.indexOf(p + "/") === 0; }

  /* ---- the icon cards ----
     An app's icon IS its live card: the goal on a dial, tonight's dish, the
     sky outside, the newest word. The name sits under it, as on a phone. */
  var ART_OF = { "mdi:thermostat": "climate", "mdi:chef-hat": "kitchen", "mdi:car-wrench": "garage", "mdi:account-voice": "words", "mdi:bell-ring-outline": "bell", "mdi:gamepad-variant-outline": "games", "mdi:weather-partly-cloudy": "weather" };
  var GROUND = {
    climate: ["#FF9457", "#CF4318"], kitchen: ["#8290FF", "#3E49D6"], garage: ["#8C9BB2", "#46546A"], words: ["#FFC25C", "#E07F0C"],
    bell: ["#3FB9A8", "#176F64"], games: ["#B27BF4", "#6C2FC4"], notes: ["#5A677C", "#2A3343"], ha: ["#41C4FA", "#0B86C4"]
  };
  function svg(inner, cls) { return '<svg class="a ' + (cls || "") + '" viewBox="0 0 100 100" aria-hidden="true">' + inner + "</svg>"; }
  function arc(f) { /* a 270 degree dial, f 0..1 */
    var C = 2 * Math.PI * 34, L = C * 0.75;
    var d = function (v, o) { return '<circle cx="50" cy="51" r="34" fill="none" stroke="#fff" stroke-opacity="' + o + '" stroke-width="9" stroke-linecap="round" stroke-dasharray="' + (L * v).toFixed(1) + " " + C.toFixed(1) + '" transform="rotate(135 50 51)"/>'; };
    return d(1, ".3") + (f > 0 ? d(f, "1") : "");
  }
  function sky(cond, night) {
    var wet = /rain|pour|hail|lightning/.test(cond), snow = /snow/.test(cond), cloud = /cloud|fog|wind|exceptional/.test(cond) || wet || snow, part = /partly/.test(cond);
    var g = night ? ["#33508F", "#101B3A"] : wet ? ["#7D93AE", "#3F5672"] : cloud && !part ? ["#93AFCB", "#54708F"] : ["#58ACF2", "#1B6BC4"];
    var orb = night ? '<path d="M72 14a19 19 0 1 0 14 30 16 16 0 0 1-14-30z" fill="#F2F0DA"/><g fill="#fff"><circle cx="22" cy="20" r="1.5"/><circle cx="41" cy="13" r="1.1"/><circle cx="33" cy="34" r="1.1"/></g>'
      : '<circle cx="71" cy="29" r="22" fill="#FFE08A" opacity=".35"/><circle cx="71" cy="29" r="15" fill="#FFD04A"/>';
    var cl = cloud ? '<path d="M37 47a11 11 0 0 1 1-22 15 15 0 0 1 28-2 12.500 12.500 0 0 1 4 24z" fill="#fff" fill-opacity="' + (night ? ".62" : ".94") + '"/>' : "";
    var dr = wet ? '<g stroke="#DDF0FF" stroke-width="3" stroke-linecap="round"><path d="M41 53l-3 7M53 53l-3 7M65 53l-3 7"/></g>' : snow ? '<g fill="#fff"><circle cx="41" cy="56" r="2.300"/><circle cx="53" cy="60" r="2.300"/><circle cx="65" cy="56" r="2.300"/></g>' : "";
    return { g: g, art: svg((cloud && !part ? "" : orb) + cl + dr) };
  }
  var ART = {
    garage: '<path d="M10 62V49c0-3 2-5 5-5h24l9-14c1.500-2.400 3.500-3.500 6.500-3.500H70c3 0 5 1.300 6.300 4L82 45l6 2c2.700 1 4 2.600 4 5.500V62c0 2-1.300 3.300-3.300 3.300h-4.200a10.500 10.500 0 0 0-21 0H38a10.500 10.500 0 0 0-21 0h-3.700C11.300 65.300 10 64 10 62z" fill="#fff"/><path d="M50 44l7-10.500c.6-1 1.400-1.500 2.600-1.500H63v12zM67.500 32h3c1.400 0 2.300.6 2.900 1.900L78 44H67.500z" fill="#5b6a81"/><g><circle cx="27.500" cy="66" r="7.500" fill="#fff"/><circle cx="74" cy="66" r="7.500" fill="#fff"/><circle cx="27.500" cy="66" r="3" fill="#5b6a81"/><circle cx="74" cy="66" r="3" fill="#5b6a81"/></g>',
    games: '<path d="M31 33h38c12 0 18 9 20 22 1.500 10-1 17-8 17-8 0-9-10-17-10H36c-8 0-9 10-17 10-7 0-9.500-7-8-17 2-13 8-22 20-22z" fill="#fff"/><path d="M33 41v12M27 47h12" stroke="#7A3BD0" stroke-width="5" stroke-linecap="round"/><circle cx="64" cy="51" r="3.800" fill="#7A3BD0"/><circle cx="72" cy="43" r="3.800" fill="#7A3BD0"/>',
    bell: '<path d="M50 18a5 5 0 0 1 5 5v1.500C66 27 72 35.500 72 47v13l7 8.500V73H21v-4.500L28 60V47c0-11.500 6-20 17-22.500V23a5 5 0 0 1 5-5z" fill="#fff"/><path d="M42 77h16a8 8 0 0 1-16 0z" fill="#fff" opacity=".75"/>',
    kitchen: '<path d="M16 50h68c0 19-13 31-34 31S16 69 16 50z" fill="#fff"/><path d="M37 40c-5-6 5-9 0-16M50 40c-5-6 5-9 0-16M63 40c-5-6 5-9 0-16" stroke="#fff" stroke-opacity=".7" stroke-width="4" fill="none" stroke-linecap="round"/>',
    words: '<path d="M24 20h52c7 0 12 5 12 12v24c0 7-5 12-12 12H47L31 82V68h-7c-7 0-12-5-12-12V32c0-7 5-12 12-12z" fill="#fff"/>',
    notes: '<path d="M22 26h56c4 0 7 3 7 7v34c0 4-3 7-7 7H22c-4 0-7-3-7-7V33c0-4 3-7 7-7z" fill="#fff"/><path d="M28 40h30M28 50h44M28 60h22" stroke="#46546A" stroke-width="4.500" stroke-linecap="round"/>',
    ha: '<path d="M50 17l34 33v29c0 2.500-1.500 4-4 4H20c-2.500 0-4-1.500-4-4V50z" fill="#fff"/><path d="M50 82V46M50 68L35 55M50 62l14-12" stroke="#1698D6" stroke-width="5" stroke-linecap="round" fill="none"/><g fill="#fff" stroke="#1698D6" stroke-width="4.500"><circle cx="50" cy="42" r="5.500"/><circle cx="33" cy="53" r="5"/><circle cx="66" cy="48" r="5"/></g>'
  };
  function tile(a, H, fresh) {
    var art = a.art || ART_OF[a.icon] || "", f = hint(a, H);
    if (f === null) f = fresh ? a.cached || "" : "";
    var g = GROUND[art] || [a.color || "#6B7A8F", a.color || "#46546A"], inner = "", say = f;
    if (art === "climate") {
      var n = parseFloat(f), cl = live(H, a.hint).filter(function (s) { return /^climate\./.test(s.entity_id); })[0];
      if (cl && cl.state === "cool") g = ["#6AB4FF", "#1D5FD1"];
      inner = svg(arc(isFinite(n) ? Math.max(0.04, Math.min(1, (n - 58) / 24)) : 0)) + '<b class="mid">' + (isFinite(n) ? Math.round(n) + "\u00b0" : "") + "</b>";
    } else if (art === "weather") {
      var we = live(H, a.hint).filter(function (s) { return /^weather\./.test(s.entity_id); })[0], sun = live(H, "sun.sun")[0], hr = new Date().getHours();
      var k = sky(we ? we.state : "", sun ? sun.state === "below_horizon" : hr < 7 || hr > 19);
      g = k.g; inner = k.art + '<b class="low">' + esc(f) + "</b>";
    } else if (art === "kitchen") {
      var ks = live(H, a.hint)[0], dish = ks && ks.attributes && f ? String(ks.attributes.svg || "") : "";
      /* The dish is drawn by the Kitchen app in this same origin; anything
         that is not a plain drawing is refused. */
      if (!/^<svg[\s>]/.test(dish) || /<script|\son\w+\s*=|javascript:|<foreignObject/i.test(dish)) dish = "";
      inner = (dish ? '<span class="dish">' + dish + "</span>" : svg(ART.kitchen, f ? "up" : "")) + (f ? '<span class="say">' + esc(f) + "</span>" : "");
    } else if (art === "words") {
      inner = svg(ART.words) + (f ? '<b class="word" style="font-size:' + (f.length > 9 ? 13 : f.length > 6 ? 16 : 20) + 'px">' + esc(f) + "</b>" : "");
    } else if (ART[art]) {
      inner = svg(ART[art], f && art === "bell" ? "up" : "") + (f && art === "bell" ? '<span class="say one">' + esc(f) + "</span>" : "");
    } else {
      inner = '<span class="gl">' + icon(a.icon || "mdi:application-outline", "#fff") + "</span>";
    }
    var n2 = a.badge ? live(H, a.badge).map(function (s) { return Number(s.state); }).filter(isFinite).reduce(function (p, x) { return p + x; }, 0) : Number(a.count) || 0;
    /* No badge of its own: a count of things due IS the badge. */
    if (!a.badge && art === "garage" && parseInt(f, 10) > 0) n2 = parseInt(f, 10);
    return { say: String(say || "") + (n2 > 0 ? " " + n2 : ""), html: '<span class="hn-t" style="--a:' + esc(g[0]) + ";--b:" + esc(g[1]) + '">' + inner + (n2 > 0 ? '<i class="hn-n">' + (n2 > 99 ? "99+" : n2) + "</i>" : "") + '</span><span class="hn-nm">' + esc(a.name) + "</span>" };
  }
  var TILES = ".hn-g{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px 12px}"
    + ".hn-c{all:unset;box-sizing:border-box;display:block;min-width:0;cursor:pointer;text-align:center;-webkit-tap-highlight-color:transparent}"
    + ".hn-c:focus-visible .hn-t{outline:3px solid #fff;outline-offset:2px}.hn-c:active .hn-t{transform:scale(.95)}"
    + ".hn-t{position:relative;display:block;aspect-ratio:1;border-radius:26px;background:linear-gradient(165deg,var(--a),var(--b));color:#fff;overflow:visible;transition:transform .16s;box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 8px 18px -10px rgba(0,0,0,.55)}"
    + ".hn-t .a{position:absolute;inset:0;width:100%;height:100%;display:block}.hn-t .a.up{inset:-2% 13% 28%;width:74%;height:74%}"
    + ".hn-t b{position:absolute;font-weight:700;letter-spacing:-.03em;font-variant-numeric:tabular-nums;line-height:1}"
    + ".hn-t .mid{inset:0;display:flex;align-items:center;justify-content:center;font-size:30px;padding:2px 0 0 6px}.hn-t .low{left:12px;bottom:11px;font-size:34px;text-shadow:0 1px 6px rgba(0,20,60,.35)}"
    + ".hn-t .word{left:12%;right:12%;top:20%;height:48%;display:flex;align-items:center;justify-content:center;color:#8A4A00;letter-spacing:-.02em}"
    + ".hn-t .say{position:absolute;left:8px;right:8px;bottom:9px;font-size:12px;line-height:1.15;font-weight:650;text-wrap:balance;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.hn-t .say.one{-webkit-line-clamp:1}"
    + ".hn-t .dish{position:absolute;left:0;right:0;top:-6%;height:80%;display:flex;align-items:center;justify-content:center}.hn-t .dish svg{width:100%;height:100%;display:block}"
    + ".hn-t .gl{position:absolute;inset:26%;display:block;--mdc-icon-size:100%}.hn-t .gl svg,.hn-t .gl ha-icon{width:100%;height:100%;display:block}"
    + ".hn-n{position:absolute;right:-5px;top:-6px;min-width:24px;height:24px;box-sizing:border-box;padding:0 6px;border-radius:12px;background:#FFB547;color:#2a1a00;font-style:normal;font-size:13px;font-weight:750;line-height:24px;text-align:center;box-shadow:0 0 0 3px var(--hn-ground,#161c28)}"
    + ".hn-nm{display:block;margin-top:7px;font-size:13px;font-weight:600;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"
    + ".hn-c[aria-current] .hn-t{outline:3px solid var(--ink,#fff);outline-offset:3px}";

  /* Every icon card: the apps, the notification log, Home Assistant. */
  function cards(nav, H, tab) {
    var fresh = Date.now() - (Number(nav.at) || 0) < FRESH_MS, ti = tab === undefined ? "" : ' tabindex="' + tab + '"';
    var out = nav.apps.map(function (a) {
      var t = tile(a, H, fresh);
      return '<a class="hn-c" href="' + esc(a.path) + '"' + ti + (isHere(a.path) ? ' aria-current="page"' : "") + ' aria-label="' + esc(a.name + (t.say ? ", " + t.say : "")) + '">' + t.html + "</a>";
    });
    if (nav.notes) {
      var n = tile({ name: "Notifications", art: "notes", badge: nav.notes.entity || null, count: nav.notes.count }, H, fresh);
      out.push('<a class="hn-c" href="' + esc(nav.home + "#notifications") + '"' + ti + ' aria-label="Notifications' + esc(n.say) + '">' + n.html + "</a>");
    }
    out.push('<button class="hn-c" type="button" data-ha' + ti + ">" + tile({ name: "Home Assistant", art: "ha" }, H, fresh).html + "</button>");
    return out.join("");
  }

  /* ---- bar and rail ---- */
  var CSS = ":host{all:initial;font-family:Inter,-apple-system,'SF Pro Text',system-ui,sans-serif;-webkit-font-smoothing:antialiased;position:fixed;z-index:60;box-sizing:border-box;color:var(--ink)}"
    + "*{box-sizing:border-box}button,a{-webkit-tap-highlight-color:transparent}"
    + ".b{all:unset;box-sizing:border-box;position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-width:0;height:56px;border-radius:22px;font-size:11px;font-weight:600;color:var(--dim);cursor:pointer;text-align:center;line-height:1.15}"
    + ".b svg,.b ha-icon{width:24px;height:24px;--mdc-icon-size:24px;flex:none;display:block}.b span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}"
    + ".b:focus-visible{outline:2px solid var(--acc);outline-offset:-2px}"
    + "svg.ln{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}"
    + ".b[aria-current]{color:var(--acc);background:var(--cur)}"
    + ".b.go{color:var(--gon,var(--on));background:var(--go,var(--acc))}"
    /* An app with one page and one thing to do: the action takes the middle of the bar. */
    + ":host(.phone) .big{grid-auto-columns:auto;grid-template-columns:68px minmax(0,1fr) 68px;gap:4px}:host(.phone) .big .go{flex-direction:row;gap:10px;font-size:15.5px;font-weight:700;border-radius:24px}.b em{font-style:normal}:host(.phone) .big .go b,.b em{display:none}.b b{font-weight:inherit}:host(.phone) .big .go em{display:inline}"
    + ".b i{position:absolute;top:3px;left:calc(50% + 6px);min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:#FFB547;color:#2a1a00;font-style:normal;font-size:11px;font-weight:750;line-height:18px}"
    + ".bar{position:relative;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);height:64px;padding:4px 6px;border-radius:28px;background:var(--bg);box-shadow:0 14px 34px -12px rgba(0,0,0,.45),0 0 0 1px var(--line)}"
    + ":host(.phone){left:12px;right:12px;bottom:calc(10px + var(--sa-bottom,env(safe-area-inset-bottom,0px)))}"
    + ":host(.wide){top:0;bottom:0;width:88px;padding:12px}:host(.desk){width:120px;padding:16px}"
    + ".rail{display:flex;flex-direction:column;justify-content:safe center;height:100%;padding:10px 6px;border-radius:28px;background:var(--bg);box-shadow:0 0 0 1px var(--line);overflow:hidden auto;scrollbar-width:none}.rail::-webkit-scrollbar{display:none}"
    + ".rail .b{flex:0 1 66px;min-height:40px;height:auto}.rail hr{all:unset;display:block;height:1px;flex:none;margin:8px 14px;background:var(--line)}"
    + ":host(.wide) .b{font-size:10.5px;border-radius:18px}.rail .b span{white-space:normal;text-wrap:balance}:host(.desk) .b{font-size:12px;border-radius:20px}"
    + ".scrim{position:fixed;inset:0;background:rgba(8,12,20,.55);opacity:0;pointer-events:none;transition:opacity .18s}"
    + ".tray{position:absolute;left:0;right:0;bottom:76px;padding:20px 18px 18px;border-radius:32px;background:var(--bg);--hn-ground:var(--bg);box-shadow:0 24px 60px rgba(0,0,0,.45);transform:translateY(14px) scale(.98);transform-origin:90% 100%;opacity:0;visibility:hidden;transition:transform .2s cubic-bezier(.2,.8,.3,1),opacity .16s,visibility 0s .2s;max-height:calc(100dvh - 120px);overflow:hidden auto}"
    + ":host(.open) .scrim{opacity:1;pointer-events:auto}:host(.open) .tray{transform:none;opacity:1;visibility:visible;transition-delay:0s}"
    + ":host(.wide) .tray{left:100%;right:auto;bottom:auto;top:50%;width:420px;transform:translate(-14px,-50%);margin-left:4px}:host(.wide.open) .tray{transform:translate(0,-50%)}"
    + ":host(.solo) .bar{display:none}:host(.solo) .tray{bottom:0}"
    + "@media (prefers-reduced-motion:reduce){.tray,.scrim,.hn-t{transition:none}}@media print{:host{display:none!important}}"
    + TILES;
  var HOMEI = ICONS["mdi:home-variant-outline"];
  var APPSI = "M4 4h4v4H4V4zm6 0h4v4h-4V4zm6 0h4v4h-4V4zM4 10h4v4H4v-4zm6 0h4v4h-4v-4zm6 0h4v4h-4v-4zM4 16h4v4H4v-4zm6 0h4v4h-4v-4zm6 0h4v4h-4v-4z";
  var XI = "M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z";
  function pal(o) {
    var acc = o.accent || "#6b4fe0", dark = !!o.dark;
    /* goInk: the action button keeps the app's own colour, with this on top of it. */
    var go = o.goInk ? ";--go:" + acc + ";--gon:" + o.goInk : "";
    return dark
      ? "--bg:" + (o.surface || "#161c28") + ";--ink:#edf1f7;--dim:#a3aec0;--line:rgba(255,255,255,.07);--cur:color-mix(in srgb," + acc + " 24%,transparent);--acc:color-mix(in srgb," + acc + " 62%,#fff);--on:#10131a" + go
      : "--bg:" + (o.surface || "#fff") + ";--ink:#1d2430;--dim:#5b6577;--line:rgba(20,30,50,.08);--cur:color-mix(in srgb," + acc + " 13%,transparent);--acc:color-mix(in srgb," + acc + " 72%,#000);--on:#fff" + go;
  }
  function bar(o) {
    o = o || {};
    var doc = W.document, host = doc.createElement("purdy-house-bar"), root = host.attachShadow({ mode: "open" });
    var opened = false, sig = "", mode = "", hadFocus = null;
    if (o.solo) host.classList.add("solo");
    if (o.z) host.style.zIndex = o.z;
    (o.root || doc.body).appendChild(host);
    function isDark() { var H = liveHass(o.hass); return o.dark != null ? !!o.dark : !!(H && H.themes && H.themes.darkMode); }
    function btn(k, label, ic, cls, badge, cur, long) {
      return '<button class="b ' + (cls || "") + '" type="button" data-k="' + esc(k) + '"' + (cur ? ' aria-current="page"' : "") + ">" + icon(ic) + "<span>" + (long ? "<b>" + esc(label) + "</b><em>" + esc(long) + "</em>" : esc(label)) + "</span>" + (badge ? "<i>" + esc(badge) + "</i>" : "") + "</button>";
    }
    function draw() {
      var nav = read(), tabs = (o.tabs || []).filter(Boolean), w = mode !== "phone";
      var own = tabs.map(function (t) { return btn("t:" + t.key, t.label, t.icon, t.go ? "go" : "", t.badge, t.key === o.current && !t.go, t.long); }).join("");
      var html = "<style>" + CSS + ":host{" + pal({ accent: o.accent, dark: isDark(), surface: o.surface, goInk: o.goInk }) + "}</style>";
      if (w) {
        html += '<nav class="rail" aria-label="House">' + btn("home", "Home", HOMEI) + (own ? "<hr>" + own : "") + (nav ? "<hr>" + nav.apps.filter(function (a) { return !isHere(a.path); }).map(function (a) { return btn("a:" + a.path, a.name, a.icon || "mdi:application-outline"); }).join("") : "") + "<hr>" + btn("ha", "HA", "mdi:home-assistant") + "</nav>";
      } else {
        html += '<div class="scrim"></div>' + (nav ? '<div class="tray" role="dialog" aria-label="Apps"' + (opened ? "" : " inert") + '><div class="hn-g">' + (opened ? cards(nav, liveHass(o.hass)) : "") + "</div></div>" : "")
          + '<nav class="bar' + (tabs.length === 1 && tabs[0].go ? " big" : "") + '" aria-label="House">' + btn("home", "Home", HOMEI) + own + '<button class="b" type="button" data-k="apps" aria-haspopup="dialog" aria-expanded="' + opened + '">' + icon(opened ? XI : APPSI) + "<span>Apps</span></button></nav>";
      }
      if (html === sig) return;
      sig = html;
      root.innerHTML = html;
    }
    function measure() {
      var ww = W.innerWidth, m = o.solo || (ww < WIDE && !o.wide) ? "phone" : ww < DESK ? "wide" : "wide desk";
      if (m !== mode) { if (mode) host.classList.remove.apply(host.classList, mode.split(" ")); host.classList.add.apply(host.classList, m.split(" ")); mode = m; if (m !== "phone") opened = false; host.classList.toggle("open", opened); draw(); }
      /* HA's own sidebar, when it is docked, pushes a panel right; the rail
         starts where the panel does. */
      var off = 0;
      if (m !== "phone") { var p = (o.root && o.root.host) || (o.root && o.root.parentElement) || host.parentElement; off = p && p.getBoundingClientRect ? Math.max(0, Math.round(p.getBoundingClientRect().left)) : 0; if (off > 400) off = 0; }
      host.style.left = m === "phone" ? "" : off + "px";
      if (o.solo) return;
      var st = doc.documentElement.style;
      st.setProperty("--house-l", m === "phone" ? "0px" : m === "wide" ? "88px" : "120px");
      st.setProperty("--house-b", m === "phone" ? "calc(84px + var(--sa-bottom,env(safe-area-inset-bottom,0px)))" : "0px");
    }
    function setOpen(v) {
      if (v === opened) return;
      opened = v; host.style.zIndex = v ? 90 : o.z || ""; draw(); host.getBoundingClientRect(); host.classList.toggle("open", v);
      if (v) { hadFocus = doc.activeElement; W.addEventListener("keydown", onKey, true); }
      else { W.removeEventListener("keydown", onKey, true); if (o.solo) setTimeout(remove, 220); else { var b = root.querySelector('[data-k="apps"]'); if (b && hadFocus) b.focus({ preventScroll: true }); } }
    }
    function onKey(e) { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setOpen(false); } }
    function ha() { setOpen(false); if (o.onHA) o.onHA(); }
    root.addEventListener("click", function (e) {
      var el = e.target.closest ? e.target.closest("[data-k],a,[data-ha],.scrim") : null;
      if (!el) return;
      if (el.classList.contains("scrim")) return setOpen(false);
      if (el.hasAttribute("data-ha")) return ha();
      if (el.tagName === "A") {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
        e.preventDefault(); setOpen(false);
        if (!el.hasAttribute("aria-current")) go(el.getAttribute("href"));
        return;
      }
      var k = el.getAttribute("data-k");
      if (k === "home") return go(homePath());
      if (k === "ha") return ha();
      if (k === "apps") { if (!read()) return ha(); return setOpen(!opened); }
      setOpen(false);
      if (k.slice(0, 2) === "a:") return go(k.slice(2));
      if (o.onTab) o.onTab(k.slice(2));
    });
    W.addEventListener("resize", measure);
    var ro = W.ResizeObserver && host.parentElement ? new W.ResizeObserver(measure) : null;
    if (ro) ro.observe(host.parentElement);
    measure();
    function remove() {
      W.removeEventListener("resize", measure); W.removeEventListener("keydown", onKey, true); if (ro) ro.disconnect();
      if (host.parentNode) host.parentNode.removeChild(host);
    }
    return {
      el: host,
      update: function (n) { for (var k in n) o[k] = n[k]; draw(); measure(); if (!host.isConnected && o.root) o.root.appendChild(host); },
      open: function () { setOpen(true); }, close: function () { setOpen(false); }, remove: remove
    };
  }
  /* The app drawer with no bar under it. */
  function tray(o) {
    if (!read()) return false;
    var b = bar(Object.assign({}, o || {}, { solo: true, root: null }));
    b.open();
    return true;
  }
  W.PurdyHouse = { v: 3, bar: bar, tray: tray, tile: tile, cards: cards, css: TILES, home: homePath, go: go, available: function () { return !!read(); } };
  /* The name the apps knew before v3. */
  W.PurdyHouseDrawer = { v: 3, home: homePath, open: tray, close: function () {}, available: W.PurdyHouse.available };
})();
/* house-nav v3 END */
