import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, User } from 'lucide-react';

interface LoginScreenProps {
  onAuthenticated: (token: string, username: string) => void;
}

interface AuthStatusResponse {
  configured: boolean;
  mode: 'env' | 'claimed' | 'setup_required';
  expectedUsername: string;
}

interface AuthPostResponse {
  token?: string;
  username?: string;
  error?: string;
  code?: string;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onAuthenticated }) => {
  const [statusLoading, setStatusLoading] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/auth', { cache: 'no-store' })
      .then(async (res) => {
        const text = await res.text();
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}: ${text.slice(0, 120)}`);
        }
        return JSON.parse(text) as AuthStatusResponse;
      })
      .then((data) => {
        if (!active) return;
        setSetupRequired(!data.configured);
        if (data.expectedUsername) {
          setUsername(data.expectedUsername);
        }
      })
      .catch((err) => {
        if (!active) return;
        setSetupRequired(false);
        const detail = err instanceof Error ? err.message : '';
        setError(`Không thể kết nối dịch vụ đăng nhập máy chủ (/api/auth). ${detail}`);
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const postAuth = async (
    action: 'setup' | 'login',
    cleanUser: string,
    rawPass: string
  ): Promise<{ ok: boolean; status: number; data: AuthPostResponse }> => {
    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({ action, username: cleanUser, password: rawPass }),
    });

    const raw = await res.text();
    let data: AuthPostResponse = {};
    try {
      data = JSON.parse(raw) as AuthPostResponse;
    } catch {
      throw new Error(`Máy chủ xác thực không phản hồi JSON hợp lệ (HTTP ${res.status}).`);
    }
    return { ok: res.ok, status: res.status, data };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUser = username.trim();
    if (!cleanUser || !password) {
      setError('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const initialAction: 'setup' | 'login' = setupRequired ? 'setup' : 'login';
      let result = await postAuth(initialAction, cleanUser, password);

      // If setup was already claimed earlier (e.g. another instance/earlier session),
      // immediately switch to Login mode and verify the submitted credentials!
      if (
        initialAction === 'setup' &&
        !result.ok &&
        (result.data.code === 'already_configured' ||
          result.data.error?.includes('kích hoạt trước đó'))
      ) {
        setSetupRequired(false);
        result = await postAuth('login', cleanUser, password);
      }

      if (!result.ok || !result.data.token) {
        if (result.data.code === 'setup_required') {
          setSetupRequired(true);
        }
        throw new Error(result.data.error || 'Đăng nhập thất bại.');
      }

      onAuthenticated(result.data.token, result.data.username || cleanUser);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi kết nối đăng nhập.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
        <div className="bg-slate-950 px-6 py-5 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-800 flex items-center justify-center text-white shrink-0">
              {setupRequired ? <KeyRound className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
            </div>
            <div>
              <h1 className="font-display font-bold text-lg text-white">
                FPP Workforce &amp; Contractor
              </h1>
              <p className="text-xs text-slate-400">
                Hệ thống Quản trị Nhân sự, Định biên &amp; Nhà thầu (FPP1 &amp; FPP2)
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {statusLoading ? (
            <div className="py-8 text-center text-xs text-slate-500">
              Đang kiểm tra trạng thái xác thực...
            </div>
          ) : (
            <>
              <div>
                <h2 className="font-display font-bold text-base text-slate-900">
                  {setupRequired
                    ? 'Kích hoạt mật khẩu quản trị lần đầu'
                    : 'Đăng nhập hệ thống'}
                </h2>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  {setupRequired
                    ? 'Chưa phát hiện biến môi trường mật khẩu. Nhập tài khoản và mật khẩu để kích hoạt lần đầu (khuyến nghị cấu hình ADMIN_USERNAME & ADMIN_PASSWORD trong Secrets / Vercel Environment Variables).'
                    : 'Vui lòng nhập tài khoản quản trị để truy cập Dashboard, xuất báo cáo và đồng bộ dữ liệu.'}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Tên đăng nhập (User)
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      autoComplete="username"
                      placeholder="admin"
                      className="w-full pl-9 pr-3 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Mật khẩu (Password)
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete={setupRequired ? 'new-password' : 'current-password'}
                      placeholder="Nhập mật khẩu"
                      className="w-full pl-9 pr-10 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-teal-900 rounded-lg hover:bg-teal-800 disabled:opacity-50 transition-colors"
                >
                  {submitting
                    ? 'Đang xác thực...'
                    : setupRequired
                      ? 'Kích hoạt & Đăng nhập'
                      : 'Đăng nhập Dashboard'}
                </button>

                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setSetupRequired((prev) => !prev);
                      setError(null);
                    }}
                    className="text-xs font-medium text-teal-900 hover:text-teal-700 underline underline-offset-2"
                  >
                    {setupRequired
                      ? 'Đã kích hoạt trước đó? Chuyển sang Đăng nhập'
                      : 'Chưa kích hoạt lần đầu? Chuyển sang Kích hoạt'}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
