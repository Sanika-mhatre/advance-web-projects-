// Firebase Configuration - Placeholder for user to fill
const firebaseConfig = {
  apiKey: "AIzaSyDkIadCNtOmczhhueLxyMglnEuwP65eZdc",
  authDomain: "meeting-f4232.firebaseapp.com",
  projectId: "meeting-f4232",
  storageBucket: "meeting-f4232.firebasestorage.app",
  messagingSenderId: "108376800601",
  appId: "1:108376800601:web:a908c3fdca80d71c2e6048"
};

// Initialize Firebase
const app = firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

// Global Loader Functions
window.showLoader = (text = "Loading...") => {
  const loader = document.getElementById('globalLoader');
  const loaderText = document.getElementById('loaderText');
  if (loader && loaderText) {
    loaderText.innerText = text;
    loader.classList.add('active');
  }
};

window.hideLoader = () => {
  const loader = document.getElementById('globalLoader');
  if (loader) {
    loader.classList.remove('active');
  }
};

window.showError = (elementId, message) => {
  const el = document.getElementById(elementId);
  if (el) {
    el.innerText = message;
    el.style.display = 'block';
    el.closest('.form-group')?.classList.add('shake');
    setTimeout(() => {
      el.closest('.form-group')?.classList.remove('shake');
    }, 500);
  }
};

window.clearError = (elementId) => {
  const el = document.getElementById(elementId);
  if (el) {
    el.innerText = '';
    el.style.display = 'none';
  }
};
