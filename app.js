'use strict';

// ============================================
// JARVIS V5.0
// Groq AI + Conversation Memory + Weather
// Speech + Double-Clap Activation
// Gmail Reading + Gmail Replies
// Speech Interruption Fix
// ============================================

const VERSION = '5.0';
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
  settings = {
    ...settings,
    ...JSON.parse(localStorage.getItem('jarvis-settings') || '{}')
  };
} catch (error) {
  console.warn('Settings could not be loaded.');
}

function saveSettings() {
  localStorage.setItem('jarvis-settings', JSON.stringify(settings));
}

// ============================================
// ACCESS CODE
// ============================================

let accessCode = localStorage.getItem('jarvis-access-code');

if (!accessCode) {
  const entered = prompt('Enter your JARVIS access code:');
  accessCode = entered ? entered.trim() : '';

  if (accessCode) {
    localStorage.setItem('jarvis-access-code', accessCode);
  }
}

// ============================================
// API REQUEST
// ============================================

async function apiRequest(payload) {
  if (!accessCode) {
    throw new Error('JARVIS access code is missing.');
  }

  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + accessCode
    },
    body: JSON.stringify(payload)
  });

  let data = {};

  try {
    data = await response.json();
  } catch (error) {}

  if (!response.ok) {
    throw new Error(data.error || 'Server error: ' + response.status);
  }

  return data;
}

// ============================================
// CONVERSATION MEMORY
// ============================================

let conversation = [];
const MAX_HISTORY = 30;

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
// STATE
// ============================================

function setState(state) {
  const core = $('core');
  const label = $('stateText');

  if (core) core.dataset.state = state;
  if (label) label.textContent = stateLabels[state] || state;
}

// ============================================
// CHAT DISPLAY
// ============================================

function addMessage(role, text) {
  const chat = $('chat');
  if (!chat) return null;

  const message = document.createElement('div');

  message.className = 'msg ' + role;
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

  button.addEventListener('click', () => speak(text));

  messageElement.appendChild(document.createElement('br'));
  messageElement.appendChild(button);
}

// ============================================
// SPEECH CONTROL
// ============================================

let speechGeneration = 0;
let speechInterrupted = false;

function stopSpeaking(fromTyping = false) {
  speechGeneration++;

  if (fromTyping) {
    speechInterrupted = true;
  }

  if ('speechSynthesis' in window) {
    speechSynthesis.cancel();
  }

  if (!busy) {
    setState('idle');
  }
}

function speak(text) {
  if (
    !settings.voiceEnabled ||
    !('speechSynthesis' in window) ||
    speechInterrupted
  ) {
    return Promise.resolve();
  }

  speechSynthesis.cancel();

  const generation = ++speechGeneration;

  return new Promise(resolve => {
    const utterance = new SpeechSynthesisUtterance(text);

    utterance.lang = 'en-GB';
    utterance.rate = 1.05;
    utterance.pitch = 0.9;

    utterance.onstart = () => {
      if (generation === speechGeneration) {
        setState('speaking');
      }
    };

    utterance.onend = () => {
      if (generation === speechGeneration) {
        setState('idle');
      }

      resolve();
    };

    utterance.onerror = () => {
      if (generation === speechGeneration) {
        setState('idle');
      }

      resolve();
    };

    speechSynthesis.speak(utterance);
  });
}

// ============================================
// LOAD SAVED CONVERSATIONS
// ============================================

async function loadSavedConversations() {
  if (!accessCode) return;

  try {
    const data = await apiRequest({
      action: 'list_conversations'
    });

    savedConversations = data.conversations || [];

    console.log(
      'Loaded saved conversations:',
      savedConversations.length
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
    const data = await apiRequest({
      action: 'get_conversation',
      conversationId: id
    });

    const messages = data.messages || [];

    conversation = [];

    const chat = $('chat');
    if (chat) chat.innerHTML = '';

    currentConversationId = id;

    localStorage.setItem(
      'jarvis-current-conversation',
      id
    );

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
    console.error(error);
    addMessage('jarvis', 'I could not retrieve that conversation.');
  }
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

    if (!data.ok) {
      throw new Error('Health check failed');
    }

    if (connection) {
      connection.textContent = 'AI connected';
    }

  } catch (error) {
    if (connection) {
      connection.textContent = 'AI connection error';
    }

    console.error(error);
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
            '. It feels like ' +
            weather.apparent_temperature +
            '°C. Humidity is ' +
            weather.relative_humidity_2m +
            '%. Wind speed is ' +
            weather.wind_speed_10m + ' km/h.'
          );

        } catch (error) {
          resolve('I could not retrieve the weather right now.');
        }
      },
      () => resolve('Please allow location access to check the weather.'),
      { timeout: 10000 }
    );
  });
}

// ============================================
// GMAIL REPLY WORKFLOW
// ============================================

let gmailReplyFlow = {
  step: null,
  emails: [],
  selectedEmail: null
};

function resetGmailReply() {
  gmailReplyFlow = {
    step: null,
    emails: [],
    selectedEmail: null
  };
}

async function startGmailReply() {
  try {
    addMessage('jarvis', 'Finding your recent emails...');

    const data = await apiRequest({
      action: 'gmail_recent'
    });

    if (!data.emails || data.emails.length === 0) {
      return 'I could not find any recent emails to reply to.';
    }

    gmailReplyFlow.emails = data.emails;
    gmailReplyFlow.step = 'choose';

    return (
      'Which email would you like to reply to?\n\n' +
      data.emails.map((email, index) =>
        `${index + 1}. ${email.subject || 'No subject'}\n` +
        `From: ${email.from || 'Unknown'}`
      ).join('\n\n') +
      '\n\nEnter the number of the email.'
    );

  } catch (error) {
    resetGmailReply();

    return 'I could not load your emails: ' + error.message;
  }
}

async function handleGmailReplyStep(text) {

  // STEP 1: Choose an email

  if (gmailReplyFlow.step === 'choose') {
    const number = Number(text.trim());

    if (
      !Number.isInteger(number) ||
      number < 1 ||
      number > gmailReplyFlow.emails.length
    ) {
      return 'Please enter a valid email number, or say cancel.';
    }

    const email = gmailReplyFlow.emails[number - 1];

    if (!email.id && !email.messageId) {
      resetGmailReply();

      return 'I could not identify that email. Please reconnect Gmail and try again.';
    }

    gmailReplyFlow.selectedEmail = email;
    gmailReplyFlow.step = 'draft';

    return (
      'Selected: ' +
      (email.subject || 'No subject') +
      '\n\nWhat would you like your reply to say?'
    );
  }

  // STEP 2: Receive reply text

  if (gmailReplyFlow.step === 'draft') {
    if (/^(cancel|stop|never mind)$/i.test(text.trim())) {
      resetGmailReply();

      return 'Gmail reply cancelled.';
    }

    const email = gmailReplyFlow.selectedEmail;

    const messageId = email.id || email.messageId;

    if (!messageId) {
      resetGmailReply();

      return 'The original email ID is missing.';
    }

    gmailReplyFlow.step = 'sending';
    gmailReplyFlow.draft = text.trim();

    const approved = confirm(
      'JARVIS is ready to send this reply:\n\n' +
      text.trim() +
      '\n\nSend this reply?'
    );

    if (!approved) {
      resetGmailReply();

      return 'The reply was not sent.';
    }

    try {
      await apiRequest({
        action: 'gmail_reply',
        messageId: messageId,
        text: text.trim()
      });

      resetGmailReply();

      return 'Your Gmail reply has been sent successfully.';

    } catch (error) {
      resetGmailReply();

      return 'I could not send the reply: ' + error.message;
    }
  }

  return null;
}

// ============================================
// GMAIL READING
// ============================================

async function getRecentEmails() {
  try {
    addMessage('jarvis', 'Checking your Gmail inbox...');

    const data = await apiRequest({
      action: 'gmail_recent'
    });

    if (!data.emails || data.emails.length === 0) {
      return 'I could not find any recent emails.';
    }

    return (
      'Here are your recent emails:\n\n' +
      data.emails.map((email, index) =>
        `${index + 1}. ${email.subject || 'No subject'}\n` +
        `From: ${email.from || 'Unknown'}\n` +
        `Date: ${email.date || 'Unknown'}\n` +
        `${email.snippet || ''}`
      ).join('\n\n')
    );

  } catch (error) {
    return 'Gmail error: ' + error.message;
  }
}

// ============================================
// LOCAL COMMANDS
// ============================================

async function handleLocalCommand(text) {

  // Continue an active Gmail reply

  if (gmailReplyFlow.step) {
    if (/^(cancel|stop|never mind)$/i.test(text.trim())) {
      resetGmailReply();

      return 'Gmail reply cancelled.';
    }

    return await handleGmailReplyStep(text);
  }

  // Start a Gmail reply

  const replyRequest =
    /\b(reply|respond|send a reply|write back)\b/i.test(text) &&
    /\b(email|emails|gmail|inbox|mail|message|messages)\b/i.test(text);

  if (replyRequest) {
    return await startGmailReply();
  }

  // Gmail reading

  const gmailRequest =
    /\b(email|emails|gmail|inbox|mail|message|messages|verification|verify|confirmation)\b/i.test(text) &&
    /\b(check|read|show|find|look|search|see|received|arrived|got|have|any|new|whether|if)\b/i.test(text);

  if (gmailRequest) {
    try {
      const data = await apiRequest({
        action: 'gmail_recent'
      });

      if (!data.emails || data.emails.length === 0) {
        return 'I could not find any recent emails.';
      }

      const matches = data.emails.filter(email =>
        /verification|verify|confirmation|confirm|security|sign.?in|login/i.test(
          (email.subject || '') + ' ' + (email.from || '')
        )
      );

      if (/\b(verification|verify|confirmation|confirm)\b/i.test(text)) {
        if (!matches.length) {
          return 'I checked your five most recent emails but found no obvious verification or confirmation email.';
        }

        return (
          'I found possible verification or confirmation emails:\n\n' +
          matches.map((email, index) =>
            `${index + 1}. ${email.subject || 'No subject'}\n` +
            `From: ${email.from || 'Unknown'}\n` +
            `Date: ${email.date || 'Unknown'}`
          ).join('\n\n') +
          '\n\nPlease open the original email yourself to view any verification code.'
        );
      }

      return (
        'Here are your recent emails:\n\n' +
        data.emails.map((email, index) =>
          `${index + 1}. ${email.subject || 'No subject'}\n` +
          `From: ${email.from || 'Unknown'}\n` +
          `Date: ${email.date || 'Unknown'}`
        ).join('\n\n')
      );

    } catch (error) {
      return 'I could not retrieve your emails: ' + error.message;
    }
  }

  // Weather

  if (/\b(weather|temperature|forecast|raining|snowing)\b/i.test(text)) {
    return await getWeather();
  }

  // Time

  if (/\b(what time|current time|time is it)\b/i.test(text)) {
    return 'The current time is ' +
      new Date().toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit'
      }) + '.';
  }

  // Date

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
// GROQ AI BACKEND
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

      if (data.error) {
        errorMessage = data.error;
      }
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

  // A new message allows a new response to speak.
  speechInterrupted = false;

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

    if (
      settings.autoSpeak &&
      settings.voiceEnabled &&
      !speechInterrupted
    ) {
      addPlayButton(reply, messageElement);

      await speak(reply);
    } else {
      setState('idle');
    }

  } catch (error) {
    console.error('JARVIS error:', error);

    addMessage(
      'jarvis',
      'I encountered an error: ' + error.message
    );

    setState('idle');

  } finally {
    busy = false;
  }
}

// ============================================
// MICROPHONE / SPEECH RECOGNITION
// ============================================

let recognition = null;
let listening = false;
let recognitionGotFinalResult = false;

function startListening() {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    addMessage(
      'jarvis',
      'Voice recognition is not supported in this browser.'
    );

    return;
  }

  if (listening) {
    recognition.stop();
    return;
  }

  stopSpeaking();

  recognition = new SpeechRecognition();

  recognition.lang = 'en-GB';
  recognition.continuous = false;
  recognition.interimResults = true;

  recognitionGotFinalResult = false;

  recognition.onstart = () => {
    listening = true;
    setState('listening');
  };

  recognition.onresult = event => {
    let result = '';

    for (let i = event.resultIndex; i < event.results.length; i++) {
      result += event.results[i][0].transcript;

      if (event.results[i].isFinal) {
        recognitionGotFinalResult = true;
      }
    }

    const input = $('input');

    if (input) {
      input.value = result;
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

    const input = $('input');

    if (recognitionGotFinalResult && input && input.value.trim()) {
      sendMessage();
    } else {
      setState('idle');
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
// DOUBLE-CLAP ACTIVATION
// ============================================

let clapStream = null;
let clapAudioContext = null;
let clapDetectorActive = false;
let lastClapTime = 0;
let clapAnimation = null;

function updateClapButton() {
  const button = $('clapButton');

  if (!button) return;

  button.textContent = clapDetectorActive ? '👏 On' : '👏';

  button.setAttribute(
    'aria-pressed',
    String(clapDetectorActive)
  );

  button.title = clapDetectorActive
    ? 'Double-clap detection is enabled'
    : 'Enable double-clap activation';
}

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
    clapAudioContext.close().catch(() => {});
    clapAudioContext = null;
  }

  updateClapButton();
}

async function startClapDetection() {
  if (!navigator.mediaDevices?.getUserMedia) {
    addMessage(
      'jarvis',
      'Microphone access is unavailable in this browser.'
    );

    return;
  }

  try {
    clapStream = await navigator.mediaDevices.getUserMedia({
      audio: true
    });

    const AudioContext =
      window.AudioContext || window.webkitAudioContext;

    if (!AudioContext) {
      throw new Error('Audio detection is not supported.');
    }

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

    updateClapButton();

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
          }, 350);

          return;
        }

        lastClapTime = now;
      }

      clapAnimation = requestAnimationFrame(detect);
    }

    detect();

  } catch (error) {
    console.error('Clap detection error:', error);

    addMessage(
      'jarvis',
      'I could not activate clap detection. Please check microphone permission.'
    );

    stopClapDetection();
  }
}

function toggleClapDetection() {
  if (clapDetectorActive) {
    stopClapDetection();
  } else {
    startClapDetection();
  }
}

// ============================================
// GMAIL CONNECTION
// ============================================

async function connectGmail() {
  try {
    const data = await apiRequest({
      action: 'google_oauth_start'
    });

    if (!data.authUrl) {
      throw new Error('Could not start Google sign-in.');
    }

    window.location.href = data.authUrl;

  } catch (error) {
    addMessage(
      'jarvis',
      'Gmail connection error: ' + error.message
    );
  }
}

// ============================================
// GMAIL CHECK INBOX
// ============================================

async function checkGmail() {
  addMessage('jarvis', 'Accessing your Gmail inbox...');

  const reply = await getRecentEmails();

  addMessage('jarvis', reply);
}

// ============================================
// GMAIL SETTINGS BUTTONS
// ============================================

function setupGmailButtons() {
  if ($('connectGmail') || $('checkGmail')) return;

  const dialog = $('settings');

  if (!dialog) {
    console.error('JARVIS settings dialog was not found.');
    return;
  }

  const connect = document.createElement('button');

  connect.id = 'connectGmail';
  connect.type = 'button';
  connect.textContent = 'Connect Gmail';

  connect.addEventListener('click', connectGmail);

  const inbox = document.createElement('button');

  inbox.id = 'checkGmail';
  inbox.type = 'button';
  inbox.textContent = 'Check Inbox';

  inbox.addEventListener('click', checkGmail);

  dialog.appendChild(connect);
  dialog.appendChild(inbox);
}

// ============================================
// GMAIL CALLBACK
// ============================================

function checkGmailCallback() {
  const params = new URLSearchParams(window.location.search);

  const status = params.get('gmail');

  if (!status) return;

  if (status === 'connected') {
    addMessage(
      'jarvis',
      'Google authorisation completed. Gmail is connected.'
    );
  } else {
    addMessage(
      'jarvis',
      'Gmail connection was unsuccessful. Please try again.'
    );
  }

  window.history.replaceState(
    {},
    document.title,
    window.location.pathname
  );
}

// ============================================
// SETTINGS
// ============================================

function setupSettings() {
  const dialog = $('settings');
  const sir = $('sirToggle');

  if (sir) {
    sir.checked = settings.useSir;

    sir.addEventListener('change', () => {
      settings.useSir = sir.checked;
      saveSettings();
    });
  }

  $('openSettings')?.addEventListener('click', () => {
    dialog?.showModal();
  });

  $('closeSettings')?.addEventListener('click', () => {
    dialog?.close();
  });

  $('clearChat')?.addEventListener('click', () => {
    const chat = $('chat');

    if (chat) {
      chat.innerHTML = '';
    }

    conversation = [];

    currentConversationId = null;

    localStorage.removeItem('jarvis-current-conversation');

    resetGmailReply();
    stopSpeaking();

    if (listening && recognition) {
      recognition.stop();
    }

    addMessage(
      'jarvis',
      'Conversation cleared. How may I assist you?'
    );
  });
}

// ============================================
// HISTORY
// ============================================

async function showHistory() {
  await loadSavedConversations();

  if (!savedConversations.length) {
    alert('No saved conversations found.');
    return;
  }

  const choices = savedConversations.map((item, index) =>
    `${index + 1}. ${item.title || 'Untitled conversation'}`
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
}

// ============================================
// INTERFACE CONTROLS
// ============================================

function setupControls() {
  const composer = $('composer');
  const mic = $('mic');
  const clapButton = $('clapButton');
  const input = $('input');

  composer?.addEventListener('submit', event => {
    event.preventDefault();
    sendMessage();
  });

  mic?.addEventListener('click', startListening);

  clapButton?.addEventListener('click', toggleClapDetection);

  if (input) {
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        event.preventDefault();
        sendMessage();
      }
    });

    // Stop JARVIS speaking as soon as the user interacts
    // with the text input.

    input.addEventListener('focus', () => {
      stopSpeaking(true);
    });

    input.addEventListener('pointerdown', () => {
      stopSpeaking(true);
    });

    input.addEventListener('input', () => {
      stopSpeaking(true);
    });
  }

  const historyButton = document.createElement('button');

  historyButton.id = 'historyButton';
  historyButton.type = 'button';
  historyButton.textContent = 'History';

  historyButton.addEventListener('click', showHistory);

  $('openSettings')?.parentElement?.appendChild(historyButton);

  setupGmailButtons();

  updateClapButton();
}

// ============================================
// START JARVIS
// ============================================

async function initialiseJarvis() {
  console.log('JARVIS V' + VERSION + ' starting...');

  setupControls();
  setupSettings();
  checkGmailCallback();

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

// ============================================
// INITIALISE
// ============================================

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initialiseJarvis);
} else {
  initialiseJarvis();
}
