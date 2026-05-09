requireAuth();
fillUserLabel();

const profile = getProfile();
const pageRole = document.body.dataset.role;
const privilegedRoles = ['admin', 'peer', 'selfcare', 'psychologist', 'psychiatrist', 'faculty'];

if (pageRole && pageRole !== 'any') {
  const current = String(profile.role || '').toLowerCase();
  const allowed = pageRole === 'student' ? ['student', 'member'] : [pageRole];
  if (!allowed.includes(current)) {
    const route = routeForRole(current);
    window.location.href = route;
  }
}

function routeForRole(role) {
  if (role === 'admin') return './admin.html';
  if (role === 'peer') return './peer.html';
  if (role === 'faculty') return './faculty.html';
  if (['selfcare', 'psychologist', 'psychiatrist'].includes(role)) return './specialist.html';
  return './student.html';
}

const state = { data: null, roleUsers: [] };

function q(id) { return document.getElementById(id); }
function safe(v) { return v === null || v === undefined || v === '' ? '—' : String(v); }
function cap(v) { return safe(v).replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()); }
function fmtDate(v) { return v ? new Date(v).toLocaleDateString('en-IN') : '—'; }

function badge(text) {
  const t = String(text || '').toLowerCase();
  const cls = t.includes('reject') || t.includes('block') ? 'bg-red-50 text-red-700 border-red-100'
    : t.includes('hold') || t.includes('pending') || t.includes('submitted') ? 'bg-yellow-50 text-yellow-700 border-yellow-100'
    : t.includes('complete') || t.includes('active') || t.includes('approve') ? 'bg-green-50 text-green-700 border-green-100'
    : 'bg-sage-light text-sage border-sage/20';
  return `<span class="inline-flex px-2.5 py-1 rounded-full border text-[0.72rem] ${cls}">${cap(text)}</span>`;
}

function card(label, value, note = '') {
  return `<div class="bg-white border border-warm-border rounded-2xl p-5 shadow-sm">
    <p class="text-[0.72rem] uppercase tracking-[0.12em] text-warm font-medium">${label}</p>
    <h3 class="mt-2 font-serif text-3xl text-ink">${value}</h3>
    ${note ? `<p class="mt-2 text-[0.78rem] text-warm">${note}</p>` : ''}
  </div>`;
}

function showMsg(text, isError = false) {
  const el = q('msg');
  if (!el) return;
  el.textContent = text;
  el.className = `mb-5 text-[0.85rem] px-4 py-3 rounded-xl border ${isError ? 'bg-red-50 text-red-700 border-red-100' : 'bg-sage-light text-sage border-sage/20'}`;
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 3500);
}

async function loadDashboard() {
  try {
    const data = await api('/dashboard');
    state.data = data;
    state.roleUsers = data.roleUsers || [];
    render(data);
  } catch (err) {
    showMsg(err.message || 'Failed to load dashboard.', true);
  }
}

function render(data) {
  const role = data.role;
  q('roleTitle').textContent = `${cap(role)} Dashboard`;
  q('roleSubtitle').textContent = subtitle(role);
  renderKpis(data);
  renderRequests(data);
  renderUsers(data);
  renderAppointments(data);
  renderNotes(data);
  renderPermissions(data);
}

function subtitle(role) {
  const map = {
    admin: 'Complete control center for users, applications, approvals, assignments, and KPIs.',
    peer: 'View peer-support applications, approve or hold requests, and manage assigned cases.',
    faculty: 'View student wellbeing requests and support academic coordination with limited access.',
    selfcare: 'Manage self-care requests, plans, and assigned support cases.',
    psychologist: 'Manage psychologist consultation requests and session notes.',
    psychiatrist: 'Manage psychiatrist consultation requests and escalation cases.',
    student: 'Create support requests, track status, appointments, resources, and feedback.',
    member: 'Create support requests, track status, appointments, resources, and feedback.',
  };
  return map[role] || 'Role-based Care Connect dashboard.';
}

function renderKpis(data) {
  const s = data.summary || {};
  let html = '';
  if (data.role === 'admin') {
    html = [
      card('Total Users', s.totalUsers || 0, 'All registered accounts'),
      card('Students', s.students || 0, 'Student profiles'),
      card('Faculty', s.faculty || 0, 'Faculty profiles'),
      card('Peer Supporters', s.peers || 0, 'Approved peer role accounts'),
      card('Total Requests', s.totalRequests || 0, 'All applications'),
      card('Pending', s.pending || 0, 'Waiting for action'),
      card('Approved', s.approved || 0, 'Approved requests'),
      card('On Hold', s.onHold || 0, 'Needs review'),
      card('Rejected', s.rejected || 0, 'Rejected requests'),
      card('Completed', s.completed || 0, 'Completed/closed'),
      card('High Urgency', s.highUrgency || 0, 'Priority cases'),
      card('Feedback', s.feedbackCount || 0, 'Submitted feedback'),
    ].join('');
  } else {
    html = [
      card('My Requests', s.myRequests || 0, 'Visible to your role'),
      card('Active', s.active || 0, 'Open / ongoing'),
      card('Completed', s.completed || 0, 'Completed cases'),
      card('High Urgency', s.highUrgency || 0, 'Needs priority care'),
      card('Appointments', s.appointments || 0, 'Scheduled records'),
    ].join('');
  }
  q('kpiGrid').innerHTML = html;
}

function requestActions(r, role) {
  const canAct = role === 'admin' || privilegedRoles.includes(role);
  if (!canAct) return '';
  const assignBox = role === 'admin' ? `<select id="assign-${r.id}" class="bg-paper border border-warm-border rounded-lg px-2 py-1 text-[0.75rem]">
      <option value="">Assign to...</option>
      ${(state.roleUsers || []).map(u => `<option value="${u.id}">${safe(u.full_name)} (${u.role})</option>`).join('')}
    </select>
    <button onclick="assignRequest('${r.id}')" class="px-3 py-1.5 rounded-full bg-ink text-white text-[0.72rem]">Assign</button>` : '';

  return `<div class="flex flex-wrap gap-2 mt-3">
    <button onclick="updateRequest('${r.id}','approved')" class="px-3 py-1.5 rounded-full bg-sage text-white text-[0.72rem]">Approve</button>
    <button onclick="updateRequest('${r.id}','on_hold')" class="px-3 py-1.5 rounded-full bg-yellow-100 text-yellow-800 text-[0.72rem]">Hold</button>
    <button onclick="updateRequest('${r.id}','rejected')" class="px-3 py-1.5 rounded-full bg-red-100 text-red-700 text-[0.72rem]">Reject</button>
    <button onclick="updateRequest('${r.id}','completed')" class="px-3 py-1.5 rounded-full bg-ink text-white text-[0.72rem]">Complete</button>
    ${assignBox}
  </div>`;
}

function renderRequests(data) {
  const role = data.role;
  const rows = data.requests || [];
  if (!rows.length) {
    q('requestsList').innerHTML = `<div class="bg-white border border-warm-border rounded-2xl p-6 text-warm text-sm">No requests found for this role.</div>`;
    return;
  }
  q('requestsList').innerHTML = rows.map(r => `<div class="bg-white border border-warm-border rounded-2xl p-5 shadow-sm">
    <div class="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
      <div>
        <div class="flex flex-wrap items-center gap-2 mb-2">${badge(r.status)} ${badge(r.urgency_level)} <span class="text-[0.75rem] text-warm">${safe(r.request_code)}</span></div>
        <h3 class="font-serif text-xl text-ink">${cap(r.category)} Support Request</h3>
        <p class="text-[0.85rem] text-warm mt-1">${safe(r.description)}</p>
        <div class="grid md:grid-cols-3 gap-3 mt-4 text-[0.78rem] text-warm">
          <p><b class="text-ink font-medium">Applicant:</b> ${safe(r.student?.full_name)}</p>
          <p><b class="text-ink font-medium">Email:</b> ${safe(r.student?.email)}</p>
          <p><b class="text-ink font-medium">Phone:</b> ${safe(r.student?.phone)}</p>
          <p><b class="text-ink font-medium">College:</b> ${safe(r.student?.college)}</p>
          <p><b class="text-ink font-medium">Dept:</b> ${safe(r.student?.department)}</p>
          <p><b class="text-ink font-medium">Preferred:</b> ${fmtDate(r.preferred_date)} ${safe(r.preferred_time)}</p>
          <p><b class="text-ink font-medium">Mode:</b> ${cap(r.mode)}</p>
          <p><b class="text-ink font-medium">Requested For:</b> ${cap(r.requested_for)}</p>
          <p><b class="text-ink font-medium">Assigned:</b> ${safe(r.assignee?.full_name)}</p>
          <p><b class="text-ink font-medium">Created:</b> ${fmtDate(r.created_at)}</p>
        </div>
        ${r.admin_remarks ? `<p class="mt-3 text-[0.78rem] text-warm"><b class="text-ink font-medium">Remarks:</b> ${safe(r.admin_remarks)}</p>` : ''}
      </div>
    </div>
    ${requestActions(r, role)}
  </div>`).join('');
}

function renderUsers(data) {
  const users = data.users || [];
  const panel = q('usersPanel');
  if (!panel) return;
  if (!users.length) {
    panel.innerHTML = `<div class="bg-white border border-warm-border rounded-2xl p-6 text-warm text-sm">No user records visible for this role.</div>`;
    return;
  }
  panel.innerHTML = `<div class="overflow-x-auto bg-white border border-warm-border rounded-2xl shadow-sm"><table class="min-w-full text-left text-[0.8rem]"><thead class="bg-paper text-warm uppercase tracking-[0.08em]"><tr><th class="p-3">Name</th><th class="p-3">Role</th><th class="p-3">Contact</th><th class="p-3">College</th><th class="p-3">Department</th><th class="p-3">Location</th><th class="p-3">Status</th><th class="p-3">Action</th></tr></thead><tbody>${users.map(u => `<tr class="border-t border-warm-border"><td class="p-3"><b class="font-medium text-ink">${safe(u.full_name)}</b><br><span class="text-warm">${safe(u.email)}</span></td><td class="p-3">${cap(u.role)}</td><td class="p-3">${safe(u.phone)}</td><td class="p-3">${safe(u.college)}</td><td class="p-3">${safe(u.department)}</td><td class="p-3">${safe(u.city)}, ${safe(u.state)}</td><td class="p-3">${badge(u.status)}</td><td class="p-3">${data.role === 'admin' ? `<select onchange="updateUserStatus('${u.id}', this.value)" class="bg-paper border border-warm-border rounded-lg px-2 py-1"><option value="">Change</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="blocked">Blocked</option></select>` : 'View only'}</td></tr>`).join('')}</tbody></table></div>`;
}

function renderAppointments(data) {
  const rows = data.appointments || [];
  q('appointmentsPanel').innerHTML = rows.length ? rows.map(a => `<div class="bg-white border border-warm-border rounded-2xl p-4 text-[0.82rem]"><b>${fmtDate(a.appointment_date)} ${safe(a.appointment_time)}</b><p class="text-warm mt-1">Status: ${cap(a.status)} · ${safe(a.meeting_link || a.location)}</p></div>`).join('') : `<div class="bg-white border border-warm-border rounded-2xl p-5 text-warm text-sm">No appointments yet.</div>`;
}

function renderNotes(data) {
  const rows = data.session_notes || [];
  q('notesPanel').innerHTML = rows.length ? rows.map(n => `<div class="bg-white border border-warm-border rounded-2xl p-4 text-[0.82rem]"><div class="flex gap-2 mb-1">${badge(n.note_type)} ${badge(n.risk_level)}</div><p class="text-warm">${safe(n.summary)}</p><p class="text-[0.72rem] text-warm mt-2">${fmtDate(n.created_at)}</p></div>`).join('') : `<div class="bg-white border border-warm-border rounded-2xl p-5 text-warm text-sm">No session notes visible.</div>`;
}

function renderPermissions(data) {
  q('permissionsPanel').innerHTML = (data.permissions || []).map(p => badge(p)).join(' ') || '<span class="text-warm text-sm">No permissions configured.</span>';
}

window.updateRequest = async function(id, status) {
  const remarks = prompt(`Remarks for ${status.replace('_', ' ')}?`, '') || '';
  try {
    await api(`/dashboard/requests/${id}/status`, { method: 'PUT', body: JSON.stringify({ status, remarks }) });
    showMsg('Request updated successfully.');
    loadDashboard();
  } catch (err) { showMsg(err.message, true); }
}

window.assignRequest = async function(id) {
  const el = q(`assign-${id}`);
  const assigned_to = el ? el.value : '';
  if (!assigned_to) return showMsg('Select a person to assign.', true);
  try {
    await api(`/dashboard/requests/${id}/assign`, { method: 'PUT', body: JSON.stringify({ assigned_to }) });
    showMsg('Request assigned successfully.');
    loadDashboard();
  } catch (err) { showMsg(err.message, true); }
}

window.updateUserStatus = async function(id, status) {
  if (!status) return;
  try {
    await api(`/dashboard/users/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) });
    showMsg('User status updated.');
    loadDashboard();
  } catch (err) { showMsg(err.message, true); }
}

loadDashboard();

function initSupportApplicationForm() {
  const form = q('supportForm');
  if (!form) return;
  const dateEl = q('preferredDate');
  if (dateEl && !dateEl.min) dateEl.min = new Date().toISOString().split('T')[0];

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const btn = form.querySelector('button[type="submit"]');
    const original = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = 'Submitting...'; }
    try {
      const payload = {
        category: q('requestCategory').value,
        concern_type: q('concernType').value,
        title: q('requestTitle').value,
        description: q('requestDescription').value,
        preferred_date: q('preferredDate').value,
        preferred_time: q('preferredTime').value,
        mode: q('requestMode').value,
        urgency_level: q('urgencyLevel').value,
        requested_for: q('requestedFor') ? q('requestedFor').value : 'self',
      };
      const res = await api('/support/create', { method: 'POST', body: JSON.stringify(payload) });
      form.reset();
      if (dateEl) dateEl.min = new Date().toISOString().split('T')[0];
      showMsg(`Application submitted successfully. Request Code: ${res.request_code || 'Generated'}`);
      loadDashboard();
    } catch (err) {
      showMsg(err.message || 'Failed to submit application.', true);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = original; }
    }
  });
}

initSupportApplicationForm();
