import mongoose from 'mongoose';
import { getPool } from '../config-sql/database.js';
import { connectHRMS } from '../config-mongo/hrms.js';
import { getHrmsEmployeesModel } from '../utils/employeePasswordAuth.util.js';
import {
  isHrmsEmployeeLeftOrInactive,
  resolveLeftDate,
} from '../utils/hrmsEmployeeStatus.util.js';

let syncIntervalId = null;
let isSyncRunning = false;

/**
 * Sync active CRM users with HRMS employees.
 * Deactivates any user whose HRMS record shows they have left (leftDate <= today) or are inactive (is_active = false).
 */
export async function syncHrmsUserDeactivations() {
  if (isSyncRunning) {
    console.log('[HRMS Sync Service] Sync is already in progress, skipping run.');
    return { skipped: true };
  }

  isSyncRunning = true;

  try {
    const pool = getPool();
    if (!pool) {
      console.warn('[HRMS Sync Service] MySQL pool not available, skipping.');
      return { skipped: true, reason: 'no_pool' };
    }

    const [activeUsers] = await pool.execute(
      `SELECT id, name, email, role_name, hrms_id, emp_no 
       FROM users 
       WHERE (is_active = 1 OR is_active IS NULL)
         AND ((hrms_id IS NOT NULL AND hrms_id != '') OR (emp_no IS NOT NULL AND emp_no != ''))`
    );

    if (!activeUsers?.length) {
      return { scanned: 0, deactivated: 0 };
    }

    const hrmsConn = await connectHRMS();
    const Employee = getHrmsEmployeesModel(hrmsConn);

    const empNoStrings = [
      ...new Set(
        activeUsers
          .filter((u) => u.emp_no != null && String(u.emp_no).trim() !== '')
          .map((u) => String(u.emp_no).trim())
      ),
    ];
    const hrmsIdStrings = [
      ...new Set(
        activeUsers
          .map((u) => (u.hrms_id != null ? String(u.hrms_id).trim() : ''))
          .filter((s) => s && mongoose.Types.ObjectId.isValid(s))
      ),
    ];

    const empByMongoId = new Map();
    const empByEmpNo = new Map();

    const selectFields = 'emp_no is_active leftDate left_date dynamicFields';

    if (empNoStrings.length > 0) {
      const empNoNumbers = [
        ...new Set(
          empNoStrings
            .map((s) => Number(s))
            .filter((n) => Number.isFinite(n) && !Number.isNaN(n))
        ),
      ];
      const or = [];
      if (empNoStrings.length) or.push({ emp_no: { $in: empNoStrings } });
      if (empNoNumbers.length) or.push({ emp_no: { $in: empNoNumbers } });

      const docs = await Employee.find(or.length === 1 ? or[0] : { $or: or })
        .select(selectFields)
        .lean();

      for (const doc of docs || []) {
        if (doc?._id) empByMongoId.set(doc._id.toString(), doc);
        if (doc?.emp_no != null) {
          const raw = String(doc.emp_no).trim();
          empByEmpNo.set(raw, doc);
          const num = Number(raw);
          if (Number.isFinite(num)) empByEmpNo.set(String(num), doc);
        }
      }
    }

    if (hrmsIdStrings.length > 0) {
      const oids = hrmsIdStrings.map((id) => new mongoose.Types.ObjectId(id));
      const docs = await Employee.find({ _id: { $in: oids } })
        .select(selectFields)
        .lean();

      for (const doc of docs || []) {
        if (doc?._id) empByMongoId.set(doc._id.toString(), doc);
        if (doc?.emp_no != null) {
          const raw = String(doc.emp_no).trim();
          empByEmpNo.set(raw, doc);
          const num = Number(raw);
          if (Number.isFinite(num)) empByEmpNo.set(String(num), doc);
        }
      }
    }

    const toDeactivate = [];

    for (const user of activeUsers) {
      let empDoc = null;
      if (user.hrms_id && empByMongoId.has(String(user.hrms_id).trim())) {
        empDoc = empByMongoId.get(String(user.hrms_id).trim());
      }
      if (!empDoc && user.emp_no) {
        const rawKey = String(user.emp_no).trim();
        empDoc = empByEmpNo.get(rawKey);
        if (!empDoc && /^\d+$/.test(rawKey)) {
          empDoc = empByEmpNo.get(String(parseInt(rawKey, 10)));
        }
      }

      if (empDoc && isHrmsEmployeeLeftOrInactive(empDoc)) {
        const leftDate = resolveLeftDate(empDoc);
        toDeactivate.push({
          id: user.id,
          name: user.name,
          email: user.email,
          emp_no: user.emp_no,
          hrms_id: user.hrms_id,
          leftDate: leftDate ? leftDate.toISOString().slice(0, 10) : null,
          is_active: empDoc.is_active,
        });
      }
    }

    if (toDeactivate.length > 0) {
      const ids = toDeactivate.map((u) => u.id);
      const placeholders = ids.map(() => '?').join(',');
      await pool.execute(
        `UPDATE users SET is_active = 0, updated_at = NOW() WHERE id IN (${placeholders}) AND is_active != 0`,
        ids
      );

      console.log(
        `[HRMS Sync Service] Deactivated ${toDeactivate.length} departed user(s) in Admissions CRM:`,
        toDeactivate.map((u) => `${u.name} (emp: ${u.emp_no || u.hrms_id}, left: ${u.leftDate || 'inactive'})`)
      );
    }

    return {
      scanned: activeUsers.length,
      deactivated: toDeactivate.length,
      deactivatedUsers: toDeactivate,
    };
  } catch (error) {
    console.error('[HRMS Sync Service] Error during synchronization:', error.message);
    return { error: error.message };
  } finally {
    isSyncRunning = false;
  }
}

/**
 * Initializes the background recurring job for HRMS user status synchronization.
 * Runs initially 15 seconds after boot, then every 6 hours.
 */
export function initHrmsUserSyncScheduler() {
  if (syncIntervalId) return;

  const INITIAL_DELAY_MS = 15 * 1000; // 15 seconds after startup
  const REPEAT_INTERVAL_MS = 6 * 60 * 60 * 1000; // every 6 hours

  setTimeout(() => {
    syncHrmsUserDeactivations().catch((err) =>
      console.error('[HRMS Sync Service] Initial sync failed:', err.message)
    );
  }, INITIAL_DELAY_MS);

  syncIntervalId = setInterval(() => {
    syncHrmsUserDeactivations().catch((err) =>
      console.error('[HRMS Sync Service] Periodic sync failed:', err.message)
    );
  }, REPEAT_INTERVAL_MS);

  console.log('[HRMS Sync Service] Background sync scheduler initialized (every 6 hours).');
}
