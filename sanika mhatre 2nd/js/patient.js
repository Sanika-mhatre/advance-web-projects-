// ============================================
// Patient Dashboard Logic
// ============================================

document.addEventListener('DOMContentLoaded', () => {
    const listContainer = document.getElementById('appointments-list');
    const bookingForm = document.getElementById('booking-form');
    let currentFilter = 'all';
    let allAppointments = [];
    let unsubscribe = null;
    let previousStatuses = {};

    // Show loading skeletons
    showSkeletons(listContainer, 3, 'card');

    // ─── Set min date for date picker ──────────────
    const dateInput = document.getElementById('appt-date');
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    dateInput.min = `${yyyy}-${mm}-${dd}`;

    // ─── Auth Guard ────────────────────────────────
    auth.onAuthStateChanged(async (user) => {
        if (!user) {
            window.location.href = 'index.html';
            return;
        }

        // Check role
        const userDoc = await db.collection('users').doc(user.uid).get();
        if (!userDoc.exists || userDoc.data().role !== 'patient') {
            if (userDoc.exists && userDoc.data().role === 'doctor') {
                window.location.href = 'doctor.html';
            } else {
                await auth.signOut();
                window.location.href = 'index.html';
            }
            return;
        }

        // Display name
        const userName = userDoc.data().name || user.email;
        document.getElementById('user-display-name').textContent = userName;

        // Start listening
        startRealtimeListener(user.uid);
    });

    // ─── Logout ────────────────────────────────────
    document.getElementById('btn-logout').addEventListener('click', async () => {
        if (unsubscribe) unsubscribe();
        await auth.signOut();
        window.location.href = 'index.html';
    });

    // ─── Booking Form Submit ───────────────────────
    bookingForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const date = document.getElementById('appt-date').value;
        const time = document.getElementById('appt-time').value;
        const reason = document.getElementById('appt-reason').value.trim();
        const btn = document.getElementById('btn-book');
        const user = auth.currentUser;

        if (!date || !time || !reason) {
            showToast('warning', 'Missing Fields', 'Please fill in all fields.');
            return;
        }

        // Check if date is not in the past
        const selectedDate = new Date(date + 'T' + time);
        if (selectedDate < new Date()) {
            showToast('warning', 'Invalid Date/Time', 'Please select a future date and time.');
            return;
        }

        btn.disabled = true;
        btn.innerHTML = '<span class="spinner"></span> Sending Request...';

        try {
            // Get user info
            const userDoc = await db.collection('users').doc(user.uid).get();
            const userData = userDoc.data();

            await db.collection('appointments').add({
                patientId: user.uid,
                patientName: userData.name || user.email,
                patientEmail: userData.email || user.email,
                date: date,
                time: time,
                reason: reason,
                status: 'pending',
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });

            showToast('success', 'Request Sent!', 'Your appointment request has been submitted to the doctor.');
            bookingForm.reset();
            dateInput.min = `${yyyy}-${mm}-${dd}`;

        } catch (err) {
            console.error('Booking error:', err);
            showToast('error', 'Booking Failed', err.message);
        } finally {
            btn.disabled = false;
            btn.innerHTML = '📨 Send Request';
        }
    });

    // ─── Real-time Listener ────────────────────────
    function startRealtimeListener(uid) {
        unsubscribe = db.collection('appointments')
            .where('patientId', '==', uid)
            .orderBy('createdAt', 'desc')
            .onSnapshot((snapshot) => {
                allAppointments = [];

                snapshot.forEach(doc => {
                    allAppointments.push({ id: doc.id, ...doc.data() });
                });

                // Check for status changes and notify
                allAppointments.forEach(appt => {
                    if (previousStatuses[appt.id] && previousStatuses[appt.id] !== appt.status) {
                        const statusLabels = {
                            approved: '✅ Approved',
                            rejected: '❌ Rejected',
                            completed: '🎉 Completed',
                            cancelled: '🚫 Cancelled'
                        };
                        if (statusLabels[appt.status]) {
                            showToast(
                                appt.status === 'approved' || appt.status === 'completed' ? 'success' :
                                    appt.status === 'rejected' ? 'error' : 'warning',
                                'Status Updated',
                                `Your appointment on ${formatDate(appt.date)} has been ${statusLabels[appt.status]}`
                            );
                        }
                    }
                    previousStatuses[appt.id] = appt.status;
                });

                updateStats();
                renderAppointments();
            }, (err) => {
                console.error('Listener error:', err);
                showToast('error', 'Connection Error', 'Unable to load appointments.');
            });
    }

    // ─── Update Stats ─────────────────────────────
    function updateStats() {
        const counts = { pending: 0, approved: 0, completed: 0, rejected: 0 };
        allAppointments.forEach(a => {
            if (counts.hasOwnProperty(a.status)) counts[a.status]++;
        });

        // Animate the numbers
        animateCounter('stat-pending', counts.pending);
        animateCounter('stat-approved', counts.approved);
        animateCounter('stat-completed', counts.completed);
        animateCounter('stat-rejected', counts.rejected);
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
          <div class="empty-icon">${currentFilter === 'all' ? '📅' : '🔍'}</div>
          <h3>${currentFilter === 'all' ? 'No Appointments Yet' : 'No ' + currentFilter.charAt(0).toUpperCase() + currentFilter.slice(1) + ' Appointments'}</h3>
          <p>${currentFilter === 'all' ? 'Book your first appointment using the form.' : 'Try selecting a different filter.'}</p>
        </div>
      `;
            return;
        }

        listContainer.innerHTML = filtered.map((appt, i) => `
      <div class="appointment-card status-${appt.status}" style="animation-delay: ${i * 0.08}s">
        <div class="card-top">
          <div class="patient-name">Appointment #${appt.id.slice(-6).toUpperCase()}</div>
          <span class="badge badge-${appt.status}">
            ${getStatusIcon(appt.status)} ${appt.status.charAt(0).toUpperCase() + appt.status.slice(1)}
          </span>
        </div>
        <div class="appointment-meta">
          <div class="meta-item">📅 ${formatDate(appt.date)}</div>
          <div class="meta-item">🕐 ${formatTime(appt.time)}</div>
        </div>
        <div class="reason">💬 ${escapeHtml(appt.reason)}</div>
      </div>
    `).join('');
    }

    function getStatusIcon(status) {
        const icons = { pending: '⏳', approved: '✅', rejected: '❌', completed: '🎉', cancelled: '🚫' };
        return icons[status] || '❓';
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // ─── Filter Tabs ──────────────────────────────
    document.getElementById('patient-filter-tabs').addEventListener('click', (e) => {
        if (!e.target.classList.contains('filter-tab')) return;

        document.querySelectorAll('#patient-filter-tabs .filter-tab').forEach(t => t.classList.remove('active'));
        e.target.classList.add('active');
        currentFilter = e.target.dataset.filter;
        renderAppointments();
    });

    // ═══════════════════════════════════════════════
    // SYMPTOM CHECKER ENGINE
    // ═══════════════════════════════════════════════

    const symptomDB = {
        head: {
            label: '🧠 Head',
            symptoms: ['Headache', 'Migraine', 'Dizziness', 'Lightheadedness', 'Head pressure', 'Scalp tenderness', 'Concentration issues', 'Memory fog'],
            conditions: [
                { name: 'Tension Headache', match: ['Headache', 'Head pressure', 'Scalp tenderness'], advice: 'Rest in a quiet, dark room. Stay hydrated. Over-the-counter pain relievers may help.' },
                { name: 'Migraine', match: ['Migraine', 'Dizziness', 'Lightheadedness'], advice: 'Avoid triggers (bright lights, loud sounds). Consult your doctor for prescription migraine medications.' },
                { name: 'Stress-related symptoms', match: ['Concentration issues', 'Memory fog', 'Head pressure'], advice: 'Practice relaxation techniques. Ensure adequate sleep. Consider stress management counseling.' }
            ]
        },
        eyes: {
            label: '👁️ Eyes',
            symptoms: ['Blurred vision', 'Eye pain', 'Red eyes', 'Watery eyes', 'Dry eyes', 'Sensitivity to light', 'Eye strain', 'Floaters'],
            conditions: [
                { name: 'Digital Eye Strain', match: ['Eye strain', 'Dry eyes', 'Blurred vision'], advice: 'Follow the 20-20-20 rule: every 20 minutes, look at something 20 feet away for 20 seconds.' },
                { name: 'Conjunctivitis', match: ['Red eyes', 'Watery eyes', 'Eye pain'], advice: 'Avoid touching your eyes. Use warm compresses. See a doctor if symptoms persist beyond 2 days.' },
                { name: 'Dry Eye Syndrome', match: ['Dry eyes', 'Sensitivity to light', 'Eye pain'], advice: 'Use artificial tears. Blink frequently. Consider a humidifier for your workspace.' }
            ]
        },
        throat: {
            label: '🫁 Throat & Respiratory',
            symptoms: ['Sore throat', 'Cough', 'Shortness of breath', 'Wheezing', 'Runny nose', 'Nasal congestion', 'Sneezing', 'Loss of voice'],
            conditions: [
                { name: 'Common Cold', match: ['Runny nose', 'Sneezing', 'Sore throat', 'Cough'], advice: 'Rest and hydrate. Warm fluids can soothe the throat. Usually resolves in 7-10 days.' },
                { name: 'Pharyngitis', match: ['Sore throat', 'Loss of voice', 'Cough'], advice: 'Gargle with warm salt water. Avoid irritants like smoke. See a doctor if fever accompanies.' },
                { name: 'Allergic Rhinitis', match: ['Sneezing', 'Runny nose', 'Nasal congestion'], advice: 'Identify and avoid allergens. Antihistamines may help. Consider allergy testing.' },
                { name: 'Asthma / Respiratory Issue', match: ['Shortness of breath', 'Wheezing'], advice: 'Seek immediate medical attention if breathing is severely affected. Use prescribed inhalers if available.' }
            ]
        },
        chest: {
            label: '💗 Chest',
            symptoms: ['Chest pain', 'Palpitations', 'Chest tightness', 'Rapid heartbeat', 'Shortness of breath', 'Chest pressure', 'Heartburn'],
            conditions: [
                { name: 'Acid Reflux / GERD', match: ['Heartburn', 'Chest pain', 'Chest pressure'], advice: 'Avoid spicy and fatty foods. Don\'t lie down after eating. Antacids may provide relief.' },
                { name: 'Anxiety-related symptoms', match: ['Palpitations', 'Rapid heartbeat', 'Chest tightness'], advice: 'Practice deep breathing exercises. Consider counseling. Reduce caffeine intake.' },
                { name: 'Cardiac Concern', match: ['Chest pain', 'Shortness of breath', 'Chest pressure'], advice: '⚠️ Seek immediate medical attention if chest pain is severe, radiates to arm/jaw, or is accompanied by sweating.' }
            ]
        },
        stomach: {
            label: '🤢 Stomach & Digestive',
            symptoms: ['Nausea', 'Vomiting', 'Abdominal pain', 'Bloating', 'Diarrhea', 'Constipation', 'Loss of appetite', 'Acid reflux'],
            conditions: [
                { name: 'Gastritis', match: ['Abdominal pain', 'Nausea', 'Bloating', 'Acid reflux'], advice: 'Eat smaller, frequent meals. Avoid NSAIDs, alcohol, and spicy food. A bland diet may help.' },
                { name: 'Food Poisoning', match: ['Nausea', 'Vomiting', 'Diarrhea'], advice: 'Stay hydrated with oral rehydration solution. Rest your stomach for a few hours. Seek help if symptoms last over 48 hours.' },
                { name: 'Irritable Bowel Syndrome', match: ['Bloating', 'Constipation', 'Diarrhea', 'Abdominal pain'], advice: 'Keep a food diary to identify triggers. Increase fiber gradually. Manage stress levels.' }
            ]
        },
        back: {
            label: '🦴 Back & Spine',
            symptoms: ['Lower back pain', 'Upper back pain', 'Stiffness', 'Muscle spasms', 'Numbness/tingling', 'Pain radiating to legs', 'Difficulty bending'],
            conditions: [
                { name: 'Muscle Strain', match: ['Lower back pain', 'Stiffness', 'Muscle spasms'], advice: 'Apply ice for 48 hours, then switch to heat. Gentle stretching helps. Avoid heavy lifting.' },
                { name: 'Sciatica', match: ['Pain radiating to legs', 'Numbness/tingling', 'Lower back pain'], advice: 'Avoid prolonged sitting. Gentle exercises and stretches may help. Consult a physiotherapist.' },
                { name: 'Postural Issue', match: ['Upper back pain', 'Stiffness', 'Difficulty bending'], advice: 'Improve your workstation ergonomics. Take regular breaks. Strengthen core muscles.' }
            ]
        },
        skin: {
            label: '🖐️ Skin',
            symptoms: ['Rash', 'Itching', 'Redness', 'Swelling', 'Dry skin', 'Acne', 'Hives', 'Skin discoloration'],
            conditions: [
                { name: 'Allergic Dermatitis', match: ['Rash', 'Itching', 'Redness', 'Hives'], advice: 'Identify and avoid the allergen. Apply calamine lotion or hydrocortisone cream. Antihistamines may help.' },
                { name: 'Eczema', match: ['Dry skin', 'Itching', 'Redness'], advice: 'Moisturize regularly. Avoid harsh soaps. Cotton clothing is gentler on skin.' },
                { name: 'Acne / Skin Infection', match: ['Acne', 'Swelling', 'Redness'], advice: 'Keep the area clean. Avoid touching or picking. A dermatologist can recommend targeted treatments.' }
            ]
        },
        joints: {
            label: '🦵 Joints & Muscles',
            symptoms: ['Joint pain', 'Swollen joints', 'Stiffness', 'Muscle pain', 'Limited range of motion', 'Cracking sounds', 'Weakness', 'Fatigue'],
            conditions: [
                { name: 'Arthritis', match: ['Joint pain', 'Swollen joints', 'Stiffness', 'Limited range of motion'], advice: 'Gentle exercise like swimming helps. Apply warm compresses. Anti-inflammatory diet may reduce symptoms.' },
                { name: 'Muscle Fatigue', match: ['Muscle pain', 'Weakness', 'Fatigue'], advice: 'Ensure adequate rest between activities. Stay hydrated. Gentle stretching and warm baths help.' },
                { name: 'Joint Overuse', match: ['Cracking sounds', 'Joint pain', 'Stiffness'], advice: 'Rest the affected joint. Use supportive braces if needed. Gradually return to activity.' }
            ]
        },
        general: {
            label: '🌡️ General / Systemic',
            symptoms: ['Fever', 'Fatigue', 'Weight loss', 'Night sweats', 'Chills', 'Loss of appetite', 'Body aches', 'Weakness'],
            conditions: [
                { name: 'Viral Infection', match: ['Fever', 'Body aches', 'Fatigue', 'Chills'], advice: 'Rest and hydrate. Monitor temperature. Seek medical attention if fever exceeds 103°F (39.4°C).' },
                { name: 'Chronic Fatigue', match: ['Fatigue', 'Weakness', 'Loss of appetite'], advice: 'Maintain a regular sleep schedule. Balanced nutrition is key. Blood tests can rule out deficiencies.' },
                { name: 'Possible Systemic Issue', match: ['Weight loss', 'Night sweats', 'Fever'], advice: 'These symptoms warrant a thorough medical evaluation. Please book an appointment soon.' }
            ]
        }
    };

    let selectedArea = null;
    let selectedSymptoms = [];

    // ─── Panel Toggles ──────────────────────────────
    function togglePanel(panelId) {
        const panel = document.getElementById(panelId);
        const allPanels = document.querySelectorAll('.feature-panel');
        allPanels.forEach(p => {
            if (p.id !== panelId) p.classList.add('hidden');
        });
        panel.classList.toggle('hidden');
        if (!panel.classList.contains('hidden')) {
            panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }

    document.getElementById('btn-open-symptom-checker').addEventListener('click', () => {
        resetSymptomChecker();
        togglePanel('symptom-checker-panel');
    });

    document.getElementById('btn-open-health-tips').addEventListener('click', () => {
        renderHealthTips();
        togglePanel('health-tips-panel');
    });

    document.getElementById('btn-scroll-booking').addEventListener('click', () => {
        document.querySelectorAll('.feature-panel').forEach(p => p.classList.add('hidden'));
        document.querySelector('.booking-section').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    document.getElementById('btn-emergency-info').addEventListener('click', () => {
        togglePanel('emergency-panel');
    });

    document.getElementById('btn-close-symptom').addEventListener('click', () => {
        document.getElementById('symptom-checker-panel').classList.add('hidden');
    });

    document.getElementById('btn-close-tips').addEventListener('click', () => {
        document.getElementById('health-tips-panel').classList.add('hidden');
    });

    document.getElementById('btn-close-emergency').addEventListener('click', () => {
        document.getElementById('emergency-panel').classList.add('hidden');
    });

    // ─── Symptom Checker: Step 1 — Body Area ────────
    document.getElementById('body-area-grid').addEventListener('click', (e) => {
        const btn = e.target.closest('.body-area-btn');
        if (!btn) return;

        selectedArea = btn.dataset.area;
        selectedSymptoms = [];

        // Highlight selected
        document.querySelectorAll('.body-area-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');

        // Show step 2
        renderSymptomChecklist(selectedArea);
        document.getElementById('symptom-step-1').classList.add('hidden');
        document.getElementById('symptom-step-2').classList.remove('hidden');
        document.getElementById('symptom-step-3').classList.add('hidden');
    });

    function renderSymptomChecklist(area) {
        const checklist = document.getElementById('symptom-checklist');
        const symptoms = symptomDB[area].symptoms;
        checklist.innerHTML = symptoms.map((s, i) => `
            <div class="symptom-check-item" data-symptom="${s}" style="animation-delay:${i * 0.04}s">
                <div class="check-box"></div>
                <span>${s}</span>
            </div>
        `).join('');

        // Toggle checkmarks
        checklist.querySelectorAll('.symptom-check-item').forEach(item => {
            item.addEventListener('click', () => {
                item.classList.toggle('checked');
                const symptom = item.dataset.symptom;
                if (item.classList.contains('checked')) {
                    item.querySelector('.check-box').textContent = '✓';
                    if (!selectedSymptoms.includes(symptom)) selectedSymptoms.push(symptom);
                } else {
                    item.querySelector('.check-box').textContent = '';
                    selectedSymptoms = selectedSymptoms.filter(s => s !== symptom);
                }
            });
        });
    }

    // ─── Step 2: Back ──────────────────────────────
    document.getElementById('btn-symptom-back').addEventListener('click', () => {
        document.getElementById('symptom-step-1').classList.remove('hidden');
        document.getElementById('symptom-step-2').classList.add('hidden');
        document.querySelectorAll('.body-area-btn').forEach(b => b.classList.remove('selected'));
    });

    // ─── Step 2: Analyze ───────────────────────────
    document.getElementById('btn-symptom-analyze').addEventListener('click', () => {
        if (selectedSymptoms.length === 0) {
            showToast('warning', 'No Symptoms Selected', 'Please select at least one symptom to analyze.');
            return;
        }

        const severity = parseInt(document.getElementById('severity-slider').value);
        const duration = document.getElementById('symptom-duration').value;
        const results = analyzeSymptoms(selectedArea, selectedSymptoms, severity, duration);

        renderResults(results);
        document.getElementById('symptom-step-2').classList.add('hidden');
        document.getElementById('symptom-step-3').classList.remove('hidden');
    });

    function analyzeSymptoms(area, symptoms, severity, duration) {
        const areaData = symptomDB[area];
        const matchedConditions = [];

        areaData.conditions.forEach(condition => {
            const matchCount = condition.match.filter(s => symptoms.includes(s)).length;
            if (matchCount > 0) {
                const score = (matchCount / condition.match.length) * 100;
                matchedConditions.push({
                    ...condition,
                    matchScore: Math.round(score),
                    matchCount
                });
            }
        });

        // Sort by match score
        matchedConditions.sort((a, b) => b.matchScore - a.matchScore);

        // Calculate urgency
        let urgency = 'low';
        if (severity >= 4 || duration === 'weeks' || duration === 'month') urgency = 'medium';
        if (severity >= 5 || (severity >= 4 && (duration === 'weeks' || duration === 'month'))) urgency = 'high';

        // Special case: chest-related symptoms
        if (area === 'chest' && symptoms.some(s => ['Chest pain', 'Shortness of breath'].includes(s))) {
            urgency = 'high';
        }

        return {
            area: areaData.label,
            symptoms,
            severity,
            duration,
            urgency,
            conditions: matchedConditions.slice(0, 3)
        };
    }

    function renderResults(results) {
        const container = document.getElementById('symptom-results');
        const durationMap = {
            'today': 'just today',
            'few-days': 'a few days',
            'week': 'about a week',
            'weeks': 'more than a week',
            'month': 'a month or more'
        };

        const urgencyLabels = {
            low: { text: '🟢 Low Urgency — Monitor at Home', class: 'urgency-low' },
            medium: { text: '🟡 Moderate Urgency — Schedule a Visit', class: 'urgency-medium' },
            high: { text: '🔴 High Urgency — See a Doctor Soon', class: 'urgency-high' }
        };

        const urg = urgencyLabels[results.urgency];

        container.innerHTML = `
            <div class="symptom-result-card result-analysis" style="animation-delay:0.1s">
                <h4>🩺 Analysis Summary</h4>
                <p><strong>Area:</strong> ${results.area}<br>
                <strong>Symptoms:</strong> ${results.symptoms.join(', ')}<br>
                <strong>Severity:</strong> ${results.severity}/5 &nbsp;&nbsp;|&nbsp;&nbsp; <strong>Duration:</strong> ${durationMap[results.duration]}</p>
                <div class="urgency-badge ${urg.class}">${urg.text}</div>
            </div>

            ${results.conditions.length > 0 ? `
                <div class="symptom-result-card result-warning" style="animation-delay:0.2s">
                    <h4>🔍 Possible Conditions</h4>
                    <ul>
                        ${results.conditions.map(c => `
                            <li><strong>${c.name}</strong> (${c.matchScore}% match)<br>
                            <span style="color:var(--gray-500)">${c.advice}</span></li>
                        `).join('')}
                    </ul>
                </div>
            ` : ''}

            <div class="symptom-result-card result-tip" style="animation-delay:0.3s">
                <h4>💡 Recommendation</h4>
                <p>${results.urgency === 'high'
                ? 'Based on your symptoms, we strongly recommend booking an appointment with the doctor as soon as possible. If symptoms are severe, please visit the emergency room.'
                : results.urgency === 'medium'
                    ? 'We recommend scheduling an appointment with the doctor within the next few days. Monitor your symptoms and note any changes.'
                    : 'Your symptoms appear mild. Try home remedies and monitor for changes. If symptoms persist beyond a week or worsen, please book an appointment.'
            }</p>
                <p style="margin-top:0.5rem;font-style:italic;color:var(--gray-400);font-size:0.8rem">
                    ⚠️ This is an informational tool only and does not replace professional medical advice.
                </p>
            </div>
        `;
    }

    // ─── Step 3: Actions ───────────────────────────
    document.getElementById('btn-symptom-restart').addEventListener('click', () => {
        resetSymptomChecker();
    });

    document.getElementById('btn-symptom-book').addEventListener('click', () => {
        // Pre-fill booking form with symptom info
        const reasonField = document.getElementById('appt-reason');
        const areaLabel = symptomDB[selectedArea]?.label || selectedArea;
        reasonField.value = `Symptom Checker Report:\nArea: ${areaLabel}\nSymptoms: ${selectedSymptoms.join(', ')}\nSeverity: ${document.getElementById('severity-slider').value}/5`;

        // Close panel and scroll to booking
        document.getElementById('symptom-checker-panel').classList.add('hidden');
        document.querySelector('.booking-section').scrollIntoView({ behavior: 'smooth', block: 'center' });
        showToast('info', 'Form Pre-filled', 'Your symptom details have been added to the booking form.');
    });

    function resetSymptomChecker() {
        selectedArea = null;
        selectedSymptoms = [];
        document.getElementById('symptom-step-1').classList.remove('hidden');
        document.getElementById('symptom-step-2').classList.add('hidden');
        document.getElementById('symptom-step-3').classList.add('hidden');
        document.querySelectorAll('.body-area-btn').forEach(b => b.classList.remove('selected'));
        document.getElementById('severity-slider').value = 3;
        document.getElementById('symptom-duration').value = 'today';
    }

    // ═══════════════════════════════════════════════
    // HEALTH TIPS
    // ═══════════════════════════════════════════════

    const healthTips = [
        { icon: '💧', title: 'Stay Hydrated', text: 'Drink at least 8 glasses of water daily. Proper hydration boosts energy, improves skin, and supports organ function.' },
        { icon: '🥗', title: 'Balanced Nutrition', text: 'Include fruits, vegetables, whole grains, and lean proteins in every meal. Limit processed foods and added sugars.' },
        { icon: '🏃', title: 'Regular Exercise', text: 'Aim for 30 minutes of moderate activity 5 days a week. Walking, cycling, or yoga all count toward your goal.' },
        { icon: '😴', title: 'Quality Sleep', text: 'Adults need 7-9 hours of sleep. Maintain a consistent sleep schedule and keep screens away 1 hour before bed.' },
        { icon: '🧘', title: 'Stress Management', text: 'Practice mindfulness, deep breathing, or meditation daily. Chronic stress weakens your immune system.' },
        { icon: '🦷', title: 'Dental Hygiene', text: 'Brush twice daily and floss once. Regular dental check-ups help prevent gum disease and tooth decay.' },
        { icon: '☀️', title: 'Sun Protection', text: 'Apply SPF 30+ sunscreen daily, even on cloudy days. Wear protective clothing and avoid peak sun hours.' },
        { icon: '🧠', title: 'Mental Wellness', text: 'Stay socially connected. Don\'t hesitate to seek help if you feel anxious or depressed. Mental health matters.' },
        { icon: '💊', title: 'Regular Check-ups', text: 'Annual health screenings catch problems early. Keep your vaccinations up to date and know your family health history.' }
    ];

    function renderHealthTips() {
        const grid = document.getElementById('health-tips-grid');
        grid.innerHTML = healthTips.map((tip, i) => `
            <div class="health-tip-card" style="animation-delay:${i * 0.06}s">
                <div class="tip-icon" style="animation-delay:${i * 0.3}s">${tip.icon}</div>
                <h4>${tip.title}</h4>
                <p>${tip.text}</p>
            </div>
        `).join('');
    }
});
