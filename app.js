

'use strict';

// ==========================================
// JARVIS V3 — FRONTEND
// Groq AI + ElevenLabs + Voice + Weather
// ==========================================

const VERSION = '3.0';
const API_URL = 'https://jarvis-api.tinamaradzika.workers.dev';

const $ = id => document.getElementById(id);

const stateLabels = {
  idle: 'Standing by',
  listening: 'Listening',
  thinking: 'Thinking',
  speaking: 'Speaking'
};

// ==========================================
// SETTINGS
// ==========================================

let settings = {
  useSir: true,
  voiceEnabled: true,
  autoSpeak: true
};

try {
  const saved = JSON.parse(localStorage.getItem('jarvis-settings') || '{}');
  settings = { ...settings, ...saved };
} catch (error) {
  console.warn('Could not load settings:', error);
}

function saveSettings() {
  try {
    localStorage.setItem('jarvis-settings', JSON.stringify(settings));
  } catch (error) {
    console.warn('Could not save settings:', error);
  }
}

// ==========================================
// ACCESS CODE
// ==========================================

let accessCode = localStorage.getItem('jarvis-access-code');

if (!accessCode) {
  accessCode = prompt('Enter your JARVIS access code:');

  if (accessCode && accessCode.trim()) {
    accessCode = accessCode.trim();
    localStorage.setItem('jarvis-access-code', accessCode);
  } else {
    accessCode = '';
  }
}

// Keep your access code private.
// Never put it in this file or commit it to GitHub.

// ==========================================
// CHAT MEMORY
// ==========================================

let conversation = [];

const MAX_HISTORY = 30;

function remember(role, content) {
  conversation.push({ role, content });

  if (conversation.length > MAX_HISTORY) {
    conversation = conversation.slice(-MAX_HISTORY);
  }
}

// ==========================================
// INTERFACE
// ==========================================

function setState(state) {
  document.body.dataset.state = state;

  const label = $( 'stateText' );

  if (label) {
    label.textContent = stateLabels[state] || state;
  }
}

function addMessage(role, text) {
  const container = $('messages');

  if (!container) {
    console.error('Could not find the messages element.');
    return null;
  }

  const message = document.createElement('div');
  message.className = 'message ' + role;
  message.textContent = text;

  container.appendChild(message);
  container.scrollTop = container.scrollHeight;

  return message;
}

function addPlayButton(messageText, messageElement) {
  if (!messageElement) return;

  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = '▶ Play response';
  button.className = 'jarvis-play-button';

  button.addEventListener('click', () => {
    speak(messageText, true);
  });

  messageElement.appendChild(document.createElement('br'));
  messageElement.appendChild(button);
}

// ==========================================
// WEATHER
// ==========================================

async function getWeather() {
  if (!navigator.geolocation) {
    return 'Location services are not available in this browser.';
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
            throw new Error('Weather service unavailable.');
          }

          const data = await response.json();
          const current = data.current;

          const descriptions = {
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

          const condition =
            descriptions[current.weather_code] || 'unknown conditions';

          resolve(
            'Current weather: ' +
            current.temperature_2m + '°C, ' +
            condition + '. ' +
            'Feels like ' + current.apparent_temperature + '°C. ' +
            'Humidity: ' + current.relative_humidity_2m + '%. ' +
            'Wind speed: ' + current.wind_speed_10m + ' km/h.'
          );

        } catch (error) {
          resolve('Sorry, I could not retrieve the weather right now.');
        }
      },

      () => {
        resolve('I need location permission to check your local weather.');
      },

      { enableHighAccuracy: false, timeout: 10000 }
    );
  });
}

// ==========================================
// LOCAL COMMANDS
// ==========================================

function isWeatherQuestion(text) {
  return /\b(weather|temperature|forecast|raining|rain|snowing)\b/i.test(text);
}

function isTimeQuestion(text) {
  return /\b(what time|current time|time is it)\b/i.test(text);
}

function isDateQuestion(text) {
  return /\b(what date|today's date|what day|what is the date)\b/i.test(text);
}

async function handleLocalCommand(text) {
  if (isWeatherQuestion(text)) {
    return await getWeather();
  }

  if (isTimeQuestion(text)) {
    return 'The current local time is ' +
      new Date().toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit'
      }) + '.';
  }

  if (isDateQuestion(text)) {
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

// ==========================================
// ELEVENLABS VOICE
// ==========================================

let currentAudio = null;
let currentAudioUrl = null;

async function speak(text, manual = false) {
  if (!settings.voiceEnabled) return;

  if (!accessCode) {
    addMessage('jarvis', 'Please enter your access code before using voice.');
    return;
  }

  try {
    if (currentAudio) {
      currentAudio.pause();
      currentAudio = null;
    }

    if (currentAudioUrl) {
      URL.revokeObjectURL(currentAudioUrl);
      currentAudioUrl = null;
    }

    setState('speaking');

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
      let details = 'Speech service error (' + response.status + ').';

      try {
        const data = await response.json();
        if (data.error) details = data.error;
      } catch (error) {}

      throw new Error(details);
    }

    const audioBlob = await response.blob();

    if (!audioBlob.size) {
      throw new Error('The voice service returned empty audio.');
    }

    currentAudioUrl = URL.createObjectURL(audioBlob);
    currentAudio = new Audio(currentAudioUrl);
    currentAudio.preload = 'auto';

    currentAudio.onended = () => {
      setState('idle');

      if (currentAudioUrl) {
        URL.revokeObjectURL(currentAudioUrl);
        currentAudioUrl = null;
      }

      currentAudio = null;
    };

    currentAudio.onerror = () => {
      setState('idle');
      addMessage('jarvis', 'The audio could not be played.');
    };

    await currentAudio.play();

  } catch (error) {
    setState('idle');

    console.error('JARVIS voice error:', error);

    if (
      error.name === 'NotAllowedError' ||
      /not allowed|user gesture/i.test(error.message)
    ) {
      addMessage(
        'jarvis',
        'Safari blocked automatic playback. Tap the Play response button below.'
      );
      return;
    }

    addMessage('jarvis', 'Voice error: ' + error.message);
  }
}

// ==========================================
// GROQ AI CONNECTION
// ==========================================

async function getReply(text) {
  if (!accessCode) {
    throw new Error('Missing access code. Refresh the page and enter it.');
  }

  const response = await fetch(API_URL, {
    method: 'POST',

    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + accessCode
    },

    body: JSON.stringify({
      messages: conversation,
      useSir: settings.useSir
    })
  });

  if (!response.ok) {
    let message = 'Server error (' + response.status + ').';

    try {
      const data = await response.json();
      if (data.error) message = data.error;
    } catch (error) {}

    throw new Error(message);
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

  return reply;
}

// ==========================================
// MAIN CHAT
// ==========================================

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
    // Handle local commands first.
    const localReply = await handleLocalCommand(text);

    let reply;

    if (localReply !== null) {
      reply = localReply;
    } else {
      reply = await getReply(text);
    }

    remember('assistant', reply);

    const messageElement = addMessage('jarvis', reply);

    setState('idle');

    if (settings.autoSpeak && settings.voiceEnabled) {
      // Keep a play button available for browsers that block autoplay.
      if (messageElement) {
        addPlayButton(reply, messageElement);
      }

      speak(reply);
    }

  } catch (error) {
    console.error('JARVIS chat error:', error);

    addMessage(
      'jarvis',
      'I encountered an error: ' + error.message
    );

    setState('idle');

  } finally {
    busy = false;

    if (input) input.focus();
  }
}

// ==========================================
// MICROPHONE INPUT
// ==========================================

let recognition = null;
let listening = false;

function startListening() {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    addMessage(
      'jarvis',
      'Voice recognition is not supported in this browser.'
    );
    return;
  }

  if (listening && recognition) {
    recognition.stop();
    return;
  }

  recognition = new SpeechRecognition();

  recognition.lang = 'en-GB';
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  recognition.onstart = () => {
    listening = true;
    setState('listening');
  };

  recognition.onresult = event => {
    let finalText = '';

    for (let i = event.resultIndex; i < event.results.length; i++) {
      if (event.results[i].isFinal) {
        finalText += event.results[i][0].transcript;
      }
    }

    if (finalText.trim()) {
      const input = $('input');

      if (input) {
        input.value = finalText.trim();
      }
    }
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
  };

  try {
    recognition.start();
  } catch (error) {
    listening = false;
    setState('idle');
    addMessage('jarvis', 'Could not start the microphone.');
  }
}

// ==========================================
// STOP SPEAKING
// ==========================================

function stopSpeaking() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }

  if (currentAudioUrl) {
    URL.revokeObjectURL(currentAudioUrl);
    currentAudioUrl = null;
  }

  setState('idle');
}

// ==========================================
// SETTINGS CONTROLS
// ==========================================

function setupSettings() {
  const sirToggle = $('sirToggle');
  const voiceToggle = $('voiceToggle');
  const autoSpeakToggle = $('autoSpeakToggle');

  if (sirToggle) {
    sirToggle.checked = settings.useSir;

    sirToggle.addEventListener('change', () => {
      settings.useSir = sirToggle.checked;
      saveSettings();
    });
  }

  if (voiceToggle) {
    voiceToggle.checked = settings.voiceEnabled;

    voiceToggle.addEventListener('change', () => {
      settings.voiceEnabled = voiceToggle.checked;
      saveSettings();

      if (!settings.voiceEnabled) stopSpeaking();
    });
  }

  if (autoSpeakToggle) {
    autoSpeakToggle.checked = settings.autoSpeak;

    autoSpeakToggle.addEventListener('change', () => {
      settings.autoSpeak = autoSpeakToggle.checked;
      saveSettings();
    });
  }
}

// ==========================================
// BUTTONS AND KEYBOARD
// ==========================================

function setupControls() {
  const sendButton = $('send');
  const micButton = $('mic');
  const input = $('input');
  const stopButton = $('stopVoice');
  const clearButton = $('clearChat');

  if (sendButton) {
    sendButton.addEventListener('click', sendMessage);
  }

  if (micButton) {
    micButton.addEventListener('click', startListening);
  }

  if (stopButton) {
    stopButton.addEventListener('click', stopSpeaking);
  }

  if (clearButton) {
    clearButton.addEventListener('click', () => {
      const messages = $('messages');

      if (messages) messages.innerHTML = '';

      conversation = [];
      stopSpeaking();

      addMessage('jarvis', 'Conversation cleared. How may I assist you?');
    });
  }

  if (input) {
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        sendMessage();
      }
    });
  }
}

// ==========================================
// START JARVIS
// ==========================================

function initialiseJarvis() {
  setupControls();
  setupSettings();
  setState('idle');

  console.log('JARVIS V' + VERSION + ' initialised.');

  const messages = $('messages');

  if (messages && messages.children.length === 0) {
    addMessage(
      'jarvis',
      settings.useSir
        ? 'Good day, Sir. JARVIS systems are online. How may I assist you?'
        : 'Hello. JARVIS systems are online. How may I assist you?'
    );
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initialiseJarvis);
} else {
  initialiseJarvis();
}
