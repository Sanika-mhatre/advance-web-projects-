// js/my-bookings.js
document.addEventListener('DOMContentLoaded', () => {
    // Guard check is handled by auth.js
    auth.onAuthStateChanged(user => {
        if (user) {
            loadUserBookings(user.uid);
        }
    });

    const bookingsGrid = document.getElementById('bookingsGrid');
    const noBookings = document.getElementById('noBookings');

    async function loadUserBookings(uid) {
        showLoader('Fetching your bookings...');
        try {
            const snapshot = await db.collection('appointments')
                .where('user_id', '==', uid)
                .get();

            if (snapshot.empty) {
                noBookings.classList.remove('hidden');
                bookingsGrid.classList.add('hidden');
                hideLoader();
                return;
            }

            bookingsGrid.innerHTML = '';
            const docs = [];
            snapshot.forEach(doc => docs.push({ id: doc.id, ...doc.data() }));

            // Sort by created_at desc in memory
            docs.sort((a, b) => (b.created_at?.seconds || 0) - (a.created_at?.seconds || 0));

            docs.forEach((app, index) => {
                const card = createBookingCard(app, index);
                bookingsGrid.appendChild(card);
            });

            noBookings.classList.add('hidden');
            bookingsGrid.classList.remove('hidden');
            hideLoader();
        } catch (error) {
            console.error('Error fetching bookings:', error);
            hideLoader();
            // Fallback for simple local sessions or indexing issues
            bookingsGrid.innerHTML = '<p class="text-red-400">Error loading bookings. Please ensure Firestore indexing is complete.</p>';
        }
    }

    function createBookingCard(app, index) {
        const div = document.createElement('div');
        div.className = `glass-card p-6 rounded-2xl border border-white/10 hover:-translate-y-1 transition-all fade-in-up`;
        div.style.animationDelay = `${index * 0.1}s`;

        // Format date and time
        const dateObj = new Date(app.meeting_date);
        const formattedDate = dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

        // Simple time formatting
        let timeDisplay = app.meeting_time;
        const timeParts = app.meeting_time.split(':');
        if (timeParts.length >= 2) {
            let h = parseInt(timeParts[0]);
            const m = timeParts[1];
            const ampm = h >= 12 ? 'PM' : 'AM';
            h = h % 12 || 12;
            timeDisplay = `${h}:${m} ${ampm}`;
        }

        const statusClass = `status-${app.booking_status}`;

        div.innerHTML = `
            <div class="flex justify-between items-start mb-4">
                <div class="bg-primary/10 p-2 rounded-lg">
                    <span class="material-symbols-outlined text-primary">person_search</span>
                </div>
                <span class="status-pill ${statusClass}">${app.booking_status}</span>
            </div>
            <h3 class="text-xl font-bold text-white mb-1">${app.teacher_name}</h3>
            <p class="text-slate-500 text-sm mb-4">Academic Consultation</p>
            
            <div class="space-y-3 pt-4 border-t border-white/5">
                <div class="flex items-center gap-3 text-slate-300">
                    <span class="material-symbols-outlined text-slate-500 text-lg">calendar_month</span>
                    <span class="text-sm font-medium">${formattedDate}</span>
                </div>
                <div class="flex items-center gap-3 text-slate-300">
                    <span class="material-symbols-outlined text-slate-500 text-lg">schedule</span>
                    <span class="text-sm font-medium">${timeDisplay}</span>
                </div>
                <div class="flex items-center gap-3 text-slate-300">
                    <span class="material-symbols-outlined text-slate-500 text-lg">badge</span>
                    <span class="text-sm font-medium">Roll: ${app.roll_no} | ${app.class}</span>
                </div>
            </div>
        `;
        return div;
    }
});
