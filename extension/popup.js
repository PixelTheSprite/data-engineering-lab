const DEFAULTS = { tooltips: true, coach: true, focus: 'both' };
const $ = id => document.getElementById(id);
let settings = { ...DEFAULTS };

chrome.storage.sync.get({ settings: DEFAULTS }, v => {
  settings = { ...DEFAULTS, ...v.settings };
  $('tooltips').checked = settings.tooltips;
  $('coach').checked = settings.coach;
  $('focus').value = settings.focus;
});

const save = patch => { settings = { ...settings, ...patch }; chrome.storage.sync.set({ settings }); };
$('tooltips').onchange = e => save({ tooltips: e.target.checked });
$('coach').onchange = e => save({ coach: e.target.checked });
$('focus').onchange = e => save({ focus: e.target.value });

function status(msg, bad) { const s = $('status'); s.textContent = msg; s.className = 'status' + (bad ? ' bad' : ''); }

async function send(msg) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    await chrome.tabs.sendMessage(tab.id, msg);
    window.close();
  } catch {
    status('Open a JupyterLab tab on localhost first (run Start-Lab.ps1), then try again.', true);
  }
}
$('open').onclick = () => send({ type: 'decoach:open-panel' });
$('tour').onclick = () => send({ type: 'decoach:start-tour', id: 'basics' });
$('reset').onclick = () => chrome.storage.local.set({ progress: { tours: {}, practice: {} } }, () => status('Progress reset.'));
