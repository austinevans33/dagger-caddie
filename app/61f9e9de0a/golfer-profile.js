import { firebaseConfig } from './firebase-config.js';

import {
  initializeApp,
  getApps
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';

import {
  getAuth,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';

import {
  getFirestore,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';

const app = getApps().length
  ? getApps()[0]
  : initializeApp(firebaseConfig);

const auth = getAuth(app);
const db = getFirestore(app);

// Keep this inside the existing Player's Locker.
// Do not change the current Locker or local golf data.
const locker = document.getElementById('playersLocker');

const section = document.createElement('div');
section.className = 'notice-card';
section.style.margin = '12px 0';
section.style.padding = '14px';

section.style.background = '#173528';
section.style.color = '#f5ead4';
section.style.border = '1px solid #b79c62';
section.style.borderRadius = '14px';


section.innerHTML = `

  <details class="dcc-handicap-details">
   


<summary style="cursor:pointer;list-style:none;color:#f3e9d3;padding:3px 0;">

  <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #536b57;padding-bottom:10px;margin-bottom:12px;">
    <span style="font:700 11px system-ui;letter-spacing:1.5px;color:#d8ba77;">
      DCC / MEMBER RECORD
    </span>
    <span style="font:700 14px Georgia,serif;color:#d8ba77;">
      ◆
    </span>
  </div>

  <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
    <div>
      <div style="font:500 12px system-ui;color:#d8ba77;margin-bottom:4px;">
        Handicap Index
      </div>
      <div id="golferHandicapDisplay" style="font:700 34px Georgia,serif;color:#f3e9d3;line-height:1.1;">
        —
      </div>
    </div>

    <span style="flex-shrink:0;display:inline-block;border:1px solid #b79c62;border-radius:999px;padding:9px 15px;font:700 11px system-ui;letter-spacing:1px;color:#f3e9d3;">
      EDIT ✎
    </span>
  </div>

</summary>



    <div style="padding-top:12px;">

  <label for="golferHandicap">
    Current Handicap Index
  </label>

  <input
    id="golferHandicap"
    type="number"
    inputmode="decimal"
    min="-10"
    max="54"
    step="0.1"
    placeholder="e.g. 12.2"
    disabled
  >

  <p class="tiny-print">
    Enter your official or estimated Handicap Index.
    For plus handicaps, enter a negative number
    (for example, -2.4 represents +2.4).
  </p>

  <button
    id="saveGolferProfile"
    type="button"
    class="btn-primary"
    disabled
  >
    Save Handicap to Golfer Memory
  </button>

  <div
    id="golferProfileStatus"
    class="status"
    role="status"
    aria-live="polite"
    style="margin-top:10px;"
  >
    Connecting to golfer memory...
  </div>

  <p
    id="golferProfileUpdated"
    class="tiny-print"
    style="margin-top:6px;"
  ></p>
  
    </div>
  </details>

`;

if (locker) {
  const heading = locker.querySelector('h2');
  if (heading) {
    heading.insertAdjacentElement('afterend', section);
  } else {
    locker.prepend(section);
  }
}

const $ = id => document.getElementById(id);

const field = $('golferHandicap');
const handicapDisplay = $('golferHandicapDisplay');
const saveButton = $('saveGolferProfile');
const statusField = $('golferProfileStatus');
const updatedField = $('golferProfileUpdated');

const showStatus = message => {
  statusField.textContent = message;
};

let profileState;

function setEnabled(enabled) {
  field.disabled = !enabled;
  saveButton.disabled = !enabled;
}

function showSavedHandicap(value) {
  const formatted = typeof value === 'number' && Number.isFinite(value) ? value.toFixed(1) : '';
  field.value = formatted;
  field.dataset.savedHandicap = formatted;
  handicapDisplay.textContent = formatted || '—';
  document.dispatchEvent(new Event('dcc:handicap-updated'));
}

function showUpdated(timestamp) {
  updatedField.textContent = timestamp?.toDate ? 'Last updated: ' + timestamp.toDate().toLocaleString() : '';
}

function isCurrent(state) {
  return profileState === state && auth.currentUser?.uid === state.user.uid && !auth.currentUser.isAnonymous;
}

onAuthStateChanged(auth, async user => {
  const account=document.getElementById('dccR62Account');
  if(account){
    const signedIn=Boolean(user&&!user.isAnonymous);
    account.textContent=signedIn?'Signed in':'Account';
    account.setAttribute('aria-label',signedIn?'Open member account (signed in)':'Open member account');
  }
  const state = {user, ready: false, saving: false};
  profileState = state;
  setEnabled(false);
  showSavedHandicap(null);
  showUpdated(null);

  if (!user || user.isAnonymous) {
    showStatus('Sign in with your permanent Golfer Account to access shared Golfer Memory.');
    return;
  }

  showStatus('Loading your private golfer profile...');
  try {
    const snapshot = await getDoc(doc(db, 'golfers', user.uid));
    if (!isCurrent(state)) return;
    if (snapshot.metadata.hasPendingWrites) throw Error('Waiting for cloud confirmation. Reopen Dagger when connected.');
    const profile = snapshot.data();
    showSavedHandicap(profile?.handicapIndex);
    showUpdated(profile?.handicapUpdatedAt);
    showStatus(profile ? 'Golfer Memory connected.' : 'Enter your Handicap Index to create your cloud golfer profile.');
    state.ready = true;
    setEnabled(true);
  } catch (error) {
    if (isCurrent(state)) showStatus('Could not load Golfer Memory: ' + error.message);
  }
});

export async function saveHandicapIndex(rawValue) {
  const state = profileState;
  if (!state?.user || !isCurrent(state)) throw Error('Sign in to your permanent Golfer Account.');
  if (!state.ready) throw Error('Golfer Memory is still unavailable. Reopen Dagger when connected.');
  if (state.saving) throw Error('Another Handicap Index save is in progress.');

  const raw = String(rawValue ?? '').trim();
  const handicap = Number(raw);
  if (!raw || !Number.isFinite(handicap) || handicap < -10 || handicap > 54 ||
      Math.round(handicap * 10) !== handicap * 10) {
    throw Error('Enter a Handicap Index from -10.0 to 54.0 in tenths.');
  }

  state.saving = true;
  setEnabled(false);
  showStatus('Saving Handicap Index to Golfer Memory...');
  let expired = false;
  let timer;
  try {
    const reference = doc(db, 'golfers', state.user.uid);
    const deadline = new Promise((_, reject) => {
      timer = setTimeout(() => {
        expired = true;
        reject(Error('Could not confirm the save. Check your connection and try again.'));
      }, 12000);
    });
    const save = runTransaction(db, async transaction => {
      const snapshot = await transaction.get(reference);
      if (expired || !isCurrent(state)) throw Error('The account or connection changed. Try again.');
      const changes = {
        handicapIndex: handicap,
        handicapUpdatedAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      if (snapshot.exists()) transaction.update(reference, changes);
      else transaction.set(reference, {...changes, clubs: [], tendencies: [], preferences: {}, memories: []});
    }, {maxAttempts: 1});
    await Promise.race([save, deadline]);
    if (!isCurrent(state)) throw Error('The signed-in account changed. Reopen the handicap editor.');
    showSavedHandicap(handicap);
    showUpdated(null);
    showStatus('Handicap Index saved to Golfer Memory!');
    return handicap;
  } catch (error) {
    if (isCurrent(state)) showStatus('Could not save Handicap Index: ' + error.message);
    throw error;
  } finally {
    clearTimeout(timer);
    state.saving = false;
    if (isCurrent(state)) setEnabled(true);
  }
}

saveButton.addEventListener('click', async () => {
  try {
    await saveHandicapIndex(field.value);
  } catch (error) {
    showStatus(error.message);
  }
});
