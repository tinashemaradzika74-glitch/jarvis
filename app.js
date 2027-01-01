
'use strict';

// ============================================
// JARVIS V6.0
// Groq AI + Conversation Memory
// Weather + Web Search (Worker)
// Gmail Reading + Replies
// Google Calendar
// Spotify + Snapchat shortcuts
// Phone call confirmation
// Speech + Double-Clap Activation
// ============================================

const VERSION = '6.0';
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

function addActionLink(label, url, messageElement) {
  if (!messageElement) return;

  const link = document.createElement('a');
  link.textContent = label;
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.style.display = 'inline-block';
  link.style.margin = '8px 8px 4px 0';

  messageElement.appendChild(document.createElement('br'));
  messageElement.appendChild(link);
}

// ============================================
// JARVIS IMAGE ATTACHMENTS
// ============================================

let selectedImage = null;

function setupImageAttachments() {
  const galleryButton = $('galleryButton');
  const cameraButton = $('cameraButton');
  const galleryInput = $('galleryInput');
  const cameraInput = $('cameraInput');

  galleryButton?.addEventListener('click', () => {
    galleryInput?.click();
  });

  cameraButton?.addEventListener('click', () => {
    cameraInput?.click();
  });

  galleryInput?.addEventListener('change', event => {
    handleImageSelection(event);
  });

  cameraInput?.addEventListener('change', event => {
    handleImageSelection(event);
  });
}

async function handleImageSelection(event) {
  const file = event.target.files?.[0];

  if (!file) return;

  if (!file.type.startsWith('image/')) {
    addMessage('jarvis', 'Please select a valid image.');
    event.target.value = '';
    return;
  }

  try {
    const imageData = await new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Could not read image.'));

      reader.readAsDataURL(file);
    });

    const image = new Image();

    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error('Could not load image.'));
      image.src = imageData;
    });

    const maxDimension = 1280;
    const scale = Math.min(
      1,
      maxDimension / Math.max(image.width, image.height)
    );

    const canvas = document.createElement('canvas');

    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);

    const context = canvas.getContext('2d');

    if (!context) throw new Error('Image processing unavailable.');

    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    selectedImage = canvas.toDataURL('image/jpeg', 0.8);

    showImagePreview(selectedImage);

  } catch (error) {
    addMessage('jarvis', 'I could not prepare that image.');
    console.error(error);
  }

  event.target.value = '';
}

function showImagePreview(imageData) {
  let preview = $('imagePreview');

  if (!preview) {
    preview = document.createElement('div');
    preview.id = 'imagePreview';

    preview.style.cssText = `
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px;
      margin: 8px 0;
      border: 1px solid rgba(0, 220, 255, 0.4);
      border-radius: 12px;
      background: rgba(0, 220, 255, 0.06);
    `;

    $('composer')?.appendChild(preview);
  }

  preview.innerHTML = '';

  const thumbnail = document.createElement('img');
  thumbnail.src = imageData;
  thumbnail.alt = 'Image selected for JARVIS';
  thumbnail.style.cssText = `
    width: 65px;
    height: 65px;
    object-fit: cover;
    border-radius: 8px;
  `;

  const label = document.createElement('span');
  label.textContent = 'Image ready to send';
  label.style.flex = '1';

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.textContent = '✕';
  remove.setAttribute('aria-label', 'Remove image');

  remove.addEventListener('click', clearSelectedImage);

  preview.append(thumbnail, label, remove);
}

function clearSelectedImage() {
  selectedImage = null;

  $('imagePreview')?.remove();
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

  if (!busy) setState('idle');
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
      if (generation === speechGeneration) setState('speaking');
    };

    utterance.onend = () => {
      if (generation === speechGeneration) setState('idle');
      resolve();
    };

    utterance.onerror = () => {
      if (generation === speechGeneration) setState('idle');
      resolve();
    };

    speechSynthesis.speak(utterance);
  });
}

// ============================================
// SAVED CONVERSATIONS
// ============================================

async function loadSavedConversations() {
  if (!accessCode) return;

  try {
    const data = await apiRequest({ action: 'list_conversations' });
    savedConversations = data.conversations || [];
  } catch (error) {
    console.error('Memory error:', error);
  }
}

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
    console.error(error);
    addMessage('jarvis', 'I could not retrieve that conversation.');
  }
}

// ============================================
// CONNECTION STATUS
// ============================================

async function checkConnection() {
  const connection = $('connection');

  if (connection) connection.textContent = 'Connecting...';

  try {
    const response = await fetch(API_URL);

    if (!response.ok) throw new Error('Server unavailable');

    const data = await response.json();

    if (!data.ok) throw new Error('Health check failed');

    if (connection) connection.textContent = 'AI connected';

  } catch (error) {
    if (connection) connection.textContent = 'AI connection error';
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

          if (!response.ok) throw new Error('Weather unavailable');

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
            '°C. Humidity is ' + weather.relative_humidity_2m +
            '%. Wind speed is ' + weather.wind_speed_10m + ' km/h.'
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

    const data = await apiRequest({ action: 'gmail_recent' });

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
      'Selected: ' + (email.subject || 'No subject') +
      '\n\nWhat would you like your reply to say?'
    );
  }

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

    const approved = confirm(
      'JARVIS is ready to send this reply:\n\n' +
      text.trim() + '\n\nSend this reply?'
    );

    if (!approved) {
      resetGmailReply();
      return 'The reply was not sent.';
    }

    try {
      await apiRequest({
        action: 'gmail_reply',
        messageId,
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
    const data = await apiRequest({ action: 'gmail_recent' });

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
// GOOGLE CALENDAR
// ============================================

let calendarFlow = {
  step: null,
  title: null
};

function resetCalendarFlow() {
  calendarFlow = { step: null, title: null };
}

function formatCalendarDate(value) {
  if (!value) return 'Time not specified';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return String(value);

  return date.toLocaleString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

async function getCalendarEvents() {
  try {
    const data = await apiRequest({
      action: 'calendar_upcoming'
    });

    const events = data.events || [];

    if (!events.length) {
      return 'Your Google Calendar is connected, but I could not find any upcoming events in the next 30 days.';
    }

    return (
      'Here are your upcoming Google Calendar events:\n\n' +
      events.slice(0, 15).map((event, index) =>
        `${index + 1}. ${event.summary || 'Untitled event'}\n` +
        `Start: ${formatCalendarDate(event.start)}\n` +
        `End: ${formatCalendarDate(event.end)}` +
        (event.location ? `\nLocation: ${event.location}` : '')
      ).join('\n\n')
    );

  } catch (error) {
    return 'I could not access Google Calendar: ' + error.message +
      '\n\nCheck that Google is connected and Calendar permission was approved.';
  }
}

function parseLocalDateTime(text) {
  // Expected format: YYYY-MM-DD HH:MM
  const match = text.trim().match(
    /^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})$/
  );

  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);

  const date = new Date(year, month, day, hour, minute);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month ||
    date.getDate() !== day ||
    date.getHours() !== hour ||
    date.getMinutes() !== minute
  ) {
    return null;
  }

  return date;
}

async function handleCalendarFlow(text) {
  if (calendarFlow.step === 'title') {
    if (/^(cancel|stop|never mind)$/i.test(text.trim())) {
      resetCalendarFlow();
      return 'Calendar event creation cancelled.';
    }

    calendarFlow.title = text.trim();
    calendarFlow.step = 'datetime';

    return (
      'When should I schedule "' + calendarFlow.title + '"?\n\n' +
      'Enter the date and time in this format:\n' +
      '2027-01-05 14:30\n\n' +
      'This uses your iPhone local time.'
    );
  }

  if (calendarFlow.step === 'datetime') {
    if (/^(cancel|stop|never mind)$/i.test(text.trim())) {
      resetCalendarFlow();
      return 'Calendar event creation cancelled.';
    }

    const start = parseLocalDateTime(text);

    if (!start) {
      return 'I could not understand that date. Please use YYYY-MM-DD HH:MM, for example 2027-01-05 14:30.';
    }

    if (start.getTime() <= Date.now()) {
      return 'That time is in the past. Please enter a future date and time.';
    }

    const end = new Date(start.getTime() + 60 * 60 * 1000);

    const approved = confirm(
      'Create this Google Calendar event?\n\n' +
      'Title: ' + calendarFlow.title + '\n' +
      'Start: ' + formatCalendarDate(start.toISOString()) + '\n' +
      'End: ' + formatCalendarDate(end.toISOString()) +
      '\n\nThe event will be one hour long.'
    );

    if (!approved) {
      resetCalendarFlow();
      return 'The calendar event was not created.';
    }

    try {
      await apiRequest({
        action: 'calendar_create',
        title: calendarFlow.title,
        start: start.toISOString(),
        end: end.toISOString()
      });

      resetCalendarFlow();
      return 'Your event has been added to Google Calendar successfully.';

    } catch (error) {
      resetCalendarFlow();
      return 'I could not create the calendar event: ' + error.message;
    }
  }

  return null;
}

function startCalendarCreation() {
  calendarFlow = {
    step: 'title',
    title: null
  };

  return 'What should I call the calendar event? You can say cancel at any time.';
}

// ============================================
// SPOTIFY
// ============================================

function spotifySearch(text) {
  const query = text
    .replace(/\b(search|find|look for|play|open|on|spotify|song|music|artist)\b/gi, '')
    .trim();

  if (!query) {
    return {
      reply: 'Opening Spotify. You can search for music in the app.',
      url: 'https://open.spotify.com/'
    };
  }

  return {
    reply: 'I found the Spotify search page for ' + query +
      '. Open it to choose what you want to listen to.',
    url: 'https://open.spotify.com/search/' + encodeURIComponent(query)
  };
}

// ============================================
// SNAPCHAT
// ============================================

function openSnapchat() {
  return {
    reply: 'You can open Snapchat using the link below.',
    url: 'https://www.snapchat.com/'
  };
}

// ============================================
// PHONE CALLS
// ============================================

let jarvisContacts = [];

function loadJarvisContacts() {
  try {
    jarvisContacts = JSON.parse(
      localStorage.getItem('jarvisContacts') || '[]'
    );
  } catch {
    jarvisContacts = [];
  }
}

function saveJarvisContacts() {
  localStorage.setItem(
    'jarvisContacts',
    JSON.stringify(jarvisContacts)
  );
}

function manageJarvisContacts() {
  loadJarvisContacts();

  const choice = prompt(
    'JARVIS CONTACTS\n\n' +
    '1. Add contact\n' +
    '2. View contacts\n' +
    '3. Delete contact\n\n' +
    'Enter 1, 2 or 3:'
  );

  if (choice === '1') {
    const name = prompt('Enter contact name:');
    if (!name || !name.trim()) return;

    const number = prompt('Enter phone number:');
    if (!number || !/^\+?\d{7,15}$/.test(
      number.trim().replace(/[^\d+]/g, '')
    )) {
      alert('Please enter a valid phone number.');
      return;
    }

    jarvisContacts.push({
      name: name.trim(),
      number: number.trim().replace(/[^\d+]/g, '')
    });

    saveJarvisContacts();
    alert(name + ' saved in JARVIS Contacts.');
  }

  else if (choice === '2') {
    alert(
      jarvisContacts.length
        ? jarvisContacts.map(c => c.name).join('\n')
        : 'No contacts saved yet.'
    );
  }

  else if (choice === '3') {
    const name = prompt('Enter the name to delete:');
    if (!name) return;

    const before = jarvisContacts.length;

    jarvisContacts = jarvisContacts.filter(
      c => c.name.toLowerCase() !== name.trim().toLowerCase()
    );

    saveJarvisContacts();

    alert(
      before === jarvisContacts.length
        ? 'Contact not found.'
        : 'Contact deleted.'
    );
  }
}

loadJarvisContacts();

let phoneFlow = {
  step: null,
  number: null
};

function resetPhoneFlow() {
  phoneFlow = { step: null, number: null };
}

async function handlePhoneFlow(text) {
  if (phoneFlow.step === 'number') {
    if (/^(cancel|stop|never mind)$/i.test(text.trim())) {
      resetPhoneFlow();
      return { reply: 'The call was cancelled.' };
    }

    const number = text.trim().replace(/[^\d+]/g, '');

    if (!/^\+?\d{7,15}$/.test(number)) {
      return {
        reply: 'Please enter a valid phone number, including the country code if needed, or say cancel.'
      };
    }

    phoneFlow.number = number;
    phoneFlow.step = 'confirm';

    return {
      reply: 'You entered ' + number +
        '. Confirm that you want to open the iPhone call screen.',
      confirmCall: true
    };
  }

  return null;
}

// ============================================
// LOCAL COMMANDS
// ============================================

async function handleLocalCommand(text) {
  const clean = text.trim();

  // Continue active workflows

  if (gmailReplyFlow.step) {
    if (/^(cancel|stop|never mind)$/i.test(clean)) {
      resetGmailReply();
      return 'Gmail reply cancelled.';
    }

    return await handleGmailReplyStep(clean);
  }

  if (calendarFlow.step) {
    return await handleCalendarFlow(clean);
  }

  if (phoneFlow.step === 'number') {
    return await handlePhoneFlow(clean);
  }

  // Gmail reply

  const replyRequest =
    /\b(reply|respond|send a reply|write back)\b/i.test(clean) &&
    /\b(email|emails|gmail|inbox|mail|message|messages)\b/i.test(clean);

  if (replyRequest) return await startGmailReply();

  // Gmail reading

  const gmailRequest =
    /\b(email|emails|gmail|inbox|mail|message|messages|verification|verify|confirmation)\b/i.test(clean) &&
    /\b(check|read|show|find|look|search|see|received|arrived|got|have|any|new|whether|if)\b/i.test(clean);

  if (gmailRequest) {
    try {
      const data = await apiRequest({ action: 'gmail_recent' });

      if (!data.emails || data.emails.length === 0) {
        return 'I could not find any recent emails.';
      }

      const matches = data.emails.filter(email =>
        /verification|verify|confirmation|confirm|security|sign.?in|login/i.test(
          (email.subject || '') + ' ' + (email.from || '')
        )
      );

      if (/\b(verification|verify|confirmation|confirm)\b/i.test(clean)) {
        if (!matches.length) {
          return 'I checked your recent emails but found no obvious verification or confirmation email.';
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

  // Google Calendar: view events

  if (
    /\b(calendar|schedule|appointments|upcoming events)\b/i.test(clean) &&
    /\b(check|show|read|view|what|list|upcoming|next|my|see)\b/i.test(clean)
  ) {
    return await getCalendarEvents();
  }

  // Google Calendar: create event

  if (
    /\b(create|add|make|schedule|book)\b/i.test(clean) &&
    /\b(calendar|event|appointment|meeting|reminder)\b/i.test(clean)
  ) {
    return startCalendarCreation();
  }

  // Spotify

  if (/\bspotify\b/i.test(clean)) {
    const result = spotifySearch(clean);
    return result;
  }

  // Snapchat

  if (/\bsnapchat\b/i.test(clean)) {
    return openSnapchat();
  }

  // Phone call

  
if (
  /\b(call|phone|ring)\b/i.test(clean) &&
  !/\b(calendar|meeting|video call)\b/i.test(clean)
) {
  loadJarvisContacts();

  const matchingContacts = jarvisContacts.filter(contact =>
    clean.toLowerCase().includes(contact.name.toLowerCase())
  );

  if (matchingContacts.length === 1) {
    phoneFlow = {
      step: 'confirm',
      number: matchingContacts[0].number
    };

    return {
      reply: 'I found ' + matchingContacts[0].name +
        ' in your JARVIS Contacts. Do you want me to open the call screen?',
      confirmCall: true
    };
  }

  if (matchingContacts.length > 1) {
    return {
      reply: 'I found more than one matching contact. Please say their full name.'
    };
  }

  phoneFlow = { step: 'number', number: null };

  return {
    reply: 'I could not find that saved contact. What phone number would you like to call?'
  };
}


  // Weather

  if (/\b(weather|temperature|forecast|raining|snowing)\b/i.test(clean)) {
    return await getWeather();
  }

  // Time

  if (/\b(what time|current time|time is it)\b/i.test(clean)) {
    return 'The current time is ' +
      new Date().toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit'
      }) + '.';
  }

  // Date

  if (/\b(what date|today's date|what day is it)\b/i.test(clean)) {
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


async function getReply(text, imageData = null) {
  if (!accessCode) {
    throw new Error('Access code missing. Refresh the page.');
  }

  const messages = conversation.map(message => ({
    role: message.role,
    content: message.content
  }));

  // Attach the image to the latest user message.
  if (imageData && messages.length > 0) {
    const lastMessage = messages[messages.length - 1];

    if (lastMessage.role === 'user') {
      lastMessage.content = [
        {
          type: 'text',
          text: text || 'Please analyse this image.'
        },
        {
          type: 'image_url',
          image_url: {
            url: imageData
          }
        }
      ];
    }
  }

  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + accessCode
    },
    body: JSON.stringify({
      messages,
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


// ============================================
// SEND MESSAGE
// ============================================

let busy = false;

async function sendMessage() {
  const input = $('input');

  if (!input || busy) return;

  const text = input.value.trim();
  const imageToSend = selectedImage;

  // Allow image-only messages.
  if (!text && !imageToSend) return;

  const messageText = text || 'Please analyse this image.';

  input.value = '';
  speechInterrupted = false;

  // Keep the conversation history text-only.
  const savedUserText = imageToSend
    ? messageText + ' [Image attached]'
    : messageText;

  addMessage('user', savedUserText);
  remember('user', savedUserText);

  // Clear the selected image after capturing it.
  if (imageToSend) {
    clearSelectedImage();
  }

  busy = true;
  setState('thinking');

  try {
    let reply;
    let action = null;

    // Image requests go directly to the AI vision model.
    if (imageToSend) {
      reply = await getReply(messageText, imageToSend);
    } else {
      const localReply = await handleLocalCommand(text);

      if (localReply !== null) {
        if (typeof localReply === 'object' && localReply.reply) {
          reply = localReply.reply;
          action = localReply;
        } else {
          reply = localReply;
        }
      } else {
        reply = await getReply(text);
      }
    }

    remember('assistant', reply);

    // SAVE THE COMPLETE CONVERSATION
    try {
      const saved = await apiRequest({
        action: 'save_conversation',
        conversationId: currentConversationId,
        messages: conversation
      });

      if (saved.conversationId) {
        currentConversationId = saved.conversationId;

        localStorage.setItem(
          'jarvis-current-conversation',
          currentConversationId
        );
      }
    } catch (error) {
      console.error('Conversation saving error:', error);
    }

    const messageElement = addMessage('jarvis', reply);

    if (action?.url) {
      addActionLink('Open', action.url, messageElement);
    }

    if (action?.confirmCall) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = 'Confirm and open call screen';

      button.addEventListener('click', () => {
        const number = phoneFlow.number;

        if (!number) return;

        const approved = confirm(
          'Open the iPhone call screen for ' + number + '?'
        );

        if (approved) {
          window.location.href = 'tel:' + number;
        }

        resetPhoneFlow();
      });

      messageElement?.appendChild(document.createElement('br'));
      messageElement?.appendChild(button);
    }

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
    addMessage('jarvis', 'Voice recognition is not supported in this browser.');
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

  button.setAttribute('aria-pressed', String(clapDetectorActive));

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
    addMessage('jarvis', 'Microphone access is unavailable in this browser.');
    return;
  }

  try {
    clapStream = await navigator.mediaDevices.getUserMedia({ audio: true });

    const AudioContext =
      window.AudioContext || window.webkitAudioContext;

    if (!AudioContext) {
      throw new Error('Audio detection is not supported.');
    }

    clapAudioContext = new AudioContext();
    await clapAudioContext.resume();

    const source = clapAudioContext.createMediaStreamSource(clapStream);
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
        peak = Math.max(peak, Math.abs(data[i] - 128) / 128);
      }

      const now = Date.now();

      if (peak > 0.55 && now - lastClapTime > 180) {
        if (lastClapTime && now - lastClapTime < 900) {
          stopClapDetection();

          setTimeout(() => startListening(), 350);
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
// GOOGLE CONNECTION
// ============================================

async function connectGoogle() {
  try {
    const data = await apiRequest({
      action: 'google_oauth_start'
    });

    if (!data.authUrl) {
      throw new Error('Could not start Google sign-in.');
    }

    window.location.href = data.authUrl;

  } catch (error) {
    addMessage('jarvis', 'Google connection error: ' + error.message);
  }
}

// Keep the old function name working
async function connectGmail() {
  return connectGoogle();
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
// GOOGLE SETTINGS BUTTONS
// ============================================

function setupGoogleButtons() {
  const dialog = $('settings');
  if (!dialog) return;

  // Prevent duplicate dashboard
  if ($('integrationsHub')) return;

  const hub = document.createElement('div');
  hub.id = 'integrationsHub';

  hub.style.cssText = `
    margin-top: 20px;
    padding: 15px;
    border-radius: 14px;
    background: rgba(128,128,128,0.10);
    width: 100%;
    box-sizing: border-box;
  `;

  const heading = document.createElement('h3');
  heading.textContent = 'Integrations Hub';
  heading.style.cssText = 'margin: 0 0 6px;';
  hub.appendChild(heading);

  const description = document.createElement('p');
  description.textContent =
    'Manage the services available to JARVIS.';
  description.style.cssText =
    'font-size: 13px; opacity: 0.7; margin: 0 0 15px;';
  hub.appendChild(description);

  function addService(name, status, buttonText, callback, id) {
    const card = document.createElement('div');

    card.style.cssText = `
      padding: 12px;
      margin-bottom: 10px;
      border-radius: 10px;
      background: rgba(128,128,128,0.12);
    `;

    const title = document.createElement('strong');
    title.textContent = name;

    const statusText = document.createElement('p');
    statusText.textContent = status;
    statusText.style.cssText =
      'font-size: 12px; opacity: 0.7; margin: 4px 0 9px;';

    card.appendChild(title);
    card.appendChild(statusText);

    if (buttonText && callback) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = buttonText;
      if (id) button.id = id;

      button.style.cssText = `
        width: 100%;
        padding: 10px;
        border-radius: 8px;
        margin-top: 3px;
        cursor: pointer;
      `;

      button.addEventListener('click', callback);
      card.appendChild(button);
    }

    hub.appendChild(card);
  }

  // Google / Gmail
  addService(
    'Google – Gmail',
    'Uses your shared Google account connection.',
    'Connect / Reconnect Google',
    connectGoogle,
    'connectGmail'
  );

  addService(
    'Gmail Inbox',
    'Check your emails through JARVIS.',
    'Check Gmail Inbox',
    checkGmail,
    'checkGmail'
  );

  // Google Calendar
  addService(
    'Google Calendar',
    'Uses the same Google account connection.',
    'Check Google Calendar',
    async () => {
      const reply = await getCalendarEvents();
      addMessage('jarvis', reply);
    },
    'checkCalendar'
  );

  // Spotify shortcut
  addService(
    'Spotify',
    'Shortcut available – full account control is not connected.',
    'Open Spotify',
    () => {
      window.open('https://open.spotify.com/', '_blank');
    }
  );

  // Snapchat shortcut
  addService(
    'Snapchat',
    'Shortcut available – Snapchat account integration is not connected.',
    'Open Snapchat',
    () => {
      window.open('https://www.snapchat.com/', '_blank');
    }
  );

  // Phone
  addService(
    'Phone',
    'Available through your iPhone calling screen.',
    'Start Phone Call',
    () => {
      const number = prompt('Enter the phone number:');
      if (!number) return;

      if (confirm('Open your iPhone calling screen for ' + number + '?')) {
        window.location.href = 'tel:' + number.replace(/[^0-9+]/g, '');
      }
    }
  );

  // Contacts
  
addService(
  'JARVIS Contacts',
  'Save and manage contacts for voice calling.',
  'Manage Contacts',
  manageJarvisContacts
);


  dialog.appendChild(hub);
}


// ============================================
// GOOGLE CALLBACK
// ============================================

function checkGoogleCallback() {
  const params = new URLSearchParams(window.location.search);
  const status = params.get('gmail');

  if (!status) return;

  if (status === 'connected') {
    addMessage(
      'jarvis',
      'Google authorisation completed. Gmail and any approved Calendar permissions are ready to use.'
    );
  } else {
    addMessage('jarvis', 'Google connection was unsuccessful. Please try again.');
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
async function renderSidebarHistory() {
  const list = $('historyItems');
  const search = $('historySearch');

  if (!list) return;

  await loadSavedConversations();

  const query = (search?.value || '').toLowerCase();

  const filtered = savedConversations.filter(item =>
    (item.title || 'Untitled conversation')
      .toLowerCase()
      .includes(query)
  );

  list.innerHTML = '';

  if (!filtered.length) {
    const empty = document.createElement('p');
    empty.className = 'history-empty';
    empty.textContent = query
      ? 'No matching conversations.'
      : 'Your conversations will appear here.';

    list.appendChild(empty);
    return;
  }

  filtered.forEach(item => {
    const button = document.createElement('button');

    button.type = 'button';
    button.textContent = item.title || 'Untitled conversation';

    button.addEventListener('click', async () => {
      if (busy) return;

      $('sidebar')?.classList.remove('open');

      await openSavedConversation(item.id);
    });

    list.appendChild(button);
  });
}
function setupSettings() {
  const dialog = $('settings');
  const sir = $('sirToggle');
  const sidebar = $('sidebar');

  if (sir) {
    sir.checked = settings.useSir;

    sir.addEventListener('change', () => {
      settings.useSir = sir.checked;
      saveSettings();
    });
  }

  // SETTINGS
  $('openSettings')?.addEventListener('click', () => {
    dialog?.showModal();
  });

  $('closeSettings')?.addEventListener('click', () => {
    dialog?.close();
  });

  // SIDEBAR OPEN AND CLOSE
  $('sidebarToggle')?.addEventListener('click', () => {
    sidebar?.classList.toggle('open');
    renderSidebarHistory();
  });

  $('closeSidebar')?.addEventListener('click', () => {
    sidebar?.classList.remove('open');
  });

  // SEARCH CONVERSATIONS
  $('historySearch')?.addEventListener('input', () => {
    renderSidebarHistory();
  });

  // NEW CONVERSATION
  $('newConversation')?.addEventListener('click', () => {
    if (busy) return;

    conversation = [];
    currentConversationId = null;

    localStorage.removeItem('jarvis-current-conversation');

    const chat = $('chat');
    if (chat) chat.innerHTML = '';

    resetGmailReply();
    resetCalendarFlow();
    resetPhoneFlow();
    stopSpeaking();

    if (listening && recognition) recognition.stop();

    addMessage(
      'jarvis',
      'New conversation started. How may I assist you?'
    );

    setState('idle');

    sidebar?.classList.remove('open');
    dialog?.close();
  });

  // CLEAR CHAT
  $('clearChat')?.addEventListener('click', () => {
    const chat = $('chat');

    if (chat) chat.innerHTML = '';

    conversation = [];
    currentConversationId = null;

    localStorage.removeItem('jarvis-current-conversation');

    resetGmailReply();
    resetCalendarFlow();
    resetPhoneFlow();
    stopSpeaking();

    if (listening && recognition) recognition.stop();

    addMessage(
      'jarvis',
      'Conversation cleared. How may I assist you?'
    );

    setState('idle');
    dialog?.close();
  });

  // LOAD HISTORY
  renderSidebarHistory();
}

// ============================================
// HISTORY
// ============================================

async function showHistory() {
  await loadSavedConversations();

  let historyDialog = $('historyDialog');

  // Create the history screen if it doesn't exist
  if (!historyDialog) {
    historyDialog = document.createElement('dialog');
    historyDialog.id = 'historyDialog';

    historyDialog.innerHTML = `
      <h2>Conversation History</h2>

      <div id="historyList"></div>

      <button type="button" id="closeHistory">
        Back
      </button>
    `;

    document.body.appendChild(historyDialog);

    $('closeHistory').addEventListener('click', () => {
      historyDialog.close();
    });
  }

  const historyList = $('historyList');
  historyList.innerHTML = '';

  if (!savedConversations.length) {
    historyList.textContent = 'No saved conversations yet.';
  } else {
    savedConversations.forEach((item) => {
      const button = document.createElement('button');

      button.type = 'button';
      button.textContent =
        item.title || 'Untitled conversation';

      button.style.display = 'block';
      button.style.width = '100%';
      button.style.marginBottom = '10px';

      button.addEventListener('click', async () => {
        historyDialog.close();
        await openSavedConversation(item.id);
      });

      historyList.appendChild(button);
    });
  }

  historyDialog.showModal();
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

    input.addEventListener('focus', () => stopSpeaking(true));
    input.addEventListener('pointerdown', () => stopSpeaking(true));
    input.addEventListener('input', () => stopSpeaking(true));
  }

  if (!$('historyButton')) {
    const historyButton = document.createElement('button');

    historyButton.id = 'historyButton';
    historyButton.type = 'button';
    historyButton.textContent = 'History';
    historyButton.addEventListener('click', showHistory);

    $('openSettings')?.parentElement?.appendChild(historyButton);
  }
  setupImageAttachments();
  setupGoogleButtons();
  updateClapButton();
}

// ============================================
// START JARVIS
// ============================================

async function initialiseJarvis() {
  console.log('JARVIS V' + VERSION + ' starting...');

  setupControls();
  setupSettings();
  checkGoogleCallback();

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
