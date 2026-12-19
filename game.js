'use strict';

const ROOMS = [
  { id: 'hall', name: 'Front Hall', short: 'FRONT HALL', detail: 'A narrow hall. Wallpaper peels in long, damp strips.', cover: false },
  { id: 'living', name: 'Living Room', short: 'LIVING ROOM', detail: 'Dusty chairs face a cold, empty fireplace.', cover: false },
  { id: 'kitchen', name: 'Kitchen', short: 'KITCHEN', detail: 'A glass on the counter trembles though the air is still.', cover: false },
  { id: 'nursery', name: 'Nursery', short: 'NURSERY', detail: 'A music box turns slowly by itself. The tune is incomplete.', cover: true },
  { id: 'bath', name: 'Bathroom', short: 'BATHROOM', detail: 'The mirror is clouded from the inside.', cover: true },
  { id: 'cellar', name: 'Cellar', short: 'CELLAR', detail: 'The stairs descend into a smell like wet earth.', cover: false }
];
const TOOLS = [
  { id: 'emf', name: 'EMF READER', sub: 'Electromagnetic field', icon: '⌁', evidence: 'EMF Level 5' },
  { id: 'temp', name: 'THERMOMETER', sub: 'Surface temperature', icon: '♧', evidence: 'Freezing Temperatures' },
  { id: 'uv', name: 'UV LIGHT', sub: 'Trace residue', icon: '✳', evidence: 'Ultraviolet Traces' },
  { id: 'spirit', name: 'SPIRIT BOX', sub: 'Electronic voice', icon: '▰', evidence: 'Spirit Box Response' }
];
const ENTITIES = [
  { id: 'wraith', name: 'Wraith', clues: ['EMF Level 5', 'Freezing Temperatures', 'Spirit Box Response'], description: 'A wandering presence. It leaves no prints, only a cold trail.' },
  { id: 'phantom', name: 'Phantom', clues: ['EMF Level 5', 'Ultraviolet Traces', 'Spirit Box Response'], description: 'A watcher drawn to attention. Its outline slips from photographs.' },
  { id: 'shade', name: 'Shade', clues: ['Freezing Temperatures', 'Ultraviolet Traces', 'Spirit Box Response'], description: 'A patient shadow. It moves only when it thinks you are alone.' }
];
const state = {
  started: false, ended: false, room: 'hall', ghostRoom: 'nursery', entity: null,
  selectedTool: 'emf', selectedEntity: null, flashlight: true, sanity: 100,
  activity: 1, elapsed: 0, evidence: [], notes: [], visited: new Set(['hall']),
  hunt: false, scanCount: 0, ambient: false, audio: null
};

const $ = (selector) => document.querySelector(selector);
const briefing = $('#briefing');
const dashboard = $('#dashboard');
const scene = $('#scene');

function initCase() {
  state.entity = ENTITIES[Math.floor(Math.random() * ENTITIES.length)];
  state.ghostRoom = ROOMS.filter((room) => room.id !== 'hall')[Math.floor(Math.random() * (ROOMS.length - 1))].id;
  state.selectedTool = 'emf'; state.selectedEntity = null; state.flashlight = true;
  state.sanity = 100; state.activity = 1; state.elapsed = 0; state.evidence = [];
  state.notes = []; state.visited = new Set(['hall']); state.hunt = false;
  state.scanCount = 0; state.started = true; state.ended = false;
  $('#caseboard').classList.add('hidden');
  briefing.classList.add('hidden'); $('#resultScreen').classList.add('hidden'); dashboard.classList.remove('hidden');
  addNote('You enter the residence. The signal is faint.', false);
  render();
}

function render() {
  const room = ROOMS.find((item) => item.id === state.room);
  $('#roomName').textContent = room.short;
  $('#roomDescription').textContent = room.detail;
  $('#sanityValue').textContent = Math.max(0, Math.round(state.sanity));
  $('#sanityMeter').style.width = `${Math.max(0, state.sanity)}%`;
  $('#sanityMeter').style.background = state.sanity < 30 ? '#c97963' : state.sanity < 60 ? '#c4a16d' : '#b4c28e';
  $('#clock').textContent = clockText();
  $('#activityLabel').textContent = state.activity < 2 ? 'LOW' : state.activity < 4 ? 'ELEVATED' : 'DANGEROUS';
  $('#signalBars').querySelectorAll('i').forEach((bar, index) => bar.classList.toggle('lit', index < state.activity));
  $('#flashlightButton').classList.toggle('active', state.flashlight);
  $('#flashlightStatus').textContent = state.flashlight ? 'ON · steady' : 'OFF · lights out';
  $('#darknessLabel').textContent = state.flashlight ? '◉ LIGHT ON' : '◌ LIGHTS OUT';
  scene.classList.toggle('light-off', !state.flashlight);
  scene.classList.toggle('haunted', state.room === state.ghostRoom && state.activity >= 3);
  $('#sceneMessage').innerHTML = sceneMessage(room);
  $('#roomMap').innerHTML = ROOMS.map((item) => `<button class="room-card ${state.room === item.id ? 'current' : ''} ${state.visited.has(item.id) ? 'visited' : ''}" data-room="${item.id}" ${state.hunt ? 'disabled' : ''}><span class="room-card-name">${item.name}</span><small>${state.visited.has(item.id) ? 'VISITED' : 'UNEXPLORED'}${item.cover ? ' · COVER' : ''}</small></button>`).join('');
  $('#toolGrid').innerHTML = TOOLS.map((tool, index) => `<button class="tool-card ${state.selectedTool === tool.id ? 'selected' : ''} ${state.evidence.includes(tool.evidence) ? 'found' : ''}" data-tool="${tool.id}" ${state.hunt ? 'disabled' : ''}><kbd>${index + 1}</kbd><span class="tool-icon">${tool.icon}</span><strong>${tool.name}</strong><small>${tool.sub}</small></button>`).join('');
  $('#evidenceCount').textContent = `${state.evidence.length} / 3`;
  $('#caseFileCount').textContent = `${state.evidence.length}/3`;
  $('#mobileCaseButton').querySelector('span').textContent = `${state.evidence.length} / 3`;
  $('#evidenceList').innerHTML = state.evidence.length ? state.evidence.map((clue) => `<div class="evidence-item"><i>✳</i><strong>${clue}</strong><small>CONFIRMED</small></div>`).join('') : '<div class="evidence-empty">No evidence logged yet.<br>Take readings in different rooms.</div>';
  $('#ghostList').innerHTML = ENTITIES.map((entity) => {
    const missing = entity.clues.filter((clue) => !state.evidence.includes(clue));
    const eliminated = state.evidence.some((clue) => !entity.clues.includes(clue));
    return `<button class="ghost-option ${state.selectedEntity === entity.id ? 'selected' : ''} ${eliminated ? 'eliminated' : ''}" data-entity="${entity.id}" ${state.hunt ? 'disabled' : ''}><strong>${entity.name}</strong><span>${eliminated ? 'RULED OUT' : state.evidence.length ? `${missing.length} SIGN ${missing.length === 1 ? 'LEFT' : 'S'} TO CONFIRM` : 'UNCONFIRMED'}</span></button>`;
  }).join('');
  $('#notesList').innerHTML = state.notes.map((note) => `<div class="note ${note.alert ? 'alert' : ''}"><time>${note.time}</time>${note.text}</div>`).join('');
  $('#logCount').textContent = String(state.notes.length).padStart(2, '0');
  $('#actionHint').textContent = state.selectedTool === 'spirit' ? 'Spirit Box works best with the flashlight off.' : 'Take readings in the room where the signal is strongest.';
  $('#huntOverlay').classList.toggle('hidden', !state.hunt);
  $('#scanButton').disabled = state.hunt;
  $('#identifyButton').disabled = state.hunt;
}

function sceneMessage(room) {
  if (state.room === state.ghostRoom && state.activity >= 4) return '<span class="scene-symbol">◌</span><p>The air shifts. Something is close.</p>';
  if (state.room === state.ghostRoom && state.evidence.length) return '<span class="scene-symbol">⌁</span><p>The signal is coming from this room.</p>';
  if (state.room === state.ghostRoom) return '<span class="scene-symbol">⌁</span><p>The house is holding its breath.</p>';
  if (state.visited.has(room.id) && room.id !== 'hall') return '<span class="scene-symbol">·</span><p>Only silence answers.</p>';
  return '<span class="scene-symbol">⌁</span><p>The house is holding its breath.</p>';
}

function clockText() {
  const total = 17 + state.elapsed * 2;
  const hours = 2 + Math.floor(total / 60);
  const minutes = total % 60;
  return `${String(hours > 12 ? hours - 12 : hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')} AM`;
}

function addNote(text, alert = false) {
  const total = 17 + state.elapsed * 2;
  const time = `02:${String(total % 60).padStart(2, '0')}`;
  state.notes.unshift({ text, time, alert });
  state.notes = state.notes.slice(0, 12);
}

function advanceTime() {
  state.elapsed += 1;
  state.sanity = Math.max(0, state.sanity - (state.flashlight ? 1.3 : 4.2));
  if (Math.random() < 0.37) state.activity = Math.min(5, state.activity + 1);
  else if (Math.random() < 0.25) state.activity = Math.max(1, state.activity - 1);
}

function moveTo(roomId) {
  if (state.hunt || roomId === state.room) return;
  const room = ROOMS.find((item) => item.id === roomId);
  state.room = roomId;
  const firstVisit = !state.visited.has(roomId);
  state.visited.add(roomId);
  advanceTime();
  if (state.room === state.ghostRoom) {
    state.activity = Math.min(5, state.activity + 1);
    addNote(firstVisit ? `Signal spike detected in the ${room.name.toLowerCase()}.` : `The signal grows stronger in the ${room.name.toLowerCase()}.`, true);
  } else if (firstVisit) addNote(`Entered the ${room.name.toLowerCase()}. No clear response.`, false);
  else addNote(`Returned to the ${room.name.toLowerCase()}.`, false);
  render();
  maybeHunt();
}

function takeReading() {
  if (state.hunt) return;
  const tool = TOOLS.find((item) => item.id === state.selectedTool);
  state.scanCount += 1;
  advanceTime();
  if (state.room !== state.ghostRoom) {
    addNote(`${tool.name} gives no reading in this room.`, false);
  } else if (tool.id === 'spirit' && state.flashlight) {
    addNote('The Spirit Box crackles. Try again with the flashlight off.', false);
  } else if (state.entity.clues.includes(tool.evidence) && !state.evidence.includes(tool.evidence)) {
    state.evidence.push(tool.evidence);
    state.activity = Math.min(5, state.activity + 1);
    addNote(`Confirmed: ${tool.evidence.toLowerCase()}.`, true);
  } else if (state.entity.clues.includes(tool.evidence)) {
    addNote(`${tool.name} confirms the earlier reading.`, false);
  } else {
    addNote(`${tool.name} shows no unusual trace.`, false);
    if (tool.id === 'spirit' && !state.flashlight) addNote('Nothing answers from the dark.', false);
  }
  render();
  maybeHunt();
}

function maybeHunt() {
  if (state.ended || state.hunt) return;
  const threshold = state.sanity < 18 ? 0.38 : state.sanity < 32 ? 0.15 : 0;
  if (threshold && Math.random() < threshold) {
    state.hunt = true;
    state.activity = 5;
    addNote('The signal overwhelms your equipment. HUNT IN PROGRESS.', true);
    render();
  }
}

function escape(hide) {
  if (!state.hunt) return;
  const room = ROOMS.find((item) => item.id === state.room);
  const safe = hide && room.cover;
  state.hunt = false;
  if (safe) {
    state.sanity = Math.max(0, state.sanity - 8);
    state.activity = 2;
    addNote(`You hide in the ${room.name.toLowerCase()}. Footsteps pass.`, true);
    render();
  } else if (!hide) {
    state.room = 'hall';
    state.visited.add('hall');
    state.sanity = Math.max(0, state.sanity - 18);
    state.activity = 2;
    addNote('You make it outside before the door slams shut.', true);
    render();
  } else {
    addNote('There is nowhere to hide. The signal is closing in.', true);
    endCase(false, 'The presence found you before you could get clear.');
  }
}

function identify() {
  if (!state.selectedEntity || state.hunt) {
    addNote('Select an entity profile before submitting.', true);
    render();
    return;
  }
  if (state.selectedEntity === state.entity.id) {
    endCase(true, `${state.entity.name} confirmed. The evidence fits the pattern. You leave the Haunted Residence with the case closed.`);
  } else {
    endCase(false, `Incorrect identification. The presence was a ${state.entity.name}. The remaining evidence pointed to the truth.`);
  }
}

function leaveSite() {
  if (state.hunt) return;
  if (state.selectedEntity) {
    const correct = state.selectedEntity === state.entity.id;
    endCase(correct, correct ? `You identified the ${state.entity.name} and made it out before the activity turned. The case is closed.` : `You left before you could be certain. It was a ${state.entity.name}; your identification was wrong.`);
  } else {
    endCase(false, 'You left without an identification. The presence is still in the house, and the case remains open.');
  }
}

function endCase(success, message) {
  state.ended = true; state.hunt = false;
  dashboard.classList.add('hidden');
  const result = $('#resultScreen');
  result.classList.remove('hidden');
  $('#resultMark').textContent = success ? '✓' : '×';
  $('#resultMark').classList.toggle('failure', !success);
  $('#resultEyebrow').textContent = success ? 'CASE CLOSED' : 'INVESTIGATION ENDED';
  $('#resultTitle').textContent = success ? 'You made it out.' : 'The house keeps its secrets.';
  $('#resultCopy').textContent = message;
  $('#resultStats').innerHTML = `<div><span>ENTITY</span><strong>${state.entity.name}</strong></div><div><span>EVIDENCE</span><strong>${state.evidence.length} / 3</strong></div><div><span>COMPOSURE</span><strong>${Math.round(state.sanity)}%</strong></div>`;
}

function toggleSound() {
  state.ambient = !state.ambient;
  $('#soundButton').classList.toggle('sound-on', state.ambient);
  $('#soundButton').textContent = state.ambient ? '♫' : '♫';
  if (!state.audio) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (AudioContext) {
      state.audio = new AudioContext();
      const oscillator = state.audio.createOscillator();
      const gain = state.audio.createGain();
      oscillator.type = 'sine'; oscillator.frequency.value = 48;
      gain.gain.value = 0;
      oscillator.connect(gain); gain.connect(state.audio.destination); oscillator.start();
      state.audioGain = gain;
    }
  }
  if (state.audioGain) {
    state.audio.resume();
    state.audioGain.gain.setTargetAtTime(state.ambient ? 0.018 : 0, state.audio.currentTime, .35);
  }
}

$('#startButton').addEventListener('click', initCase);
$('#againButton').addEventListener('click', () => { state.started = false; $('#resultScreen').classList.add('hidden'); briefing.classList.remove('hidden'); });
$('#roomMap').addEventListener('click', (event) => { const button = event.target.closest('[data-room]'); if (button) moveTo(button.dataset.room); });
$('#toolGrid').addEventListener('click', (event) => { const button = event.target.closest('[data-tool]'); if (!button || state.hunt) return; state.selectedTool = button.dataset.tool; render(); });
$('#ghostList').addEventListener('click', (event) => { const button = event.target.closest('[data-entity]'); if (!button || state.hunt) return; state.selectedEntity = button.dataset.entity; render(); });
$('#scanButton').addEventListener('click', takeReading);
$('#flashlightButton').addEventListener('click', () => { if (state.hunt) return; state.flashlight = !state.flashlight; addNote(`Flashlight ${state.flashlight ? 'on' : 'off'}.`, false); render(); });
$('#identifyButton').addEventListener('click', identify);
$('#leaveButton').addEventListener('click', leaveSite);
$('#hideButton').addEventListener('click', () => escape(true));
$('#runButton').addEventListener('click', () => escape(false));
const caseboard = $('#caseboard');
function toggleCaseFile(open) {
  caseboard.classList.toggle('hidden', !open);
}
$('#caseFileButton').addEventListener('click', () => toggleCaseFile(true));
$('#mobileCaseButton').addEventListener('click', () => toggleCaseFile(true));
$('#closeCaseFile').addEventListener('click', () => toggleCaseFile(false));
$('#soundButton').addEventListener('click', toggleSound);
document.addEventListener('keydown', (event) => {
  if (!state.started || state.ended || event.target.matches('input, textarea, select')) return;
  if (event.key === 'Escape' && !caseboard.classList.contains('hidden')) toggleCaseFile(false);
  const number = Number(event.key);
  if (number >= 1 && number <= TOOLS.length && !state.hunt) { state.selectedTool = TOOLS[number - 1].id; render(); }
  if (event.key.toLowerCase() === 'f' && !state.hunt) $('#flashlightButton').click();
});
