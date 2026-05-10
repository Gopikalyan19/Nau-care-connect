/* =====================================================================
   NAU Care Connect — Role-Based Dashboard (Fully Functional)
   Handles: Admin, Peer, Faculty, Specialist, Student/Member roles
   ===================================================================== */

requireAuth();
fillUserLabel();

const profile = getProfile();
const pageRole = document.body.dataset.role;
const privilegedRoles = ['admin', 'peer', 'selfcare', 'psychologist', 'psychiatrist'];

/* ── Role Guard ──────────────────────────────────────────── */
if (pageRole && pageRole !== 'any') {
  const current = String(profile.role || '').toLowerCase();
  const allowed = pageRole === 'student' ? ['student', 'member'] : [pageRole];
  if (!allowed.includes(current)) window.location.href = routeForRole(current);
}

function routeForRole(role) {
  if (role === 'admin') return './admin.html';
  if (role === 'peer') return './peer.html';
  if (role === 'faculty') return './faculty.html';
  if (['selfcare', 'psychologist', 'psychiatrist'].includes(role)) return './specialist.html';
  return './student.html';
}

/* ── State ───────────────────────────────────────────────── */
const state = { data: null, roleUsers: [] };

/* ── Helpers ─────────────────────────────────────────────── */
function q(id) { return document.getElementById(id); }
function safe(v) { return v === null || v === undefined || v === '' ? '—' : String(v); }
function cap(v) { return safe(v).replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()); }
function fmtDate(v) { return v ? new Date(v).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'; }
function fmtDateTime(v) {
  if (!v) return '—';
  return new Date(v).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function badge(text, size) {
  const t = String(text || '').toLowerCase();
  const cls = (t.includes('reject') || t.includes('block') || t.includes('cancel'))
    ? 'bg-red-50 text-red-700 border-red-100'
    : (t.includes('hold') || t.includes('pending') || t.includes('submitted'))
    ? 'bg-yellow-50 text-yellow-700 border-yellow-100'
    : (t.includes('complete') || t.includes('active') || t.includes('approve') || t.includes('schedule'))
    ? 'bg-green-50 text-green-700 border-green-100'
    : t.includes('high') ? 'bg-orange-50 text-orange-700 border-orange-100'
    : 'bg-sage-light text-sage border-sage/20';
  const sz = size === 'xs' ? 'text-[0.68rem] px-2 py-0.5' : 'text-[0.72rem] px-2.5 py-1';
  return '<span class="inline-flex items-center rounded-full border ' + sz + ' ' + cls + '">' + cap(text) + '</span>';
}

function card(label, value, note, color) {
  const accent = color || 'text-ink';
  return '<div class="bg-white border border-warm-border rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow">' +
    '<p class="text-[0.72rem] uppercase tracking-[0.12em] text-warm font-medium">' + label + '</p>' +
    '<h3 class="mt-2 font-serif text-3xl ' + accent + '">' + value + '</h3>' +
    (note ? '<p class="mt-1.5 text-[0.78rem] text-warm">' + note + '</p>' : '') +
    '</div>';
}

function showMsg(text, isError) {
  const el = q('msg');
  if (!el) return;
  el.textContent = text;
  el.className = 'mb-5 text-[0.85rem] px-4 py-3 rounded-xl border ' + (isError ? 'bg-red-50 text-red-700 border-red-100' : 'bg-sage-light text-sage border-sage/20');
  el.classList.remove('hidden');
  setTimeout(function() { el.classList.add('hidden'); }, 4500);
}

function emptyState(msg, icon) {
  return '<div class="bg-white border border-warm-border rounded-2xl p-8 text-center">' +
    (icon ? '<div class="text-4xl mb-3">' + icon + '</div>' : '') +
    '<p class="text-warm text-sm">' + msg + '</p></div>';
}

/* ── Load Dashboard ──────────────────────────────────────── */
async function loadDashboard() {
  const loadEl = q('dashboardLoader');
  if (loadEl) loadEl.classList.remove('hidden');
  try {
    const data = await api('/dashboard');
    state.data = data;
    state.roleUsers = data.roleUsers || [];
    render(data);
  } catch (err) {
    showMsg(err.message || 'Failed to load dashboard.', true);
  } finally {
    if (loadEl) loadEl.classList.add('hidden');
  }
}

/* ── Render ──────────────────────────────────────────────── */
function render(data) {
  const role = data.role;
  const titleEl = q('roleTitle');
  const subtitleEl = q('roleSubtitle');
  if (titleEl) titleEl.textContent = cap(role) + ' Dashboard';
  if (subtitleEl) subtitleEl.textContent = subtitle(role);
  renderKpis(data);
  renderRequests(data);
  renderUsers(data);
  renderAppointments(data);
  renderNotes(data);
  renderResources(data);
  renderPermissions(data);
  renderFeedbackSection(data);
  renderProfileCard(data);
}

function subtitle(role) {
  var map = {
    admin: 'Complete control center — manage users, requests, approvals, assignments, and KPIs.',
    peer: 'View peer-support applications, approve or hold requests, and manage assigned cases.',
    faculty: 'Request confidential support, connect with peer supporters or specialists, and track your own wellbeing requests.',
    selfcare: 'Manage self-care requests, assign plans, and track assigned support cases.',
    psychologist: 'Manage psychological consultation requests and session notes.',
    psychiatrist: 'Manage psychiatrist consultation requests and escalation cases.',
    student: 'Submit support requests, track status, view appointments, and access resources.',
    member: 'Submit support requests, track status, view appointments, and access resources.',
  };
  return map[role] || 'Role-based Care Connect dashboard.';
}

/* ── KPI Cards ───────────────────────────────────────────── */
function renderKpis(data) {
  const s = data.summary || {};
  const grid = q('kpiGrid');
  if (!grid) return;
  var html = '';
  if (data.role === 'admin') {
    html = [
      card('Total Users', s.totalUsers || 0, 'All registered accounts'),
      card('Students', s.students || 0, 'Student profiles'),
      card('Faculty', s.faculty || 0, 'Faculty profiles'),
      card('Peer Supporters', s.peers || 0, 'Approved peer role'),
      card('Total Requests', s.totalRequests || 0, 'All applications'),
      card('Pending', s.pending || 0, 'Awaiting action', 'text-yellow-600'),
      card('Approved', s.approved || 0, 'Approved requests', 'text-green-600'),
      card('On Hold', s.onHold || 0, 'Needs review', 'text-orange-500'),
      card('Rejected', s.rejected || 0, 'Declined requests', 'text-red-600'),
      card('Completed', s.completed || 0, 'Closed/done', 'text-sage'),
      card('High Urgency', s.highUrgency || 0, 'Priority cases', 'text-red-600'),
      card('Feedback', s.feedbackCount || 0, 'Submitted feedback'),
    ].join('');
  } else {
    html = [
      card('My Requests', s.myRequests || 0, 'Visible to your role'),
      card('Active', s.active || 0, 'Open / ongoing', 'text-yellow-600'),
      card('Completed', s.completed || 0, 'Completed cases', 'text-sage'),
      card('High Urgency', s.highUrgency || 0, 'Priority cases', 'text-red-600'),
      card('Appointments', s.appointments || 0, 'Scheduled records'),
    ].join('');
  }
  grid.innerHTML = html;
}

/* ── Requests ────────────────────────────────────────────── */
function requestActions(r, role) {
  const canAct = privilegedRoles.includes(role);
  if (!canAct) return '';

  var assignBox = '';
  if (role === 'admin') {
    assignBox = '<div class="flex items-center gap-2">' +
      '<select id="assign-' + r.id + '" class="bg-paper border border-warm-border rounded-lg px-2 py-1.5 text-[0.75rem] flex-1">' +
      '<option value="">Assign to…</option>' +
      (state.roleUsers || []).map(function(u) {
        return '<option value="' + u.id + '">' + safe(u.full_name) + ' (' + cap(u.role) + ')</option>';
      }).join('') +
      '</select>' +
      '<button onclick="assignRequest(\'' + r.id + '\')" class="px-3 py-1.5 rounded-full bg-ink text-white text-[0.72rem] whitespace-nowrap hover:bg-sage transition-colors">Assign</button>' +
      '</div>';
  }

  var scheduleBtn = ['admin', 'peer', 'psychologist', 'psychiatrist', 'selfcare'].includes(role)
    ? '<button onclick="openScheduleModal(\'' + r.id + '\')" class="px-3 py-1.5 rounded-full bg-blue-100 text-blue-700 text-[0.72rem] hover:bg-blue-200 transition-colors">Schedule</button>'
    : '';

  var noteBtn = ['admin', 'peer', 'psychologist', 'psychiatrist', 'selfcare'].includes(role)
    ? '<button onclick="openNoteModal(\'' + r.id + '\')" class="px-3 py-1.5 rounded-full bg-sage-light text-sage text-[0.72rem] hover:bg-sage/20 transition-colors">Add Note</button>'
    : '';

  return '<div class="flex flex-wrap gap-2 mt-3 pt-3 border-t border-warm-border">' +
    '<button onclick="updateRequest(\'' + r.id + '\',\'approved\')" class="px-3 py-1.5 rounded-full bg-green-100 text-green-800 text-[0.72rem] hover:bg-green-200 transition-colors">Approve</button>' +
    '<button onclick="updateRequest(\'' + r.id + '\',\'on_hold\')" class="px-3 py-1.5 rounded-full bg-yellow-100 text-yellow-800 text-[0.72rem] hover:bg-yellow-200 transition-colors">Hold</button>' +
    '<button onclick="updateRequest(\'' + r.id + '\',\'rejected\')" class="px-3 py-1.5 rounded-full bg-red-100 text-red-700 text-[0.72rem] hover:bg-red-200 transition-colors">Reject</button>' +
    '<button onclick="updateRequest(\'' + r.id + '\',\'completed\')" class="px-3 py-1.5 rounded-full bg-ink text-white text-[0.72rem] hover:bg-sage transition-colors">Complete</button>' +
    scheduleBtn + noteBtn +
    (assignBox ? '<div class="w-full mt-1">' + assignBox + '</div>' : '') +
    '</div>';
}

function renderRequestCards(rows, role) {
  if (!rows.length) return emptyState('No requests match this filter.', '🔍');
  return rows.map(function(r) {
    return '<div class="bg-white border border-warm-border rounded-2xl p-5 shadow-sm request-card" data-status="' + r.status + '">' +
      '<div class="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">' +
      '<div class="flex-1 min-w-0">' +
      '<div class="flex flex-wrap items-center gap-2 mb-2">' + badge(r.status) + ' ' + badge(r.urgency_level, 'xs') +
      '<span class="text-[0.73rem] text-warm font-mono">' + safe(r.request_code) + '</span>' +
      '<span class="text-[0.73rem] text-warm ml-auto">' + fmtDate(r.created_at) + '</span></div>' +
      '<h3 class="font-serif text-[1.1rem] text-ink mb-1">' + cap(r.category) + ' — <span class="text-warm font-sans text-[0.92rem] font-normal">' + safe(r.concern_type) + '</span></h3>' +
      '<p class="text-[0.85rem] text-warm leading-relaxed mb-3">' + safe(r.description) + '</p>' +
      '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1.5 text-[0.78rem]">' +
      '<p><span class="text-ink font-medium">Applicant:</span> <span class="text-warm">' + safe(r.student && r.student.full_name) + '</span></p>' +
      '<p><span class="text-ink font-medium">Email:</span> <span class="text-warm">' + safe(r.student && r.student.email) + '</span></p>' +
      '<p><span class="text-ink font-medium">Phone:</span> <span class="text-warm">' + safe(r.student && r.student.phone) + '</span></p>' +
      '<p><span class="text-ink font-medium">College:</span> <span class="text-warm">' + safe(r.student && r.student.college) + '</span></p>' +
      '<p><span class="text-ink font-medium">Department:</span> <span class="text-warm">' + safe(r.student && r.student.department) + '</span></p>' +
      '<p><span class="text-ink font-medium">Mode:</span> <span class="text-warm">' + cap(r.mode) + '</span></p>' +
      '<p><span class="text-ink font-medium">Preferred:</span> <span class="text-warm">' + fmtDate(r.preferred_date) + ' ' + safe(r.preferred_time) + '</span></p>' +
      '<p><span class="text-ink font-medium">For:</span> <span class="text-warm">' + cap(r.requested_for) + '</span></p>' +
      '<p><span class="text-ink font-medium">Assigned To:</span> <span class="text-warm">' + safe(r.assignee && r.assignee.full_name) + '</span></p>' +
      '</div>' +
      (r.admin_remarks ? '<div class="mt-3 px-3 py-2 bg-paper rounded-lg text-[0.78rem] text-warm"><b class="text-ink font-medium">Remarks:</b> ' + safe(r.admin_remarks) + '</div>' : '') +
      '</div></div>' + requestActions(r, role) + '</div>';
  }).join('');
}

function renderRequests(data) {
  const role = data.role;
  const rows = data.requests || [];
  const el = q('requestsList');
  if (!el) return;
  if (!rows.length) { el.innerHTML = emptyState('No requests found for this role.', '📋'); return; }

  const statusFilters = ['all', 'submitted', 'approved', 'on_hold', 'assigned', 'scheduled', 'completed', 'rejected'];
  const filterHtml = '<div class="flex flex-wrap gap-2 mb-4">' +
    statusFilters.map(function(s) {
      return '<button onclick="filterRequests(\'' + s + '\')" data-filter="' + s + '" class="filter-btn px-3 py-1.5 rounded-full text-[0.75rem] border border-warm-border hover:border-sage transition-colors ' + (s === 'all' ? 'bg-ink text-white border-ink' : 'bg-white text-warm') + '">' + cap(s === 'all' ? 'All' : s) + '</button>';
    }).join('') + '</div>';

  el.innerHTML = filterHtml + '<div id="requestsContainer">' + renderRequestCards(rows, role) + '</div>';
}

window.filterRequests = function(status) {
  document.querySelectorAll('.filter-btn').forEach(function(btn) {
    var active = btn.dataset.filter === status;
    btn.className = 'filter-btn px-3 py-1.5 rounded-full text-[0.75rem] border transition-colors ' + (active ? 'bg-ink text-white border-ink' : 'bg-white text-warm border-warm-border hover:border-sage');
  });
  const role = state.data && state.data.role || 'student';
  const rows = (state.data && state.data.requests) || [];
  const filtered = status === 'all' ? rows : rows.filter(function(r) { return r.status === status; });
  const container = q('requestsContainer');
  if (container) container.innerHTML = renderRequestCards(filtered, role);
};

/* ── Users ───────────────────────────────────────────────── */
function buildUsersTable(users, role) {
  if (!users.length) return emptyState('No users match search.', '🔍');
  var rows = users.map(function(u) {
    return '<tr class="border-t border-warm-border hover:bg-paper/50 transition-colors">' +
      '<td class="px-4 py-3"><p class="font-medium text-ink">' + safe(u.full_name) + '</p><p class="text-warm text-[0.75rem]">' + safe(u.email) + '</p></td>' +
      '<td class="px-4 py-3">' + cap(u.role) + '</td>' +
      '<td class="px-4 py-3 text-warm">' + safe(u.phone) + '</td>' +
      '<td class="px-4 py-3 text-warm">' + safe(u.college) + '</td>' +
      '<td class="px-4 py-3 text-warm">' + safe(u.department) + '</td>' +
      '<td class="px-4 py-3 text-warm">' + safe(u.city) + ', ' + safe(u.state) + '</td>' +
      '<td class="px-4 py-3">' + badge(u.status, 'xs') + '</td>' +
      (role === 'admin' ? '<td class="px-4 py-3"><select onchange="updateUserStatus(\'' + u.id + '\', this.value)" class="bg-paper border border-warm-border rounded-lg px-2 py-1 text-[0.75rem]"><option value="">Change status</option><option value="active"' + (u.status === 'active' ? ' selected' : '') + '>Active</option><option value="inactive"' + (u.status === 'inactive' ? ' selected' : '') + '>Inactive</option><option value="blocked"' + (u.status === 'blocked' ? ' selected' : '') + '>Blocked</option></select></td>' : '') +
      '</tr>';
  }).join('');
  return '<div class="overflow-x-auto bg-white border border-warm-border rounded-2xl shadow-sm"><table class="min-w-full text-left text-[0.8rem]">' +
    '<thead class="bg-paper text-warm uppercase tracking-[0.08em] text-[0.7rem]"><tr>' +
    '<th class="px-4 py-3">Name / Email</th><th class="px-4 py-3">Role</th><th class="px-4 py-3">Phone</th><th class="px-4 py-3">College</th><th class="px-4 py-3">Department</th><th class="px-4 py-3">Location</th><th class="px-4 py-3">Status</th>' +
    (role === 'admin' ? '<th class="px-4 py-3">Action</th>' : '') +
    '</tr></thead><tbody>' + rows + '</tbody></table></div>';
}

function renderUsers(data) {
  const users = data.users || [];
  const panel = q('usersPanel');
  if (!panel) return;
  if (!users.length) { panel.innerHTML = emptyState('No user records visible for this role.', '👥'); return; }

  const searchHtml = '<div class="mb-4"><input id="userSearch" oninput="filterUsers()" type="text" placeholder="Search by name, email, college, department…" class="w-full bg-white border border-warm-border rounded-xl px-4 py-2.5 text-[0.85rem] outline-none focus:border-sage transition-colors"></div>';
  panel.innerHTML = searchHtml + '<div id="usersTable">' + buildUsersTable(users, data.role) + '</div>';
}

window.filterUsers = function() {
  const term = (q('userSearch') && q('userSearch').value || '').toLowerCase();
  const users = (state.data && state.data.users) || [];
  const filtered = term ? users.filter(function(u) {
    return [u.full_name, u.email, u.college, u.department, u.city, u.role].some(function(v) { return safe(v).toLowerCase().includes(term); });
  }) : users;
  const table = q('usersTable');
  if (table) table.innerHTML = buildUsersTable(filtered, state.data && state.data.role);
};

/* ── Appointments ────────────────────────────────────────── */
function renderAppointments(data) {
  const rows = data.appointments || [];
  const panel = q('appointmentsPanel');
  if (!panel) return;
  if (!rows.length) { panel.innerHTML = emptyState('No appointments yet.', '📅'); return; }
  panel.innerHTML = rows.map(function(a) {
    var actionBtns = privilegedRoles.includes(data.role)
      ? '<div class="flex gap-2 mt-3 pt-3 border-t border-warm-border">' +
        '<button onclick="updateAppointment(\'' + a.id + '\',\'completed\')" class="px-3 py-1.5 rounded-full bg-green-100 text-green-800 text-[0.72rem] hover:bg-green-200 transition-colors">Complete</button>' +
        '<button onclick="updateAppointment(\'' + a.id + '\',\'cancelled\')" class="px-3 py-1.5 rounded-full bg-red-100 text-red-700 text-[0.72rem] hover:bg-red-200 transition-colors">Cancel</button>' +
        '</div>' : '';
    return '<div class="bg-white border border-warm-border rounded-2xl p-4 shadow-sm">' +
      '<div class="flex items-start justify-between gap-3">' +
      '<div><p class="font-medium text-ink text-[0.88rem]">' + fmtDate(a.appointment_date) + ' at ' + safe(a.appointment_time) + '</p>' +
      '<p class="text-warm text-[0.78rem] mt-1">' + (a.meeting_link ? '<a href="' + a.meeting_link + '" target="_blank" class="text-sage hover:underline">Join Meeting</a>' : safe(a.location)) + '</p>' +
      (a.notes ? '<p class="text-warm text-[0.75rem] mt-1">' + safe(a.notes) + '</p>' : '') +
      '</div><div class="shrink-0">' + badge(a.status, 'xs') + '</div></div>' + actionBtns + '</div>';
  }).join('');
}

/* ── Session Notes ───────────────────────────────────────── */
function renderNotes(data) {
  const rows = data.session_notes || [];
  const panel = q('notesPanel');
  if (!panel) return;
  if (!rows.length) { panel.innerHTML = emptyState('No session notes visible.', '📝'); return; }
  panel.innerHTML = rows.map(function(n) {
    return '<div class="bg-white border border-warm-border rounded-2xl p-4 shadow-sm">' +
      '<div class="flex flex-wrap gap-2 mb-2">' + badge(n.note_type, 'xs') + ' ' + badge(n.risk_level, 'xs') + '</div>' +
      '<p class="text-[0.85rem] text-ink">' + safe(n.summary) + '</p>' +
      (n.follow_up_required ? '<p class="text-[0.75rem] text-warm mt-2">Follow-up: ' + fmtDate(n.follow_up_date) + '</p>' : '') +
      '<p class="text-[0.72rem] text-warm mt-2">' + fmtDateTime(n.created_at) + '</p></div>';
  }).join('');
}

/* ── Resources ───────────────────────────────────────────── */
function renderResources(data) {
  const rows = data.resources || [];
  const panel = q('resourcesPanel');
  if (!panel) return;
  var addBtn = privilegedRoles.includes(data.role)
    ? '<button onclick="openResourceModal()" class="text-[0.78rem] px-4 py-2 rounded-full bg-ink text-white hover:bg-sage transition-colors">Add Resource</button>' : '';
  var headerHtml = '<div class="flex items-center justify-between mb-4"><h2 class="font-serif text-2xl">Resources</h2>' + addBtn + '</div>';
  if (!rows.length) { panel.innerHTML = headerHtml + emptyState('No resources available yet.', '📚'); return; }
  panel.innerHTML = headerHtml + '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">' +
    rows.map(function(r) {
      return '<div class="bg-white border border-warm-border rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow">' +
        '<div class="flex items-start gap-2 mb-2">' + badge(r.category, 'xs') + ' ' + badge(r.resource_type, 'xs') + '</div>' +
        '<h3 class="font-medium text-ink text-[0.9rem] mb-1">' + safe(r.title) + '</h3>' +
        (r.description ? '<p class="text-warm text-[0.78rem] leading-relaxed mb-2">' + safe(r.description) + '</p>' : '') +
        (r.file_url ? '<a href="' + r.file_url + '" target="_blank" class="text-sage text-[0.78rem] hover:underline">Open Resource →</a>' : '') +
        '</div>';
    }).join('') + '</div>';
}

/* ── Feedback ────────────────────────────────────────────── */
function renderFeedbackSection(data) {
  const panel = q('feedbackPanel');
  if (!panel) return;
  var isStudent = ['student', 'member'].includes(data.role);
  var isAdmin = data.role === 'admin';

  if (isStudent) {
    var completed = (data.requests || []).filter(function(r) { return r.status === 'completed' || r.status === 'closed'; });
    if (!completed.length) { panel.innerHTML = emptyState('Complete a support request to leave feedback.', '💬'); return; }
    panel.innerHTML = '<form id="feedbackForm" class="bg-white border border-warm-border rounded-2xl p-5 shadow-sm">' +
      '<h3 class="font-serif text-xl mb-4">Submit Feedback</h3>' +
      '<div class="grid md:grid-cols-2 gap-4">' +
      '<div><label class="block text-[0.78rem] text-warm mb-1">Request *</label>' +
      '<select id="fbRequest" required class="w-full bg-paper border border-warm-border rounded-xl px-4 py-3 text-sm outline-none focus:border-sage">' +
      '<option value="">Select completed request</option>' +
      completed.map(function(r) { return '<option value="' + r.id + '">' + safe(r.request_code) + ' — ' + cap(r.category) + '</option>'; }).join('') +
      '</select></div>' +
      '<div><label class="block text-[0.78rem] text-warm mb-1">Rating * (1–5)</label>' +
      '<div class="flex gap-2 mt-1">' +
      [1,2,3,4,5].map(function(n) { return '<button type="button" onclick="setRating(' + n + ')" data-star="' + n + '" class="star-btn w-9 h-9 rounded-full bg-paper border border-warm-border text-[0.85rem] hover:bg-sage-light hover:border-sage transition-colors">★</button>'; }).join('') +
      '<input type="hidden" id="fbRating" value=""></div></div>' +
      '<div class="md:col-span-2"><label class="block text-[0.78rem] text-warm mb-1">Comments (optional)</label>' +
      '<textarea id="fbText" rows="3" placeholder="Share your experience…" class="w-full bg-paper border border-warm-border rounded-xl px-4 py-3 text-sm outline-none focus:border-sage resize-none"></textarea></div>' +
      '<div class="md:col-span-2"><button type="submit" class="px-6 py-3 rounded-full bg-sage text-white text-sm hover:bg-ink transition-colors">Submit Feedback</button></div>' +
      '</div></form>';
    q('feedbackForm').addEventListener('submit', submitFeedback);
  } else if (isAdmin) {
    loadAdminFeedback(panel);
  } else {
    panel.innerHTML = emptyState('Feedback is visible to admin only.', '💬');
  }
}

window.setRating = function(n) {
  q('fbRating').value = n;
  document.querySelectorAll('.star-btn').forEach(function(btn) {
    var star = parseInt(btn.dataset.star);
    btn.className = 'star-btn w-9 h-9 rounded-full text-[0.85rem] border transition-colors ' + (star <= n ? 'bg-sage-light border-sage text-sage' : 'bg-paper border-warm-border');
  });
};

async function submitFeedback(e) {
  e.preventDefault();
  var request_id = q('fbRequest').value;
  var rating = q('fbRating').value;
  if (!request_id || !rating) return showMsg('Please select a request and a star rating.', true);
  try {
    await api('/feedback/submit', { method: 'POST', body: JSON.stringify({ request_id: request_id, rating: Number(rating), feedback_text: q('fbText').value }) });
    showMsg('Feedback submitted. Thank you!');
    e.target.reset();
    document.querySelectorAll('.star-btn').forEach(function(btn) { btn.className = 'star-btn w-9 h-9 rounded-full bg-paper border border-warm-border text-[0.85rem] hover:bg-sage-light hover:border-sage transition-colors'; });
    q('fbRating').value = '';
  } catch (err) { showMsg(err.message, true); }
}

async function loadAdminFeedback(panel) {
  try {
    var data = await api('/feedback');
    var items = data.feedback || [];
    if (!items.length) { panel.innerHTML = emptyState('No feedback submitted yet.', '💬'); return; }
    panel.innerHTML = '<div class="grid gap-3">' +
      items.map(function(f) {
        return '<div class="bg-white border border-warm-border rounded-2xl p-4 shadow-sm">' +
          '<div class="flex items-start justify-between gap-3">' +
          '<div><p class="font-medium text-ink text-[0.88rem]">' + safe(f.profiles && f.profiles.full_name) + ' — ' + '★'.repeat(f.rating) + '☆'.repeat(5 - f.rating) + '</p>' +
          '<p class="text-warm text-[0.78rem] mt-0.5">' + safe(f.support_requests && f.support_requests.request_code) + ' · ' + cap(f.support_requests && f.support_requests.category) + '</p>' +
          (f.feedback_text ? '<p class="text-[0.82rem] text-warm mt-2">' + safe(f.feedback_text) + '</p>' : '') +
          '</div><span class="text-[0.72rem] text-warm shrink-0">' + fmtDate(f.created_at) + '</span></div></div>';
      }).join('') + '</div>';
  } catch(_) { panel.innerHTML = emptyState('Could not load feedback.', '💬'); }
}

/* ── Permissions ─────────────────────────────────────────── */
function renderPermissions(data) {
  const panel = q('permissionsPanel');
  if (!panel) return;
  panel.innerHTML = (data.permissions || []).map(function(p) { return badge(p, 'xs'); }).join(' ') || '<span class="text-warm text-sm">No permissions configured.</span>';
}

/* ── Profile Card ────────────────────────────────────────── */
function renderProfileCard(data) {
  const panel = q('profilePanel');
  if (!panel) return;
  var p = data.profile || {};
  panel.innerHTML = '<div class="grid sm:grid-cols-2 gap-4 text-[0.85rem]">' +
    '<div><p class="text-[0.72rem] uppercase tracking-wide text-warm mb-0.5">Name</p><p class="text-ink font-medium">' + safe(p.full_name) + '</p></div>' +
    '<div><p class="text-[0.72rem] uppercase tracking-wide text-warm mb-0.5">Email</p><p class="text-ink">' + safe(p.email) + '</p></div>' +
    '<div><p class="text-[0.72rem] uppercase tracking-wide text-warm mb-0.5">Role</p><p class="text-ink">' + cap(p.role) + '</p></div>' +
    '<div><p class="text-[0.72rem] uppercase tracking-wide text-warm mb-0.5">Phone</p><p class="text-ink">' + safe(p.phone) + '</p></div>' +
    (p.college ? '<div><p class="text-[0.72rem] uppercase tracking-wide text-warm mb-0.5">College</p><p class="text-ink">' + safe(p.college) + '</p></div>' : '') +
    (p.department ? '<div><p class="text-[0.72rem] uppercase tracking-wide text-warm mb-0.5">Department</p><p class="text-ink">' + safe(p.department) + '</p></div>' : '') +
    (p.city ? '<div><p class="text-[0.72rem] uppercase tracking-wide text-warm mb-0.5">City / State</p><p class="text-ink">' + safe(p.city) + ', ' + safe(p.state) + '</p></div>' : '') +
    (p.college_id ? '<div><p class="text-[0.72rem] uppercase tracking-wide text-warm mb-0.5">College ID</p><p class="text-ink">' + safe(p.college_id) + '</p></div>' : '') +
    (p.dob ? '<div><p class="text-[0.72rem] uppercase tracking-wide text-warm mb-0.5">Date of Birth</p><p class="text-ink">' + fmtDate(p.dob) + '</p></div>' : '') +
    '<div><p class="text-[0.72rem] uppercase tracking-wide text-warm mb-0.5">Status</p>' + badge(p.status, 'xs') + '</div>' +
    '</div>';
}

/* ── Modals ──────────────────────────────────────────────── */
window.openScheduleModal = function(requestId) {
  document.getElementById('scheduleModal') && document.getElementById('scheduleModal').remove();
  var modal = document.createElement('div');
  modal.id = 'scheduleModal';
  modal.className = 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/30 backdrop-blur-sm';
  modal.innerHTML = '<div class="bg-white border border-warm-border rounded-2xl p-6 shadow-xl w-full max-w-md">' +
    '<div class="flex items-center justify-between mb-5"><h3 class="font-serif text-xl">Schedule Appointment</h3>' +
    '<button onclick="closeModal(\'scheduleModal\')" class="text-warm hover:text-ink text-2xl leading-none">×</button></div>' +
    '<div class="flex flex-col gap-4">' +
    '<div><label class="block text-[0.78rem] text-warm mb-1">Date *</label>' +
    '<input id="aptDate" type="date" min="' + new Date().toISOString().split('T')[0] + '" class="w-full bg-paper border border-warm-border rounded-xl px-4 py-3 text-sm outline-none focus:border-sage"></div>' +
    '<div><label class="block text-[0.78rem] text-warm mb-1">Time *</label>' +
    '<input id="aptTime" type="time" class="w-full bg-paper border border-warm-border rounded-xl px-4 py-3 text-sm outline-none focus:border-sage"></div>' +
    '<div><label class="block text-[0.78rem] text-warm mb-1">Meeting Link (online)</label>' +
    '<input id="aptLink" type="url" placeholder="https://meet.google.com/…" class="w-full bg-paper border border-warm-border rounded-xl px-4 py-3 text-sm outline-none focus:border-sage"></div>' +
    '<div><label class="block text-[0.78rem] text-warm mb-1">Location (offline)</label>' +
    '<input id="aptLoc" placeholder="Room 101, Counseling Center" class="w-full bg-paper border border-warm-border rounded-xl px-4 py-3 text-sm outline-none focus:border-sage"></div>' +
    '<div class="flex gap-3"><button onclick="submitSchedule(\'' + requestId + '\')" class="flex-1 px-4 py-3 rounded-full bg-sage text-white text-sm hover:bg-ink transition-colors">Schedule</button>' +
    '<button onclick="closeModal(\'scheduleModal\')" class="px-4 py-3 rounded-full border border-warm-border text-warm text-sm hover:border-ink hover:text-ink transition-colors">Cancel</button></div>' +
    '</div></div>';
  document.body.appendChild(modal);
  modal.addEventListener('click', function(e) { if (e.target === modal) closeModal('scheduleModal'); });
};

window.submitSchedule = async function(requestId) {
  var appointment_date = q('aptDate') && q('aptDate').value;
  var appointment_time = q('aptTime') && q('aptTime').value;
  if (!appointment_date || !appointment_time) return showMsg('Date and time are required.', true);
  try {
    await api('/appointments/create', { method: 'POST', body: JSON.stringify({ request_id: requestId, appointment_date: appointment_date, appointment_time: appointment_time, meeting_link: (q('aptLink').value || null), location: (q('aptLoc').value || null) }) });
    showMsg('Appointment scheduled successfully.');
    closeModal('scheduleModal');
    loadDashboard();
  } catch(err) { showMsg(err.message, true); }
};

window.openNoteModal = function(requestId) {
  document.getElementById('noteModal') && document.getElementById('noteModal').remove();
  var modal = document.createElement('div');
  modal.id = 'noteModal';
  modal.className = 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/30 backdrop-blur-sm';
  modal.innerHTML = '<div class="bg-white border border-warm-border rounded-2xl p-6 shadow-xl w-full max-w-md">' +
    '<div class="flex items-center justify-between mb-5"><h3 class="font-serif text-xl">Add Session Note</h3>' +
    '<button onclick="closeModal(\'noteModal\')" class="text-warm hover:text-ink text-2xl leading-none">×</button></div>' +
    '<div class="flex flex-col gap-4">' +
    '<div><label class="block text-[0.78rem] text-warm mb-1">Note Type</label>' +
    '<select id="noteType" class="w-full bg-paper border border-warm-border rounded-xl px-4 py-3 text-sm outline-none focus:border-sage">' +
    '<option value="peer">Peer Support</option><option value="psychologist">Psychologist</option><option value="psychiatrist">Psychiatrist</option><option value="selfcare">Self-Care</option><option value="faculty">Faculty</option><option value="general">General</option>' +
    '</select></div>' +
    '<div><label class="block text-[0.78rem] text-warm mb-1">Risk Level</label>' +
    '<select id="noteRisk" class="w-full bg-paper border border-warm-border rounded-xl px-4 py-3 text-sm outline-none focus:border-sage">' +
    '<option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option>' +
    '</select></div>' +
    '<div><label class="block text-[0.78rem] text-warm mb-1">Summary *</label>' +
    '<textarea id="noteSummary" rows="4" placeholder="Write session summary…" class="w-full bg-paper border border-warm-border rounded-xl px-4 py-3 text-sm outline-none focus:border-sage resize-none"></textarea></div>' +
    '<div class="flex items-center gap-3"><input type="checkbox" id="followUp" class="w-4 h-4 accent-sage">' +
    '<label for="followUp" class="text-[0.82rem] text-warm">Follow-up required</label>' +
    '<input type="date" id="followUpDate" class="hidden ml-auto bg-paper border border-warm-border rounded-lg px-3 py-1.5 text-sm outline-none focus:border-sage"></div>' +
    '<div class="flex gap-3"><button onclick="submitNote(\'' + requestId + '\')" class="flex-1 px-4 py-3 rounded-full bg-sage text-white text-sm hover:bg-ink transition-colors">Save Note</button>' +
    '<button onclick="closeModal(\'noteModal\')" class="px-4 py-3 rounded-full border border-warm-border text-warm text-sm">Cancel</button></div>' +
    '</div></div>';
  document.body.appendChild(modal);
  document.getElementById('followUp').addEventListener('change', function(e) {
    document.getElementById('followUpDate').classList.toggle('hidden', !e.target.checked);
  });
  modal.addEventListener('click', function(e) { if (e.target === modal) closeModal('noteModal'); });
};

window.submitNote = async function(requestId) {
  var summary = q('noteSummary') && q('noteSummary').value.trim();
  if (!summary) return showMsg('Summary is required.', true);
  try {
    await api('/sessions/add', { method: 'POST', body: JSON.stringify({
      request_id: requestId,
      note_type: q('noteType').value,
      risk_level: q('noteRisk').value,
      summary: summary,
      follow_up_required: q('followUp').checked,
      follow_up_date: q('followUpDate').value || null,
    })});
    showMsg('Session note saved.');
    closeModal('noteModal');
    loadDashboard();
  } catch(err) { showMsg(err.message, true); }
};

window.openResourceModal = function() {
  document.getElementById('resourceModal') && document.getElementById('resourceModal').remove();
  var modal = document.createElement('div');
  modal.id = 'resourceModal';
  modal.className = 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/30 backdrop-blur-sm';
  modal.innerHTML = '<div class="bg-white border border-warm-border rounded-2xl p-6 shadow-xl w-full max-w-md">' +
    '<div class="flex items-center justify-between mb-5"><h3 class="font-serif text-xl">Add Resource</h3>' +
    '<button onclick="closeModal(\'resourceModal\')" class="text-warm hover:text-ink text-2xl leading-none">×</button></div>' +
    '<div class="flex flex-col gap-4">' +
    '<div><label class="block text-[0.78rem] text-warm mb-1">Title *</label>' +
    '<input id="resTitle" placeholder="Resource name" class="w-full bg-paper border border-warm-border rounded-xl px-4 py-3 text-sm outline-none focus:border-sage"></div>' +
    '<div class="grid grid-cols-2 gap-3">' +
    '<div><label class="block text-[0.78rem] text-warm mb-1">Category</label><select id="resCategory" class="w-full bg-paper border border-warm-border rounded-xl px-4 py-3 text-sm outline-none focus:border-sage"><option value="mental_health">Mental Health</option><option value="selfcare">Self-Care</option><option value="academic">Academic</option><option value="peer_support">Peer Support</option><option value="general">General</option></select></div>' +
    '<div><label class="block text-[0.78rem] text-warm mb-1">Type</label><select id="resType" class="w-full bg-paper border border-warm-border rounded-xl px-4 py-3 text-sm outline-none focus:border-sage"><option value="article">Article</option><option value="video">Video</option><option value="pdf">PDF</option><option value="link">Link</option><option value="tool">Tool</option></select></div>' +
    '</div>' +
    '<div><label class="block text-[0.78rem] text-warm mb-1">URL / Link</label><input id="resUrl" type="url" placeholder="https://…" class="w-full bg-paper border border-warm-border rounded-xl px-4 py-3 text-sm outline-none focus:border-sage"></div>' +
    '<div><label class="block text-[0.78rem] text-warm mb-1">Description</label><textarea id="resDesc" rows="3" class="w-full bg-paper border border-warm-border rounded-xl px-4 py-3 text-sm outline-none focus:border-sage resize-none"></textarea></div>' +
    '<div class="flex gap-3"><button onclick="submitResource()" class="flex-1 px-4 py-3 rounded-full bg-sage text-white text-sm hover:bg-ink transition-colors">Add Resource</button>' +
    '<button onclick="closeModal(\'resourceModal\')" class="px-4 py-3 rounded-full border border-warm-border text-warm text-sm">Cancel</button></div>' +
    '</div></div>';
  document.body.appendChild(modal);
  modal.addEventListener('click', function(e) { if (e.target === modal) closeModal('resourceModal'); });
};

window.submitResource = async function() {
  var title = q('resTitle') && q('resTitle').value.trim();
  if (!title) return showMsg('Title is required.', true);
  try {
    await api('/resources/create', { method: 'POST', body: JSON.stringify({ title: title, category: q('resCategory').value, resource_type: q('resType').value, file_url: q('resUrl').value || null, description: q('resDesc').value || null }) });
    showMsg('Resource added successfully.');
    closeModal('resourceModal');
    loadDashboard();
  } catch(err) { showMsg(err.message, true); }
};

window.closeModal = function(id) { var el = document.getElementById(id); if (el) el.remove(); };

/* ── Action Handlers ─────────────────────────────────────── */
window.updateRequest = async function(id, status) {
  var remarks = prompt('Optional remarks for "' + cap(status) + '" action:', '') || '';
  try {
    await api('/dashboard/requests/' + id + '/status', { method: 'PUT', body: JSON.stringify({ status: status, remarks: remarks }) });
    showMsg('Request marked as ' + cap(status) + '.');
    loadDashboard();
  } catch(err) { showMsg(err.message, true); }
};

window.assignRequest = async function(id) {
  var el = q('assign-' + id);
  var assigned_to = el && el.value;
  if (!assigned_to) return showMsg('Please select a person to assign.', true);
  try {
    await api('/dashboard/requests/' + id + '/assign', { method: 'PUT', body: JSON.stringify({ assigned_to: assigned_to }) });
    showMsg('Request assigned successfully.');
    loadDashboard();
  } catch(err) { showMsg(err.message, true); }
};

window.updateUserStatus = async function(id, status) {
  if (!status) return;
  if (!confirm('Change this user\'s status to "' + cap(status) + '"?')) return;
  try {
    await api('/dashboard/users/' + id + '/status', { method: 'PUT', body: JSON.stringify({ status: status }) });
    showMsg('User status updated.');
    loadDashboard();
  } catch(err) { showMsg(err.message, true); }
};

window.updateAppointment = async function(id, status) {
  try {
    await api('/appointments/' + id + '/status', { method: 'PUT', body: JSON.stringify({ status: status }) });
    showMsg('Appointment ' + cap(status) + '.');
    loadDashboard();
  } catch(err) { showMsg(err.message, true); }
};

/* ── Support Form ────────────────────────────────────────── */
function initSupportApplicationForm() {
  var form = q('supportForm');
  if (!form) return;
  var dateEl = q('preferredDate');
  if (dateEl) dateEl.min = new Date().toISOString().split('T')[0];

  form.addEventListener('submit', async function(e) {
    e.preventDefault();
    var btn = form.querySelector('button[type="submit"]');
    var orig = btn && btn.textContent;
    if (btn) { btn.disabled = true; btn.textContent = 'Submitting…'; }
    try {
      var payload = {
        category: q('requestCategory').value,
        concern_type: q('concernType').value,
        title: q('requestTitle').value,
        description: q('requestDescription').value,
        preferred_date: q('preferredDate').value,
        preferred_time: q('preferredTime').value,
        mode: q('requestMode').value,
        urgency_level: q('urgencyLevel').value,
        requested_for: (q('requestedFor') && q('requestedFor').value) || 'self',
      };
      var res = await api('/support/create', { method: 'POST', body: JSON.stringify(payload) });
      form.reset();
      if (dateEl) dateEl.min = new Date().toISOString().split('T')[0];
      showMsg('Application submitted! Request Code: ' + (res.request_code || '—'));
      loadDashboard();
    } catch(err) {
      showMsg(err.message || 'Failed to submit application.', true);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = orig; }
    }
  });
}

initSupportApplicationForm();
loadDashboard();
