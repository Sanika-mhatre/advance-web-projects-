// ============================================
// Doctor Admin Dashboard Logic
// ============================================

document.addEventListener('DOMContentLoaded', () => {
    const listContainer = document.getElementById('appointments-list');
    let currentFilter = 'all';
    let allAppointments = [];
    let unsubscribe = null;

    // Show loading skeletons
    showSkeletons(listContainer, 4, 'card');

    // ─── Auth Guard ────────────────────────────────
    auth.onAuthStateChanged(async (user) => {
        if (!user) {
            window.location.href = 'index.html';
            return;
        }

        // Check role — must be doctor
        const userDoc = await db.collection('users').doc(user.uid).get();
        if (!userDoc.exists || userDoc.data().role !== 'doctor') {
            if (userDoc.exists && userDoc.data().role === 'patient') {
                window.location.href = 'patient.html';
            } else {
                await auth.signOut();
                window.location.href = 'index.html';
            }
            return;
        }

        // Display name
        const doctorName = userDoc.data().name || user.email;
        document.getElementById('doctor-display-name').textContent = doctorName;

        // Start listening to ALL appointments
        startRealtimeListener();
    });

    // ─── Logout ────────────────────────────────────
    document.getElementById('btn-logout').addEventListener('click', async () => {
        if (unsubscribe) unsubscribe();
        await auth.signOut();
        window.location.href = 'index.html';
    });

    // ─── Real-time Listener ────────────────────────
    function startRealtimeListener() {
        unsubscribe = db.collection('appointments')
            .orderBy('createdAt', 'desc')
            .onSnapshot((snapshot) => {
                const prevCount = allAppointments.filter(a => a.status === 'pending').length;
                allAppointments = [];

                snapshot.forEach(doc => {
                    allAppointments.push({ id: doc.id, ...doc.data() });
                });

                // Notify doctor of new pending requests
                const newPendingCount = allAppointments.filter(a => a.status === 'pending').length;
                if (prevCount > 0 && newPendingCount > prevCount) {
                    showToast('info', 'New Request!', `You have ${newPendingCount} pending appointment request${newPendingCount > 1 ? 's' : ''}.`);
                }

                updateStats();
                renderAppointments();
            }, (err) => {
                console.error('Listener error:', err);
                showToast('error', 'Connection Error', 'Unable to load appointments.');
            });
    }

    // ─── Update Stats ─────────────────────────────
    function updateStats() {
        const counts = { pending: 0, approved: 0, completed: 0, rejected: 0, cancelled: 0 };
        allAppointments.forEach(a => {
            if (counts.hasOwnProperty(a.status)) counts[a.status]++;
        });

        animateCounter('stat-pending', counts.pending);
        animateCounter('stat-approved', counts.approved);
        animateCounter('stat-completed', counts.completed);
        animateCounter('stat-rejected', counts.rejected);

        const total = allAppointments.length;
        document.getElementById('total-count').textContent = `${total} total appointment${total !== 1 ? 's' : ''}`;
    }

    function animateCounter(id, target) {
        const el = document.getElementById(id);
        const current = parseInt(el.textContent) || 0;
        if (current === target) return;

        const duration = 400;
        const step = (target - current) / (duration / 16);
        let value = current;

        const timer = setInterval(() => {
            value += step;
            if ((step > 0 && value >= target) || (step < 0 && value <= target)) {
                value = target;
                clearInterval(timer);
            }
            el.textContent = Math.round(value);
        }, 16);
    }

    // ─── Render Appointments ──────────────────────
    function renderAppointments() {
        const filtered = currentFilter === 'all'
            ? allAppointments
            : allAppointments.filter(a => a.status === currentFilter);

        if (filtered.length === 0) {
            listContainer.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">${currentFilter === 'all' ? '📋' : '🔍'}</div>
          <h3>${currentFilter === 'all' ? 'No Appointments Yet' : 'No ' + currentFilter.charAt(0).toUpperCase() + currentFilter.slice(1) + ' Appointments'}</h3>
          <p>${currentFilter === 'all' ? 'Waiting for patients to book appointments.' : 'Try selecting a different filter.'}</p>
        </div>
      `;
            return;
        }

        listContainer.innerHTML = filtered.map((appt, i) => `
      <div class="appointment-card status-${appt.status}" style="animation-delay: ${i * 0.06}s">
        <div class="card-top">
          <div>
            <div class="patient-name">${escapeHtml(appt.patientName)}</div>
            <div style="font-size:0.8rem;color:var(--gray-400);margin-top:2px">${escapeHtml(appt.patientEmail)}</div>
          </div>
          <span class="badge badge-${appt.status}">
            ${getStatusIcon(appt.status)} ${capitalize(appt.status)}
          </span>
        </div>
        <div class="appointment-meta">
          <div class="meta-item">📅 ${formatDate(appt.date)}</div>
          <div class="meta-item">🕐 ${formatTime(appt.time)}</div>
          <div class="meta-item">🆔 #${appt.id.slice(-6).toUpperCase()}</div>
        </div>
        <div class="reason">💬 ${escapeHtml(appt.reason)}</div>
        <div class="card-actions">
          ${getActionButtons(appt)}
        </div>
      </div>
    `).join('');

        // Attach event listeners to action buttons
        attachActionListeners();
    }

    function getActionButtons(appt) {
        switch (appt.status) {
            case 'pending':
                return `
          <button class="btn btn-success btn-sm" data-action="approve" data-id="${appt.id}" data-name="${escapeAttr(appt.patientName)}" data-date="${appt.date}" data-time="${appt.time}">
            ✅ Approve
          </button>
          <button class="btn btn-danger btn-sm" data-action="reject" data-id="${appt.id}" data-name="${escapeAttr(appt.patientName)}" data-date="${appt.date}" data-time="${appt.time}">
            ❌ Reject
          </button>
        `;
            case 'approved':
                return `
          <button class="btn btn-info btn-sm" data-action="complete" data-id="${appt.id}" data-name="${escapeAttr(appt.patientName)}">
            🎉 Mark Completed
          </button>
          <button class="btn btn-warning btn-sm" data-action="cancel" data-id="${appt.id}" data-name="${escapeAttr(appt.patientName)}">
            🚫 Cancel
          </button>
        `;
            default:
                return '';
        }
    }

    // ─── Action Listeners ─────────────────────────
    function attachActionListeners() {
        listContainer.querySelectorAll('[data-action]').forEach(btn => {
            btn.addEventListener('click', async () => {
                const action = btn.dataset.action;
                const id = btn.dataset.id;
                const name = btn.dataset.name;
                const date = btn.dataset.date;
                const time = btn.dataset.time;

                const configs = {
                    approve: {
                        type: 'approve',
                        icon: '✅',
                        title: 'Approve Appointment',
                        body: `Approve <strong>${name}</strong>'s appointment${date ? ` on <strong>${formatDate(date)}</strong> at <strong>${formatTime(time)}</strong>` : ''}?<br><br>This will lock the time slot so no other patient can request it.`,
                        btnClass: 'success',
                        confirmText: '✅ Approve',
                        newStatus: 'approved',
                        toast: { type: 'success', title: 'Approved!', msg: `${name}'s appointment has been approved.` }
                    },
                    reject: {
                        type: 'reject',
                        icon: '❌',
                        title: 'Reject Appointment',
                        body: `Reject <strong>${name}</strong>'s appointment${date ? ` on <strong>${formatDate(date)}</strong> at <strong>${formatTime(time)}</strong>` : ''}?<br><br>The time slot will become available again.`,
                        btnClass: 'danger',
                        confirmText: '❌ Reject',
                        newStatus: 'rejected',
                        toast: { type: 'warning', title: 'Rejected', msg: `${name}'s appointment has been rejected.` }
                    },
                    complete: {
                        type: 'complete',
                        icon: '🎉',
                        title: 'Mark as Completed',
                        body: `Mark <strong>${name}</strong>'s appointment as completed?`,
                        btnClass: 'info',
                        confirmText: '🎉 Complete',
                        newStatus: 'completed',
                        toast: { type: 'success', title: 'Completed!', msg: `${name}'s appointment marked as completed.` }
                    },
                    cancel: {
                        type: 'cancel',
                        icon: '🚫',
                        title: 'Cancel Appointment',
                        body: `Cancel <strong>${name}</strong>'s approved appointment?<br><br>The time slot will become available again.`,
                        btnClass: 'warning',
                        confirmText: '🚫 Cancel',
                        newStatus: 'cancelled',
                        toast: { type: 'warning', title: 'Cancelled', msg: `${name}'s appointment has been cancelled.` }
                    }
                };

                const config = configs[action];
                if (!config) return;

                const confirmed = await showModal({
                    type: config.type,
                    icon: config.icon,
                    title: config.title,
                    body: config.body,
                    btnClass: config.btnClass,
                    confirmText: config.confirmText
                });

                if (!confirmed) return;

                // Disable button
                btn.disabled = true;
                btn.innerHTML = '<span class="spinner"></span>';

                try {
                    // If approving, check for time conflicts
                    if (action === 'approve') {
                        const appt = allAppointments.find(a => a.id === id);
                        if (appt) {
                            const conflicts = await db.collection('appointments')
                                .where('date', '==', appt.date)
                                .where('time', '==', appt.time)
                                .where('status', '==', 'approved')
                                .get();

                            if (!conflicts.empty) {
                                showToast('error', 'Time Conflict!', `Another appointment is already approved for ${formatDate(appt.date)} at ${formatTime(appt.time)}.`);
                                btn.disabled = false;
                                btn.innerHTML = '✅ Approve';
                                return;
                            }
                        }
                    }

                    await db.collection('appointments').doc(id).update({
                        status: config.newStatus,
                        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                    });

                    showToast(config.toast.type, config.toast.title, config.toast.msg);

                } catch (err) {
                    console.error('Action error:', err);
                    showToast('error', 'Action Failed', err.message);
                }
            });
        });
    }

    // ─── Filter Tabs ──────────────────────────────
    document.getElementById('doctor-filter-tabs').addEventListener('click', (e) => {
        if (!e.target.classList.contains('filter-tab')) return;

        document.querySelectorAll('#doctor-filter-tabs .filter-tab').forEach(t => t.classList.remove('active'));
        e.target.classList.add('active');
        currentFilter = e.target.dataset.filter;
        renderAppointments();
    });

    // ─── Helpers ──────────────────────────────────
    function getStatusIcon(status) {
        const icons = { pending: '⏳', approved: '✅', rejected: '❌', completed: '🎉', cancelled: '🚫' };
        return icons[status] || '❓';
    }

    function capitalize(str) {
        return str.charAt(0).toUpperCase() + str.slice(1);
    }

    function escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function escapeAttr(text) {
        if (!text) return '';
        return text.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
});
