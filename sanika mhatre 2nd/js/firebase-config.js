// ============================================
// Firebase Configuration — Clinic Booking App
// Replace with YOUR Firebase project credentials
// ============================================

const firebaseConfig = {
  apiKey: "AIzaSyCKQIhctjJxGTA0VKH4IVgHLGMt9GCtfuk",
  authDomain: "clinic-61253.firebaseapp.com",
  projectId: "clinic-61253",
  storageBucket: "clinic-61253.firebasestorage.app",
  messagingSenderId: "22299128911",
  appId: "1:22299128911:web:00f09a5bc4405eab34e63a"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);

// Services
const auth = firebase.auth();
const db = firebase.firestore();

// ─── Seed Doctor Account ──────────────────────────
// Creates the hardcoded doctor account if it doesn't exist
async function seedDoctorAccount() {
  const DOCTOR_EMAIL = "sanika@clinic.com";
  const DOCTOR_PASS = "sanika";
  const DOCTOR_NAME = "Dr. Sanika Mhatre";

  try {
    // Check if doctor doc exists in Firestore
    const snap = await db.collection("users").where("role", "==", "doctor").limit(1).get();
    if (!snap.empty) return; // Already seeded

    // Create auth account
    let userCred;
    try {
      userCred = await auth.createUserWithEmailAndPassword(DOCTOR_EMAIL, DOCTOR_PASS);
    } catch (e) {
      if (e.code === "auth/email-already-in-use") {
        // Account exists but Firestore doc missing — sign in to get UID
        userCred = await auth.signInWithEmailAndPassword(DOCTOR_EMAIL, DOCTOR_PASS);
      } else {
        throw e;
      }
    }

    // Write Firestore doc
    await db.collection("users").doc(userCred.user.uid).set({
      uid: userCred.user.uid,
      name: DOCTOR_NAME,
      email: DOCTOR_EMAIL,
      role: "doctor",
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });

    // Sign out so the login page is clean
    await auth.signOut();
    console.log("✅ Doctor account seeded successfully");
  } catch (err) {
    console.log("Doctor seeding skipped or error:", err.message);
  }
}

// ─── Toast Notification System ────────────────────
function showToast(type, title, message, duration = 4000) {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const icons = {
    success: '✅',
    error: '❌',
    warning: '⚠️',
    info: 'ℹ️'
  };

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${icons[type] || 'ℹ️'}</span>
    <div class="toast-content">
      <div class="toast-title">${title}</div>
      ${message ? `<div class="toast-message">${message}</div>` : ''}
    </div>
    <button class="toast-close" onclick="this.parentElement.classList.add('toast-removing'); setTimeout(() => this.parentElement.remove(), 400)">✕</button>
    <div class="toast-progress"></div>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('toast-removing');
    setTimeout(() => toast.remove(), 400);
  }, duration);
}

// ─── Modal System ─────────────────────────────────
function showModal(options) {
  return new Promise((resolve) => {
    // Remove any existing modal
    document.querySelectorAll('.modal-overlay').forEach(m => m.remove());

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal">
        <div class="modal-header ${options.type || ''}">
          <div class="modal-icon">${options.icon || '❓'}</div>
          <h3>${options.title}</h3>
        </div>
        <div class="modal-body">${options.body}</div>
        <div class="modal-footer">
          <button class="btn btn-outline btn-sm" id="modal-cancel">Cancel</button>
          <button class="btn btn-${options.btnClass || 'primary'} btn-sm" id="modal-confirm">${options.confirmText || 'Confirm'}</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('active'));

    const close = (result) => {
      overlay.classList.remove('active');
      setTimeout(() => overlay.remove(), 300);
      resolve(result);
    };

    overlay.querySelector('#modal-cancel').onclick = () => close(false);
    overlay.querySelector('#modal-confirm').onclick = () => close(true);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close(false);
    });
  });
}

// ─── Utility: Format date ─────────────────────────
function formatDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

// ─── Utility: Format time ─────────────────────────
function formatTime(timeStr) {
  if (!timeStr) return '';
  const [h, m] = timeStr.split(':');
  const hour = parseInt(h);
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${m} ${ampm}`;
}

// ─── Loading Skeletons ────────────────────────────
function showSkeletons(container, count = 3, type = 'card') {
  container.innerHTML = '';
  for (let i = 0; i < count; i++) {
    const skel = document.createElement('div');
    skel.className = `skeleton skeleton-${type}`;
    skel.style.animationDelay = `${i * 0.15}s`;
    container.appendChild(skel);
  }
}
