import mongoose from 'mongoose';
import { buildEmployeeIdOrConditions, getHrmsEmployeesModel } from './employeePasswordAuth.util.js';

/**
 * Resolves leftDate / exit date from an HRMS employee document.
 * Follows the pattern established in Transport and Fees applications.
 *
 * @param {object} doc - HRMS employee document
 * @returns {Date|null}
 */
export function resolveLeftDate(doc) {
  if (!doc) return null;

  // 1. Root leftDate
  if (doc.leftDate) {
    const d = new Date(doc.leftDate);
    if (!Number.isNaN(d.getTime())) return d;
  }

  // 2. Root left_date
  if (doc.left_date) {
    const d = new Date(doc.left_date);
    if (!Number.isNaN(d.getTime())) return d;
  }

  // 3. dynamicFields leftDate / left_date
  const dynLeft = doc.dynamicFields?.leftDate || doc.dynamicFields?.left_date;
  if (dynLeft) {
    const d = new Date(dynLeft);
    if (!Number.isNaN(d.getTime())) return d;
  }

  // 4. Fallback search on keys matching leave / exit / relieve / resign
  const fallbackKey = Object.keys(doc).find(
    (k) => k !== '_id' && /leav|exit|reliev|resign/i.test(k) && doc[k]
  );
  if (fallbackKey) {
    const d = new Date(doc[fallbackKey]);
    if (!Number.isNaN(d.getTime())) return d;
  }

  return null;
}

/**
 * Checks whether an HRMS employee has departed or is deactivated.
 * Considered inactive/left if:
 * - is_active is explicitly false or 0
 * - leftDate is populated and <= today (end of current day)
 *
 * @param {object} doc - HRMS employee document
 * @returns {boolean}
 */
export function isHrmsEmployeeLeftOrInactive(doc) {
  if (!doc) return false;

  // Explicitly inactive flag in HRMS
  if (doc.is_active === false || doc.is_active === 0 || doc.is_active === 'false' || doc.is_active === '0') {
    return true;
  }

  // Check left date against today (end of day)
  const leftDate = resolveLeftDate(doc);
  if (leftDate) {
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    if (leftDate <= today) {
      return true;
    }
  }

  return false;
}

/**
 * Formats HRMS employee status summary for user hydration and reporting.
 *
 * @param {object} doc - HRMS employee document
 * @returns {{ isFound: boolean, isLeftOrInactive: boolean, hrmsActive: boolean, leftDate: string|null }}
 */
export function getHrmsEmployeeStatus(doc) {
  if (!doc) {
    return {
      isFound: false,
      isLeftOrInactive: false,
      hrmsActive: true,
      leftDate: null,
    };
  }

  const leftDate = resolveLeftDate(doc);
  const isLeftOrInactive = isHrmsEmployeeLeftOrInactive(doc);

  return {
    isFound: true,
    isLeftOrInactive,
    hrmsActive: !isLeftOrInactive,
    leftDate: leftDate ? leftDate.toISOString() : null,
  };
}

/**
 * Fetch employee document from HRMS MongoDB by emp_no or hrms_id.
 *
 * @param {object} hrmsConn - Mongoose connection to HRMS database
 * @param {{ emp_no?: string|number, hrms_id?: string }} link
 * @returns {Promise<object|null>}
 */
export async function findHrmsEmployeeRecord(hrmsConn, { emp_no, hrms_id }) {
  if (!hrmsConn) return null;
  const Employee = getHrmsEmployeesModel(hrmsConn);

  const selectFields =
    'emp_no employee_name is_active leftDate left_date dynamicFields division_id department_id employee_group_id designation_id';

  let doc = null;

  if (emp_no != null && String(emp_no).trim() !== '') {
    const or = buildEmployeeIdOrConditions(emp_no);
    if (or.length === 1) {
      doc = await Employee.findOne(or[0]).select(selectFields).lean();
    } else if (or.length > 1) {
      doc = await Employee.findOne({ $or: or }).select(selectFields).lean();
    }
  }

  if (!doc && hrms_id != null && String(hrms_id).trim() !== '') {
    const hrmsIdStr = String(hrms_id).trim();
    if (mongoose.Types.ObjectId.isValid(hrmsIdStr)) {
      doc = await Employee.findById(hrmsIdStr).select(selectFields).lean();
    }
  }

  return doc;
}

/**
 * Deactivates a MySQL user if their HRMS employee document shows they have left or are inactive.
 *
 * @param {object} pool - MySQL database pool
 * @param {string|number} userId - MySQL user ID
 * @param {object} employeeDoc - HRMS employee document
 * @returns {Promise<{ deactivated: boolean, reason: string|null }>}
 */
export async function syncDeactivateUserIfLeft(pool, userId, employeeDoc) {
  if (!pool || !userId || !employeeDoc) {
    return { deactivated: false, reason: null };
  }

  const isLeftOrInactive = isHrmsEmployeeLeftOrInactive(employeeDoc);
  if (!isLeftOrInactive) {
    return { deactivated: false, reason: null };
  }

  const leftDate = resolveLeftDate(employeeDoc);
  const reason = leftDate
    ? `HRMS employee departed on ${leftDate.toISOString().slice(0, 10)}`
    : 'HRMS employee account is marked inactive';

  try {
    const [result] = await pool.execute(
      'UPDATE users SET is_active = 0, updated_at = NOW() WHERE id = ? AND is_active != 0',
      [userId]
    );

    if (result.affectedRows > 0) {
      console.log(`[HRMS Deactivation] Deactivated user ID ${userId} in MySQL (${reason})`);
      return { deactivated: true, reason };
    }
  } catch (err) {
    console.error(`[HRMS Deactivation] Error updating user ID ${userId}:`, err.message);
  }

  return { deactivated: false, reason };
}
