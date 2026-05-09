import jwt from 'jsonwebtoken';
import { supabase, hasSupabaseConfig } from '../config/supabaseClient.js';

const allowedRoles = ['student', 'faculty', 'member', 'peer', 'selfcare', 'psychologist', 'psychiatrist', 'admin'];
const restrictedRoles = ['admin', 'peer', 'selfcare', 'psychologist', 'psychiatrist'];

function normalizeEmail(email = '') {
  return String(email).trim().toLowerCase();
}

function clean(value) {
  const text = String(value || '').trim();
  return text || null;
}

function onlyDigits(value = '') {
  return String(value || '').replace(/\D/g, '');
}

function calculateAge(dob) {
  if (!dob) return null;
  const birthDate = new Date(`${dob}T00:00:00`);
  if (Number.isNaN(birthDate.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) age -= 1;
  return age;
}

function isValidDate(value) {
  if (!value) return false;
  const date = new Date(`${value}T00:00:00`);
  return !Number.isNaN(date.getTime()) && date <= new Date();
}


async function findAuthUserByEmail(email) {
  const target = normalizeEmail(email);
  let page = 1;
  const perPage = 100;

  while (page <= 10) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    const user = (data?.users || []).find((item) => normalizeEmail(item.email) === target);
    if (user) return user;
    if (!data?.users || data.users.length < perPage) break;
    page += 1;
  }

  return null;
}

function createToken(profile) {
  return jwt.sign(
    { id: profile.id, email: profile.email, role: profile.role },
    process.env.JWT_SECRET || 'change_this_secret',
    { expiresIn: '7d' }
  );
}

async function isRoleEmailAllowed(email, role) {
  const envKey = `ALLOWED_${role.toUpperCase()}_EMAILS`;
  const fromEnv = String(process.env[envKey] || '')
    .split(',')
    .map(normalizeEmail)
    .filter(Boolean);

  if (fromEnv.includes(email)) return true;

  const { data, error } = await supabase
    .from('role_access_emails')
    .select('id')
    .eq('email', email)
    .eq('role', role)
    .eq('is_active', true)
    .maybeSingle();

  if (error && error.code !== 'PGRST116') {
    throw error;
  }

  return Boolean(data);
}

function validateRegistration(body) {
  const role = String(body.role || '').trim().toLowerCase();
  const errors = [];
  const requiredBase = ['full_name', 'email', 'password', 'role', 'phone'];

  requiredBase.forEach((field) => {
    if (!clean(body[field])) errors.push(`${field.replace(/_/g, ' ')} is required.`);
  });

  if (!allowedRoles.includes(role)) errors.push('Invalid role selected.');
  if (String(body.password || '').length < 8) errors.push('Password must be at least 8 characters.');

  if (body.email && !/^\S+@\S+\.\S+$/.test(String(body.email))) errors.push('Enter a valid email address.');

  const dob = clean(body.dob);
  if (dob && !isValidDate(dob)) errors.push('Enter a valid date of birth.');

  const age = dob ? calculateAge(dob) : null;
  if (dob && (age === null || age < 5 || age > 100)) errors.push('Age must be valid.');

  const commonIdentityFields = ['dob', 'gender', 'city', 'state', 'pincode', 'nationality'];
  const studentFields = ['college_id', 'college', 'department', 'aadhar_no', ...commonIdentityFields];
  const facultyFields = ['faculty_id', 'college', 'department', ...commonIdentityFields];

  if (role === 'student') {
    studentFields.forEach((field) => {
      if (!clean(body[field])) errors.push(`${field.replace(/_/g, ' ')} is required for student registration.`);
    });
  }

  if (role === 'faculty') {
    facultyFields.forEach((field) => {
      if (!clean(body[field])) errors.push(`${field.replace(/_/g, ' ')} is required for faculty registration.`);
    });
  }

  if (role === 'student' && body.aadhar_no && onlyDigits(body.aadhar_no).length !== 12) {
    errors.push('Aadhaar number must be 12 digits.');
  }

  if (body.pincode && onlyDigits(body.pincode).length !== 6) {
    errors.push('Pincode must be 6 digits.');
  }

  return { errors, age };
}

export const register = async (req, res) => {
  try {
    if (!hasSupabaseConfig()) {
      return res.status(500).json({ success: false, message: 'Supabase is not configured. Check backend/.env.' });
    }

    const full_name = clean(req.body.full_name);
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || '');
    const role = String(req.body.role || '').trim().toLowerCase();
    const phone = clean(req.body.phone);
    const college = clean(req.body.college);
    const department = clean(req.body.department);
    const college_id = clean(req.body.college_id);
    const faculty_id = clean(req.body.faculty_id);
    const dob = clean(req.body.dob);
    const gender = clean(req.body.gender);
    const aadhar_no = req.body.aadhar_no ? onlyDigits(req.body.aadhar_no) : null;
    const city = clean(req.body.city);
    const state = clean(req.body.state);
    const pincode = req.body.pincode ? onlyDigits(req.body.pincode) : null;
    const nationality = clean(req.body.nationality) || 'Indian';
    const address = clean(req.body.address);

    const { errors, age } = validateRegistration(req.body);
    if (errors.length) {
      return res.status(400).json({ success: false, message: errors[0], errors });
    }

    if (restrictedRoles.includes(role)) {
      const allowed = await isRoleEmailAllowed(email, role);
      if (!allowed) {
        return res.status(403).json({
          success: false,
          message: `${role} registration is restricted. Please use an approved official email or contact the admin.`,
        });
      }
    }

    const { data: existingProfile } = await supabase
      .from('profiles')
      .select('id,email')
      .eq('email', email)
      .maybeSingle();

    if (existingProfile) {
      return res.status(409).json({ success: false, message: 'This email is already registered. Please login.' });
    }

    let authUser = null;
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name, role },
    });

    if (authError) {
      const existingAuthUser = await findAuthUserByEmail(email);
      if (!existingAuthUser) {
        return res.status(400).json({ success: false, message: authError.message });
      }

      authUser = existingAuthUser;
      await supabase.auth.admin.updateUserById(authUser.id, {
        password,
        email_confirm: true,
        user_metadata: { full_name, role },
      });
    } else {
      authUser = authData.user;
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .insert([{
        auth_user_id: authUser.id,
        full_name,
        email,
        phone,
        role,
        college,
        department,
        college_id,
        faculty_id,
        dob,
        age,
        gender,
        aadhar_no,
        city,
        state,
        pincode,
        nationality,
        address,
        status: 'active',
      }])
      .select('*')
      .single();

    if (profileError) {
      if (!authError && authUser?.id) await supabase.auth.admin.deleteUser(authUser.id).catch(() => null);
      return res.status(500).json({ success: false, message: profileError.message });
    }

    return res.status(201).json({ success: true, message: 'Account created successfully.', profile });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message || 'Registration failed.' });
  }
};

export const login = async (req, res) => {
  try {
    if (!hasSupabaseConfig()) {
      return res.status(500).json({ success: false, message: 'Supabase is not configured. Check backend/.env.' });
    }

    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({ email, password });
    if (authError || !authData.user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    let { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('auth_user_id', authData.user.id)
      .maybeSingle();

    if (profileError) {
      return res.status(500).json({ success: false, message: profileError.message });
    }

    // Backward compatibility: older registrations may have a profile row
    // with the same email but missing/wrong auth_user_id. Repair it on login.
    if (!profile) {
      const { data: emailProfile, error: emailProfileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('email', email)
        .maybeSingle();

      if (emailProfileError) {
        return res.status(500).json({ success: false, message: emailProfileError.message });
      }

      if (emailProfile) {
        const { data: repairedProfile, error: repairError } = await supabase
          .from('profiles')
          .update({ auth_user_id: authData.user.id })
          .eq('id', emailProfile.id)
          .select('*')
          .single();

        if (repairError) {
          return res.status(500).json({ success: false, message: repairError.message });
        }

        profile = repairedProfile;
      }
    }

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Profile not found. Please register again or ask admin to create your profile row.'
      });
    }

    if (profile.status !== 'active') {
      return res.status(403).json({ success: false, message: 'Your account is not active. Please contact admin.' });
    }

    if (restrictedRoles.includes(profile.role)) {
      const allowed = await isRoleEmailAllowed(profile.email, profile.role);
      if (!allowed) {
        return res.status(403).json({ success: false, message: 'This privileged account email is no longer authorized.' });
      }
    }

    const token = createToken(profile);
    return res.json({ success: true, message: 'Login successful.', token, role: profile.role, profile });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message || 'Login failed.' });
  }
};
