/* Styles for DE Coach. Injected into a shadow root so Jupyter's CSS and ours never collide. */
globalThis.DECOACH_CSS = `
:host { all: initial; }
* { box-sizing: border-box; }
.root {
  --ink: #1d2433; --muted: #5b6475; --line: #e3e6ec; --bg: #ffffff; --soft: #f5f7fa;
  --accent: #2f6fed; --accent-ink: #ffffff; --sf: #29b5e8; --dbx: #ff3621; --ok: #1f9d55;
  font: 13px/1.45 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  color: var(--ink);
}
.root.dark { --ink: #e7eaf0; --muted: #a3abba; --line: #343b48; --bg: #1e222a; --soft: #262b35; }
code { font: 12px/1.3 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; background: var(--soft);
  border: 1px solid var(--line); border-radius: 4px; padding: 0 4px; white-space: pre-wrap; }
p { margin: 0 0 8px; } p:last-child { margin-bottom: 0; }
button { font: inherit; cursor: pointer; }

/* launcher */
.launcher { position: fixed; right: 18px; bottom: 34px; z-index: 2147483000; display: flex; align-items: center; gap: 6px;
  background: var(--accent); color: var(--accent-ink); border: 0; border-radius: 999px; padding: 8px 14px 8px 10px;
  box-shadow: 0 4px 14px rgba(20,40,90,.28); font-weight: 600; }
.launcher:hover { filter: brightness(1.08); }
.launcher .dot { width: 20px; height: 20px; border-radius: 50%; background: rgba(255,255,255,.22); display: grid; place-items: center; font-size: 12px; }

/* panel */
.panel { position: fixed; right: 18px; bottom: 80px; width: 420px; max-width: calc(100vw - 36px); height: min(640px, calc(100vh - 110px));
  z-index: 2147483001; background: var(--bg); border: 1px solid var(--line); border-radius: 12px; display: none; flex-direction: column;
  box-shadow: 0 18px 50px rgba(15,25,50,.25); overflow: hidden; }
.panel.open { display: flex; }
.panel.wide { width: 720px; }
.panel header { padding: 12px 14px 0; border-bottom: 1px solid var(--line); }
.panel h2 { font-size: 15px; margin: 0; display: flex; align-items: center; gap: 8px; }
.panel .sub { color: var(--muted); font-size: 12px; margin: 2px 0 8px; }
.close { margin-left: auto; background: none; border: 0; font-size: 18px; color: var(--muted); line-height: 1; padding: 2px 6px; }
.controls { display: flex; gap: 10px; align-items: center; margin-bottom: 10px; flex-wrap: wrap; }
.controls label { display: flex; align-items: center; gap: 5px; color: var(--muted); font-size: 12px; }
.seg { display: inline-flex; border: 1px solid var(--line); border-radius: 7px; overflow: hidden; }
.seg button { background: var(--bg); border: 0; padding: 3px 9px; font-size: 12px; color: var(--muted); }
.seg button.on { background: var(--accent); color: var(--accent-ink); }
.tabs { display: flex; gap: 2px; }
.tabs button { background: none; border: 0; border-bottom: 2px solid transparent; padding: 7px 10px; color: var(--muted); font-weight: 600; }
.tabs button.on { color: var(--accent); border-bottom-color: var(--accent); }
.body { flex: 1; overflow: auto; padding: 12px 14px 16px; }
.search { width: 100%; padding: 7px 10px; border: 1px solid var(--line); border-radius: 7px; background: var(--bg); color: var(--ink); margin-bottom: 10px; font: inherit; }

.card { border: 1px solid var(--line); border-radius: 10px; padding: 10px 12px; margin-bottom: 10px; background: var(--bg); }
.card h3 { margin: 0 0 4px; font-size: 13.5px; display: flex; align-items: center; gap: 6px; }
.card .meta { color: var(--muted); font-size: 12px; margin-bottom: 8px; }
.btn { background: var(--accent); color: var(--accent-ink); border: 0; border-radius: 7px; padding: 5px 11px; font-weight: 600; font-size: 12px; }
.btn.ghost { background: var(--soft); color: var(--ink); border: 1px solid var(--line); }
.done { color: var(--ok); font-size: 12px; font-weight: 600; margin-left: auto; }

.cmp { display: grid; gap: 6px; }
.cmp .row { display: grid; grid-template-columns: 84px 1fr; gap: 8px; align-items: start; }
.tag { font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .03em; border-radius: 5px; padding: 2px 6px; text-align: center; }
.tag.jp { background: #fff0e0; color: #b45309; } .tag.sf { background: #e3f6fd; color: #0b7aa3; } .tag.dbx { background: #ffe9e6; color: #c22412; }
.root.dark .tag.jp { background: #4a3218; color: #fbbf77; } .root.dark .tag.sf { background: #123b4a; color: #7fd6f5; } .root.dark .tag.dbx { background: #4a1a14; color: #ff9b8f; }

table.dialect { width: 100%; border-collapse: collapse; font-size: 12px; }
table.dialect th, table.dialect td { border-bottom: 1px solid var(--line); text-align: left; vertical-align: top; padding: 6px 6px; }
table.dialect th { position: sticky; top: -12px; background: var(--bg); font-size: 11px; color: var(--muted); }
table.dialect td:first-child { font-weight: 600; width: 16%; }
table.dialect code { word-break: break-word; }

.check { display: flex; gap: 10px; align-items: flex-start; padding: 8px 0; border-bottom: 1px solid var(--line); }
.check input { margin-top: 3px; accent-color: var(--ok); }
.check .t { font-weight: 600; } .check .d { color: var(--muted); font-size: 12px; }
.progress { height: 6px; background: var(--soft); border-radius: 99px; overflow: hidden; margin: 4px 0 12px; }
.progress > div { height: 100%; background: var(--ok); }

/* tooltip */
.tip { position: fixed; z-index: 2147483002; width: 340px; max-width: calc(100vw - 16px); background: var(--bg); color: var(--ink);
  border: 1px solid var(--line); border-radius: 10px; box-shadow: 0 10px 30px rgba(15,25,50,.22); padding: 10px 12px; display: none; }
.tip.show { display: block; }
.tip h4 { margin: 0 0 6px; font-size: 13.5px; }
.tip .foot { margin-top: 8px; padding-top: 6px; border-top: 1px solid var(--line); color: var(--muted); font-size: 11px; }
.tip .hint { margin-top: 8px; background: var(--soft); border-radius: 7px; padding: 6px 8px; font-size: 12px; }

/* tour */
.shade { position: fixed; inset: 0; z-index: 2147483003; background: rgba(10,15,30,.5); display: none; }
.spot { position: fixed; z-index: 2147483004; border-radius: 8px; box-shadow: 0 0 0 9999px rgba(10,15,30,.5), 0 0 0 3px var(--accent);
  pointer-events: none; display: none; transition: all .18s ease; }
.tour { position: fixed; z-index: 2147483005; width: 360px; max-width: calc(100vw - 16px); background: var(--bg); color: var(--ink); border-radius: 12px;
  box-shadow: 0 18px 50px rgba(0,0,0,.35); padding: 14px 16px 12px; display: none; }
.tour h4 { margin: 0 0 8px; font-size: 15px; }
.tour .nav { display: flex; align-items: center; gap: 8px; margin-top: 12px; }
.tour .count { color: var(--muted); font-size: 12px; margin-right: auto; }
.tour .note { margin-top: 8px; color: var(--muted); font-size: 12px; font-style: italic; }

/* cell coach */
.coach { position: fixed; left: 18px; bottom: 34px; z-index: 2147483000; width: 360px; max-width: calc(100vw - 36px); max-height: 45vh; overflow: auto;
  background: var(--bg); border: 1px solid var(--line); border-left: 4px solid var(--accent); border-radius: 10px;
  box-shadow: 0 10px 30px rgba(15,25,50,.2); padding: 10px 12px; display: none; }
.coach.show { display: block; }
.coach .hd { display: flex; align-items: center; font-weight: 700; font-size: 12px; color: var(--accent); text-transform: uppercase; letter-spacing: .04em; margin-bottom: 6px; }
.coach .item + .item { margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--line); }
.coach .item .ttl { display: block; font-weight: 700; margin-bottom: 2px; }
.toast { position: fixed; bottom: 80px; right: 18px; z-index: 2147483006; background: var(--ink); color: var(--bg); padding: 7px 12px; border-radius: 8px; font-size: 12px; display: none; }
`;
