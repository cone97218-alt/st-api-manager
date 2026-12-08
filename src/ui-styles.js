/* ============================================================
 * 样式：紧凑、图标优先、跟随酒馆主题
 * ============================================================ */

const STYLE_TEXT = `
.stam-native-hidden{display:none !important}
.stam-panel{display:flex;flex-direction:column;gap:8px;color:inherit;font-size:.95em;line-height:1.45}
.stam-panel *{box-sizing:border-box}

.stam-hd{display:flex;align-items:center;gap:8px;min-width:0}
.stam-hd-main{flex:1;min-width:0}
.stam-hd-title{font-weight:600;font-size:1em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stam-hd-sub{font-size:.75em;opacity:.55;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stam-hd-actions{display:flex;gap:4px;flex:0 0 auto}

.stam-icon{width:30px;height:30px;display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;
  border:1px solid var(--SmartThemeBorderColor,rgba(255,255,255,.18));border-radius:8px;background:transparent;
  color:inherit;cursor:pointer;padding:0;transition:background .12s,border-color .12s,opacity .12s}
.stam-icon:hover{background:rgba(127,127,127,.16)}
.stam-icon:active{transform:scale(.96)}
.stam-icon[disabled]{opacity:.4;cursor:default}
.stam-icon.stam-accent{border-color:var(--SmartThemeUnderlineColor,#5f9bff);color:var(--SmartThemeUnderlineColor,#8db6ff)}

.stam-dot{width:8px;height:8px;border-radius:50%;flex:0 0 auto;background:#8a8a8a}
.stam-dot.ok{background:#4ec97a}
.stam-dot.warn{background:#e8b13d}
.stam-dot.bad{background:#e05a5a}

.stam-tabs{display:flex;gap:2px;border-bottom:1px solid var(--SmartThemeBorderColor,rgba(255,255,255,.14))}
.stam-tab{flex:1;padding:6px 4px;font-size:.86em;text-align:center;color:inherit;background:none;border:0;
  border-bottom:2px solid transparent;opacity:.6;cursor:pointer}
.stam-tab.on{opacity:1;border-bottom-color:var(--SmartThemeUnderlineColor,#5f9bff)}

.stam-body{display:flex;flex-direction:column;gap:6px;min-height:40px}

.stam-item{display:flex;align-items:center;gap:8px;padding:7px 8px;cursor:pointer;
  border:1px solid var(--SmartThemeBorderColor,rgba(255,255,255,.13));border-radius:9px}
.stam-item:hover{background:rgba(127,127,127,.1)}
.stam-item.on{border-color:var(--SmartThemeUnderlineColor,#5f9bff);background:color-mix(in srgb,var(--SmartThemeUnderlineColor,#5f9bff) 12%,transparent)}
.stam-item-main{flex:1;min-width:0}
.stam-item-title{font-size:.92em;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stam-item-sub{font-size:.74em;opacity:.55;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stam-item-actions{display:flex;gap:4px;flex:0 0 auto}

.stam-empty{opacity:.55;font-size:.85em;text-align:center;padding:16px 0}

.stam-stats{display:flex;gap:6px}
.stam-stat{flex:1;text-align:center;padding:8px 2px;border-radius:9px;background:rgba(127,127,127,.1);min-width:0}
.stam-stat b{display:block;font-size:.98em;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stam-stat span{font-size:.72em;opacity:.6}

.stam-bars{display:flex;align-items:flex-end;gap:3px;height:56px;padding:0 1px}
.stam-bar{flex:1;display:flex;flex-direction:column;justify-content:flex-end;gap:3px;min-width:0}
.stam-bar i{display:block;width:100%;border-radius:3px 3px 0 0;background:var(--SmartThemeUnderlineColor,#5f9bff);opacity:.7;min-height:2px}
.stam-bar span{font-size:.62em;opacity:.5;text-align:center;white-space:nowrap}

.stam-list{display:flex;flex-direction:column;gap:3px;font-size:.78em;max-height:150px;overflow:auto}
.stam-list-row{display:flex;gap:8px;align-items:baseline;opacity:.8}
.stam-list-row b{font-weight:500;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stam-list-row span{opacity:.65;flex:0 0 auto}

.stam-row{display:flex;align-items:center;gap:8px;justify-content:space-between;min-height:34px}
.stam-row > span{font-size:.9em}
.stam-actions{display:flex;gap:6px;flex-wrap:wrap}

.stam-switch{position:relative;width:36px;height:20px;border-radius:999px;background:rgba(127,127,127,.35);cursor:pointer;flex:0 0 auto;transition:background .15s}
.stam-switch::after{content:'';position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;transition:transform .15s}
.stam-switch.on{background:var(--SmartThemeUnderlineColor,#5f9bff)}
.stam-switch.on::after{transform:translateX(16px)}

.stam-sep{height:1px;background:var(--SmartThemeBorderColor,rgba(255,255,255,.12));margin:2px 0}

.stam-mask{position:fixed;inset:0;z-index:30000;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:10px}
.stam-modal{width:min(520px,100%);max-height:88vh;overflow:auto;display:flex;flex-direction:column;gap:10px;padding:14px;
  border-radius:14px;background:var(--SmartThemeBlurTintColor,#202024);
  border:1px solid var(--SmartThemeBorderColor,rgba(255,255,255,.18));color:var(--SmartThemeBodyColor,#ddd)}
.stam-modal-hd{display:flex;align-items:center;gap:8px}
.stam-modal-hd b{flex:1;font-size:1em;font-weight:600}
.stam-field{display:flex;flex-direction:column;gap:4px}
.stam-field label{font-size:.76em;opacity:.65}

.stam-input,.stam-select,.stam-textarea{width:100%;padding:7px 9px;font-size:.9em;color:inherit;
  border:1px solid var(--SmartThemeBorderColor,rgba(255,255,255,.18));border-radius:8px;
  background:rgba(0,0,0,.22);outline:none}
.stam-input:focus,.stam-select:focus,.stam-textarea:focus{border-color:var(--SmartThemeUnderlineColor,#5f9bff)}
.stam-textarea{min-height:64px;resize:vertical;font-family:ui-monospace,Consolas,monospace;font-size:.82em}
.stam-grid2{display:grid;grid-template-columns:1fr 1fr;gap:8px}

.stam-seg{display:flex;border:1px solid var(--SmartThemeBorderColor,rgba(255,255,255,.18));border-radius:8px;overflow:hidden}
.stam-seg button{flex:1;padding:6px 4px;font-size:.82em;color:inherit;background:none;border:0;cursor:pointer;opacity:.65}
.stam-seg button.on{opacity:1;background:color-mix(in srgb,var(--SmartThemeUnderlineColor,#5f9bff) 22%,transparent)}

.stam-key{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:8px;background:rgba(127,127,127,.1)}
.stam-key-main{flex:1;min-width:0}
.stam-key-title{font-size:.86em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stam-key-sub{font-size:.72em;opacity:.5;font-family:ui-monospace,Consolas,monospace;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stam-key.off{opacity:.45}

.stam-toast-host{position:fixed;right:12px;bottom:12px;z-index:31000;display:flex;flex-direction:column;gap:6px;pointer-events:none}
.stam-toast{max-width:280px;padding:7px 11px;border-radius:9px;font-size:.85em;color:#eee;
  background:rgba(24,24,28,.95);border:1px solid rgba(255,255,255,.16);box-shadow:0 6px 20px rgba(0,0,0,.4)}
.stam-toast.error{border-color:#a54b4b}
.stam-toast.success{border-color:#3f7a56}

@media (max-width:520px){
  .stam-panel{font-size:1em}
  .stam-hd-sub{display:none}
  .stam-icon{width:34px;height:34px}
  .stam-tab{padding:8px 4px}
  .stam-modal{width:100%;max-height:92vh;padding:12px}
  .stam-toast{max-width:70vw}
}
`;

function injectStyles() {
    const doc = hostDoc();
    let node = doc.getElementById(APP.STYLE_ID);
    if (!node) {
        node = doc.createElement('style');
        node.id = APP.STYLE_ID;
        doc.head.appendChild(node);
    }
    node.textContent = STYLE_TEXT;
}
