import { supabase } from '../config/supabaseClient.js';

const requestSelect = `
  *,
  student:profiles!support_requests_user_id_fkey(id,full_name,email,phone,role,college,department,college_id,faculty_id,gender,city,state,pincode,nationality),
  assignee:profiles!support_requests_assigned_to_fkey(id,full_name,email,phone,role,department)
`;

function roleLabel(role) {
  return String(role || '').toLowerCase();
}

async function count(table, queryBuilder) {
  const base = supabase.from(table).select('*', { count: 'exact', head: true });
  const q = queryBuilder ? queryBuilder(base) : base;
  const { count: total, error } = await q;
  if (error) throw error;
  return total || 0;
}

async function getRequestList({ role, userId, limit = 100 }) {
  let query = supabase.from('support_requests').select(requestSelect).order('created_at', { ascending: false }).limit(limit);

  if (role === 'student' || role === 'member') query = query.eq('user_id', userId);
  if (role === 'faculty') query = query.eq('user_id', userId);
  if (role === 'peer') query = query.or(`assigned_to.eq.${userId},category.eq.peer`).in('status', ['submitted','approved','on_hold','assigned','scheduled','completed']);
  if (role === 'selfcare') query = query.or(`assigned_to.eq.${userId},category.eq.selfcare`).in('status', ['submitted','approved','on_hold','assigned','scheduled','completed']);
  if (role === 'psychologist') query = query.or(`assigned_to.eq.${userId},category.eq.psychologist`).in('status', ['submitted','approved','on_hold','assigned','scheduled','completed']);
  if (role === 'psychiatrist') query = query.or(`assigned_to.eq.${userId},category.eq.psychiatrist`).in('status', ['submitted','approved','on_hold','assigned','scheduled','completed']);

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

async function getDashboardSummary(role, userId) {
  if (role === 'admin') {
    const [totalUsers, students, faculty, peers, totalRequests, pending, approved, assigned, onHold, rejected, completed, highUrgency, feedbackCount] = await Promise.all([
      count('profiles'),
      count('profiles', q => q.eq('role', 'student')),
      count('profiles', q => q.eq('role', 'faculty')),
      count('profiles', q => q.eq('role', 'peer')),
      count('support_requests'),
      count('support_requests', q => q.eq('status', 'submitted')),
      count('support_requests', q => q.eq('status', 'approved')),
      count('support_requests', q => q.eq('status', 'assigned')),
      count('support_requests', q => q.eq('status', 'on_hold')),
      count('support_requests', q => q.eq('status', 'rejected')),
      count('support_requests', q => q.in('status', ['completed', 'closed'])),
      count('support_requests', q => q.eq('urgency_level', 'high')),
      count('feedback'),
    ]);
    return { totalUsers, students, faculty, peers, totalRequests, pending, approved, assigned, onHold, rejected, completed, highUrgency, feedbackCount };
  }

  const ownFilter = (q) => {
    if (role === 'student' || role === 'member') return q.eq('user_id', userId);
    if (role === 'faculty') return q.eq('user_id', userId);
    return q.eq('assigned_to', userId);
  };
  const [myRequests, active, completed, highUrgency, appointments] = await Promise.all([
    count('support_requests', ownFilter),
    count('support_requests', q => ownFilter(q).in('status', ['submitted', 'approved', 'assigned', 'scheduled', 'on_hold'])),
    count('support_requests', q => ownFilter(q).in('status', ['completed', 'closed'])),
    count('support_requests', q => ownFilter(q).eq('urgency_level', 'high')),
    count('appointments', q => ['student', 'member', 'faculty'].includes(role) ? q.eq('user_id', userId) : q.eq('assigned_to', userId)),
  ]);
  return { myRequests, active, completed, highUrgency, appointments };
}

export const getRoleDashboard = async (req, res) => {
  try {
    const role = roleLabel(req.user.role);
    const userId = req.user.id;

    const [summary, requests, appointmentsRes, resourcesRes] = await Promise.all([
      getDashboardSummary(role, userId),
      getRequestList({ role, userId }),
      supabase.from('appointments').select('*').or(`user_id.eq.${userId},assigned_to.eq.${userId}`).order('appointment_date', { ascending: true }).limit(50),
      supabase.from('resources').select('*').order('created_at', { ascending: false }).limit(50),
    ]);

    if (appointmentsRes.error) throw appointmentsRes.error;
    if (resourcesRes.error) throw resourcesRes.error;

    const requestIds = (requests || []).map(r => r.id).filter(Boolean);
    let notesQuery = supabase.from('session_notes').select('*').order('created_at', { ascending: false }).limit(role === 'admin' ? 100 : 30);
    if (role !== 'admin') {
      notesQuery = requestIds.length ? notesQuery.in('request_id', requestIds) : null;
    }
    const notesRes = notesQuery ? await notesQuery : { data: [], error: null };
    if (notesRes.error) throw notesRes.error;

    let users = [];
    let roleUsers = [];
    if (role === 'admin') {
      const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(500);
      if (error) throw error;
      users = data || [];
      roleUsers = users.filter(u => ['peer', 'selfcare', 'psychologist', 'psychiatrist'].includes(u.role));
    } else if (['peer', 'selfcare', 'psychologist', 'psychiatrist'].includes(role)) {
      const { data, error } = await supabase.from('profiles').select('id,full_name,email,phone,role,college,department,college_id,faculty_id,city,state,status,created_at').in('role', ['student', 'member']).order('created_at', { ascending: false }).limit(300);
      if (error) throw error;
      users = data || [];
    }

    return res.json({
      success: true,
      role,
      profile: req.user,
      summary,
      requests,
      appointments: appointmentsRes.data || [],
      session_notes: notesRes.data || [],
      resources: resourcesRes.data || [],
      users,
      roleUsers,
      permissions: getPermissions(role),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message || 'Failed to load dashboard.' });
  }
};

function getPermissions(role) {
  const map = {
    admin: ['view_all_users', 'view_all_requests', 'approve', 'hold', 'reject', 'assign', 'close', 'manage_users', 'view_kpis'],
    peer: ['view_peer_requests', 'approve_peer', 'hold_peer', 'reject_peer', 'complete_assigned', 'add_notes'],
    selfcare: ['view_selfcare_requests', 'approve_selfcare', 'hold_selfcare', 'reject_selfcare', 'assign_plans'],
    psychologist: ['view_psychologist_requests', 'approve_psychologist', 'hold_psychologist', 'reject_psychologist', 'add_notes'],
    psychiatrist: ['view_psychiatrist_requests', 'approve_psychiatrist', 'hold_psychiatrist', 'reject_psychiatrist', 'add_notes'],
    faculty: ['create_request', 'view_own_requests', 'view_resources', 'submit_feedback', 'book_support'],
    student: ['create_request', 'view_own_requests', 'view_resources', 'submit_feedback'],
    member: ['create_request', 'view_own_requests', 'view_resources', 'submit_feedback'],
  };
  return map[role] || [];
}

export const changeRequestStatus = async (req, res) => {
  try {
    const role = roleLabel(req.user.role);
    const valid = ['submitted', 'approved', 'on_hold', 'rejected', 'assigned', 'scheduled', 'completed', 'closed', 'cancelled'];
    const status = String(req.body.status || '').trim().toLowerCase();
    const admin_remarks = String(req.body.admin_remarks || req.body.remarks || '').trim() || null;
    if (!valid.includes(status)) return res.status(400).json({ success: false, message: 'Invalid status.' });

    const { data: existing, error: findError } = await supabase.from('support_requests').select('*').eq('id', req.params.id).single();
    if (findError || !existing) return res.status(404).json({ success: false, message: 'Request not found.' });

    const ownsCategory = existing.assigned_to === req.user.id || existing.category === role;
    const allowedPrivileged = ['admin', 'peer', 'selfcare', 'psychologist', 'psychiatrist'];
    if (!allowedPrivileged.includes(role)) return res.status(403).json({ success: false, message: 'You cannot update request status.' });
    if (role !== 'admin' && !ownsCategory) return res.status(403).json({ success: false, message: 'You can update only your role/category requests.' });

    const update = { status, admin_remarks, last_action_by: req.user.id, last_action_at: new Date().toISOString() };
    if (status === 'approved' && !existing.assigned_to && ['peer', 'selfcare', 'psychologist', 'psychiatrist'].includes(role)) update.assigned_to = req.user.id;

    const { data, error } = await supabase.from('support_requests').update(update).eq('id', req.params.id).select(requestSelect).single();
    if (error) throw error;
    return res.json({ success: true, message: `Request ${status.replace('_', ' ')} successfully.`, request: data });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message || 'Status update failed.' });
  }
};

export const assignRequestToUser = async (req, res) => {
  try {
    const role = roleLabel(req.user.role);
    if (role !== 'admin') return res.status(403).json({ success: false, message: 'Only admin can assign requests.' });
    const assigned_to = req.body.assigned_to;
    if (!assigned_to) return res.status(400).json({ success: false, message: 'assigned_to is required.' });
    const { data, error } = await supabase
      .from('support_requests')
      .update({ assigned_to, status: 'assigned', last_action_by: req.user.id, last_action_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .select(requestSelect)
      .single();
    if (error) throw error;
    return res.json({ success: true, message: 'Request assigned successfully.', request: data });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message || 'Assignment failed.' });
  }
};

export const updateUserStatus = async (req, res) => {
  try {
    if (roleLabel(req.user.role) !== 'admin') return res.status(403).json({ success: false, message: 'Only admin can update user status.' });
    const status = String(req.body.status || '').trim().toLowerCase();
    if (!['active', 'inactive', 'blocked'].includes(status)) return res.status(400).json({ success: false, message: 'Invalid user status.' });
    const { data, error } = await supabase.from('profiles').update({ status }).eq('id', req.params.id).select('*').single();
    if (error) throw error;
    return res.json({ success: true, message: 'User status updated.', user: data });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message || 'User update failed.' });
  }
};
