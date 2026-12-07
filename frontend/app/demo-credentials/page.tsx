'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Copy,
  Check,
  LogIn,
  ShieldCheck,
  Users,
  KeyRound,
  ArrowLeft,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

interface DemoAccount {
  name: string;
  role: string;
  designation: string;
  email: string;
  mobile: string;
  password: string;
  landingPage: string;
  badgeColor: string;
  notes: string;
}

const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    name: 'Rajeshwari Devi',
    role: 'Super Admin',
    designation: 'Director of Admissions',
    email: 'admin@demo-admissions.in',
    mobile: '9848000001',
    password: 'Admin@123',
    landingPage: '/superadmin/dashboard',
    badgeColor: 'bg-purple-100 text-purple-800 border-purple-200',
    notes: 'Full access to all modules, analytics, approvals, payments, users, and settings.',
  },
  {
    name: 'Venkateswara Rao',
    role: 'Sub Super Admin',
    designation: 'Admissions Coordinator',
    email: 'subadmin@demo-admissions.in',
    mobile: '9848000002',
    password: 'Demo@123',
    landingPage: '/superadmin/dashboard',
    badgeColor: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    notes: 'Administrative access across leads, joinings, payments, and master data.',
  },
  {
    name: 'Padmavathi K',
    role: 'Student Counselor (Manager)',
    designation: 'Senior Counseling Manager',
    email: 'manager.counselor@demo-admissions.in',
    mobile: '9848000003',
    password: 'Demo@123',
    landingPage: '/manager/dashboard',
    badgeColor: 'bg-blue-100 text-blue-800 border-blue-200',
    notes: 'Manages Ananya Reddy & Karthik Sharma; team analytics & lead oversight.',
  },
  {
    name: 'Ananya Reddy',
    role: 'Student Counselor',
    designation: 'Admissions Counselor',
    email: 'ananya.reddy@demo-admissions.in',
    mobile: '9848000004',
    password: 'Demo@123',
    landingPage: '/user/dashboard',
    badgeColor: 'bg-sky-100 text-sky-800 border-sky-200',
    notes: 'Handles assigned leads, call logs, follow-ups, WhatsApp chat, and joinings.',
  },
  {
    name: 'Karthik Sharma',
    role: 'Student Counselor',
    designation: 'Admissions Counselor',
    email: 'karthik.sharma@demo-admissions.in',
    mobile: '9848000005',
    password: 'Demo@123',
    landingPage: '/user/dashboard',
    badgeColor: 'bg-sky-100 text-sky-800 border-sky-200',
    notes: 'Handles assigned leads, call logs, follow-ups, and joining forms.',
  },
  {
    name: 'Srinivasulu Naidu',
    role: 'PRO (Manager)',
    designation: 'Chief Field PRO',
    email: 'manager.pro@demo-admissions.in',
    mobile: '9848000006',
    password: 'Demo@123',
    landingPage: '/manager/dashboard',
    badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    notes: 'Manages field PRO team, visit diary, and campus visitor tracking.',
  },
  {
    name: 'Suresh Babu',
    role: 'PRO',
    designation: 'Field Public Relations Officer',
    email: 'suresh.babu@demo-admissions.in',
    mobile: '9848000007',
    password: 'Demo@123',
    landingPage: '/user/dashboard',
    badgeColor: 'bg-teal-100 text-teal-800 border-teal-200',
    notes: 'Field visits, visit diary, and visitor pass codes.',
  },
  {
    name: 'Lakshmi Narayana',
    role: 'Data Entry User',
    designation: 'Admission Desk Executive',
    email: 'dataentry@demo-admissions.in',
    mobile: '9848000008',
    password: 'Demo@123',
    landingPage: '/superadmin/leads/individual',
    badgeColor: 'bg-amber-100 text-amber-800 border-amber-200',
    notes: 'Walk-in lead entry, joining form submission, and fee collection.',
  },
];

export default function DemoCredentialsPage() {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // Clipboard API may be unavailable in non-HTTPS contexts
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold mb-2">
              <ShieldCheck className="w-4 h-4" />
              Demo Environment Credentials
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Admissions CRM — Demo Accounts
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Use any account below to sign in and demonstrate role-based dashboards and workflows.
              You can log in using either <strong>Email</strong> or <strong>Mobile Number</strong>.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/auth/login">
              <Button className="inline-flex items-center gap-2">
                <LogIn className="w-4 h-4" />
                Go to Login
              </Button>
            </Link>
          </div>
        </div>

        {/* Credentials Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {DEMO_ACCOUNTS.map((acc) => (
            <Card key={acc.email} className="p-5 bg-white border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                    <Users className="w-4 h-4 text-slate-400" />
                    {acc.name}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">{acc.designation}</p>
                </div>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${acc.badgeColor}`}
                >
                  {acc.role}
                </span>
              </div>

              <p className="text-xs text-slate-600 mb-4">{acc.notes}</p>

              <div className="space-y-2 text-sm bg-slate-50 rounded-lg p-3 border border-slate-100">
                {/* Email */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500 w-20 shrink-0">Email</span>
                  <code className="text-xs sm:text-sm font-mono text-slate-800 truncate flex-1">
                    {acc.email}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopy(acc.email, `${acc.email}:email`)}
                    className="p-1.5 rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 transition-colors"
                    title="Copy email"
                  >
                    {copiedKey === `${acc.email}:email` ? (
                      <Check className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* Mobile */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500 w-20 shrink-0">Mobile</span>
                  <code className="text-xs sm:text-sm font-mono text-slate-800 flex-1">
                    {acc.mobile}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopy(acc.mobile, `${acc.email}:mobile`)}
                    className="p-1.5 rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 transition-colors"
                    title="Copy mobile number"
                  >
                    {copiedKey === `${acc.email}:mobile` ? (
                      <Check className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* Password */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500 w-20 shrink-0 flex items-center gap-1">
                    <KeyRound className="w-3 h-3" />
                    Password
                  </span>
                  <code className="text-xs sm:text-sm font-mono font-semibold text-slate-900 flex-1">
                    {acc.password}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopy(acc.password, `${acc.email}:pw`)}
                    className="p-1.5 rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 transition-colors"
                    title="Copy password"
                  >
                    {copiedKey === `${acc.email}:pw` ? (
                      <Check className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                <span>
                  Landing route: <code className="font-mono text-slate-700">{acc.landingPage}</code>
                </span>
                <Link
                  href="/auth/login"
                  className="text-blue-600 hover:text-blue-700 font-medium inline-flex items-center gap-1"
                >
                  Sign in <ArrowLeft className="w-3 h-3 rotate-180" />
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
