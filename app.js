
const VERSION = '2.0';
const $ = id => document.getElementById(id);

const API_URL = 'https://jarvis-api.tinamaradzika.workers.dev';

const stateLabels = {
  idle: 'Standing by',
  listening: 'Listening',
  thinking: 'Thinking',
  speaking: 'Speaking'
};

// Settings saved on this device
let settings = { useSir: true };

try {
  Object.assign(settings, JSON.parse(localStorage.getItem('jarvis-settings')));
} catch (e) {}

let accessCode = localStorage.getItem('jarvis-access-code') || '';
let conversation = [];
let busy = false;

function saveSettings() {
  localStorage.setItem('jarvis-settings', JSON.stringify(settings));
}

function setState(state) {
  $('core').dataset.state = state;
  $('stateText').textContent = stateLabels[state] || 'Standing by';
}

function addMessage(who, text) {
  const div = document.createElement('div');
  div.className = 'msg ' + who;
  div.textContent = text;
  $('chat').appendChild(div);
  $('chat').scrollTop = $('chat').scrollHeight;
}

const sir = () => settings.useSir ? ', Sir' : '';

function greet() {
  addMessage('jarvis', `Good to see you${sir()}. JARVIS V2 is online.`);
}

async function speak(text) {
  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + accessCode
      },
      body: JSON.stringify({
        action: 'speak',
        text: text
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || 'Speech service error');
    }

    const audioBlob = await response.blob();
    const audioUrl = URL.createObjectURL(audioBlob);
    const audio = new Audio(audioUrl);

    setState('speaking');

    audio.onended = () => {
      URL.revokeObjectURL(audioUrl);
      setState('idle');
    };

    audio.onerror = () => {
      URL.revokeObjectURL(audioUrl);
      setState('idle');
      addMessage('jarvis', 'Audio playback error. Please try again.');
    };

    await audio.play();

  } catch (error) {
    setState('idle');
    addMessage('jarvis', 'Audio error: ' + error.message);
  }
}

}
async function getReply(text) {
  if (!accessCode) {
    accessCode = prompt('Enter your private JARVIS access code:');

    if (!accessCode || !accessCode.trim()) {
      accessCode = '';
      return 'Access code required. Please try again.';
    }

    accessCode = accessCode.trim();
    localStorage.setItem('jarvis-access-code', accessCode);
  }

  conversation.push({ role: 'user', content: text });

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + accessCode
      },
      body: JSON.stringify({
        messages: conversation.slice(-12),
        useSir: settings.useSir
      })
    });

    const data = await response.json();

    if (!response.ok) {
      if (response.status === 401) {
        localStorage.removeItem('jarvis-access-code');
        accessCode = '';
        conversation.pop();
        return 'Access code rejected. Please check your code and try again.';
      }

      conversation.pop();
      return data.error || 'I could not connect to my AI service.';
    }

    if (!data.reply) {
      conversation.pop();
      return 'The AI returned an empty response. Please try again.';
    }

    conversation.push({ role: 'assistant', content: data.reply });
    return data.reply;

  } catch (error) {
    conversation.pop();
    return 'Connection failed. Please check your internet connection and try again.';
  }
}

$('composer').addEventListener('submit', async event => {
  event.preventDefault();

  const text = $('input').value.trim();

  if (!text || busy) return;

  busy = true;
  $('input').value = '';

  addMessage('user', text);
  setState('thinking');

  const reply = await getReply(text);

  addMessage('jarvis', reply);
  speak(reply);
  busy = false;
});

$('mic').addEventListener('click', () => {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    addMessage('jarvis', 'Voice recognition is not supported by this browser.');
    return;
  }

  const recognition = new SpeechRecognition();

  recognition.lang = 'en-GB';
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = () => {
    setState('listening');
    $('stateText').textContent = 'Listening...';
  };

  recognition.onresult = event => {
    const spokenText = event.results[0][0].transcript;
    $('input').value = spokenText;
  };

  recognition.onerror = event => {
    addMessage('jarvis', 'Microphone error: ' + event.error);
    setState('idle');
  };

  recognition.onend = () => {
    setState('idle');
  };

  try {
    recognition.start();
  } catch (error) {
    addMessage('jarvis', 'Could not start the microphone. Try again.');
    setState('idle');
  }
});

$('openSettings').addEventListener('click', () => {
  $('sirToggle').checked = settings.useSir;
  $('settings').showModal();
});

$('closeSettings').addEventListener('click', () => {
  $('settings').close();
});

$('sirToggle').addEventListener('change', event => {
  settings.useSir = event.target.checked;
  saveSettings();
});

$('clearChat').addEventListener('click', () => {
  $('chat').textContent = '';
  conversation = [];
  greet();
  $('settings').close();
});

greet();
