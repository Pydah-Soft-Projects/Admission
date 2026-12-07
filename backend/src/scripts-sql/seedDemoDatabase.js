/**
 * Idempotent Demo Database Seeder for Admissions CRM
 *
 * Usage:
 *   npm run seed:demo
 *   npm run seed:demo -- --reset   (wipes & re-seeds demo DB only)
 *
 * Safety:
 *   - Loads backend/.env.demo by default (never production .env).
 *   - Refuses to run unless DEMO_MODE=true and DB_NAME is a non-production demo DB.
 *   - Never writes to Secondary DB (SDMS) or external MongoDB databases.
 */
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';

import { STATE_NAMES, STATE_DISTRICTS_MANDALS } from './seed-data/locationsSeedData.js';
import { andhraPradeshDistrictsMandals } from './seed-data/andhraPradeshSeedData.js';
import {
  DEMO_ROLES,
  DEMO_USERS,
  DEMO_SCHOOLS,
  DEMO_FEEDER_COLLEGES,
  DEMO_COURSES,
  buildDemoLeadsAndAdmissions,
  demoUuid,
  sqlDate,
  sqlDateTime,
} from './demo-seed/demoData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '../..');

const envPath = process.env.ENV_FILE
  ? path.resolve(backendRoot, process.env.ENV_FILE)
  : path.join(backendRoot, '.env.demo');

if (!fs.existsSync(envPath)) {
  console.error(`❌ Demo environment file not found: ${envPath}`);
  process.exit(1);
}

dotenv.config({ path: envPath, override: true });

const isResetMode = process.argv.includes('--reset');

// ============================================================================
// SAFETY GUARD: Prevent accidental execution against production databases
// ============================================================================
const assertSafeDemoEnvironment = () => {
  const dbName = String(process.env.DB_NAME || '').trim();
  const demoMode = String(process.env.DEMO_MODE || '').trim().toLowerCase();
  const forbiddenNames = new Set(['admissions_db', 'student_database', 'production', 'prod']);

  if (demoMode !== 'true') {
    throw new Error('Safety block: DEMO_MODE must be set to "true" in .env.demo.');
  }
  if (!dbName) {
    throw new Error('Safety block: DB_NAME is not set in .env.demo.');
  }
  if (forbiddenNames.has(dbName.toLowerCase())) {
    throw new Error(`Safety block: Refusing to seed protected database "${dbName}".`);
  }
  if (!/(demo|test|local|sandbox)/i.test(dbName)) {
    throw new Error(
      `Safety block: DB_NAME "${dbName}" must contain "demo", "test", "local", or "sandbox".`
    );
  }
};

/**
 * Split SQL script into statements while respecting single/double quotes and `--` comments.
 */
const splitSqlStatements = (sql) => {
  const statements = [];
  let current = '';
  let inSingle = false;
  let inDouble = false;

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    const prev = i > 0 ? sql[i - 1] : '';
    const next = i + 1 < sql.length ? sql[i + 1] : '';

    // Handle single-line `-- ` comments outside quotes
    if (!inSingle && !inDouble && ch === '-' && next === '-') {
      while (i < sql.length && sql[i] !== '\n') {
        i++;
      }
      current += '\n';
      continue;
    }

    if (ch === "'" && !inDouble && prev !== '\\') {
      inSingle = !inSingle;
      current += ch;
      continue;
    }

    if (ch === '"' && !inSingle && prev !== '\\') {
      inDouble = !inDouble;
      current += ch;
      continue;
    }

    if (ch === ';' && !inSingle && !inDouble) {
      const trimmed = current.trim();
      if (trimmed.length > 0 && !/^DESCRIBE\b/i.test(trimmed)) {
        statements.push(trimmed);
      }
      current = '';
      continue;
    }

    current += ch;
  }

  const tail = current.trim();
  if (tail.length > 0 && !/^DESCRIBE\b/i.test(tail)) {
    statements.push(tail);
  }
  return statements;
};

// ============================================================================
// SCHEMA BOOTSTRAP: Create DB, run schema.sql, and apply extra migrations
// ============================================================================
const ensureDemoSchema = async (conn, dbName) => {
  console.log(`\n1. Ensuring database "${dbName}" & schema exist...`);
  await conn.query(
    `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
  await conn.query(`USE \`${dbName}\``);

  const schemaPath = path.join(__dirname, '../config-sql/schema.sql');
  const rawSchemaSQL = fs.readFileSync(schemaPath, 'utf8');
  // In schema.sql, activity_logs defines generated columns target_user_id/source_user_id
  // before metadata; MySQL 8 requires referenced columns to appear prior to generated columns.
  const schemaSQL = rawSchemaSQL.replace(
    /(\s*target_user_id CHAR\(36\) GENERATED ALWAYS AS[^\n]+\n\s*source_user_id CHAR\(36\) GENERATED ALWAYS AS[^\n]+\n\s*)(metadata JSON DEFAULT \(JSON_OBJECT\(\)\),)/,
    '$2\n$1'
  );
  const statements = splitSqlStatements(schemaSQL);

  const retryQueue = [];
  for (const stmt of statements) {
    try {
      await conn.query(stmt);
    } catch (err) {
      if (err.code === 'ER_TABLE_EXISTS_ERROR' || /already exists/i.test(err.message)) {
        continue;
      }
      if (/Failed to open the referenced table|Cannot add foreign key/i.test(err.message)) {
        retryQueue.push(stmt);
      } else {
        throw err;
      }
    }
  }
  for (const stmt of retryQueue) {
    try {
      await conn.query(stmt);
    } catch (err) {
      if (err.code !== 'ER_TABLE_EXISTS_ERROR' && !/already exists/i.test(err.message)) {
        throw err;
      }
    }
  }

  // Extra tables & columns added in post-schema migrations
  const extraStatements = [
    `CREATE TABLE IF NOT EXISTS fee_requests (
      id CHAR(36) PRIMARY KEY,
      joining_id CHAR(36) NOT NULL,
      lead_id CHAR(36) NULL,
      admission_number VARCHAR(100) DEFAULT '',
      student_name VARCHAR(255) DEFAULT '',
      course VARCHAR(255) DEFAULT '',
      branch VARCHAR(255) DEFAULT '',
      batch VARCHAR(32) DEFAULT '',
      status VARCHAR(50) NOT NULL DEFAULT 'pending_approval' CHECK (status IN ('pending_approval', 'approved', 'rejected')),
      request_lines JSON NOT NULL,
      accommodation_type VARCHAR(20) NULL,
      transport_details JSON NULL,
      student_fee_details JSON NULL,
      submitted_at DATETIME NULL,
      submitted_by CHAR(36) NULL,
      approved_at DATETIME NULL,
      approved_by CHAR(36) NULL,
      rejected_at DATETIME NULL,
      rejected_by CHAR(36) NULL,
      rejection_reason TEXT NULL,
      reviewer_note TEXT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_fee_requests_status (status),
      INDEX idx_fee_requests_joining (joining_id),
      INDEX idx_fee_requests_submitted_at (submitted_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    `CREATE TABLE IF NOT EXISTS visitor_codes (
      id INT AUTO_INCREMENT PRIMARY KEY,
      lead_id VARCHAR(50) NOT NULL,
      created_by VARCHAR(50) NOT NULL,
      code VARCHAR(10) NOT NULL,
      status ENUM('active', 'used', 'expired') DEFAULT 'active',
      expires_at DATETIME NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_visitor_code (code),
      INDEX idx_lead_id (lead_id),
      INDEX idx_status_active (status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    `CREATE TABLE IF NOT EXISTS admission_branch_intake (
      id CHAR(36) PRIMARY KEY,
      course_id VARCHAR(64) NOT NULL DEFAULT '',
      branch_id VARCHAR(64) NOT NULL DEFAULT '',
      lateral_track TINYINT UNSIGNED NOT NULL DEFAULT 0,
      course_name VARCHAR(255) NOT NULL DEFAULT '',
      branch_name VARCHAR(255) NOT NULL DEFAULT '',
      cq_intake INT UNSIGNED NULL DEFAULT NULL,
      mq_intake INT UNSIGNED NULL DEFAULT NULL,
      updated_by CHAR(36) NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_admission_branch_intake_ids (course_id, branch_id, lateral_track)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    `CREATE TABLE IF NOT EXISTS user_performance_summaries (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id CHAR(36) NOT NULL,
      academic_year INT NOT NULL,
      student_group VARCHAR(50) NOT NULL,
      summary_date DATE NOT NULL,
      role_name VARCHAR(50) NOT NULL,
      total_assigned_count INT DEFAULT 0,
      total_handled_leads INT DEFAULT 0,
      active_leads_count INT DEFAULT 0,
      converted_count INT DEFAULT 0,
      reclaimed_count INT DEFAULT 0,
      calls_count INT DEFAULT 0,
      sms_count INT DEFAULT 0,
      total_call_duration_seconds INT DEFAULT 0,
      status_changes_count INT DEFAULT 0,
      status_breakdown JSON DEFAULT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY unique_user_date_group (user_id, academic_year, student_group, summary_date),
      INDEX idx_user_date (user_id, summary_date),
      INDEX idx_summary_date (summary_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    `CREATE TABLE IF NOT EXISTS password_resets (
      id CHAR(36) PRIMARY KEY,
      mobile_number VARCHAR(20) NOT NULL,
      otp_code VARCHAR(10) NOT NULL,
      expires_at DATETIME NOT NULL,
      is_verified BOOLEAN DEFAULT FALSE NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_password_resets_mobile (mobile_number),
      INDEX idx_password_resets_expires (expires_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    `CREATE TABLE IF NOT EXISTS reference_picker_hidden (
      id CHAR(36) PRIMARY KEY,
      name_key VARCHAR(255) NOT NULL UNIQUE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  ];

  for (const sql of extraStatements) {
    await conn.query(sql);
  }

  // Ensure extra columns on users & admissions
  const alterColumns = [
    ['users', 'mobile_number', 'VARCHAR(20) NULL UNIQUE'],
    ['users', 'hrms_id', 'VARCHAR(100) NULL'],
    ['users', 'emp_no', 'VARCHAR(100) NULL'],
    ['admissions', 'remarks', 'TEXT DEFAULT NULL'],
  ];

  for (const [table, col, def] of alterColumns) {
    const [cols] = await conn.execute(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
      [dbName, table, col]
    );
    if (cols.length === 0) {
      await conn.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${col}\` ${def}`);
    }
  }

  console.log('   ✅ Demo schema verified and ready.');
};

// ============================================================================
// OPTIONAL RESET (--reset)
// ============================================================================
const resetDemoTables = async (conn) => {
  console.log('\n🧹 --reset flag detected: Clearing demo tables...');
  const tablesInDeleteOrder = [
    'whatsapp_messages',
    'whatsapp_conversations',
    'sms_bulk_job_items',
    'sms_bulk_jobs',
    'communications',
    'message_templates',
    'message_template_groups',
    'notifications',
    'notification_configs',
    'push_subscriptions',
    'short_url_clicks',
    'short_urls',
    'form_builder_fields',
    'form_builder_forms',
    'fee_requests',
    'payment_transactions',
    'payment_configs',
    'payment_gateway_configs',
    'admission_relatives',
    'admission_education_history',
    'admission_siblings',
    'admissions',
    'admission_sequences',
    'admission_branch_intake',
    'admission_minimum_fee_configs',
    'admission_pending_fee_documents_sms_scheduler',
    'joining_relatives',
    'joining_education_history',
    'joining_siblings',
    'joining_public_edit_tokens',
    'joining_self_registration_link',
    'joinings',
    'visitor_codes',
    'activity_logs',
    'lead_status_logs',
    'user_performance_summaries',
    'leads',
    'schools',
    'colleges',
    'mandals',
    'districts',
    'states',
    'branches',
    'courses',
    'user_audit_logs',
    'user_login_logs',
    'password_resets',
    'roles',
    'users',
  ];

  await conn.query('SET FOREIGN_KEY_CHECKS = 0');
  try {
    for (const table of tablesInDeleteOrder) {
      await conn.query(`DELETE FROM \`${table}\``);
    }
  } finally {
    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
  }
  console.log('   ✅ Demo tables cleared.');
};

// ============================================================================
// SEEDERS BY MODULE
// ============================================================================
const seedRolesAndUsers = async (conn) => {
  console.log('\n2. Seeding roles, users, login logs & audit logs...');
  for (const role of DEMO_ROLES) {
    await conn.execute(
      `INSERT IGNORE INTO roles (id, name, permissions) VALUES (?, ?, ?)`,
      [role.id, role.name, JSON.stringify(role.permissions)]
    );
  }

  for (const user of DEMO_USERS) {
    const salt = await bcrypt.genSalt(10);
    const hashed = await bcrypt.hash(user.plainPassword, salt);
    await conn.execute(
      `INSERT IGNORE INTO users
       (id, name, email, mobile_number, password, role_name, managed_by, is_manager, designation, permissions, is_active, time_tracking_enabled)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE, TRUE)`,
      [
        user.id,
        user.name,
        user.email,
        user.mobileNumber,
        hashed,
        user.roleName,
        user.managedBy,
        user.isManager,
        user.designation,
        JSON.stringify(user.permissions),
      ]
    );
  }

  // Login logs for staff
  for (let i = 0; i < DEMO_USERS.length; i++) {
    const u = DEMO_USERS[i];
    await conn.execute(
      `INSERT IGNORE INTO user_login_logs (id, user_id, event_type, ip_address, user_agent, created_at)
       VALUES (?, ?, 'login', ?, 'Mozilla/5.0 DemoClient', ?)`,
      [demoUuid(`login_log:${u.id}`), u.id, `192.168.1.${10 + i}`, sqlDateTime(0, -3)]
    );
  }

  // Sample user audit log
  await conn.execute(
    `INSERT IGNORE INTO user_audit_logs
     (id, target_user_id, target_user_name, target_user_email, action, changed_by, changed_by_name, changes_json, ip_address)
     VALUES (?, ?, ?, ?, 'create', ?, ?, ?, '192.168.1.10')`,
    [
      demoUuid('audit:counselor_1'),
      demoUuid('user:counselor_1'),
      'Ananya Reddy',
      'ananya.reddy@demo-admissions.in',
      demoUuid('user:superadmin'),
      'Rajeshwari Devi',
      JSON.stringify({ roleName: { to: 'Student Counselor' }, isActive: { to: true } }),
    ]
  );

  console.log(`   ✅ Roles (${DEMO_ROLES.length}) & Users (${DEMO_USERS.length}) seeded.`);
};

const seedMasterData = async (conn) => {
  console.log('\n3. Seeding master data (locations, schools, colleges, courses & branches)...');

  // States, Districts, Mandals
  const stateIdByName = new Map();
  for (let i = 0; i < STATE_NAMES.length; i++) {
    const name = STATE_NAMES[i];
    const [existing] = await conn.execute('SELECT id FROM states WHERE name = ?', [name]);
    let stateId = existing[0]?.id;
    if (!stateId) {
      stateId = demoUuid(`state:${name}`);
      await conn.execute(
        'INSERT IGNORE INTO states (id, name, is_active, display_order) VALUES (?, ?, 1, ?)',
        [stateId, name, i]
      );
    }
    stateIdByName.set(name, stateId);
  }

  const seedDistrictsAndMandals = async (stateName, list) => {
    const stateId = stateIdByName.get(stateName);
    if (!stateId) return;
    for (let d = 0; d < list.length; d++) {
      const { district, mandals } = list[d];
      const [exD] = await conn.execute(
        'SELECT id FROM districts WHERE state_id = ? AND name = ?',
        [stateId, district]
      );
      let districtId = exD[0]?.id;
      if (!districtId) {
        districtId = demoUuid(`district:${stateName}:${district}`);
        await conn.execute(
          'INSERT IGNORE INTO districts (id, state_id, name, is_active, display_order) VALUES (?, ?, ?, 1, ?)',
          [districtId, stateId, district, d]
        );
      }
      for (let m = 0; m < mandals.length; m++) {
        const mandal = mandals[m];
        await conn.execute(
          'INSERT IGNORE INTO mandals (id, district_id, name, is_active, display_order) VALUES (?, ?, ?, 1, ?)',
          [demoUuid(`mandal:${stateName}:${district}:${mandal}`), districtId, mandal, m]
        );
      }
    }
  };

  for (const [stateName, dists] of Object.entries(STATE_DISTRICTS_MANDALS)) {
    await seedDistrictsAndMandals(stateName, dists);
  }
  await seedDistrictsAndMandals('Andhra Pradesh', andhraPradeshDistrictsMandals);

  // Schools & Colleges
  for (const name of DEMO_SCHOOLS) {
    await conn.execute('INSERT IGNORE INTO schools (id, name, is_active) VALUES (?, ?, TRUE)', [
      demoUuid(`school:${name}`),
      name,
    ]);
  }
  for (const name of DEMO_FEEDER_COLLEGES) {
    await conn.execute('INSERT IGNORE INTO colleges (id, name, is_active) VALUES (?, ?, TRUE)', [
      demoUuid(`college:${name}`),
      name,
    ]);
  }

  // Courses, Branches, Payment Configs, Branch Intake, Minimum Fee Configs
  const adminId = demoUuid('user:superadmin');
  for (const course of DEMO_COURSES) {
    await conn.execute(
      `INSERT IGNORE INTO courses (id, name, code, description, is_active, created_by)
       VALUES (?, ?, ?, ?, TRUE, ?)`,
      [course.id, course.name, course.code, course.description, adminId]
    );
    for (const branch of course.branches) {
      await conn.execute(
        `INSERT IGNORE INTO branches (id, course_id, name, code, is_active, created_by)
         VALUES (?, ?, ?, ?, TRUE, ?)`,
        [branch.id, course.id, branch.name, branch.code, adminId]
      );
      await conn.execute(
        `INSERT IGNORE INTO payment_configs (id, course_id, branch_id, amount, currency, is_active, notes, created_by)
         VALUES (?, ?, ?, ?, 'INR', TRUE, ?, ?)`,
        [
          demoUuid(`pay_cfg:${branch.id}`),
          course.managedCourseId,
          branch.managedBranchId,
          branch.fee,
          `Standard annual fee for ${course.name} - ${branch.name}`,
          adminId,
        ]
      );
      await conn.execute(
        `INSERT IGNORE INTO admission_branch_intake
         (id, course_id, branch_id, lateral_track, course_name, branch_name, cq_intake, mq_intake, updated_by)
         VALUES (?, ?, ?, 0, ?, ?, ?, ?, ?)`,
        [
          demoUuid(`intake:${branch.id}`),
          course.managedCourseId,
          branch.managedBranchId,
          course.name,
          branch.name,
          branch.cqIntake,
          branch.mqIntake,
          adminId,
        ]
      );
      await conn.execute(
        `INSERT IGNORE INTO admission_minimum_fee_configs
         (id, college_id, college_name, course_id, course_name, branch_id, branch_name, quota, amount, created_by)
         VALUES (?, '1', 'Pydah College of Engineering', ?, ?, ?, ?, 'Convener', 10000, ?)`,
        [
          demoUuid(`min_fee:${branch.id}`),
          course.managedCourseId,
          course.name,
          branch.managedBranchId,
          branch.name,
          adminId,
        ]
      );
    }
  }

  // Sandbox payment gateway config placeholder
  await conn.execute(
    `INSERT IGNORE INTO payment_gateway_configs
     (id, provider, display_name, client_id, client_secret, environment, is_active, updated_by)
     VALUES (?, 'cashfree', 'Cashfree Demo Sandbox', 'DEMO_CLIENT_ID', 'DEMO_CLIENT_SECRET', 'sandbox', FALSE, ?)`,
    [demoUuid('pg_cfg:cashfree'), adminId]
  );

  console.log('   ✅ Locations, Schools, Colleges, Courses, Branches & Fee Configs seeded.');
};

const seedFormBuilderAndUtm = async (conn) => {
  console.log('\n4. Seeding Form Builder & UTM Short URLs...');
  const adminId = demoUuid('user:superadmin');
  const defaultFormId = demoUuid('form:default_student');
  const scholarshipFormId = demoUuid('form:scholarship_2026');

  await conn.execute(
    `INSERT IGNORE INTO form_builder_forms (id, name, description, is_default, is_active, created_by)
     VALUES (?, 'Default Student Registration Form', 'Standard admission enquiry and registration form', TRUE, TRUE, ?)`,
    [defaultFormId, adminId]
  );
  await conn.execute(
    `INSERT IGNORE INTO form_builder_forms (id, name, description, is_default, is_active, created_by)
     VALUES (?, '2026 Merit Scholarship Enquiry', 'Spot & merit scholarship campaign form', FALSE, TRUE, ?)`,
    [scholarshipFormId, adminId]
  );

  const defaultFields = [
    ['student_name', 'text', 'Student Name', 'Enter full name', true, 1, []],
    ['student_phone', 'tel', 'Student Phone Number', '10-digit mobile number', true, 2, []],
    ['father_name', 'text', "Father's Name", "Enter father's name", true, 3, []],
    ['course_interested', 'dropdown', 'Course Interested', 'Select course', true, 4, [{ value: 'B.Tech', label: 'B.Tech' }, { value: 'Diploma', label: 'Diploma' }, { value: 'MBA', label: 'MBA' }, { value: 'B.Pharmacy', label: 'B.Pharmacy' }]],
    ['district', 'text', 'District', 'Enter district', true, 5, []],
    ['rank', 'number', 'Entrance Rank (EAPCET / POLYCET)', 'Optional rank', false, 6, []],
  ];

  for (const [name, type, label, placeholder, req, order, opts] of defaultFields) {
    await conn.execute(
      `INSERT IGNORE INTO form_builder_fields
       (id, form_id, field_name, field_type, field_label, placeholder, is_required, display_order, options, is_active, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE, ?)`,
      [demoUuid(`field:def:${name}`), defaultFormId, name, type, label, placeholder, req, order, JSON.stringify(opts), adminId]
    );
  }

  const shortUrls = [
    { code: 'ig2026', src: 'instagram', med: 'paid_social', camp: 'admissions_2026_phase1', clicks: 14, formId: defaultFormId },
    { code: 'ggl2026', src: 'google', med: 'cpc', camp: 'btech_eapcet_2026', clicks: 11, formId: defaultFormId },
    { code: 'wa2026', src: 'whatsapp', med: 'broadcast', camp: 'counseling_invite', clicks: 6, formId: scholarshipFormId },
    { code: 'qr2026', src: 'campus_qr', med: 'offline', camp: 'walkin_desk', clicks: 4, formId: defaultFormId },
  ];

  for (const su of shortUrls) {
    const suId = demoUuid(`short_url:${su.code}`);
    await conn.execute(
      `INSERT IGNORE INTO short_urls
       (id, short_code, original_url, utm_source, utm_medium, utm_campaign, form_id, click_count, created_by, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE)`,
      [suId, su.code, `http://localhost:3000/lead-form?utm_source=${su.src}&utm_campaign=${su.camp}`, su.src, su.med, su.camp, su.formId, su.clicks, adminId]
    );
    for (let c = 1; c <= su.clicks; c++) {
      await conn.execute(
        `INSERT IGNORE INTO short_url_clicks (id, short_url_id, clicked_at, ip_address, user_agent)
         VALUES (?, ?, ?, ?, 'Mozilla/5.0 Mobile')`,
        [demoUuid(`click:${su.code}:${c}`), suId, sqlDateTime(-(c % 10), -(c % 5)), `103.21.55.${10 + c}`]
      );
    }
  }
  console.log('   ✅ Form Builder & UTM Short URLs seeded.');
};

const seedLeadsJoiningsAdmissions = async (conn) => {
  console.log('\n5. Seeding Leads, Joinings, Admissions, Fee Requests & Payments...');
  const { leads, joinings, admissions, feeRequests, paymentTransactions } = buildDemoLeadsAndAdmissions();
  const adminId = demoUuid('user:superadmin');

  for (const l of leads) {
    await conn.execute(
      `INSERT IGNORE INTO leads
       (id, enquiry_number, name, phone, alternate_mobile, email, father_name, mother_name, father_phone,
        hall_ticket_number, village, address, course_interested, district, mandal, state, is_nri, gender,
        \`rank\`, inter_college, quota, application_status, lead_status, call_status, visit_status,
        academic_year, student_group, admission_number, assigned_to, assigned_at, assigned_by,
        assigned_to_pro, pro_assigned_at, pro_assigned_by, cycle_number, counsellor_target_date, pro_target_date,
        source, utm_source, utm_medium, utm_campaign, last_follow_up, next_scheduled_call, notes,
        uploaded_by, upload_batch_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        l.id, l.enquiry_number, l.name, l.phone, l.alternate_mobile, l.email, l.father_name, l.mother_name, l.father_phone,
        l.hall_ticket_number, l.village, l.address, l.course_interested, l.district, l.mandal, l.state, l.is_nri, l.gender,
        l.rank, l.inter_college, l.quota, l.application_status, l.lead_status, l.call_status, l.visit_status,
        l.academic_year, l.student_group, l.admission_number, l.assigned_to, l.assigned_at, l.assigned_by,
        l.assigned_to_pro, l.pro_assigned_at, l.pro_assigned_by, l.cycle_number, l.counsellor_target_date, l.pro_target_date,
        l.source, l.utm_source, l.utm_medium, l.utm_campaign, l.last_follow_up, l.next_scheduled_call, l.notes,
        l.uploaded_by, l.upload_batch_id, l.created_at,
      ]
    );

    // Status & activity logs for assigned leads
    if (l.assigned_to) {
      await conn.execute(
        `INSERT IGNORE INTO lead_status_logs (id, lead_id, status, comment, changed_by, changed_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [demoUuid(`lsl:${l.id}`), l.id, l.lead_status, `Lead status updated to ${l.lead_status}`, l.assigned_to, l.last_follow_up || l.created_at]
      );
      await conn.execute(
        `INSERT IGNORE INTO activity_logs (id, lead_id, type, old_status, new_status, comment, performed_by, metadata, created_at)
         VALUES (?, ?, 'status_change', 'New', ?, ?, ?, ?, ?)`,
        [
          demoUuid(`act:${l.id}`),
          l.id,
          l.lead_status,
          `Counselor follow-up logged (${l.lead_status})`,
          l.assigned_to,
          JSON.stringify({ assignment: { assignedTo: l.assigned_to } }),
          l.last_follow_up || l.created_at,
        ]
      );
    }
  }

  // Visitor codes for campus visits (check by code for idempotency since code is non-unique)
  for (let i = 1; i <= 8; i++) {
    const lead = leads[i - 1];
    const code = `VIS${100 + i}`;
    const [existingCode] = await conn.execute('SELECT id FROM visitor_codes WHERE code = ? LIMIT 1', [code]);
    if (existingCode.length === 0) {
      const status = i <= 4 ? 'used' : i <= 6 ? 'active' : 'expired';
      await conn.execute(
        `INSERT INTO visitor_codes (lead_id, created_by, code, status, expires_at)
         VALUES (?, ?, ?, ?, ?)`,
        [lead.id, demoUuid('user:pro_1'), code, status, sqlDateTime(status === 'expired' ? -2 : 3)]
      );
    }
  }

  // Joinings + child tables
  for (const j of joinings) {
    await conn.execute(
      `INSERT IGNORE INTO joinings
       (id, lead_id, lead_data, status, course_id, branch_id, managed_course_id, managed_branch_id,
        course, branch, quota, payment_total_fee, payment_total_paid, payment_balance, payment_status,
        payment_last_payment_at, student_name, student_phone, student_gender, student_date_of_birth,
        father_name, father_phone, father_occupation, mother_name, mother_phone, mother_occupation,
        preferred_mobile_number, reservation_general, reservation_is_ews, address_door_street,
        address_landmark, address_village_city, address_mandal, address_district, address_pin_code,
        address_state, qualification_ssc, qualification_inter_diploma, qualification_ug, qualification_merit,
        document_ssc, document_inter, document_transfer_certificate, document_aadhaar_card, document_photos,
        submitted_at, submitted_by, approved_at, approved_by, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        j.id, j.lead_id, JSON.stringify(j.lead_data), j.status, j.course_id, j.branch_id, j.managed_course_id, j.managed_branch_id,
        j.course, j.branch, j.quota, j.payment_total_fee, j.payment_total_paid, j.payment_balance, j.payment_status,
        j.payment_last_payment_at, j.student_name, j.student_phone, j.student_gender, j.student_date_of_birth,
        j.father_name, j.father_phone, j.father_occupation, j.mother_name, j.mother_phone, j.mother_occupation,
        j.preferred_mobile_number, j.reservation_general, j.reservation_is_ews, j.address_door_street,
        j.address_landmark, j.address_village_city, j.address_mandal, j.address_district, j.address_pin_code,
        j.address_state, j.qualification_ssc, j.qualification_inter_diploma, j.qualification_ug, j.qualification_merit,
        j.document_ssc, j.document_inter, j.document_transfer_certificate, j.document_aadhaar_card, j.document_photos,
        j.submitted_at, j.submitted_by, j.approved_at, j.approved_by, j.created_by, j.created_at,
      ]
    );

    await conn.execute(
      `INSERT IGNORE INTO joining_education_history
       (id, joining_id, level, course_or_branch, year_of_passing, institution_name, total_marks_or_grade)
       VALUES (?, ?, 'ssc', 'SSC', '2024', ?, '9.2 GPA')`,
      [demoUuid(`j_edu:${j.id}`), j.id, DEMO_SCHOOLS[0]]
    );
    await conn.execute(
      `INSERT IGNORE INTO joining_relatives
       (id, joining_id, name, relationship, phone, is_guardian, village_city, district, state)
       VALUES (?, ?, ?, 'Uncle', '9848123456', 0, ?, ?, ?)`,
      [demoUuid(`j_rel:${j.id}`), j.id, `${j.father_name.split(' ')[0]} Prasad`, j.address_village_city, j.address_district, j.address_state]
    );
  }

  // Self-registration QR link
  await conn.execute(
    `INSERT IGNORE INTO joining_self_registration_link (id, token_plain, token_hash, created_by)
     VALUES (?, 'demo-campus-self-reg-2026', SHA2('demo-campus-self-reg-2026', 256), ?)`,
    [demoUuid('self_reg:2026'), adminId]
  );

  // Admissions + child tables
  for (const a of admissions) {
    await conn.execute(
      `INSERT IGNORE INTO admissions
       (id, lead_id, enquiry_number, lead_data, joining_id, admission_number, status, admission_date,
        course_id, branch_id, managed_course_id, managed_branch_id, course, branch, quota,
        payment_total_fee, payment_total_paid, payment_balance, payment_status, payment_last_payment_at,
        student_name, student_phone, student_gender, student_date_of_birth, father_name, father_phone,
        father_occupation, mother_name, mother_phone, mother_occupation, preferred_mobile_number,
        reservation_general, reservation_is_ews, address_door_street, address_landmark, address_village_city,
        address_mandal, address_district, address_pin_code, address_state, qualification_ssc,
        qualification_inter_diploma, qualification_ug, qualification_merit, document_ssc, document_inter,
        document_transfer_certificate, document_aadhaar_card, document_photos, remarks, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        a.id, a.lead_id, a.enquiry_number, JSON.stringify(a.lead_data), a.joining_id, a.admission_number, a.status, a.admission_date,
        a.course_id, a.branch_id, a.managed_course_id, a.managed_branch_id, a.course, a.branch, a.quota,
        a.payment_total_fee, a.payment_total_paid, a.payment_balance, a.payment_status, a.payment_last_payment_at,
        a.student_name, a.student_phone, a.student_gender, a.student_date_of_birth, a.father_name, a.father_phone,
        a.father_occupation, a.mother_name, a.mother_phone, a.mother_occupation, a.preferred_mobile_number,
        a.reservation_general, a.reservation_is_ews, a.address_door_street, a.address_landmark, a.address_village_city,
        a.address_mandal, a.address_district, a.address_pin_code, a.address_state, a.qualification_ssc,
        a.qualification_inter_diploma, a.qualification_ug, a.qualification_merit, a.document_ssc, a.document_inter,
        a.document_transfer_certificate, a.document_aadhaar_card, a.document_photos, a.remarks, a.created_by,
      ]
    );
    await conn.execute(
      `INSERT IGNORE INTO admission_education_history
       (id, admission_id, level, course_or_branch, year_of_passing, institution_name, total_marks_or_grade)
       VALUES (?, ?, 'ssc', 'SSC', '2024', ?, '9.4 GPA')`,
      [demoUuid(`a_edu:${a.id}`), a.id, DEMO_SCHOOLS[1]]
    );
  }

  await conn.execute(
    `INSERT IGNORE INTO admission_sequences (id, year, last_sequence) VALUES (?, 2026, ?)`,
    [demoUuid('adm_seq:2026'), admissions.length]
  );

  // Fee requests
  for (const fr of feeRequests) {
    await conn.execute(
      `INSERT IGNORE INTO fee_requests
       (id, joining_id, lead_id, admission_number, student_name, course, branch, batch, status,
        request_lines, accommodation_type, submitted_at, submitted_by, approved_at, approved_by,
        rejected_at, rejected_by, rejection_reason, reviewer_note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        fr.id, fr.joining_id, fr.lead_id, fr.admission_number, fr.student_name, fr.course, fr.branch, fr.batch, fr.status,
        JSON.stringify(fr.request_lines), fr.accommodation_type, fr.submitted_at, fr.submitted_by, fr.approved_at, fr.approved_by,
        fr.rejected_at, fr.rejected_by, fr.rejection_reason, fr.reviewer_note,
      ]
    );
  }

  // Payment transactions
  for (const txn of paymentTransactions) {
    await conn.execute(
      `INSERT IGNORE INTO payment_transactions
       (id, admission_id, joining_id, lead_id, course_id, branch_id, amount, currency, mode, status,
        collected_by, reference_id, notes, processed_at, verified_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'INR', ?, ?, ?, ?, ?, ?, ?)`,
      [
        txn.id, txn.admission_id, txn.joining_id, txn.lead_id, txn.course_id, txn.branch_id, txn.amount,
        txn.mode, txn.status, txn.collected_by, txn.reference_id, txn.notes, txn.processed_at, txn.verified_at,
      ]
    );
  }

  console.log(
    `   ✅ Leads (${leads.length}), Joinings (${joinings.length}), Admissions (${admissions.length}), Fee Requests (${feeRequests.length}), Payments (${paymentTransactions.length}) seeded.`
  );
  return { leads };
};

const seedCommunicationsAndAnalytics = async (conn, leads) => {
  console.log('\n6. Seeding Templates, Communications, WhatsApp, Notifications & Performance Summaries...');
  const adminId = demoUuid('user:superadmin');
  const counselor1 = demoUuid('user:counselor_1');
  const counselor2 = demoUuid('user:counselor_2');
  const pro1 = demoUuid('user:pro_1');

  const groups = [
    { id: demoUuid('tpl_grp:followup'), name: 'Enquiry Follow-up' },
    { id: demoUuid('tpl_grp:visit'), name: 'Campus Visit' },
    { id: demoUuid('tpl_grp:admission'), name: 'Admission & Fee' },
  ];
  for (const g of groups) {
    await conn.execute(`INSERT IGNORE INTO message_template_groups (id, name) VALUES (?, ?)`, [g.id, g.name]);
  }

  const templates = [
    {
      id: demoUuid('tpl:welcome'),
      name: 'Enquiry Welcome',
      groupId: groups[0].id,
      dlt: '110716000000000001',
      content: 'Dear {#var#}, thank you for enquiring about {#var#} at Pydah Group of Institutions.',
      vars: ['student_name', 'course'],
    },
    {
      id: demoUuid('tpl:visit_invite'),
      name: 'Campus Visit Invitation',
      groupId: groups[1].id,
      dlt: '110716000000000002',
      content: 'Dear {#var#}, visit our campus with pass code {#var#} for spot counseling.',
      vars: ['student_name', 'visitor_code'],
    },
    {
      id: demoUuid('tpl:adm_confirm'),
      name: 'Admission Confirmation',
      groupId: groups[2].id,
      dlt: '110716000000000003',
      content: 'Congratulations {#var#}! Your admission {#var#} is confirmed.',
      vars: ['student_name', 'admission_number'],
    },
  ];

  for (const t of templates) {
    await conn.execute(
      `INSERT IGNORE INTO message_templates
       (id, name, template_group_id, dlt_template_id, language, content, variables, variable_count, is_active, created_by)
       VALUES (?, ?, ?, ?, 'en', ?, ?, ?, TRUE, ?)`,
      [t.id, t.name, t.groupId, t.dlt, t.content, JSON.stringify(t.vars), t.vars.length, adminId]
    );
  }

  // Calls & SMS logs across first 30 leads
  const outcomes = ['Interested', 'Call Back Requested', 'Campus Visit Scheduled', 'Fee Details Shared', 'No Answer'];
  for (let i = 0; i < 30; i++) {
    const l = leads[i];
    const sender = l.assigned_to || counselor1;
    await conn.execute(
      `INSERT IGNORE INTO communications
       (id, lead_id, contact_number, type, direction, status, remarks, call_outcome, duration_seconds, sent_by, sent_at)
       VALUES (?, ?, ?, 'call', 'outgoing', 'success', ?, ?, ?, ?, ?)`,
      [
        demoUuid(`comm:call:${i}`),
        l.id,
        l.phone,
        `Spoke with ${l.name} regarding ${l.course_interested}`,
        outcomes[i % outcomes.length],
        65 + (i * 17) % 240,
        sender,
        sqlDateTime(-(i % 7), -(i % 5)),
      ]
    );
    if (i % 2 === 0) {
      await conn.execute(
        `INSERT IGNORE INTO communications
         (id, lead_id, contact_number, type, direction, status, template_id, template_name, template_rendered_content, sent_by, sent_at)
         VALUES (?, ?, ?, 'sms', 'outgoing', 'success', ?, ?, ?, ?, ?)`,
        [
          demoUuid(`comm:sms:${i}`),
          l.id,
          l.phone,
          templates[0].id,
          templates[0].name,
          `Dear ${l.name}, thank you for enquiring about ${l.course_interested} at Pydah Group of Institutions.`,
          sender,
          sqlDateTime(-(i % 7), -1),
        ]
      );
    }
  }

  // WhatsApp conversations + messages
  for (let i = 0; i < 6; i++) {
    const l = leads[i + 15];
    const convId = demoUuid(`wa_conv:${i}`);
    await conn.execute(
      `INSERT IGNORE INTO whatsapp_conversations
       (id, lead_id, contact_number, last_message_at, last_message_preview, unread_count, status)
       VALUES (?, ?, ?, ?, ?, ?, 'active')`,
      [convId, l.id, `91${l.phone}`, sqlDateTime(-1, -i), 'Thank you, I will visit the campus tomorrow.', i % 2, ]
    );
    await conn.execute(
      `INSERT IGNORE INTO whatsapp_messages
       (id, conversation_id, whatsapp_message_id, direction, type, content, status, sent_by, sent_at)
       VALUES (?, ?, ?, 'outbound', 'text', ?, 'read', ?, ?)`,
      [demoUuid(`wa_msg:${i}:1`), convId, `wamid.demo.out.${i}`, `Hello ${l.name}, please find the B.Tech fee brochure attached.`, counselor1, sqlDateTime(-1, -i - 1)]
    );
    await conn.execute(
      `INSERT IGNORE INTO whatsapp_messages
       (id, conversation_id, whatsapp_message_id, direction, type, content, status, sent_at)
       VALUES (?, ?, ?, 'inbound', 'text', 'Thank you, I will visit the campus tomorrow.', 'received', ?)`,
      [demoUuid(`wa_msg:${i}:2`), convId, `wamid.demo.in.${i}`, sqlDateTime(-1, -i)]
    );
  }

  // Notification configs & in-app notifications
  await conn.execute(
    `INSERT IGNORE INTO notification_configs (id, type, value, description, updated_by)
     VALUES (?, 'email_channel', 'false', 'Email notifications disabled in demo', ?)`,
    [demoUuid('ncfg:email'), adminId]
  );
  await conn.execute(
    `INSERT IGNORE INTO notification_configs (id, type, value, description, updated_by)
     VALUES (?, 'sms_channel', 'false', 'SMS notifications disabled in demo', ?)`,
    [demoUuid('ncfg:sms'), adminId]
  );
  await conn.execute(
    `INSERT IGNORE INTO notification_configs (id, type, value, description, updated_by)
     VALUES (?, 'push_enabled', 'true', 'In-app push notifications enabled', ?)`,
    [demoUuid('ncfg:push'), adminId]
  );

  for (let i = 0; i < 6; i++) {
    const targetUser = i % 2 === 0 ? counselor1 : counselor2;
    await conn.execute(
      `INSERT IGNORE INTO notifications (id, user_id, type, title, message, \`read\`, lead_id, created_at)
       VALUES (?, ?, 'lead_assignment', 'New Lead Assigned', ?, ?, ?, ?)`,
      [
        demoUuid(`notif:${i}`),
        targetUser,
        `${leads[32 + i].name} (${leads[32 + i].course_interested}) assigned for follow-up.`,
        i >= 3,
        leads[32 + i].id,
        sqlDateTime(-1, -i),
      ]
    );
  }

  // User performance summaries for the last 7 days
  const perfUsers = [
    { id: counselor1, role: 'Student Counselor', callsBase: 18, smsBase: 9, convBase: 2 },
    { id: counselor2, role: 'Student Counselor', callsBase: 14, smsBase: 7, convBase: 1 },
    { id: pro1, role: 'PRO', callsBase: 10, smsBase: 5, convBase: 1 },
  ];
  for (let d = 0; d < 7; d++) {
    const summaryDate = sqlDate(-d);
    for (const pu of perfUsers) {
      await conn.execute(
        `INSERT IGNORE INTO user_performance_summaries
         (user_id, academic_year, student_group, summary_date, role_name,
          total_assigned_count, total_handled_leads, active_leads_count, converted_count,
          calls_count, sms_count, total_call_duration_seconds, status_changes_count, status_breakdown)
         VALUES (?, 2026, 'Inter', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          pu.id,
          summaryDate,
          pu.role,
          12 + d,
          10 + (d % 4),
          24,
          pu.convBase,
          pu.callsBase + (d % 5),
          pu.smsBase + (d % 3),
          (pu.callsBase + 2) * 145,
          8 + (d % 4),
          JSON.stringify({ Interested: 5, 'Follow-up': 4, 'Call Back': 2, Joined: pu.convBase }),
        ]
      );
    }
  }

  console.log('   ✅ Templates, Communications, WhatsApp, Notifications & Analytics seeded.');
};

// ============================================================================
// MAIN ENTRYPOINT
// ============================================================================
const run = async () => {
  let conn;
  try {
    assertSafeDemoEnvironment();

    const dbName = process.env.DB_NAME.trim();
    console.log('====================================================');
    console.log('🚀 Admissions CRM — Demo Database Seeder');
    console.log(`   Env File : ${envPath}`);
    console.log(`   Host     : ${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || 3306}`);
    console.log(`   Target DB: ${dbName}`);
    console.log(`   Mode     : ${isResetMode ? 'RESET + SEED' : 'IDEMPOTENT SEED'}`);
    console.log('====================================================');

    conn = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '3306', 10),
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
      charset: process.env.DB_CHARSET || 'utf8mb4',
    });

    await ensureDemoSchema(conn, dbName);

    if (isResetMode) {
      await resetDemoTables(conn);
    }

    await seedRolesAndUsers(conn);
    await seedMasterData(conn);
    await seedFormBuilderAndUtm(conn);
    const { leads } = await seedLeadsJoiningsAdmissions(conn);
    await seedCommunicationsAndAnalytics(conn, leads);

    console.log('\n====================================================');
    console.log('✅ Demo database seeding completed successfully!');
    console.log('====================================================');
  } catch (err) {
    console.error('\n❌ Demo seeding failed:', err.message);
    process.exitCode = 1;
  } finally {
    if (conn) {
      await conn.end();
    }
  }
};

run();
