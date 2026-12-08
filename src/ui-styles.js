/* ============================================================
 * 样式：尽量沿用酒馆主题变量，深浅色自动适配
 * ============================================================ */

const STYLE_TEXT = `
.stam-panel{display:flex;flex-direction:column;gap:10px;font-size:calc(var(--mainFontSize, 15px) * .95);color:var(--SmartThemeBodyColor,#ddd);}
.stam-panel *{box-sizing:border-box;}
.stam-hidden{display:none !important;}
.stam-native-locked{display:none !important;}

.stam-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}
.stam-head h3{margin:0;font-size:1.05em;font-weight:600;}
.stam-spacer{flex:1;}
.stam-muted{opacity:.65;font-size:.86em;line-height:1.5;}
.stam-tiny{font-size:.78em;opacity:.7;}

.stam-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:5px 10px;border-radius:8px;
  border:1px solid var(--SmartThemeBorderColor,rgba(255,255,255,.18));background:var(--SmartThemeBlurTintColor,rgba(255,255,255,.06));
  color:inherit;cursor:pointer;font-size:.9em;line-height:1.4;transition:background .15s,border-color .15s,transform .05s;white-space:nowrap;}
.stam-btn:hover{background:var(--SmartThemeQuoteColor,rgba(255,255,255,.12));}
.stam-btn:active{transform:scale(.97);}
.stam-btn[disabled]{opacity:.45;cursor:not-allowed;}
.stam-btn.stam-primary{border-color:var(--SmartThemeUnderlineColor,#6aa9ff);background:color-mix(in srgb,var(--SmartThemeUnderlineColor,#6aa9ff) 22%,transparent);}
.stam-btn.stam-danger{border-color:#d26060;color:#ffb3b3;}
.stam-btn.stam-ghost{background:transparent;border-color:transparent;padding:4px 6px;}
.stam-btn.stam-sm{padding:3px 7px;font-size:.82em;border-radius:6px;}

.stam-card{border:1px solid var(--SmartThemeBorderColor,rgba(255,255,255,.14));border-radius:10px;
  background:var(--SmartThemeBlurTintColor,rgba(0,0,0,.16));padding:10px;display:flex;flex-direction:column;gap:8px;}
.stam-card.stam-active{border-color:var(--SmartThemeUnderlineColor,#6aa9ff);box-shadow:0 0 0 1px color-mix(in srgb,var(--SmartThemeUnderlineColor,#6aa9ff) 45%,transparent) inset;}

.stam-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}
.stam-row.stam-tight{gap:4px;}
.stam-col{display:flex;flex-direction:column;gap:4px;}

.stam-dot{width:8px;height:8px;border-radius:50%;flex:0 0 auto;background:#888;}
.stam-dot.stam-ok{background:#4ec97a;box-shadow:0 0 6px rgba(78,201,122,.7);}
.stam-dot.stam-warn{background:#e8b13d;}
.stam-dot.stam-bad{background:#e05a5a;}
.stam-dot.stam-idle{background:#888;}

.stam-chip{display:inline-flex;align-items:center;gap:4px;padding:1px 7px;border-radius:999px;font-size:.76em;
  border:1px solid var(--SmartThemeBorderColor,rgba(255,255,255,.16));background:rgba(127,127,127,.12);}
.stam-chip.stam-accent{border-color:var(--SmartThemeUnderlineColor,#6aa9ff);color:var(--SmartThemeUnderlineColor,#8db6ff);}

.stam-input,.stam-select,.stam-textarea{width:100%;padding:6px 8px;border-radius:7px;font-size:.9em;color:inherit;
  border:1px solid var(--SmartThemeBorderColor,rgba(255,255,255,.18));background:var(--black30a,rgba(0,0,0,.25));outline:none;}
.stam-input:focus,.stam-select:focus,.stam-textarea:focus{border-color:var(--SmartThemeUnderlineColor,#6aa9ff);}
.stam-textarea{min-height:68px;resize:vertical;font-family:ui-monospace,Consolas,monospace;}
.stam-field{display:flex;flex-direction:column;gap:3px;}
.stam-field > label{font-size:.82em;opacity:.8;}
.stam-grid2{display:grid;grid-template-columns:1fr 1fr;gap:8px;}
@media (max-width:560px){.stam-grid2{grid-template-columns:1fr;}}

.stam-tabs{display:flex;gap:4px;border-bottom:1px solid var(--SmartThemeBorderColor,rgba(255,255,255,.14));flex-wrap:wrap;}
.stam-tab{padding:5px 9px;cursor:pointer;border-radius:8px 8px 0 0;font-size:.88em;opacity:.7;}
.stam-tab.stam-on{opacity:1;background:var(--SmartThemeBlurTintColor,rgba(255,255,255,.08));border-bottom:2px solid var(--SmartThemeUnderlineColor,#6aa9ff);}

.stam-ch{display:grid;grid-template-columns:auto 1fr auto;gap:8px;align-items:center;padding:7px 9px;border-radius:9px;
  border:1px solid var(--SmartThemeBorderColor,rgba(255,255,255,.12));cursor:pointer;}
.stam-ch:hover{background:rgba(127,127,127,.1);}
.stam-ch.stam-active{background:color-mix(in srgb,var(--SmartThemeUnderlineColor,#6aa9ff) 14%,transparent);border-color:var(--SmartThemeUnderlineColor,#6aa9ff);}
.stam-ch-name{font-weight:600;font-size:.95em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.stam-ch-meta{font-size:.76em;opacity:.65;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}

.stam-key{display:grid;grid-template-columns:auto 1fr auto;gap:6px;align-items:center;padding:5px 7px;border-radius:7px;background:rgba(127,127,127,.08);}
.stam-key.stam-dead{opacity:.55;}

.stam-switch{position:relative;width:34px;height:18px;border-radius:999px;background:rgba(127,127,127,.35);cursor:pointer;flex:0 0 auto;transition:background .15s;}
.stam-switch::after{content:'';position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:#fff;transition:transform .15s;}
.stam-switch.stam-on{background:var(--SmartThemeUnderlineColor,#5f9bff);}
.stam-switch.stam-on::after{transform:translateX(16px);}

.stam-bars{display:flex;align-items:flex-end;gap:4px;height:64px;padding:4px 0;}
.stam-bar{flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:2px;min-width:0;}
.stam-bar i{display:block;width:100%;border-radius:3px 3px 0 0;background:var(--SmartThemeUnderlineColor,#5f9bff);opacity:.75;min-height:2px;}
.stam-bar span{font-size:.62em;opacity:.6;white-space:nowrap;transform:scale(.9);}

.stam-kv{display:grid;grid-template-columns:auto 1fr;gap:3px 10px;font-size:.85em;}
.stam-kv b{font-weight:500;opacity:.7;}

.stam-modal-mask{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:30000;display:flex;align-items:center;justify-content:center;padding:12px;}
.stam-modal{width:min(620px,100%);max-height:88vh;overflow:auto;border-radius:14px;padding:14px;
  background:var(--SmartThemeBlurTintColor,#1e1e22);border:1px solid var(--SmartThemeBorderColor,rgba(255,255,255,.18));
  box-shadow:0 18px 50px rgba(0,0,0,.5);display:flex;flex-direction:column;gap:10px;color:var(--SmartThemeBodyColor,#ddd);}
.stam-modal-head{display:flex;align-items:center;gap:8px;}
.stam-modal-head h4{margin:0;font-size:1em;}
.stam-modal-foot{display:flex;justify-content:flex-end;gap:8px;padding-top:4px;}

.stam-toast-host{position:fixed;right:14px;bottom:14px;z-index:31000;display:flex;flex-direction:column;gap:6px;pointer-events:none;}
.stam-toast{max-width:320px;padding:7px 11px;border-radius:9px;font-size:.85em;background:rgba(20,20,24,.94);color:#eee;
  border:1px solid rgba(255,255,255,.16);box-shadow:0 6px 20px rgba(0,0,0,.4);animation:stam-in .18s ease-out;}
.stam-toast-error{border-color:#a54b4b;}
.stam-toast-warning{border-color:#a5843b;}
.stam-toast-success{border-color:#3f7a56;}
@keyframes stam-in{from{opacity:0;transform:translateY(6px);}to{opacity:1;transform:none;}}

.stam-log{max-height:150px;overflow:auto;font-size:.78em;font-family:ui-monospace,Consolas,monospace;
  background:rgba(0,0,0,.2);border-radius:7px;padding:6px;}
.stam-log div{padding:1px 0;opacity:.85;}
.stam-log div.stam-warn{color:#e8b13d;}
.stam-log div.stam-error{color:#e07a7a;}
`;

function injectStyles() {
    const doc = hostDoc();
    let node = doc.getElementById(APP.STYLE_ID);
    if (!node) {
        node = doc.createElement('style');
        node.id = APP.STYLE_ID;
        doc.head.appendChild(node);
    }
    if (node.textContent !== STYLE_TEXT) node.textContent = STYLE_TEXT;
}
