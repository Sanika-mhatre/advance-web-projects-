// js/admin.js
document.addEventListener('DOMContentLoaded', () => {
    let appointments = [];

    // Guard check is handled by auth.js
    auth.onAuthStateChanged(user => {
        const isAdminSession = localStorage.getItem('isAdminSession') === 'true';
        if (user || isAdminSession) {
            // Set dynamic branding
            const adminEmailEl = document.getElementById('adminEmail');
            if (adminEmailEl) {
                adminEmailEl.innerText = user ? user.email : 'sanika@admin.com';
            }
            loadData();
            loadTeachers();
        }
    });

    const teacherCountEl = document.getElementById('teacherCount');
    const teachersListEl = document.getElementById('teachersList');
    const addTeacherForm = document.getElementById('addTeacherForm');

    const tableBody = document.getElementById('tableBody');
    const filterTeacher = document.getElementById('filterTeacher');
    const filterStatus = document.getElementById('filterStatus');
    const filterDate = document.getElementById('filterDate');
    const clearFiltersBtn = document.getElementById('clearFiltersBtn');

    const totalCountEl = document.getElementById('totalCount');
    const pendingCountEl = document.getElementById('pendingCount');
    const approvedCountEl = document.getElementById('approvedCount');

    // Load appointments from Firestore in real-time
    function loadData() {
        showLoader('Loading appointments...');
        db.collection('appointments').orderBy('created_at', 'desc').onSnapshot(snapshot => {
            appointments = [];
            snapshot.forEach(doc => {
                appointments.push({ id: doc.id, ...doc.data() });
            });
            renderTable();
            updateStats();
            hideLoader();
        }, error => {
            console.error('Error fetching appointments:', error);
            hideLoader();
        });
    }

    function updateStats() {
        totalCountEl.innerText = appointments.length;
        pendingCountEl.innerText = appointments.filter(a => a.booking_status === 'pending').length;
        approvedCountEl.innerText = appointments.filter(a => a.booking_status === 'approved').length;
    }

    // Teacher Management
    let teachers = [];
    async function loadTeachers() {
        db.collection('teachers').orderBy('name').onSnapshot(snapshot => {
            teachers = [];
            snapshot.forEach(doc => teachers.push({ id: doc.id, ...doc.data() }));
            renderTeachers();
            teacherCountEl.innerText = teachers.length;
            updateTeacherFilter();
        });
    }

    function renderTeachers() {
        teachersListEl.innerHTML = '';
        teachers.forEach(t => {
            const div = document.createElement('div');
            div.className = 'px-4 py-2 bg-white/5 border border-white/10 rounded-full text-sm flex items-center gap-3 group hover:border-red-500/30 transition-all';
            div.innerHTML = `
                <span class="text-slate-300 font-medium">${t.name} <span class="text-slate-500 font-normal">(${t.subject})</span></span>
                <button onclick="handleDeleteTeacher(event, '${t.id}')" class="text-slate-500 hover:text-red-500 transition-colors flex items-center justify-center p-0.5 rounded-full hover:bg-red-500/10">
                    <span class="material-symbols-outlined text-sm">close</span>
                </button>
            `;
            teachersListEl.appendChild(div);
        });
    }

    function updateTeacherFilter() {
        const currentVal = filterTeacher.value;
        filterTeacher.innerHTML = '<option value="all">All Teachers</option>';
        teachers.forEach(t => {
            const opt = document.createElement('option');
            opt.value = t.name;
            opt.textContent = t.name;
            filterTeacher.appendChild(opt);
        });
        filterTeacher.value = currentVal;
    }

    if (addTeacherForm) {
        addTeacherForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const name = document.getElementById('teacherNameInput').value.trim();
            const subject = document.getElementById('teacherSubjectInput').value.trim();

            showLoader('Adding teacher...');
            try {
                await db.collection('teachers').add({ name, subject });
                addTeacherForm.reset();
                hideLoader();
            } catch (err) {
                console.error(err);
                hideLoader();
                alert('Error adding teacher');
            }
        });
    }

    window.handleDeleteTeacher = async (e, id) => {
        if (e) e.preventDefault();
        if (confirm('Are you sure you want to delete this teacher?')) {
            showLoader('Deleting teacher...');
            try {
                await db.collection('teachers').doc(id).delete();
                hideLoader();
            } catch (err) {
                console.error(err);
                hideLoader();
                alert('Error deleting');
            }
        }
    };

    // Alias for compatibility
    window.deleteTeacher = window.handleDeleteTeacher;

    function renderTable() {
        tableBody.innerHTML = '';

        // Apply Filters
        const teacherFilter = filterTeacher.value;
        const statusFilter = filterStatus.value;
        const dateFilter = filterDate.value;

        const filteredData = appointments.filter(app => {
            const matchTeacher = teacherFilter === 'all' || app.teacher_name.includes(teacherFilter);
            const matchStatus = statusFilter === 'all' || app.booking_status === statusFilter;
            const matchDate = !dateFilter || app.meeting_date === dateFilter;
            return matchTeacher && matchStatus && matchDate;
        });

        if (filteredData.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="7" style="text-align: center; color: var(--text-muted);">No appointments found.</td></tr>';
            return;
        }

        filteredData.forEach(app => {
            // Format time
            let timeParts = (app.meeting_time || "").split(':');
            let formattedTime = app.meeting_time;
            if (timeParts.length === 2) {
                let hours = parseInt(timeParts[0]);
                let ampm = hours >= 12 ? 'PM' : 'AM';
                hours = hours % 12;
                hours = hours ? hours : 12;
                formattedTime = hours + ':' + timeParts[1] + ' ' + ampm;
            }

            const statusClass = app.booking_status === 'approved' ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' :
                app.booking_status === 'pending' ? 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20' :
                    'bg-red-500/10 text-red-500 border-red-500/20';

            const tr = document.createElement('tr');
            tr.className = 'hover:bg-white/[0.02] transition-colors';
            tr.innerHTML = `
                <td class="px-6 py-4">
                  <div class="font-bold text-white">${app.student_name}</div>
                  <div class="text-xs text-slate-500">${app.user_email || ''}</div>
                </td>
                <td class="px-6 py-4">
                  <div class="text-slate-300 font-medium">${app.class || 'N/A'}</div>
                  <div class="text-xs text-slate-500">Roll: ${app.roll_no || 'N/A'}</div>
                </td>
                <td class="px-6 py-4 text-slate-300 font-medium">${app.teacher_name}</td>
                <td class="px-6 py-4 text-slate-400 font-medium">${app.meeting_date}</td>
                <td class="px-6 py-4 text-slate-400 font-medium">${formattedTime}</td>
                <td class="px-6 py-4">
                    <span class="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${statusClass} border opacity-80">
                        ${app.booking_status}
                    </span>
                </td>
                <td class="px-6 py-4">
                  <div class="flex items-center gap-3">
                  ${app.booking_status === 'pending' ? `
                    <button class="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 transition-all flex items-center justify-center font-bold" title="Approve" onclick="updateStatus('${app.id}', 'approved')">
                      <span class="material-symbols-outlined text-[18px]">check</span>
                    </button>
                    <button class="w-8 h-8 rounded-lg bg-red-500/10 text-red-500 hover:bg-red-500/20 transition-all flex items-center justify-center font-bold" title="Cancel" onclick="updateStatus('${app.id}', 'cancelled')">
                      <span class="material-symbols-outlined text-[18px]">close</span>
                    </button>
                  ` : `
                    <span class="text-xs text-slate-600 font-bold uppercase tracking-widest">Done</span>
                  `}
                  </div>
                </td>
            `;
            tableBody.appendChild(tr);
        });
    }

    // Filter Listeners
    filterTeacher.addEventListener('change', renderTable);
    filterStatus.addEventListener('change', renderTable);
    filterDate.addEventListener('change', renderTable);

    clearFiltersBtn.addEventListener('click', () => {
        filterTeacher.value = 'all';
        filterStatus.value = 'all';
        filterDate.value = '';
        renderTable();
    });

    // Expose global function for inline button calling
    window.updateStatus = async (id, status) => {
        if (confirm(`Are you sure you want to mark this meeting as ${status}?`)) {
            showLoader('Updating status...');
            try {
                await db.collection('appointments').doc(id).update({
                    booking_status: status,
                    updated_at: firebase.firestore.FieldValue.serverTimestamp()
                });
                // Real-time listener will auto-update the UI
            } catch (e) {
                console.error('Error updating status:', e);
                hideLoader();
                alert('Failed to update status.');
            }
        }
    };

});
