


'use strict';

// ============================================
// JARVIS V3.1
// Groq AI + ElevenLabs + Microphone + Weather
// Designed for your existing index.html
// ============================================

const VERSION = '3.1';
const API_URL = 'https://jarvis-api.tinamaradzika.workers.dev';

const $ = id => document.getElementById(id);

const stateLabels = {
  idle: 'Standing by',
  listening: 'Listening',
  thinking: 'Thinking',
  speaking: 'Speaking'
};

// ============================================
// SETTINGS
// ============================================

let settings = {
  useSir: true,
  voiceEnabled: true,
  autoSpeak: true
};

try {
  const saved = JSON.parse(
    localStorage.getItem('jarvis-settings') || '{}'
  );
  settings = { ...settings, ...saved };
} catch (error) {
  console.warn('Settings could not be loaded.', error);
}

function saveSettings() {
  localStorage.setItem(
    'jarvis-settings',
    JSON.stringify(settings)
  );
}

// ============================================
// ACCESS CODE
// ============================================

let accessCode = localStorage.getItem('jarvis-access-code');

if (!accessCode) {
  const entered = prompt('Enter your JARVIS access code:');

  if (entered && entered.trim()) {
    accessCode = entered.trim();
    localStorage.setItem('jarvis-access-code', accessCode);
  } else {
    accessCode = '';
  }
}

// Keep your access code private.
// Never put it in this file or commit it to GitHub.

// ============================================
// CONVERSATION MEMORY
// ============================================

let conversation = [];
const MAX_HISTORY = 30;
// ============================================
// PERMANENT CONVERSATION MEMORY
// ============================================

let currentConversationId =
  localStorage.getItem('jarvis-current-conversation') || null;

let savedConversations = [];
function remember(role, content) {
  conversation.push({ role, content });

  if (conversation.length > MAX_HISTORY) {
    conversation = conversation.slice(-MAX_HISTORY);
  }
}
// ============================================
// LOAD SAVED CONVERSATIONS
// ============================================

async function loadSavedConversations() {
  if (!accessCode) return;

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + accessCode
      },
      body: JSON.stringify({
        action: 'list_conversations'
      })
    });

    if (!response.ok) {
      throw new Error('Could not load conversations.');
    }

    const data = await response.json();
    savedConversations = data.conversations || [];

    console.log(
      'JARVIS loaded',
      savedConversations.length,
      'saved conversations.'
    );

  } catch (error) {
    console.error('Memory error:', error);
  }
}
// ============================================
// OPEN SAVED CONVERSATION
// ============================================

async function openSavedConversation(id) {
  if (!accessCode || !id) return;

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + accessCode
      },
      body: JSON.stringify({
        action: 'get_conversation',
        conversationId: id
      })
    });

    if (!response.ok) {
      throw new Error('Could not open conversation.');
    }

    const data = await response.json();
    const messages = data.messages || [];

    conversation = [];
    const chat = $('chat');

    if (chat) chat.innerHTML = '';

    currentConversationId = id;
    localStorage.setItem('jarvis-current-conversation', id);

    messages.forEach(message => {
      conversation.push({
        role: message.role,
        content: message.content
      });

      addMessage(
        message.role === 'user' ? 'user' : 'jarvis',
        message.content
      );
    });

    setState('idle');

  } catch (error) {
    console.error('Could not open saved conversation:', error);
    addMessage('jarvis', 'I could not retrieve that conversation, Sir.');
  }
}
// ============================================
// INTERFACE
// ============================================

function setState(state) {
  const core = $('core');
  const label = $('stateText');

  if (core) core.dataset.state = state;
  if (label) label.textContent = stateLabels[state] || state;
}

function addMessage(role, text) {
  const chat = $('chat');

  if (!chat) {
    console.error('JARVIS: Chat element not found.');
    return null;
  }

  const message = document.createElement('div');
  message.className = 'message ' + role;
  message.textContent = text;

  chat.appendChild(message);
  chat.scrollTop = chat.scrollHeight;

  return message;
}

function addPlayButton(text, messageElement) {
  if (!messageElement) return;

  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = '▶ Play response';

  button.addEventListener('click', () => {
    speak(text, true);
  });

  messageElement.appendChild(document.createElement('br'));
  messageElement.appendChild(button);
}

// ============================================
// CONNECTION STATUS
// ============================================

async function checkConnection() {
  const connection = $('connection');

  if (connection) {
    connection.textContent = 'Connecting...';
  }

  try {
    const response = await fetch(API_URL);

    if (!response.ok) {
      throw new Error('Server unavailable');
    }

    const data = await response.json();

    if (data.ok) {
      if (connection) connection.textContent = 'AI connected';
      console.log('JARVIS backend connected.');
    } else {
      throw new Error('Health check failed');
    }
  } catch (error) {
    if (connection) connection.textContent = 'AI connection error';
    console.error('Connection error:', error);
  }
}

// ============================================
// WEATHER
// ============================================

async function getWeather() {
  if (!navigator.geolocation) {
    return 'Location services are not supported.';
  }

  return new Promise(resolve => {
    navigator.geolocation.getCurrentPosition(
      async position => {
        try {
          const lat = position.coords.latitude;
          const lon = position.coords.longitude;

          const url =
            'https://api.open-meteo.com/v1/forecast' +
            '?latitude=' + lat +
            '&longitude=' + lon +
            '&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m' +
            '&timezone=auto';

          const response = await fetch(url);

          if (!response.ok) {
            throw new Error('Weather unavailable');
          }

          const data = await response.json();
          const weather = data.current;

          const conditions = {
            0: 'clear skies',
            1: 'mainly clear',
            2: 'partly cloudy',
            3: 'overcast',
            45: 'foggy',
            48: 'foggy',
            51: 'light drizzle',
            53: 'drizzle',
            55: 'heavy drizzle',
            61: 'light rain',
            63: 'moderate rain',
            65: 'heavy rain',
            71: 'light snow',
            73: 'snow',
            75: 'heavy snow',
            80: 'rain showers',
            81: 'moderate rain showers',
            82: 'heavy rain showers',
            95: 'thunderstorms',
            96: 'thunderstorms with hail',
            99: 'severe thunderstorms'
          };

          resolve(
            'The current weather is ' +
            weather.temperature_2m + '°C with ' +
            (conditions[weather.weather_code] || 'unknown conditions') +
            '. It feels like ' + weather.apparent_temperature +
            '°C. Humidity is ' +
            weather.relative_humidity_2m +
            '%. Wind speed is ' +
            weather.wind_speed_10m + ' km/h.'
          );

        } catch (error) {
          resolve('I could not retrieve the weather right now.');
        }
      },
      () => {
        resolve('Please allow location access so I can check the weather.');
      },
      { timeout: 10000 }
    );
  });
}

// ============================================
// LOCAL COMMANDS
// ============================================

async function handleLocalCommand(text) {
  if (/\b(weather|temperature|forecast|raining|snowing)\b/i.test(text)) {
    return await getWeather();
  }

  if (/\b(what time|current time|time is it)\b/i.test(text)) {
    return 'The current time is ' +
      new Date().toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit'
      }) + '.';
  }

  if (/\b(what date|today's date|what day is it)\b/i.test(text)) {
    return 'Today is ' +
      new Date().toLocaleDateString('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }) + '.';
  }

  return null;
}

// ============================================
// GROQ AI
// ============================================

async function getReply(text) {
  if (!accessCode) {
    throw new Error('Access code missing. Refresh the page.');
  }

  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + accessCode
    },
    body: JSON.stringify({
  messages: conversation,
  useSir: settings.useSir,
  conversationId: currentConversationId
})
  });

  if (!response.ok) {
    let errorMessage = 'Server error ' + response.status;

    try {
      const data = await response.json();
      if (data.error) errorMessage = data.error;
    } catch (error) {}

    throw new Error(errorMessage);
  }

  const data = await response.json();

  const reply =
    data.reply ||
    data.response ||
    data.message ||
    data.choices?.[0]?.message?.content;

  if (!reply) {
    throw new Error('JARVIS returned an empty response.');
  }

  if (data.conversationId) {
  currentConversationId = data.conversationId;
  localStorage.setItem(
    'jarvis-current-conversation',
    currentConversationId
  );
}

return reply;
}
function speak(text) {
  if (!settings.voiceEnabled) return;

  speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-GB';
  utterance.rate = 1.15;
  utterance.pitch = 0.85;

  utterance.onstart = () => setState('speaking');
  utterance.onend = () => setState('idle');
  utterance.onerror = () => setState('idle');

  speechSynthesis.speak(utterance);
}

// ============================================
// SEND MESSAGE
// ============================================

let busy = false;

async function sendMessage() {
  const input = $('input');

  if (!input || busy) return;

  const text = input.value.trim();

  if (!text) return;

  input.value = '';

  addMessage('user', text);
  remember('user', text);

  busy = true;
  setState('thinking');

  try {
    const localReply = await handleLocalCommand(text);

    const reply = localReply !== null
      ? localReply
      : await getReply(text);

    remember('assistant', reply);

    const messageElement = addMessage('jarvis', reply);

    if (settings.autoSpeak && settings.voiceEnabled) {
      addPlayButton(reply, messageElement);
      await speak(reply);
    } else {
      setState('idle');
    }

  } catch (error) {
    console.error('JARVIS error:', error);

    addMessage('jarvis', 'I encountered an error: ' + error.message);
    setState('idle');

  } finally {
    busy = false;
    input.focus();
  }
}

// ============================================
// MICROPHONE
// ============================================

let recognition = null;
let listening = false;

function startListening() {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    addMessage('jarvis', 'Voice recognition is not supported.');
    return;
  }

  if (listening) {
    recognition.stop();
    return;
  }

  recognition = new SpeechRecognition();

  recognition.lang = 'en-GB';
  recognition.continuous = false;
  recognition.interimResults = true;

  recognition.onstart = () => {
    listening = true;
    setState('listening');
  };

  recognition.onresult = event => {
    let result = '';

    for (let i = event.resultIndex; i < event.results.length; i++) {
      result += event.results[i][0].transcript;
    }

    const input = $('input');

    if (input) input.value = result;
  };

  recognition.onerror = event => {
    console.error('Microphone error:', event.error);

    if (event.error !== 'no-speech') {
      addMessage('jarvis', 'Microphone error: ' + event.error);
    }
  };

  recognition.onend = () => {
  listening = false;
  setState('idle');

  const input = $('input');

  if (input && input.value.trim()) {
    sendMessage();
  }
};

  try {
    recognition.start();
  } catch (error) {
    listening = false;
    setState('idle');
  }
}

// ============================================
// SETTINGS WINDOW
// ============================================

function setupSettings() {
  const dialog = $('settings');
  const open = $('openSettings');
  const close = $('closeSettings');
  const sir = $('sirToggle');
  const clear = $('clearChat');

  if (sir) {
    sir.checked = settings.useSir;

    sir.addEventListener('change', () => {
      settings.useSir = sir.checked;
      saveSettings();
    });
  }

  if (open && dialog) {
    open.addEventListener('click', () => {
      dialog.showModal();
    });
  }

  if (close && dialog) {
    close.addEventListener('click', () => {
      dialog.close();
    });
  }

  if (clear) {
    clear.addEventListener('click', () => {
      const chat = $('chat');

      if (chat) chat.innerHTML = '';

      conversation = [];

// Start a fresh conversation
currentConversationId = null;
localStorage.removeItem('jarvis-current-conversation');

stopSpeaking();

      addMessage(
        'jarvis',
        'Conversation cleared. How may I assist you?'
      );
    });
  }
}

// ============================================
// CONNECT THE EXISTING HTML
// ============================================


function setupControls() {
  const composer = $('composer');
  const mic = $('mic');
  const input = $('input');

  if (composer) {
    composer.addEventListener('submit', event => {
      event.preventDefault();
      sendMessage();
    });
  }

  if (mic) {
    mic.addEventListener('click', startListening);
  }

  if (input) {
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        event.preventDefault();
        sendMessage();
      }
    });
  }

  // Create conversation history button
  const historyButton = document.createElement('button');
  historyButton.id = 'historyButton';
  historyButton.textContent = 'History';
  historyButton.type = 'button';

  historyButton.style.cssText =
    'padding:8px 14px; margin:8px; border-radius:8px; cursor:pointer;';

  historyButton.addEventListener('click', async () => {
    await loadSavedConversations();

    if (!savedConversations.length) {
      alert('No saved conversations found.');
      return;
    }

    const choices = savedConversations.map((item, index) =>
      `${index + 1}. ${item.title}`
    ).join('\n');

    const selected = prompt(
      'JARVIS conversation history:\n\n' +
      choices +
      '\n\nEnter a conversation number:'
    );

    const index = Number(selected) - 1;

    if (
      selected &&
      Number.isInteger(index) &&
      index >= 0 &&
      index < savedConversations.length
    ) {
      await openSavedConversation(savedConversations[index].id);
    }
  });

  const header = document.querySelector('header');

  if (header) {
    header.appendChild(historyButton);
  }
}

// ============================================
// START JARVIS
// ============================================

function initialiseJarvis() {
  console.log('JARVIS V' + VERSION + ' starting...');

  setupControls();
  setupSettings();

  setState('idle');

  checkConnection();
loadSavedConversations();
  const chat = $('chat');

  if (chat && chat.children.length === 0) {
    addMessage(
      'jarvis',
      settings.useSir
        ? 'Good day, Sir. All systems initialising. How may I assist you?'
        : 'Hello. All systems initialising. How may I assist you?'
    );
  }

  console.log('JARVIS V' + VERSION + ' ready.');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initialiseJarvis);
} else {
  initialiseJarvis();
}
// ============================================
// JARVIS DOUBLE-CLAP ACTIVATION
// ============================================

let clapStream = null;
let clapAudioContext = null;
let clapDetectorActive = false;
let lastClapTime = 0;
let clapAnimation = null;

function stopClapDetection() {
  clapDetectorActive = false;

  if (clapAnimation) {
    cancelAnimationFrame(clapAnimation);
    clapAnimation = null;
  }

  if (clapStream) {
    clapStream.getTracks().forEach(track => track.stop());
    clapStream = null;
  }

  if (clapAudioContext) {
    clapAudioContext.close();
    clapAudioContext = null;
  }
}

async function startClapDetection() {
  try {
    clapStream = await navigator.mediaDevices.getUserMedia({
      audio: true
    });

    const AudioContext =
      window.AudioContext || window.webkitAudioContext;

    clapAudioContext = new AudioContext();

    await clapAudioContext.resume();

    const source =
      clapAudioContext.createMediaStreamSource(clapStream);

    const analyser = clapAudioContext.createAnalyser();
    analyser.fftSize = 2048;

    source.connect(analyser);

    const data = new Uint8Array(analyser.fftSize);

    clapDetectorActive = true;
    lastClapTime = 0;

    function detect() {
      if (!clapDetectorActive) return;

      analyser.getByteTimeDomainData(data);

      let peak = 0;

      for (let i = 0; i < data.length; i++) {
        peak = Math.max(
          peak,
          Math.abs(data[i] - 128) / 128
        );
      }

      const now = Date.now();

      if (peak > 0.55 && now - lastClapTime > 180) {
        if (lastClapTime && now - lastClapTime < 900) {
  stopClapDetection();

  setTimeout(() => {
    startListening();
  }, 500);

  return;
}

        lastClapTime = now;
      }

      clapAnimation = requestAnimationFrame(detect);
    }

    detect();

  } catch (error) {
    console.error('Clap detection error:', error);
    addMessage('jarvis', 'I could not access the microphone.');
    stopClapDetection();
  }
}

// Add an activation button
const clapButton = document.createElement('button');

clapButton.type = 'button';
clapButton.textContent = 'Enable Double Clap';

const composer = document.getElementById('composer');

if (composer) {
  composer.insertBefore(clapButton, composer.firstChild);
}

clapButton.addEventListener('click', async () => {
  if (clapDetectorActive) {
    stopClapDetection();
    clapButton.textContent = 'Enable Double Clap';
  } else {
    await startClapDetection();

    if (clapDetectorActive) {
      clapButton.textContent = 'Clap Detection On';
    }
  }
});
