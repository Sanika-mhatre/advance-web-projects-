// ============================================
// Authentication Logic — Login & Register
// ============================================

document.addEventListener('DOMContentLoaded', () => {
    // Seed doctor on login page load
    if (document.getElementById('login-form')) {
        seedDoctorAccount();
    }

    // ─── Login Form Handler ─────────────────────────
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('login-email').value.trim();
            const password = document.getElementById('login-password').value;
            const btn = loginForm.querySelector('button[type="submit"]');

            if (!email || !password) {
                showToast('warning', 'Missing Fields', 'Please enter both email and password.');
                return;
            }

            // Show loading
            btn.disabled = true;
            btn.innerHTML = '<span class="spinner"></span> Signing In...';

            try {
                const cred = await auth.signInWithEmailAndPassword(email, password);
                const userDoc = await db.collection('users').doc(cred.user.uid).get();

                if (!userDoc.exists) {
                    showToast('error', 'Account Error', 'User profile not found.');
                    await auth.signOut();
                    btn.disabled = false;
                    btn.innerHTML = '✨ Sign In';
                    return;
                }

                const role = userDoc.data().role;
                showToast('success', 'Welcome Back!', `Signed in as ${userDoc.data().name}`);

                setTimeout(() => {
                    if (role === 'doctor') {
                        window.location.href = 'doctor.html';
                    } else {
                        window.location.href = 'patient.html';
                    }
                }, 800);

            } catch (err) {
                let msg = 'Login failed. Please try again.';
                if (err.code === 'auth/user-not-found') msg = 'No account found with this email.';
                else if (err.code === 'auth/wrong-password') msg = 'Incorrect password.';
                else if (err.code === 'auth/invalid-email') msg = 'Invalid email format.';
                else if (err.code === 'auth/too-many-requests') msg = 'Too many attempts. Try again later.';
                else if (err.code === 'auth/invalid-credential') msg = 'Invalid credentials. Please check your email and password.';

                showToast('error', 'Login Failed', msg);
                btn.disabled = false;
                btn.innerHTML = '✨ Sign In';
            }
        });
    }

    // ─── Register Form Handler ──────────────────────
    const registerForm = document.getElementById('register-form');
    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const name = document.getElementById('reg-name').value.trim();
            const email = document.getElementById('reg-email').value.trim();
            const phone = document.getElementById('reg-phone').value.trim();
            const password = document.getElementById('reg-password').value;
            const confirmPass = document.getElementById('reg-confirm-password').value;
            const btn = registerForm.querySelector('button[type="submit"]');

            // Validation
            if (!name || !email || !password || !confirmPass) {
                showToast('warning', 'Missing Fields', 'Please fill in all required fields.');
                return;
            }

            if (password.length < 6) {
                showToast('warning', 'Weak Password', 'Password must be at least 6 characters.');
                return;
            }

            if (password !== confirmPass) {
                showToast('error', 'Password Mismatch', 'Passwords do not match.');
                return;
            }

            btn.disabled = true;
            btn.innerHTML = '<span class="spinner"></span> Creating Account...';

            try {
                const cred = await auth.createUserWithEmailAndPassword(email, password);

                // Store user profile in Firestore
                await db.collection('users').doc(cred.user.uid).set({
                    uid: cred.user.uid,
                    name: name,
                    email: email,
                    phone: phone || '',
                    role: 'patient',
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                });

                // Update display name
                await cred.user.updateProfile({ displayName: name });

                showToast('success', 'Account Created!', 'Redirecting to your dashboard...');

                setTimeout(() => {
                    window.location.href = 'patient.html';
                }, 1000);

            } catch (err) {
                let msg = 'Registration failed. Please try again.';
                if (err.code === 'auth/email-already-in-use') msg = 'This email is already registered.';
                else if (err.code === 'auth/invalid-email') msg = 'Invalid email address.';
                else if (err.code === 'auth/weak-password') msg = 'Password is too weak.';

                showToast('error', 'Registration Failed', msg);
                btn.disabled = false;
                btn.innerHTML = '🚀 Create Account';
            }
        });
    }

    // ─── Password Toggle ────────────────────────────
    document.querySelectorAll('.toggle-password').forEach(toggle => {
        toggle.addEventListener('click', () => {
            const input = toggle.previousElementSibling;
            if (input.type === 'password') {
                input.type = 'text';
                toggle.textContent = '🙈';
            } else {
                input.type = 'password';
                toggle.textContent = '👁️';
            }
        });
    });
});
