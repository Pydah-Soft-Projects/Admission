'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Home, Eye, EyeOff } from 'lucide-react';
import { authAPI, CRM_FRONTEND_URL } from '@/lib/api';
import { getApiBaseUrl } from '@/lib/runtimeUrls';
import { auth } from '@/lib/auth';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ForgotPasswordModal } from '@/components/auth/ForgotPasswordModal';
import { getFirstAccessiblePage, isEmployeeRole } from '@/constants/permissions';
import type { User } from '@/types';

const loginSchema = z.object({
  email: z.string().min(1, 'Email or Mobile Number is required'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormData = z.infer<typeof loginSchema>;

function getRoleRedirectUrl(user: User): string {
  if (user.roleName === 'Super Admin' || user.roleName === 'Sub Super Admin') {
    return '/superadmin/dashboard';
  }
  if (user.roleName === 'Data Entry User') {
    return '/superadmin/leads/individual';
  }
  if (user.isManager) {
    return '/manager/dashboard';
  }
  if (isEmployeeRole(user.roleName)) {
    return '/user/dashboard';
  }
  if (user.permissions && typeof user.permissions === 'object') {
    const hasAdminAccess = Object.entries(user.permissions).some(
      ([k, v]) =>
        k !== 'allowedSources' &&
        v &&
        typeof v === 'object' &&
        (v as { access?: boolean }).access === true
    );
    if (hasAdminAccess) {
      return getFirstAccessiblePage(user.permissions, user.roleName);
    }
  }
  return '/user/dashboard';
}

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isLoading, setIsLoading] = useState(false);
  const [isVerifying, setIsVerifying] = useState(() => Boolean(searchParams.get('token')));
  const [error, setError] = useState<string | null>(null);
  const [showLoginForm, setShowLoginForm] = useState(() => !searchParams.get('token'));
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  // Handle SSO login flow
  const handleSSOLogin = useCallback(async (encryptedToken: string) => {
    setIsVerifying(true);
    setError(null);

    try {
      // Step 1: Verify token with CRM backend
      const verifyResult = await authAPI.verifySSOToken(encryptedToken);

      if (!verifyResult.success || !verifyResult.valid) {
        throw new Error(verifyResult.message || 'Token validation failed');
      }

      const { userId, role, portalId, expiresAt } = verifyResult.data;

      // Step 2: Check token expiry
      const expiryTime = new Date(expiresAt).getTime();
      if (Date.now() >= expiryTime) {
        throw new Error('Token has expired');
      }

      // Step 3: Create local session via admissions backend
      const sessionData = await authAPI.createSSOSession({
        userId: userId || verifyResult.data?.id,
        email: verifyResult.data?.email,
        role: role || verifyResult.data?.role,
        portalId: portalId || verifyResult.data?.portalId,
        ssoToken: encryptedToken,
      });

      if (!sessionData.success) {
        throw new Error(sessionData.message || 'Failed to create session');
      }

      const { token, user } = sessionData.data || sessionData;

      if (!token || !user) {
        throw new Error('Invalid session data received');
      }

      // Detect optional return/CRM URL parameter if provided by CRM gateway
      const returnUrl = searchParams.get('returnUrl') || searchParams.get('crmUrl') || searchParams.get('redirectUrl');

      // Step 4: Store session with SSO flag
      auth.setAuth(token, { ...user, isSSO: true }, true, returnUrl || CRM_FRONTEND_URL);

      // Step 5: Redirect based on role
      router.push(getRoleRedirectUrl(user));

    } catch (err: unknown) {
      console.error('SSO login error:', err);
      const message = err instanceof Error ? err.message : 'SSO authentication failed. Please try logging in manually.';
      setError(message);
      setShowLoginForm(true);
      // Remove token from URL
      router.replace('/auth/login');
    } finally {
      setIsVerifying(false);
    }
  }, [router, searchParams]);

  // Check for SSO token in URL on mount
  useEffect(() => {
    const token = searchParams.get('token');

    if (token) {
      // Ensure portal-switcher.js CDN is loaded to register <pydah-sso-loader />
      const scriptId = 'pydah-portal-switcher-cdn-script';
      if (typeof document !== 'undefined' && !document.getElementById(scriptId)) {
        const script = document.createElement('script');
        script.id = scriptId;
        script.src = 'https://crm.pydah.edu.in/portal-switcher.js';
        script.async = true;
        script.setAttribute('data-current-portal', 'admissions-crm');
        document.body.appendChild(script);
      }

      // SSO token found - handle SSO login
      handleSSOLogin(token);
    } else {
      // No token - show normal login form
      setShowLoginForm(true);
    }
  }, [searchParams, handleSSOLogin]);

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await authAPI.login(data);

      // Backend returns: { success: true, message: '...', data: { token, user } }
      // Axios extracts response.data, so we get: { success: true, message: '...', data: { token, user } }
      const responseData = response.data || response;
      const token = responseData.token || responseData.data?.token;
      const user = responseData.user || responseData.data?.user;

      if (!token || !user) {
        console.error('Invalid response structure:', response);
        setError('Invalid response from server. Please try again.');
        return;
      }





      
      // Set auth data (regular login - not SSO)
      auth.setAuth(token, user, false);

      // Redirect based on role
      router.push(getRoleRedirectUrl(user));
    } catch (err: unknown) {
      console.error('Login error:', err);
      const errAxios = err as { response?: { status?: number; data?: { message?: string } }; message?: string };
      console.error('Error response:', errAxios.response);
      const status = errAxios.response?.status;
      const serverMessage = errAxios.response?.data?.message;
      let errorMessage: string;
      if (status === 404) {
        const baseUrl = getApiBaseUrl();
        errorMessage = `Backend not reachable (404). Ensure the admissions API is running at ${baseUrl}. Start it with: cd backend-admission && npm run dev`;
      } else if (serverMessage) {
        errorMessage = serverMessage;
      } else {
        errorMessage = errAxios.message || 'Login failed. Please check your credentials and try again.';
      }
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  // Show universal workspace transition loader while verifying SSO token
  if (isVerifying) {
    return <pydah-sso-loader />;
  }

  // Show error state if SSO verification failed and no login form should be shown
  if (error && !showLoginForm) {
    return (
      <div className="min-h-screen flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden bg-[#f9fafb]">
        <div className="text-center relative z-10">
          <div className="max-w-md w-full">
            <Card className="bg-white border border-gray-200 shadow-xl">
              <div className="p-6">
                <p className="text-red-600 mb-4 font-medium">{error}</p>
                <a
                  href={CRM_FRONTEND_URL}
                  className="text-[#ea580c] hover:underline"
                >
                  Return to CRM Portal
                </a>
              </div>
            </Card>
          </div>
        </div>
      </div>
    );
  }



  
  // Show normal login form: Centered card layout with warm palette matching the image
  return (
    <div className="min-h-screen flex items-center justify-center lg:justify-end relative overflow-hidden bg-[#fdfcfb] px-4 sm:px-12 lg:px-24">
      {/* Background Image */}
      <div className="absolute inset-0 z-0">
        <Image
          src="/Admission-cell-login-background.jpg"
          alt="Background"
          fill
          sizes="100vw"
          preload
          className="object-cover"
        />
      </div>

      <div className="relative z-10 w-full max-w-md">
        <Card className="bg-white/75 backdrop-blur-xl border border-white/50 shadow-2xl rounded-3xl p-6 sm:p-8">
          <Link
            href="/"
            className="absolute top-6 left-6 inline-flex p-2 rounded-full hover:bg-black/5 text-[#1e3352]/80 hover:text-[#ea580c] transition-all duration-200 ease-in-out group z-10"
            title="Go to Home"
          >
            <Home className="size-5 group-hover:scale-110" />
          </Link>

          <div className="text-center mb-7 pt-2 flex flex-col items-center">
            <div className="flex items-center justify-center gap-2.5 mb-4 select-none">
              <svg
                viewBox="0 0 100 100"
                className="size-12 shrink-0"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="campo-c-main" x1="30%" y1="0%" x2="35%" y2="100%">
                    <stop offset="0%" stopColor="#52d6ec" />
                    <stop offset="55%" stopColor="#269ce4" />
                    <stop offset="100%" stopColor="#1b5ed4" />
                  </linearGradient>
                  <linearGradient id="campo-c-swoosh" x1="15%" y1="30%" x2="85%" y2="100%">
                    <stop offset="0%" stopColor="#1e6ee0" />
                    <stop offset="100%" stopColor="#123aa3" />
                  </linearGradient>
                  <clipPath id="campo-c-clip">
                    <path d="M 86 24.8 A 44 44 0 1 0 86 75.2 L 66.8 61.8 A 20.5 20.5 0 1 1 66.8 38.2 Z" />
                  </clipPath>
                </defs>
                <g clipPath="url(#campo-c-clip)">
                  <rect x="0" y="0" width="100" height="100" fill="url(#campo-c-main)" />
                  <path
                    d="M 50 50 L 33 61 Q 29 76 37 96 L 100 98 L 100 55 Z"
                    fill="url(#campo-c-swoosh)"
                  />
                </g>
              </svg>
              <div className="flex flex-col items-start text-left leading-[0.95] text-[#0e254b]">
                <span className="text-[22px] font-extrabold! tracking-tight">CAMPO</span>
                <span className="text-[22px] font-extrabold! tracking-tight">GROUP</span>
              </div>
            </div>
            <h2 className="text-2xl font-bold! tracking-tight">
              <span className="text-[#ea580c]">Admissions</span> <span className="text-[#0e254b]">Portal</span>
            </h2>
            <p className="mt-1 text-sm text-slate-700 font-medium">Sign in to your account</p>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl">
              <p className="text-sm text-red-600 font-medium">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <Input
              label={<span className="text-[#1e3352]">Email or Mobile Number</span>}
              type="text"
              placeholder="Enter email or mobile number"
              error={errors.email?.message}
              {...register('email')}
              className="bg-white/90 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-orange-500/50"
            />

            <Input
              label={<span className="text-[#1e3352]">Password</span>}
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter your password"
              error={errors.password?.message}
              {...register('password')}
              className="bg-white/90 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-orange-500/50"
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="p-1.5 text-[#1e3352]/80 hover:text-[#0e254b] transition-colors focus:outline-none"
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="size-5" />
                  ) : (
                    <Eye className="size-5" />
                  )}
                </button>
              }
            />

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowForgotPassword(true)}
                className="text-sm font-semibold text-[#ea580c] hover:text-orange-700 hover:underline transition-colors"
              >
                Forgot Password?
              </button>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={isLoading}
              className="w-full rounded-xl bg-[#f95700] hover:bg-[#ea580c] shadow-md shadow-orange-500/20 transition-all py-3.5 text-base font-bold! text-white border-none"
            >
              {isLoading ? 'Signing In...' : 'Sign In'}
            </Button>
          </form>
        </Card>
      </div>

      {/* Forgot Password Modal */}
      <ForgotPasswordModal
        isOpen={showForgotPassword}
        onClose={() => setShowForgotPassword(false)}
      />
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden bg-[#f9fafb]">
        <div className="text-center relative z-10">
          <div className="animate-spin rounded-full size-12 border-b-2 border-[#ea580c] mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    }>
      <LoginPageContent />
    </Suspense>
  );
}
