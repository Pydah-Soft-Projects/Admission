/**
 * Deterministic, realistic Indian dummy dataset for the Admissions CRM Demo Environment.
 * Every record uses deterministic UUIDs derived from a stable key so re-runs are idempotent.
 */
import crypto from 'crypto';

/**
 * Generate a deterministic UUID v4-formatted string from a stable seed key.
 * @param {string} key
 * @returns {string}
 */
export const demoUuid = (key) => {
  const hash = crypto.createHash('sha256').update(`pydah-demo:${key}`).digest('hex');
  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    '4' + hash.slice(13, 16),
    ((parseInt(hash.slice(16, 18), 16) & 0x3f) | 0x80).toString(16).padStart(2, '0') + hash.slice(18, 20),
    hash.slice(20, 32),
  ].join('-');
};

/**
 * Return a Date shifted by `daysOffset` days and `hoursOffset` hours from now, formatted for MySQL DATETIME.
 */
export const sqlDateTime = (daysOffset = 0, hoursOffset = 0) => {
  const d = new Date(Date.now() + daysOffset * 86400000 + hoursOffset * 3600000);
  return d.toISOString().slice(0, 19).replace('T', ' ');
};

export const sqlDate = (daysOffset = 0) => {
  const d = new Date(Date.now() + daysOffset * 86400000);
  return d.toISOString().slice(0, 10);
};

// ============================================================================
// 1. ROLES & USERS
// ============================================================================
export const DEMO_ROLES = [
  {
    id: demoUuid('role:super_admin'),
    name: 'Super Admin',
    permissions: {
      leads: { access: true, level: 'write' },
      joining: { access: true, level: 'write' },
      payments: { access: true, level: 'write' },
      users: { access: true, level: 'write' },
      reports: { access: true, level: 'write' },
      communications: { access: true, level: 'write' },
      visitors: { access: true, level: 'write' },
      formBuilder: { access: true, level: 'write' },
      masterData: { access: true, level: 'write' },
      utmBuilder: { access: true, level: 'write' },
    },
  },
  {
    id: demoUuid('role:sub_super_admin'),
    name: 'Sub Super Admin',
    permissions: {
      leads: { access: true, level: 'write' },
      joining: { access: true, level: 'write' },
      payments: { access: true, level: 'write' },
      users: { access: true, level: 'read' },
      reports: { access: true, level: 'read' },
      communications: { access: true, level: 'write' },
      visitors: { access: true, level: 'write' },
      formBuilder: { access: true, level: 'read' },
      masterData: { access: true, level: 'write' },
      utmBuilder: { access: true, level: 'write' },
    },
  },
  {
    id: demoUuid('role:student_counselor'),
    name: 'Student Counselor',
    permissions: {
      leads: { access: true, level: 'write' },
      joining: { access: true, level: 'write' },
      communications: { access: true, level: 'write' },
      visitors: { access: true, level: 'read' },
      reports: { access: true, level: 'read' },
    },
  },
  {
    id: demoUuid('role:pro'),
    name: 'PRO',
    permissions: {
      leads: { access: true, level: 'write' },
      visitors: { access: true, level: 'write' },
      communications: { access: true, level: 'write' },
      reports: { access: true, level: 'read' },
    },
  },
  {
    id: demoUuid('role:data_entry'),
    name: 'Data Entry User',
    permissions: {
      leads: { access: true, level: 'write' },
      joining: { access: true, level: 'write' },
      masterData: { access: true, level: 'read' },
    },
  },
];

export const DEMO_USERS = [
  {
    id: demoUuid('user:superadmin'),
    name: 'Rajeshwari Devi',
    email: 'admin@demo-admissions.in',
    mobileNumber: '9848000001',
    plainPassword: 'Admin@123',
    roleName: 'Super Admin',
    isManager: false,
    managedBy: null,
    designation: 'Director of Admissions',
    permissions: {},
  },
  {
    id: demoUuid('user:subadmin'),
    name: 'Venkateswara Rao',
    email: 'subadmin@demo-admissions.in',
    mobileNumber: '9848000002',
    plainPassword: 'Demo@123',
    roleName: 'Sub Super Admin',
    isManager: false,
    managedBy: null,
    designation: 'Admissions Coordinator',
    permissions: {},
  },
  {
    id: demoUuid('user:mgr_counselor'),
    name: 'Padmavathi K',
    email: 'manager.counselor@demo-admissions.in',
    mobileNumber: '9848000003',
    plainPassword: 'Demo@123',
    roleName: 'Student Counselor',
    isManager: true,
    managedBy: null,
    designation: 'Senior Counseling Manager',
    permissions: {
      leads: { access: true, level: 'write' },
      joining: { access: true, level: 'write' },
      communications: { access: true, level: 'write' },
      reports: { access: true, level: 'read' },
    },
  },
  {
    id: demoUuid('user:counselor_1'),
    name: 'Ananya Reddy',
    email: 'ananya.reddy@demo-admissions.in',
    mobileNumber: '9848000004',
    plainPassword: 'Demo@123',
    roleName: 'Student Counselor',
    isManager: false,
    managedBy: demoUuid('user:mgr_counselor'),
    designation: 'Admissions Counselor',
    permissions: {
      leads: { access: true, level: 'write' },
      joining: { access: true, level: 'write' },
      communications: { access: true, level: 'write' },
    },
  },
  {
    id: demoUuid('user:counselor_2'),
    name: 'Karthik Sharma',
    email: 'karthik.sharma@demo-admissions.in',
    mobileNumber: '9848000005',
    plainPassword: 'Demo@123',
    roleName: 'Student Counselor',
    isManager: false,
    managedBy: demoUuid('user:mgr_counselor'),
    designation: 'Admissions Counselor',
    permissions: {
      leads: { access: true, level: 'write' },
      joining: { access: true, level: 'write' },
      communications: { access: true, level: 'write' },
    },
  },
  {
    id: demoUuid('user:mgr_pro'),
    name: 'Srinivasulu Naidu',
    email: 'manager.pro@demo-admissions.in',
    mobileNumber: '9848000006',
    plainPassword: 'Demo@123',
    roleName: 'PRO',
    isManager: true,
    managedBy: null,
    designation: 'Chief Field PRO',
    permissions: {
      leads: { access: true, level: 'write' },
      visitors: { access: true, level: 'write' },
      communications: { access: true, level: 'write' },
      reports: { access: true, level: 'read' },
    },
  },
  {
    id: demoUuid('user:pro_1'),
    name: 'Suresh Babu',
    email: 'suresh.babu@demo-admissions.in',
    mobileNumber: '9848000007',
    plainPassword: 'Demo@123',
    roleName: 'PRO',
    isManager: false,
    managedBy: demoUuid('user:mgr_pro'),
    designation: 'Field Public Relations Officer',
    permissions: {
      leads: { access: true, level: 'write' },
      visitors: { access: true, level: 'write' },
      communications: { access: true, level: 'write' },
    },
  },
  {
    id: demoUuid('user:data_entry'),
    name: 'Lakshmi Narayana',
    email: 'dataentry@demo-admissions.in',
    mobileNumber: '9848000008',
    plainPassword: 'Demo@123',
    roleName: 'Data Entry User',
    isManager: false,
    managedBy: null,
    designation: 'Admission Desk Executive',
    permissions: {
      leads: { access: true, level: 'write' },
      joining: { access: true, level: 'write' },
    },
  },
];

// ============================================================================
// 2. MASTER DATA: SCHOOLS, COLLEGES, COURSES, BRANCHES
// ============================================================================
export const DEMO_SCHOOLS = [
  'ZPHS Kakinada Rural',
  'Bhashyam High School, Rajahmundry',
  'Sri Chaitanya Techno School, Vijayawada',
  'Narayana E-Techno School, Visakhapatnam',
  'Aditya Talent School, Amalapuram',
  'Ravindra Bharathi School, Guntur',
  'Pragati Little Public School, Samalkot',
  'Kakatiya High School, Warangal',
  'Gowtham Model School, Hyderabad',
  'Sainik Vidya Niketan, Eluru',
];

export const DEMO_FEEDER_COLLEGES = [
  'Sri Chaitanya Junior College, Kakinada',
  'Narayana Junior College, Rajahmundry',
  'Aditya Junior College, Amalapuram',
  'Tirumala Junior College, Visakhapatnam',
  'Vikas Junior College, Vijayawada',
  'NRI Junior College, Guntur',
  'Pragati Junior College, Peddapuram',
  'Sri Gayatri Junior College, Hyderabad',
  'Government Polytechnic, Kakinada',
  'Andhra Polytechnic, Visakhapatnam',
];

export const DEMO_COURSES = [
  {
    id: demoUuid('course:btech'),
    managedCourseId: '1',
    name: 'B.Tech',
    code: 'BTECH',
    description: 'Bachelor of Technology (4 Years)',
    feeDefault: 75000,
    branches: [
      { id: demoUuid('branch:btech_cse'), managedBranchId: '101', name: 'Computer Science & Engineering', code: 'CSE', cqIntake: 180, mqIntake: 60, fee: 85000 },
      { id: demoUuid('branch:btech_aiml'), managedBranchId: '102', name: 'CSE (Artificial Intelligence & ML)', code: 'CSM', cqIntake: 120, mqIntake: 40, fee: 90000 },
      { id: demoUuid('branch:btech_ece'), managedBranchId: '103', name: 'Electronics & Communication Engineering', code: 'ECE', cqIntake: 120, mqIntake: 40, fee: 75000 },
      { id: demoUuid('branch:btech_eee'), managedBranchId: '104', name: 'Electrical & Electronics Engineering', code: 'EEE', cqIntake: 60, mqIntake: 20, fee: 70000 },
      { id: demoUuid('branch:btech_mech'), managedBranchId: '105', name: 'Mechanical Engineering', code: 'MECH', cqIntake: 60, mqIntake: 20, fee: 68000 },
    ],
  },
  {
    id: demoUuid('course:diploma'),
    managedCourseId: '2',
    name: 'Diploma',
    code: 'DIPLOMA',
    description: 'Polytechnic Diploma (3 Years)',
    feeDefault: 35000,
    branches: [
      { id: demoUuid('branch:dip_cme'), managedBranchId: '201', name: 'Computer Engineering', code: 'DCME', cqIntake: 60, mqIntake: 20, fee: 38000 },
      { id: demoUuid('branch:dip_ece'), managedBranchId: '202', name: 'Electronics & Communication', code: 'DECE', cqIntake: 60, mqIntake: 20, fee: 35000 },
    ],
  },
  {
    id: demoUuid('course:mba'),
    managedCourseId: '3',
    name: 'MBA',
    code: 'MBA',
    description: 'Master of Business Administration (2 Years)',
    feeDefault: 55000,
    branches: [
      { id: demoUuid('branch:mba_fin'), managedBranchId: '301', name: 'Finance & HR', code: 'MBA-FHR', cqIntake: 60, mqIntake: 20, fee: 55000 },
    ],
  },
  {
    id: demoUuid('course:bpharm'),
    managedCourseId: '4',
    name: 'B.Pharmacy',
    code: 'BPHARM',
    description: 'Bachelor of Pharmacy (4 Years)',
    feeDefault: 65000,
    branches: [
      { id: demoUuid('branch:bpharm_gen'), managedBranchId: '401', name: 'Pharmacy', code: 'BPH', cqIntake: 100, mqIntake: 30, fee: 65000 },
    ],
  },
];

// ============================================================================
// 3. LOCATIONS & INDIAN STUDENT NAMES POOL
// ============================================================================
const LOCATION_POOL = [
  { state: 'Andhra Pradesh', district: 'Kakinada', mandal: 'Kakinada Urban', village: 'Sarpavaram', pin: '533005' },
  { state: 'Andhra Pradesh', district: 'Kakinada', mandal: 'Samalkot', village: 'Peddapuram Road', pin: '533440' },
  { state: 'Andhra Pradesh', district: 'East Godavari', mandal: 'Rajahmundry Urban', village: 'Danavaipeta', pin: '533103' },
  { state: 'Andhra Pradesh', district: 'Konaseema', mandal: 'Amalapuram', village: 'Peruru', pin: '533201' },
  { state: 'Andhra Pradesh', district: 'Visakhapatnam', mandal: 'Gajuwaka', village: 'Kurmannapalem', pin: '530046' },
  { state: 'Andhra Pradesh', district: 'NTR', mandal: 'Vijayawada Central', village: 'Benz Circle', pin: '520010' },
  { state: 'Andhra Pradesh', district: 'Guntur', mandal: 'Guntur East', village: 'Brodipet', pin: '522002' },
  { state: 'Andhra Pradesh', district: 'Eluru', mandal: 'Eluru', village: 'Powerpet', pin: '534002' },
  { state: 'Telangana', district: 'Hyderabad', mandal: 'Ameerpet', village: 'SR Nagar', pin: '500038' },
  { state: 'Telangana', district: 'Rangareddy', mandal: 'Uppal', village: 'Habsiguda', pin: '500007' },
  { state: 'Telangana', district: 'Warangal', mandal: 'Hanamkonda', village: 'Subedari', pin: '506001' },
];

const FIRST_NAMES_MALE = [
  'Sai Kiran', 'Venkata Naga', 'Harsha Vardhan', 'Pranav Teja', 'Rohit Kumar',
  'Siddharth', 'Chaitanya', 'Manikanta', 'Tarun Reddy', 'Abhinav',
  'Nikhil Babu', 'Vamsi Krishna', 'Surya Prakash', 'Deepak Raj', 'Yeswanth',
  'Akhilendra', 'Pavan Kalyan', 'Gowtham', 'Lokesh', 'Mahesh Babu',
];

const FIRST_NAMES_FEMALE = [
  'Lakshmi Prasanna', 'Divya Sri', 'Keerthi Reddy', 'Bhavana', 'Pooja Rani',
  'Swathi', 'Mounika', 'Harika', 'Sravani', 'Navya Sree',
  'Tejaswini', 'Sindhu', 'Anjali Devi', 'Meghana', 'Vaishnavi',
  'Aishwarya', 'Pavithra', 'Ramya', 'Niharika', 'Chandini',
];

const SURNAMES = [
  'Koppula', 'Nallamilli', 'Chintalapudi', 'Bhimavarapu', 'Maddipati',
  'Vemuri', 'Gadde', 'Penumatsa', 'Kovvuri', 'Tadepalli',
  'Yarlagadda', 'Polavarapu', 'Kandula', 'Mandapati', 'Nadella',
  'Rao', 'Reddy', 'Sharma', 'Naidu', 'Choudhary',
];

const FATHER_FIRST = [
  'Subba Rao', 'Srinivas', 'Ramesh Babu', 'Satyanarayana', 'Prabhakar',
  'Venkatesh', 'Nageswara Rao', 'Mohan Krishna', 'Ramakrishna', 'Surya Narayana',
  'Bhaskar', 'Appa Rao', 'Sudhakar', 'Veerraju', 'Koteswara Rao',
];

const MOTHER_FIRST = [
  'Lakshmi', 'Padma', 'Satyavati', 'Annapurna', 'Vijaya',
  'Sujatha', 'Kalyani', 'Rajeswari', 'Madhavi', 'Durga Bhavani',
];

const SOURCES = ['Walk-in', 'Instagram Ads', 'Google Search', 'Campus Referral', 'College Outreach', 'WhatsApp Enquiry', 'Excel Upload'];
const QUOTAS = ['Convener', 'Management', 'Spot', 'NRI'];
const RESERVATIONS = ['oc', 'bc-b', 'bc-d', 'sc', 'st', 'ews', 'bc-a'];

// ============================================================================
// 4. GENERATE 72 LEADS + JOININGS + ADMISSIONS
// ============================================================================
export const buildDemoLeadsAndAdmissions = () => {
  const leads = [];
  const joinings = [];
  const admissions = [];
  const feeRequests = [];
  const paymentTransactions = [];

  const counselors = [demoUuid('user:counselor_1'), demoUuid('user:counselor_2'), demoUuid('user:mgr_counselor')];
  const pros = [demoUuid('user:pro_1'), demoUuid('user:mgr_pro')];
  const adminId = demoUuid('user:superadmin');
  const dataEntryId = demoUuid('user:data_entry');

  // Flatten branches for easy round-robin assignment
  const allBranches = DEMO_COURSES.flatMap((c) =>
    c.branches.map((b) => ({ course: c, branch: b }))
  );

  const totalLeads = 72;
  for (let i = 1; i <= totalLeads; i++) {
    const idx = i - 1;
    const isFemale = idx % 2 === 1;
    const firstName = isFemale
      ? FIRST_NAMES_FEMALE[idx % FIRST_NAMES_FEMALE.length]
      : FIRST_NAMES_MALE[idx % FIRST_NAMES_MALE.length];
    const surname = SURNAMES[(idx * 3) % SURNAMES.length];
    const studentName = `${surname} ${firstName}`;
    const fatherName = `${surname} ${FATHER_FIRST[idx % FATHER_FIRST.length]}`;
    const motherName = `${surname} ${MOTHER_FIRST[idx % MOTHER_FIRST.length]}`;

    const loc = LOCATION_POOL[idx % LOCATION_POOL.length];
    const phone = `98${String(49000000 + i * 137).slice(0, 8)}`;
    const fatherPhone = `94${String(40000000 + i * 193).slice(0, 8)}`;
    const motherPhone = `99${String(89000000 + i * 151).slice(0, 8)}`;

    const courseBranch = allBranches[idx % allBranches.length];
    const courseName = courseBranch.course.name;
    const studentGroup = courseName === 'Diploma' ? '10th' : courseName === 'MBA' ? 'UG' : 'Inter';
    const quota = QUOTAS[idx % QUOTAS.length];
    const source = SOURCES[idx % SOURCES.length];

    // Status distribution across 72 leads:
    // 1-14: Joined -> Approved Joining + Admission
    // 15-18: Joined/Interested -> Pending Approval Joining
    // 19-22: Interested -> Draft Joining
    // 23-32: New (unassigned or newly created)
    // 33-42: Assigned
    // 43-52: Interested
    // 53-58: Follow-up
    // 59-63: Call Back
    // 64-67: Visited
    // 68-72: Not Interested
    let leadStatus = 'New';
    let callStatus = null;
    let visitStatus = null;
    let assignedTo = counselors[idx % counselors.length];
    let assignedToPro = idx % 3 === 0 ? pros[idx % pros.length] : null;
    let joiningStatus = null;
    let admissionStatus = null;

    if (i <= 14) {
      leadStatus = 'Joined';
      callStatus = 'Confirmed';
      visitStatus = assignedToPro ? 'Visited & Joined' : null;
      joiningStatus = 'approved';
      admissionStatus = i <= 11 ? 'active' : i <= 13 ? 'withdrawn' : 'Admission Cancelled';
    } else if (i <= 18) {
      leadStatus = 'Interested';
      callStatus = 'Joining In Progress';
      visitStatus = assignedToPro ? 'Visited' : null;
      joiningStatus = 'pending_approval';
    } else if (i <= 22) {
      leadStatus = 'Interested';
      callStatus = 'Interested';
      joiningStatus = 'draft';
    } else if (i <= 32) {
      leadStatus = 'New';
      assignedTo = null;
      assignedToPro = null;
    } else if (i <= 42) {
      leadStatus = 'Assigned';
      callStatus = 'Assigned';
    } else if (i <= 52) {
      leadStatus = 'Interested';
      callStatus = 'Interested';
      visitStatus = assignedToPro ? 'Interested' : null;
    } else if (i <= 58) {
      leadStatus = 'Follow-up';
      callStatus = 'Follow-up';
    } else if (i <= 63) {
      leadStatus = 'Call Back';
      callStatus = 'Call Back';
    } else if (i <= 67) {
      leadStatus = 'Visited';
      callStatus = 'Visited';
      visitStatus = 'Visited';
      assignedToPro = pros[idx % pros.length];
    } else {
      leadStatus = 'Not Interested';
      callStatus = 'Not Interested';
    }

    const leadId = demoUuid(`lead:${i}`);
    const enquiryNumber = `ENQ2026${String(i).padStart(4, '0')}`;
    const admissionNumber = admissionStatus ? `ADM2026${String(i).padStart(4, '0')}` : null;
    const daysAgo = Math.max(1, 45 - Math.floor(i * 0.6));
    const createdAt = sqlDateTime(-daysAgo, -(i % 8));

    const utmSource = source === 'Instagram Ads' ? 'instagram' : source === 'Google Search' ? 'google' : source === 'WhatsApp Enquiry' ? 'whatsapp' : null;
    const utmMedium = utmSource === 'instagram' ? 'paid_social' : utmSource === 'google' ? 'cpc' : utmSource === 'whatsapp' ? 'broadcast' : null;
    const utmCampaign = utmSource ? 'admissions_2026_phase1' : null;

    const leadObj = {
      id: leadId,
      enquiry_number: enquiryNumber,
      name: studentName,
      phone,
      alternate_mobile: i % 4 === 0 ? motherPhone : '',
      email: `${firstName.toLowerCase().replace(/\s+/g, '.')}${i}@example.in`,
      father_name: fatherName,
      mother_name: motherName,
      father_phone: fatherPhone,
      hall_ticket_number: `26AP${String(100000 + i * 73)}`,
      village: loc.village,
      address: `D.No ${10 + i}-4-${i % 20}, ${loc.village}`,
      course_interested: `${courseName} - ${courseBranch.branch.code}`,
      district: loc.district,
      mandal: loc.mandal,
      state: loc.state,
      is_nri: quota === 'NRI',
      gender: isFemale ? 'Female' : 'Male',
      rank: 2500 + i * 420,
      inter_college: DEMO_FEEDER_COLLEGES[idx % DEMO_FEEDER_COLLEGES.length],
      quota,
      application_status: i <= 14 ? 'Admitted' : i <= 22 ? 'Application Submitted' : 'Enquiry',
      lead_status: leadStatus,
      call_status: callStatus,
      visit_status: visitStatus,
      academic_year: 2026,
      student_group: studentGroup,
      admission_number: admissionNumber,
      assigned_to: assignedTo,
      assigned_at: assignedTo ? sqlDateTime(-daysAgo + 1) : null,
      assigned_by: assignedTo ? adminId : null,
      assigned_to_pro: assignedToPro,
      pro_assigned_at: assignedToPro ? sqlDateTime(-daysAgo + 1) : null,
      pro_assigned_by: assignedToPro ? demoUuid('user:mgr_pro') : null,
      cycle_number: 1,
      counsellor_target_date: assignedTo ? sqlDate(3) : null,
      pro_target_date: assignedToPro ? sqlDate(4) : null,
      source,
      utm_source: utmSource,
      utm_medium: utmMedium,
      utm_campaign: utmCampaign,
      last_follow_up: assignedTo ? sqlDateTime(-Math.min(daysAgo, 3)) : null,
      next_scheduled_call: ['Interested', 'Follow-up', 'Call Back'].includes(leadStatus) ? sqlDateTime(1, i % 6) : null,
      notes: `Demo student interested in ${courseName} (${courseBranch.branch.name}).`,
      uploaded_by: adminId,
      upload_batch_id: source === 'Excel Upload' ? 'DEMO-BATCH-2026-01' : null,
      created_at: createdAt,
    };
    leads.push(leadObj);

    // Build Joining & Admission if applicable
    if (joiningStatus) {
      const joiningId = demoUuid(`joining:${i}`);
      const totalFee = courseBranch.branch.fee;
      let totalPaid = 0;
      let paymentStatus = 'not_started';

      if (joiningStatus === 'approved') {
        if (i % 3 === 0) {
          totalPaid = totalFee;
          paymentStatus = 'paid';
        } else {
          totalPaid = Math.round(totalFee * 0.5);
          paymentStatus = 'partial';
        }
      } else if (joiningStatus === 'pending_approval') {
        totalPaid = 10000;
        paymentStatus = 'partial';
      }

      const balance = Math.max(0, totalFee - totalPaid);
      const reservation = RESERVATIONS[idx % RESERVATIONS.length];
      const docReceived = joiningStatus === 'approved';

      const joiningObj = {
        id: joiningId,
        lead_id: leadId,
        lead_data: {
          enquiryNumber,
          name: studentName,
          phone,
          district: loc.district,
          mandal: loc.mandal,
        },
        status: joiningStatus,
        course_id: courseBranch.course.id,
        branch_id: courseBranch.branch.id,
        managed_course_id: courseBranch.course.managedCourseId,
        managed_branch_id: courseBranch.branch.managedBranchId,
        course: courseName,
        branch: courseBranch.branch.name,
        quota,
        payment_total_fee: totalFee,
        payment_total_paid: totalPaid,
        payment_balance: balance,
        payment_status: paymentStatus,
        payment_last_payment_at: totalPaid > 0 ? sqlDateTime(-2) : null,
        student_name: studentName,
        student_phone: phone,
        student_gender: isFemale ? 'female' : 'male',
        student_date_of_birth: `2008-0${(i % 9) + 1}-${String((i % 25) + 1).padStart(2, '0')}`,
        father_name: fatherName,
        father_phone: fatherPhone,
        father_occupation: i % 2 === 0 ? 'Agriculture' : 'Private Employee',
        mother_name: motherName,
        mother_phone: motherPhone,
        mother_occupation: 'Homemaker',
        preferred_mobile_number: fatherPhone,
        reservation_general: reservation,
        reservation_is_ews: reservation === 'ews',
        address_door_street: `D.No ${10 + i}-4`,
        address_landmark: 'Near Main Temple',
        address_village_city: loc.village,
        address_mandal: loc.mandal,
        address_district: loc.district,
        address_pin_code: loc.pin,
        address_state: loc.state,
        qualification_ssc: true,
        qualification_inter_diploma: studentGroup !== '10th',
        qualification_ug: studentGroup === 'UG',
        qualification_merit: i % 3 === 0 ? 1 : 0,
        document_ssc: docReceived || i % 2 === 0 ? 'received' : 'pending',
        document_inter: docReceived ? 'received' : 'pending',
        document_transfer_certificate: docReceived && i % 4 !== 0 ? 'received' : 'pending',
        document_aadhaar_card: 'received',
        document_photos: 'received',
        submitted_at: joiningStatus !== 'draft' ? sqlDateTime(-5) : null,
        submitted_by: joiningStatus !== 'draft' ? (assignedTo || dataEntryId) : null,
        approved_at: joiningStatus === 'approved' ? sqlDateTime(-3) : null,
        approved_by: joiningStatus === 'approved' ? adminId : null,
        created_by: assignedTo || dataEntryId,
        created_at: sqlDateTime(-7),
      };
      joinings.push(joiningObj);

      // Payment transactions for this joining
      if (totalPaid > 0) {
        const modes = ['upi_qr', 'cash', 'online'];
        const mode = modes[i % modes.length];
        const txnId = demoUuid(`txn:${i}:1`);
        paymentTransactions.push({
          id: txnId,
          admission_id: admissionStatus ? demoUuid(`admission:${i}`) : null,
          joining_id: joiningId,
          lead_id: leadId,
          course_id: courseBranch.course.id,
          branch_id: courseBranch.branch.id,
          amount: totalPaid,
          mode,
          status: 'success',
          collected_by: dataEntryId,
          reference_id: `DEMO-TXN-${2026000 + i}`,
          notes: `Tuition fee installment (${mode.toUpperCase()})`,
          processed_at: sqlDateTime(-2),
          verified_at: sqlDateTime(-2),
        });
      }

      // Add a failed/pending payment sample on a couple of joinings
      if (i === 2 || i === 16) {
        paymentTransactions.push({
          id: demoUuid(`txn:${i}:extra`),
          admission_id: admissionStatus ? demoUuid(`admission:${i}`) : null,
          joining_id: joiningId,
          lead_id: leadId,
          course_id: courseBranch.course.id,
          branch_id: courseBranch.branch.id,
          amount: 5000,
          mode: 'online',
          status: i === 2 ? 'pending' : 'failed',
          collected_by: dataEntryId,
          reference_id: `DEMO-PG-${2026900 + i}`,
          notes: i === 2 ? 'Awaiting gateway settlement' : 'UPI timeout during checkout',
          processed_at: sqlDateTime(-1),
          verified_at: null,
        });
      }

      // Admission record
      if (admissionStatus) {
        admissions.push({
          id: demoUuid(`admission:${i}`),
          lead_id: leadId,
          enquiry_number: enquiryNumber,
          lead_data: joiningObj.lead_data,
          joining_id: joiningId,
          admission_number: admissionNumber,
          status: admissionStatus,
          admission_date: sqlDateTime(-3),
          course_id: courseBranch.course.id,
          branch_id: courseBranch.branch.id,
          managed_course_id: courseBranch.course.managedCourseId,
          managed_branch_id: courseBranch.branch.managedBranchId,
          course: courseName,
          branch: courseBranch.branch.name,
          quota,
          payment_total_fee: totalFee,
          payment_total_paid: totalPaid,
          payment_balance: balance,
          payment_status: paymentStatus,
          payment_last_payment_at: joiningObj.payment_last_payment_at,
          student_name: studentName,
          student_phone: phone,
          student_gender: joiningObj.student_gender,
          student_date_of_birth: joiningObj.student_date_of_birth,
          father_name: fatherName,
          father_phone: fatherPhone,
          father_occupation: joiningObj.father_occupation,
          mother_name: motherName,
          mother_phone: motherPhone,
          mother_occupation: joiningObj.mother_occupation,
          preferred_mobile_number: fatherPhone,
          reservation_general: reservation,
          reservation_is_ews: reservation === 'ews',
          address_door_street: joiningObj.address_door_street,
          address_landmark: joiningObj.address_landmark,
          address_village_city: loc.village,
          address_mandal: loc.mandal,
          address_district: loc.district,
          address_pin_code: loc.pin,
          address_state: loc.state,
          qualification_ssc: true,
          qualification_inter_diploma: joiningObj.qualification_inter_diploma,
          qualification_ug: joiningObj.qualification_ug,
          qualification_merit: joiningObj.qualification_merit,
          document_ssc: joiningObj.document_ssc,
          document_inter: joiningObj.document_inter,
          document_transfer_certificate: joiningObj.document_transfer_certificate,
          document_aadhaar_card: 'received',
          document_photos: 'received',
          remarks: admissionStatus === 'Admission Cancelled' ? 'Student opted for another university' : admissionStatus === 'withdrawn' ? 'Transfer requested by parent' : 'Verified and admitted',
          created_by: adminId,
        });
      }

      // Fee Requests for 6 joinings (pending, approved, rejected)
      if (i >= 13 && i <= 18) {
        const reqStatus = i <= 14 ? 'approved' : i <= 16 ? 'pending_approval' : 'rejected';
        feeRequests.push({
          id: demoUuid(`fee_req:${i}`),
          joining_id: joiningId,
          lead_id: leadId,
          admission_number: admissionNumber || '',
          student_name: studentName,
          course: courseName,
          branch: courseBranch.branch.name,
          batch: '2026',
          status: reqStatus,
          request_lines: [
            { label: 'Tuition Fee', catalogAmount: totalFee, revisedAmount: totalFee - 10000, reason: 'Merit scholarship concession' },
          ],
          accommodation_type: i % 2 === 0 ? 'hostel' : 'day_scholar',
          submitted_at: sqlDateTime(-4),
          submitted_by: assignedTo || dataEntryId,
          approved_at: reqStatus === 'approved' ? sqlDateTime(-2) : null,
          approved_by: reqStatus === 'approved' ? adminId : null,
          rejected_at: reqStatus === 'rejected' ? sqlDateTime(-2) : null,
          rejected_by: reqStatus === 'rejected' ? adminId : null,
          rejection_reason: reqStatus === 'rejected' ? 'Quota does not qualify for additional concession' : null,
          reviewer_note: reqStatus === 'approved' ? 'Approved under EAPCET merit slab' : null,
        });
      }
    }
  }

  return { leads, joinings, admissions, feeRequests, paymentTransactions };
};
