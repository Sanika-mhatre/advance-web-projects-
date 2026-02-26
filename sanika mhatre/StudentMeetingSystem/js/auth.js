// js/auth.js
document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('loginForm');

    // List of pages accessible without login
    const publicPages = ['login.html', 'register.html', 'forgot-password.html'];

    // Check auth state
    auth.onAuthStateChanged(user => {
        const path = window.location.pathname;
        const page = path.split('/').pop() || 'index.html';
        const isPublicPage = publicPages.some(p => page.includes(p));
        const isAdminSession = localStorage.getItem('isAdminSession') === 'true';

        // Case 1: Logged in users shouldn't see auth pages
        if ((user || isAdminSession) && isPublicPage) {
            const email = user ? user.email.toLowerCase() : 'sanika@admin.com';
            if (email === 'admin@system.com' || email === 'sanika@admin.com' || isAdminSession) {
                window.location.href = 'admin.html';
            } else {
                window.location.href = 'booking.html';
            }
            return;
        }

        // Case 2: Unlogged users must be redirected to login (unless on public page)
        if (!user && !isAdminSession && !isPublicPage) {
            window.location.href = 'login.html';
        }
    });

    // Remember Me implementation
    const rememberCheckbox = document.getElementById('remember');
    const emailInput = document.getElementById('email');

    if (emailInput && localStorage.getItem('rememberedEmail')) {
        emailInput.value = localStorage.getItem('rememberedEmail');
        if (rememberCheckbox) rememberCheckbox.checked = true;
    }

    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const emailInput = document.getElementById('email').value.trim();
            const passwordInput = document.getElementById('password').value;

            clearError('emailError');
            clearError('passwordError');
            clearError('generalError');

            let hasError = false;
            if (!emailInput) {
                showError('emailError', 'Email is required');
                hasError = true;
            }
            if (!passwordInput || passwordInput.length < 6) {
                showError('passwordError', 'Password must be at least 6 characters');
                hasError = true;
            }

            if (hasError) return;

            if (rememberCheckbox && rememberCheckbox.checked) {
                localStorage.setItem('rememberedEmail', emailInput.value);
            } else {
                localStorage.removeItem('rememberedEmail');
            }

            showLoader('Authenticating...');

            // Hardcoded Admin Check
            if (emailInput === 'sanika@admin.com' && passwordInput === 'sanika') {
                try {
                    await auth.signInWithEmailAndPassword(emailInput, passwordInput);
                } catch (e) {
                    console.log("Firebase login failed for admin, using local session simulation");
                    localStorage.setItem('isAdminSession', 'true');
                    window.location.href = 'admin.html';
                    return;
                }
            }

            try {
                await auth.signInWithEmailAndPassword(emailInput, passwordInput);
                // auth observer will handle redirect
            } catch (error) {
                hideLoader();
                console.error("Login Error:", error);

                if (error.code === 'auth/user-not-found') {
                    showError('emailError', 'User not found. Please register first.');
                } else if (error.code === 'auth/wrong-password') {
                    showError('passwordError', 'Incorrect password');
                } else {
                    showError('generalError', error.message);
                }
            }
        });
    }

    // Register Form Handling
    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const emailInput = document.getElementById('email').value.trim();
            const passwordInput = document.getElementById('password').value;
            const nameInput = document.getElementById('name').value.trim();

            clearError('emailError');
            clearError('passwordError');
            clearError('generalError');

            let hasError = false;
            if (!emailInput) {
                showError('emailError', 'Email is required');
                hasError = true;
            }
            if (!passwordInput || passwordInput.length < 6) {
                showError('passwordError', 'Password must be at least 6 characters');
                hasError = true;
            }

            if (hasError) return;

            showLoader('Creating account...');

            try {
                const userCredential = await auth.createUserWithEmailAndPassword(emailInput, passwordInput);

                // Optionally update profile with name
                if (userCredential.user) {
                    await userCredential.user.updateProfile({
                        displayName: nameInput
                    });
                }

                // auth observer will redirect safely
            } catch (error) {
                hideLoader();
                console.error("Register Error:", error);

                if (error.code === 'auth/email-already-in-use') {
                    showError('emailError', 'Email is already registered');
                } else {
                    showError('generalError', error.message);
                }
            }
        });
    }

    // Forgot Password Form Handling
    const forgotForm = document.getElementById('forgotForm');
    if (forgotForm) {
        forgotForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const emailVal = document.getElementById('email').value.trim();
            if (!emailVal) {
                showError('emailError', 'Email is required');
                return;
            }
            showLoader('Sending reset link...');
            try {
                await auth.sendPasswordResetEmail(emailVal);
                hideLoader();
                showError('generalError', 'Password reset email sent! Check your inbox.', '#10b981');
            } catch (error) {
                hideLoader();
                showError('generalError', error.message);
            }
        });
    }
});

// UI Helper Functions
function showLoader(text = 'Loading...') {
    const loader = document.getElementById('globalLoader');
    const loaderText = document.getElementById('loaderText');
    if (loader) {
        if (loaderText) loaderText.textContent = text;
        loader.classList.add('active');
    }
}

function hideLoader() {
    const loader = document.getElementById('globalLoader');
    if (loader) {
        loader.classList.remove('active');
    }
}

function showError(elementId, message, color = '#ef4444') {
    const element = document.getElementById(elementId);
    if (element) {
        element.textContent = message;
        element.style.color = color;
    }
}

function clearError(elementId) {
    const element = document.getElementById(elementId);
    if (element) {
        element.textContent = '';
    }
}

// Logout Helper
window.logout = async () => {
    showLoader('Logging out...');
    try {
        localStorage.clear();
        await auth.signOut();
        window.location.href = 'login.html';
    } catch (error) {
        console.error('Logout error:', error);
        hideLoader();
    }
};
