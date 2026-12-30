import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  ShieldCheck,
  Trash2,
} from 'lucide-react';

export const USER_GEMINI_KEY_STORAGE = 'chronos_user_gemini_api_key';
// Legacy key purged on mount/logout; admin session now uses HttpOnly cookie only.
export const LEGACY_ADMIN_TOKEN_STORAGE = 'chronos_admin_token';

export type AiActiveAuthMode = 'admin' | 'byok' | 'locked';

export interface AiAuthState {
  loading: boolean;
  authenticated: boolean;
  email: string | null;
  name: string | null;
  picture: string | null;
  expiresAt: number | null;
  adminEmail: string;
  googleClientId: string | null;
  serverKeyConfigured: boolean;
  passcodeEnabled: boolean;
  adminToken?: string | null;
  userApiKey: string;
  activeMode: AiActiveAuthMode;
}

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleIdApi {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      theme?: 'outline' | 'filled_blue' | 'filled_black';
      size?: 'large' | 'medium' | 'small';
      shape?: 'rectangular' | 'pill';
      text?: 'signin_with' | 'continue_with' | 'signin';
      width?: number;
      locale?: string;
    }
  ) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleIdApi;
      };
    };
  }
}

let googleGsiPromise: Promise<GoogleIdApi | null> | null = null;

function loadGoogleIdentityScript(): Promise<GoogleIdApi | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  if (googleGsiPromise) return googleGsiPromise;

  googleGsiPromise = new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(window.google?.accounts?.id ?? null), {
        once: true,
      });
      existing.addEventListener('error', () => {
        googleGsiPromise = null;
        resolve(null);
      }, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(window.google?.accounts?.id ?? null);
    script.onerror = () => {
      googleGsiPromise = null;
      resolve(null);
    };
    document.head.appendChild(script);
  });

  return googleGsiPromise;
}

function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (trimmed.length <= 6) return '••••••';
  return `••••${trimmed.slice(-4)}`;
}

interface GeminiAiAuthGateProps {
  auth: AiAuthState;
  onAuthChange: (next: AiAuthState) => void;
  onNotifyError?: (message: string | null) => void;
}

export const GeminiAiAuthGate: React.FC<GeminiAiAuthGateProps> = ({
  auth,
  onAuthChange,
  onNotifyError,
}) => {
  const [keyDraft, setKeyDraft] = useState<string>(auth.userApiKey);
  const [showKey, setShowKey] = useState(false);
  const [rememberKey, setRememberKey] = useState(false);
  const [showByokEditor, setShowByokEditor] = useState(false);
  const [showSetupHint, setShowSetupHint] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [gsiLoadFailed, setGsiLoadFailed] = useState(false);
  const googleBtnRef = useRef<HTMLDivElement | null>(null);
  const authRef = useRef(auth);
  authRef.current = auth;

  useEffect(() => {
    setKeyDraft(auth.userApiKey);
  }, [auth.userApiKey]);

  // Purge any legacy admin token stored in localStorage by older builds
  useEffect(() => {
    try {
      window.localStorage.removeItem(LEGACY_ADMIN_TOKEN_STORAGE);
    } catch {
      // ignore storage errors
    }
  }, []);

  const setError = (msg: string | null) => {
    setLocalError(msg);
    onNotifyError?.(msg);
  };

  const handleGoogleCredential = async (credential: string | undefined) => {
    if (!credential) {
      setError('Google không trả về thông tin xác thực.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const resp = await fetch('/api/ai/auth', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'google', credential }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        email?: string;
        name?: string | null;
        picture?: string | null;
        expiresAt?: number;
        error?: string;
      };
      if (!resp.ok || !data.ok || !data.email) {
        setError(data.error || 'Đăng nhập Admin bằng Google thất bại.');
        return;
      }
      try {
        window.localStorage.removeItem(LEGACY_ADMIN_TOKEN_STORAGE);
      } catch {
        // ignore storage errors
      }
      const cur = authRef.current;
      onAuthChange({
        ...cur,
        loading: false,
        authenticated: true,
        email: data.email,
        name: data.name ?? null,
        picture: data.picture ?? null,
        expiresAt: data.expiresAt ?? null,
        adminToken: null,
        activeMode: cur.serverKeyConfigured ? 'admin' : cur.userApiKey ? 'byok' : 'admin',
      });
      setShowByokEditor(false);
    } catch {
      setError('Không thể kết nối tới máy chủ xác thực /api/ai/auth.');
    } finally {
      setSubmitting(false);
    }
  };

  // Lazily load and render Google Sign-In button only when googleClientId is present and locked or editing
  useEffect(() => {
    const shouldRender = Boolean(auth.googleClientId) && (auth.activeMode === 'locked' || showByokEditor);
    if (!shouldRender || !auth.googleClientId) return;

    let cancelled = false;
    setGsiLoadFailed(false);
    void loadGoogleIdentityScript().then((gsi) => {
      if (cancelled) return;
      if (!gsi || !googleBtnRef.current) {
        if (!gsi) setGsiLoadFailed(true);
        return;
      }
      googleBtnRef.current.innerHTML = '';
      gsi.initialize({
        client_id: auth.googleClientId!,
        callback: (res) => {
          void handleGoogleCredential(res.credential);
        },
        auto_select: false,
        cancel_on_tap_outside: true,
      });
      gsi.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'medium',
        shape: 'pill',
        text: 'signin_with',
        locale: 'vi',
        width: 240,
      });
    });

    return () => {
      cancelled = true;
    };
  }, [auth.googleClientId, auth.activeMode, showByokEditor]);

  const handlePasscodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const resp = await fetch('/api/ai/auth', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'passcode', passcode: passcode.trim() }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        email?: string;
        name?: string | null;
        picture?: string | null;
        expiresAt?: number;
        error?: string;
      };
      if (!resp.ok || !data.ok || !data.email) {
        setError(data.error || 'Mã Admin không chính xác.');
        return;
      }
      try {
        window.localStorage.removeItem(LEGACY_ADMIN_TOKEN_STORAGE);
      } catch {
        // ignore
      }
      setPasscode('');
      setShowByokEditor(false);
      onAuthChange({
        ...auth,
        loading: false,
        authenticated: true,
        email: data.email,
        name: data.name ?? 'Admin',
        picture: data.picture ?? null,
        expiresAt: data.expiresAt ?? null,
        adminToken: null,
        activeMode: 'admin',
      });
    } catch {
      setError('Không thể xác thực mã Admin.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogoutAdmin = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await fetch('/api/ai/auth', {
        method: 'DELETE',
        credentials: 'same-origin',
      });
    } catch {
      // ignore network error on logout cleanup
    } finally {
      try {
        window.localStorage.removeItem(LEGACY_ADMIN_TOKEN_STORAGE);
      } catch {
        // ignore
      }
      const nextMode: AiActiveAuthMode = auth.userApiKey.trim().length >= 16 ? 'byok' : 'locked';
      onAuthChange({
        ...auth,
        authenticated: false,
        email: null,
        name: null,
        picture: null,
        expiresAt: null,
        adminToken: null,
        activeMode: nextMode,
      });
      setSubmitting(false);
    }
  };

  const handleApplyByokKey = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = keyDraft.trim();
    if (cleaned.length < 16 || /[\s\r\n]/.test(cleaned)) {
      setError('API Key không hợp lệ (cần ít nhất 16 ký tự và không có khoảng trắng).');
      return;
    }
    setError(null);
    try {
      if (rememberKey) {
        window.localStorage.setItem(USER_GEMINI_KEY_STORAGE, cleaned);
      } else {
        window.localStorage.removeItem(USER_GEMINI_KEY_STORAGE);
      }
    } catch {
      // ignore
    }
    onAuthChange({
      ...auth,
      userApiKey: cleaned,
      activeMode: 'byok',
    });
    setShowByokEditor(false);
  };

  const handleClearByokKey = () => {
    setKeyDraft('');
    setError(null);
    try {
      window.localStorage.removeItem(USER_GEMINI_KEY_STORAGE);
    } catch {
      // ignore
    }
    const nextMode: AiActiveAuthMode = auth.authenticated && auth.serverKeyConfigured ? 'admin' : 'locked';
    onAuthChange({
      ...auth,
      userApiKey: '',
      activeMode: nextMode,
    });
    setShowByokEditor(false);
  };

  if (auth.loading) {
    return (
      <div className="rounded-lg border border-indigo-400/25 bg-[var(--ux-surface)]/70 px-3 py-2 text-[11px] text-[var(--ux-ink-2)]">
        Đang kiểm tra quyền truy cập Gemini AI...
      </div>
    );
  }

  // Unlocked compact status bar
  if (auth.activeMode !== 'locked' && !showByokEditor) {
    const isAdminMode = auth.activeMode === 'admin';
    return (
      <div
        data-testid="gemini-ai-auth-status"
        className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-[11px] ${
          isAdminMode
            ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
            : 'border-indigo-400/35 bg-indigo-500/10 text-indigo-900 dark:text-indigo-200'
        }`}
      >
        <div className="inline-flex items-center gap-1.5 font-medium min-w-0">
          {isAdminMode ? (
            <>
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span className="truncate">
                Admin · <strong>{auth.email}</strong> (Key máy chủ)
              </span>
            </>
          ) : (
            <>
              <KeyRound className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <span className="truncate font-mono">
                Key cá nhân · {maskApiKey(auth.userApiKey)}
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {isAdminMode ? (
            <>
              <button
                type="button"
                onClick={() => setShowByokEditor(true)}
                className="rounded-md border border-emerald-500/35 bg-[var(--ux-surface)]/85 px-2 py-0.5 text-[10px] font-semibold text-[var(--ux-ink)] hover:border-emerald-500 cursor-pointer"
              >
                Dùng Key cá nhân
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleLogoutAdmin()}
                data-testid="gemini-ai-admin-logout-btn"
                className="inline-flex items-center gap-1 rounded-md border border-[var(--ux-line)] bg-[var(--ux-surface)]/85 px-2 py-0.5 text-[10px] font-semibold text-[var(--ux-ink-2)] hover:text-[var(--ux-ink)] cursor-pointer"
              >
                <LogOut className="h-3 w-3" />
                Đăng xuất
              </button>
            </>
          ) : (
            <>
              {auth.authenticated && auth.serverKeyConfigured ? (
                <button
                  type="button"
                  onClick={() =>
                    onAuthChange({
                      ...auth,
                      activeMode: 'admin',
                    })
                  }
                  className="rounded-md border border-emerald-500/35 bg-[var(--ux-surface)]/85 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 cursor-pointer"
                >
                  Chuyển về Admin
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowByokEditor(true)}
                  className="rounded-md border border-indigo-400/35 bg-[var(--ux-surface)]/85 px-2 py-0.5 text-[10px] font-semibold text-[var(--ux-ink)] cursor-pointer"
                >
                  Đăng nhập Admin
                </button>
              )}
              <button
                type="button"
                data-testid="gemini-ai-clear-key-btn"
                onClick={handleClearByokKey}
                className="inline-flex items-center gap-1 rounded-md border border-rose-400/35 bg-[var(--ux-surface)]/85 px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:text-rose-300 hover:border-rose-400 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
                Xóa key
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  // Locked Gate OR Key/Admin Switcher
  return (
    <div
      data-testid="gemini-ai-auth-gate"
      className="rounded-xl border border-amber-500/35 bg-[var(--ux-surface)]/90 p-3.5 space-y-3 text-xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="inline-flex items-center gap-1.5 font-semibold text-[var(--ux-ink)]">
            <ShieldCheck className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <span>
              {auth.activeMode === 'locked'
                ? 'Cần xác thực để dùng Gemini AI Auto-Planner'
                : 'Đổi chế độ xác thực Gemini AI'}
            </span>
          </div>
          <p className="text-[11px] text-[var(--ux-ink-2)]">
            Key máy chủ được bảo vệ riêng cho Admin{' '}
            <strong className="font-mono text-[var(--ux-ink)]">{auth.adminEmail}</strong>. Người dùng khác có thể tự nhập Gemini API Key cá nhân miễn phí để dùng trực tiếp.
          </p>
        </div>
        {auth.activeMode !== 'locked' && (
          <button
            type="button"
            onClick={() => setShowByokEditor(false)}
            className="text-[11px] font-medium text-[var(--ux-ink-2)] hover:text-[var(--ux-ink)] cursor-pointer"
          >
            Đóng
          </button>
        )}
      </div>

      {localError && (
        <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-700 dark:text-rose-300">
          {localError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Option 1: Admin Google Sign-In */}
        <div className="rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface)]/75 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[var(--ux-ink)] inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              Cách 1 · Đăng nhập Admin
            </span>
            <span className="font-mono text-[10px] text-[var(--ux-ink-3)]">{auth.adminEmail}</span>
          </div>

          {auth.authenticated ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-emerald-700 dark:text-emerald-300 font-medium">
                Đã đăng nhập: {auth.email}
              </span>
              <div className="flex items-center gap-1.5">
                {auth.serverKeyConfigured && (
                  <button
                    type="button"
                    onClick={() => {
                      onAuthChange({ ...auth, activeMode: 'admin' });
                      setShowByokEditor(false);
                    }}
                    className="rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                  >
                    Dùng Key máy chủ
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleLogoutAdmin()}
                  className="rounded-md border border-[var(--ux-line)] px-2 py-1 text-[11px] text-[var(--ux-ink-2)] cursor-pointer"
                >
                  Đăng xuất
                </button>
              </div>
            </div>
          ) : auth.googleClientId ? (
            <div className="space-y-2">
              <div ref={googleBtnRef} className="min-h-[36px]" />
              {gsiLoadFailed && (
                <p className="text-[11px] text-amber-700 dark:text-amber-300">
                  Không tải được nút Google Sign-In. Kiểm tra trình chặn quảng cáo hoặc mạng rồi thử lại.
                </p>
              )}
              {!auth.serverKeyConfigured && (
                <p className="text-[11px] text-amber-700 dark:text-amber-300">
                  Lưu ý: máy chủ chưa có GEMINI_API_KEY nên sau khi đăng nhập vẫn cần Key cá nhân.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-1.5 text-[11px]">
              <p className="text-[var(--ux-ink-2)]">
                Chưa bật Google Sign-In trên máy chủ (thiếu biến <code className="font-mono text-[10px] px-1 rounded bg-slate-500/15">GOOGLE_CLIENT_ID</code>).
              </p>
              <button
                type="button"
                onClick={() => setShowSetupHint((v) => !v)}
                className="inline-flex items-center gap-1 font-medium text-indigo-700 dark:text-indigo-300 hover:underline cursor-pointer"
              >
                {showSetupHint ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                Xem hướng dẫn bật nhanh
              </button>
              {showSetupHint && (
                <div className="rounded-md border border-indigo-400/25 bg-indigo-500/8 p-2 space-y-1 text-[10px] text-[var(--ux-ink-2)]">
                  <div>
                    1. Vào Google Cloud Console → OAuth 2.0 Client ID (Web application).
                  </div>
                  <div>
                    2. Authorized JS origins:{' '}
                    <code className="font-mono">https://thuanlevan.vercel.app</code>,{' '}
                    <code className="font-mono">http://localhost:3000</code>
                  </div>
                  <div>
                    3. Đặt biến <code className="font-mono">GOOGLE_CLIENT_ID</code> vào Vercel &amp; file <code className="font-mono">.env</code> rồi redeploy.
                  </div>
                </div>
              )}
            </div>
          )}

          {auth.passcodeEnabled && !auth.authenticated && (
            <form onSubmit={(e) => void handlePasscodeSubmit(e)} className="flex gap-1.5 pt-2 border-t border-[var(--ux-line)]">
              <input
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Hoặc nhập mã Admin..."
                className="flex-1 min-w-0 rounded-md border border-[var(--ux-line-2)] bg-[var(--ux-surface)] px-2.5 py-1 text-[11px]"
              />
              <button
                type="submit"
                disabled={submitting || !passcode.trim()}
                className="rounded-md bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
              >
                Xác thực
              </button>
            </form>
          )}
        </div>

        {/* Option 2: BYOK Personal Gemini API Key */}
        <form
          onSubmit={handleApplyByokKey}
          className="rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface)]/75 p-3 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[var(--ux-ink)] inline-flex items-center gap-1.5">
              <KeyRound className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              Cách 2 · Tự nhập Gemini API Key
            </span>
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[10px] font-medium text-indigo-700 dark:text-indigo-300 hover:underline"
            >
              Lấy key miễn phí
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <div className="relative flex items-center">
            <input
              type={showKey ? 'text' : 'password'}
              data-testid="gemini-ai-byok-input"
              value={keyDraft}
              onChange={(e) => setKeyDraft(e.target.value)}
              placeholder="Dán Gemini API Key của bạn (AIza...)"
              autoComplete="off"
              className="w-full rounded-lg border border-indigo-400/35 bg-[var(--ux-surface)] pl-3 pr-9 py-1.5 text-xs font-mono outline-none focus:border-indigo-500"
            />
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              aria-label={showKey ? 'Ẩn API key' : 'Hiện API key'}
              className="absolute right-2 text-[var(--ux-ink-3)] hover:text-[var(--ux-ink)] cursor-pointer"
            >
              {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ux-ink-2)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberKey}
                onChange={(e) => setRememberKey(e.target.checked)}
                className="accent-indigo-500"
              />
              <span>Lưu trên trình duyệt này</span>
            </label>

            <div className="flex items-center gap-1.5">
              {auth.userApiKey && (
                <button
                  type="button"
                  data-testid="gemini-ai-clear-key-btn"
                  onClick={handleClearByokKey}
                  className="inline-flex items-center gap-1 rounded-md border border-rose-400/35 px-2.5 py-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300 hover:border-rose-400 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  Xóa key
                </button>
              )}
              <button
                type="submit"
                data-testid="gemini-ai-byok-submit-btn"
                className="rounded-md bg-indigo-600 hover:bg-indigo-500 px-3 py-1 text-[11px] font-bold text-white cursor-pointer"
              >
                Mở khóa bằng Key này
              </button>
            </div>
          </div>

          <p className="text-[10px] text-[var(--ux-ink-3)]">
            Key chỉ lưu cục bộ trên trình duyệt của bạn (nếu chọn lưu) và gửi qua header HTTPS tới proxy — tuyệt đối không ghi log hay rơi về Key máy chủ.
          </p>
        </form>
      </div>
    </div>
  );
};
