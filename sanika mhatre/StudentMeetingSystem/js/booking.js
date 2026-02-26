// js/booking.js
document.addEventListener('DOMContentLoaded', () => {
    const bookingForm = document.getElementById('bookingForm');

    // Guard check is handled by auth.js
    auth.onAuthStateChanged(user => {
        if (user) {
            loadTeachers();
        }
    });

    const dateInput = document.getElementById('meetingDate');
    if (dateInput) {
        const today = new Date().toISOString().split('T')[0];
        dateInput.min = today;
    }

    const teacherSelect = document.getElementById('teacherName');
    async function loadTeachers() {
        if (!teacherSelect) return;
        db.collection('teachers').orderBy('name').get().then(snapshot => {
            teacherSelect.innerHTML = '<option value="" disabled selected>Choose your mentor...</option>';
            snapshot.forEach(doc => {
                const t = doc.data();
                const opt = document.createElement('option');
                opt.value = t.name;
                opt.textContent = `👨‍🏫 ${t.name} (${t.subject})`; // Keeping the emoji as requested for "perfect" look
                teacherSelect.appendChild(opt);
            });
        });
    }
    loadTeachers();

    if (bookingForm) {
        bookingForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const studentName = document.getElementById('studentName').value.trim();
            const className = document.getElementById('className').value.trim();
            const rollNo = document.getElementById('rollNo').value.trim();
            const teacherNameRaw = document.getElementById('teacherName').value;
            const meetingDate = document.getElementById('meetingDate').value;
            const meetingTime = document.getElementById('meetingTime').value;

            if (!teacherNameRaw) {
                showError('teacherError', 'Please select a teacher');
                return;
            }

            // Extract just the name from the formatted option
            const teacherNameText = document.getElementById('teacherName').options[document.getElementById('teacherName').selectedIndex].text;
            const cleanTeacherName = teacherNameText.replace(/[👨‍🏫👩‍🏫]/g, '').trim();

            const bookingData = {
                student_name: studentName,
                class: className,
                roll_no: rollNo,
                teacher_name: cleanTeacherName,
                meeting_date: meetingDate,
                meeting_time: meetingTime,
                booking_status: 'pending',
                created_at: firebase.firestore.FieldValue.serverTimestamp(),
                user_id: auth.currentUser.uid,
                user_email: auth.currentUser.email
            };

            showLoader('Booking your meeting...');

            try {
                const docRef = await db.collection('appointments').add(bookingData);
                // Store temporary data in localStorage for UI flow
                localStorage.setItem('lastBooking', JSON.stringify({
                    id: docRef.id,
                    student_name: studentName,
                    teacher_name: cleanTeacherName,
                    meeting_date: meetingDate,
                    meeting_time: meetingTime
                }));

                window.location.href = 'summary.html';
            } catch (error) {
                hideLoader();
                console.error('Error adding document:', error);
                alert('Failed to book meeting. Please check console for details (Firestore might not be configured properly).');
            }
        });
    }
});
