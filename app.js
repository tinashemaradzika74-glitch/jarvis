const VERSION = '1.0';
const $ = id => document.getElementById(id);
const stateLabels = { idle: 'Standing by', listening: 'Listening', thinking: 'Thinking', speaking: 'Speaking' };

// Settings are saved on this device only
let settings = { useSir: true };
try { Object.assign(settings, JSON.parse(localStorage.getItem('jarvis-settings'))); } catch (e) {}

function saveSettings() {
  try { localStorage.setItem('jarvis-settings', JSON.stringify(settings)); } catch (e) {}
}

function setState(state) {
  $('core').dataset.state = state;
  $('stateText').textContent = stateLabels[state];
}

// textContent (not innerHTML) stops messages running as code
function addMessage(who, text) {
  const div = document.createElement('div');
  div.className = 'msg ' + who;
  div.textContent = text;
  $('chat').appendChild(div);
  $('chat').scrollTop = $('chat').scrollHeight;
}

const sir = () => (settings.useSir ? ', Sir' : '');
const greet = () => addMessage('jarvis', `Good to see you${sir()}. My interface is online. My brain gets connected in stage V2.`);

// V2 will replace this function with a real call to Groq
function getReply() {
  return Promise.resolve(`Message received${sir()}. I can't answer properly yet because the AI isn't connected.`);
}

let busy = false;
$('composer').addEventListener('submit', async event => {
  event.preventDefault();
  const text = $('input').value.trim();
  if (!text || busy) return;
  busy = true;
  $('input').value = '';
  addMessage('user', text);
  setState('thinking');
  const reply = await getReply(text);
  setTimeout(() => {
    addMessage('jarvis', reply);
    setState('idle');
    busy = false;
  }, 900);
});

$('mic').addEventListener('click', () => addMessage('jarvis', `Voice input arrives in stage V3${sir()}.`));

$('openSettings').addEventListener('click', () => {
  $('sirToggle').checked = settings.useSir;
  $('settings').showModal();
});
$('closeSettings').addEventListener('click', () => $('settings').close());
$('sirToggle').addEventListener('change', e => { settings.useSir = e.target.checked; saveSettings(); });
$('clearChat').addEventListener('click', () => { $('chat').textContent = ''; greet(); $('settings').close(); });

greet();
