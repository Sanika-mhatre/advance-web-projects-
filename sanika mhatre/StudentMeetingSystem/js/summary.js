// js/summary.js
document.addEventListener('DOMContentLoaded', () => {
  // Guard route
  auth.onAuthStateChanged(user => {
    if (!user) {
      window.location.href = 'login.html';
    } else if (user.email === 'admin@system.com') {
      window.location.href = 'admin.html';
    }
  });

  const summaryDetails = document.getElementById('summaryDetails');

  // Read from localStorage
  const lastBookingStr = localStorage.getItem('lastBooking');

  if (lastBookingStr && summaryDetails) {
    try {
      const booking = JSON.parse(lastBookingStr);

      // Format date
      const dateObj = new Date(booking.meeting_date);
      const formattedDate = dateObj.toLocaleDateString('en-US', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
      });

      // Format time (12hr format)
      let timeParts = booking.meeting_time.split(':');
      let hours = parseInt(timeParts[0]);
      let ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12;
      hours = hours ? hours : 12; // the hour '0' should be '12'
      let formattedTime = hours + ':' + timeParts[1] + ' ' + ampm;

      summaryDetails.innerHTML = `
                <div class="bg-white/5 p-4 rounded-xl border border-white/5 hover:bg-white/10 transition-colors">
                    <p class="text-xs text-slate-500 uppercase tracking-widest font-bold mb-1">Student</p>
                    <p class="text-white font-medium">${booking.student_name}</p>
                </div>
                <div class="bg-white/5 p-4 rounded-xl border border-white/5 hover:bg-white/10 transition-colors">
                    <p class="text-xs text-slate-500 uppercase tracking-widest font-bold mb-1">Teacher</p>
                    <p class="text-white font-medium">${booking.teacher_name}</p>
                </div>
                <div class="bg-white/5 p-4 rounded-xl border border-white/5 hover:bg-white/10 transition-colors">
                    <p class="text-xs text-slate-500 uppercase tracking-widest font-bold mb-1">Date</p>
                    <p class="text-white font-medium">${formattedDate}</p>
                </div>
                <div class="bg-white/5 p-4 rounded-xl border border-white/5 hover:bg-white/10 transition-colors">
                    <p class="text-xs text-slate-500 uppercase tracking-widest font-bold mb-1">Time</p>
                    <p class="text-white font-medium">${formattedTime}</p>
                </div>
            `;
    } catch (e) {
      console.error('Error parsing booking data:', e);
      summaryDetails.innerHTML = '<p>Error loading booking details.</p>';
    }
  } else if (summaryDetails) {
    summaryDetails.innerHTML = '<p>No recent booking found.</p>';
  }
});
