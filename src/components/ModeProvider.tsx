'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Eye, KeyRound, Lock, Share2, ShieldCheck } from 'lucide-react';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { Input } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';

export type AppMode = 'admin' | 'view';

interface ModeContextValue {
  mode: AppMode;
  isAdmin: boolean;
  loading: boolean;
  openUnlockModal: () => void;
  lockToViewMode: () => Promise<void>;
  copyShareLink: () => void;
}

const ModeContext = createContext<ModeContextValue>({
  mode: 'view',
  isAdmin: false,
  loading: true,
  openUnlockModal: () => {},
  lockToViewMode: async () => {},
  copyShareLink: () => {},
});

export function useAppMode() {
  return useContext(ModeContext);
}

export function ModeProvider({ children }: { children: React.ReactNode }) {
  const { toast } = useToast();
  const [serverAdmin, setServerAdmin] = useState(false);
  const [forcedView, setForcedView] = useState(false);
  const [loading, setLoading] = useState(true);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [unlockError, setUnlockError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [codeModalOpen, setCodeModalOpen] = useState(false);
  const [accessCode, setAccessCode] = useState('');
  const [deviceName, setDeviceName] = useState('');
  const [codeError, setCodeError] = useState('');
  const [codeSubmitting, setCodeSubmitting] = useState(false);

  const checkMode = useCallback(async () => {
    try {
      const params = new URLSearchParams(window.location.search);
      const isViewParam = params.get('mode') === 'view';
      setForcedView(isViewParam);

      const res = await fetch('/api/mode', { cache: 'no-store' });
      const data = await res.json();
      setServerAdmin(data.mode === 'admin');
    } catch {
      setServerAdmin(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkMode();
  }, [checkMode]);

  const mode: AppMode = serverAdmin && !forcedView ? 'admin' : 'view';
  const isAdmin = mode === 'admin';

  // Intercept mutating API responses (403 VIEW_ONLY_MODE) globally
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const originalFetch = window.fetch.bind(window);

    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const res = await originalFetch(input, init);
      if (res.status === 401) {
        try {
          const cloned = res.clone();
          const data = await cloned.json();
          if (data?.code === 'NO_SESSION') {
            setCodeModalOpen(true);
          }
        } catch {
          /* ignore non-JSON 401 */
        }
      } else if (res.status === 403) {
        try {
          const cloned = res.clone();
          const data = await cloned.json();
          if (data?.code === 'VIEW_ONLY_MODE') {
            toast('Đang ở Chế độ xem (Chỉ đọc). Vui lòng mở khóa Quản lý để thao tác.', 'error');
            setUnlockOpen(true);
          }
        } catch {
          /* ignore non-JSON 403 */
        }
      }
      return res;
    };

    const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = accessCode.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setCodeError('Vui lòng nhập đủ 6 chữ số.');
      return;
    }
    setCodeSubmitting(true);
    setCodeError('');
    try {
      const res = await fetch('/api/auth/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: cleaned, deviceName: deviceName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCodeError(data.message || 'Mã xác thực không hợp lệ.');
        return;
      }
      setAccessCode('');
      setCodeModalOpen(false);
      toast('Đã xác thực phiên 12 giờ thành công.', 'success');
      window.location.reload();
    } catch {
      setCodeError('Không thể kết nối máy chủ.');
    } finally {
      setCodeSubmitting(false);
    }
  };

  return () => {
      window.fetch = originalFetch;
    };
  }, [toast]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setUnlockError('Vui lòng nhập mật khẩu quản lý.');
      return;
    }
    setSubmitting(true);
    setUnlockError('');
    try {
      const res = await fetch('/api/mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setUnlockError(data.message || 'Mật khẩu không đúng.');
        return;
      }
      setServerAdmin(true);
      setForcedView(false);
      const url = new URL(window.location.href);
      if (url.searchParams.has('mode')) {
        url.searchParams.delete('mode');
        window.history.replaceState({}, '', url.toString());
      }
      setPassword('');
      setUnlockOpen(false);
      toast('Đã mở khóa Chế độ quản lý.', 'success');
    } catch {
      setUnlockError('Không thể kết nối máy chủ.');
    } finally {
      setSubmitting(false);
    }
  };

  const lockToViewMode = async () => {
    try {
      await fetch('/api/mode', { method: 'DELETE' });
      setServerAdmin(false);
      toast('Đã chuyển sang Chế độ xem (Chỉ đọc).', 'info');
    } catch {
      toast('Lỗi khi chuyển chế độ.', 'error');
    }
  };

  const copyShareLink = () => {
    try {
      const url = new URL(window.location.origin + '/lich-tiem');
      url.searchParams.set('mode', 'view');
      navigator.clipboard.writeText(url.toString());
      toast('Đã sao chép link Chế độ xem để chia sẻ.', 'success');
    } catch {
      toast('Không thể sao chép link.', 'error');
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = accessCode.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setCodeError('Vui lòng nhập đủ 6 chữ số.');
      return;
    }
    setCodeSubmitting(true);
    setCodeError('');
    try {
      const res = await fetch('/api/auth/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: cleaned, deviceName: deviceName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCodeError(data.message || 'Mã xác thực không hợp lệ.');
        return;
      }
      setAccessCode('');
      setCodeModalOpen(false);
      toast('Đã xác thực phiên 12 giờ thành công.', 'success');
      window.location.reload();
    } catch {
      setCodeError('Không thể kết nối máy chủ.');
    } finally {
      setCodeSubmitting(false);
    }
  };

  return (
    <ModeContext.Provider
      value={{
        mode,
        isAdmin,
        loading,
        openUnlockModal: () => {
          setUnlockError('');
          setPassword('');
          setUnlockOpen(true);
        },
        lockToViewMode,
        copyShareLink,
      }}
    >
      {children}

      <Modal
        open={unlockOpen}
        onClose={() => setUnlockOpen(false)}
        title="Mở khóa Chế độ Quản lý"
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleUnlock} className="space-y-4">
          <p className="text-xs leading-relaxed text-ink-soft">
            Trang web hiện đang ở <strong>Chế độ xem (Chỉ đọc)</strong>. Nhập mật khẩu quản lý để
            được phép thao tác và chỉnh sửa tất cả các mục.
          </p>
          <div>
            <label className="mb-1 block text-xs font-bold text-ink-soft">Mật khẩu quản lý</label>
            <Input
              type="password"
              autoFocus
              placeholder="Nhập mật khẩu..."
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {unlockError && (
              <p className="mt-1.5 text-xs font-semibold text-rose-600">{unlockError}</p>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setUnlockOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" loading={submitting} icon={<KeyRound className="h-4 w-4" />}>
              Mở khóa
            </Button>
          </div>
        </form>
      </Modal>
      <Modal
        open={codeModalOpen}
        onClose={() => setCodeModalOpen(false)}
        title="Nhập mã truy cập 6 số"
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleVerifyCode} className="space-y-4">
          <p className="text-xs leading-relaxed text-ink-soft">
            Phiên truy cập dữ liệu yêu cầu <strong>mã 6 số</strong> (có hiệu lực trong 12 giờ).
          </p>
          <div>
            <label className="mb-1 block text-xs font-bold text-ink-soft">Mã 6 số *</label>
            <Input
              inputMode="numeric"
              maxLength={6}
              autoFocus
              placeholder="VD: 123456"
              value={accessCode}
              onChange={(e) => setAccessCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="text-center font-mono text-lg font-black tracking-widest"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-ink-soft">Tên thiết bị (tùy chọn)</label>
            <Input
              placeholder="VD: Máy quầy tiếp nhận"
              value={deviceName}
              onChange={(e) => setDeviceName(e.target.value)}
            />
            {codeError && <p className="mt-1.5 text-xs font-semibold text-rose-600">{codeError}</p>}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCodeModalOpen(false)}>
              Đóng
            </Button>
            <Button type="submit" variant="primary" loading={codeSubmitting} icon={<KeyRound className="h-4 w-4" />}>
              Xác nhận
            </Button>
          </div>
        </form>
      </Modal>
    </ModeContext.Provider>
  );
}

/**
 * Guards all pages except `/lich-tiem` when in View-Only Mode:
 * - Allows browsing: tabs, search/filter bars, pagination, table sort headers, links.
 * - Blocks all editing/mutating interactions (forms, file inputs, action buttons)
 *   and prompts the user for the Management password.
 */
export function ViewOnlyGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isAdmin, loading, openUnlockModal } = useAppMode();
  const { toast } = useToast();
  const containerRef = useRef<HTMLDivElement>(null);

  const isFreePage = pathname === '/lich-tiem';
  const isLocked = !loading && !isAdmin && !isFreePage;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !isLocked) return;

    const isAllowedControl = (target: HTMLElement | null): boolean => {
      if (!target) return false;
      // Allow tab switching, pagination, filter/search bar, sort headers, links, and the unlock banner itself
      if (target.closest('[data-view-allow="true"]')) return true;
      if (target.closest('[role="tablist"]')) return true;
      if (target.closest('[data-pagination="true"]')) return true;
      if (target.closest('[data-filter-bar="true"]')) {
        // Inside filter bar, allow inputs/selects (search/filter), but still block action buttons like "Thêm", "Nhập Excel"
        const btn = target.closest('button');
        if (!btn) return true;
        const txt = (btn.textContent || '').toLowerCase();
        if (txt.includes('làm mới') || txt.includes('reset') || txt.includes('tìm')) return true;
        return false;
      }
      if (target.closest('thead th button')) return true;
      if (target.closest('a[href]')) return true;
      return false;
    };

    const blockAction = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      // For clicks, only intercept interactive elements (buttons, inputs, selects, textareas, labels for files)
      const interactive = target.closest('button, input, select, textarea, label, [role="button"]') as HTMLElement | null;
      if (!interactive) return;
      if (isAllowedControl(interactive)) return;

      e.preventDefault();
      e.stopPropagation();
      toast('Chế độ xem (Chỉ đọc): Nhập mật khẩu Quản lý để thao tác và chỉnh sửa.', 'info');
      openUnlockModal();
    };

    const blockSubmit = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      toast('Chế độ xem (Chỉ đọc): Nhập mật khẩu Quản lý để thao tác và chỉnh sửa.', 'info');
      openUnlockModal();
    };

    el.addEventListener('click', blockAction, true);
    el.addEventListener('change', blockAction, true);
    el.addEventListener('submit', blockSubmit, true);

    const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = accessCode.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setCodeError('Vui lòng nhập đủ 6 chữ số.');
      return;
    }
    setCodeSubmitting(true);
    setCodeError('');
    try {
      const res = await fetch('/api/auth/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: cleaned, deviceName: deviceName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCodeError(data.message || 'Mã xác thực không hợp lệ.');
        return;
      }
      setAccessCode('');
      setCodeModalOpen(false);
      toast('Đã xác thực phiên 12 giờ thành công.', 'success');
      window.location.reload();
    } catch {
      setCodeError('Không thể kết nối máy chủ.');
    } finally {
      setCodeSubmitting(false);
    }
  };

  return () => {
      el.removeEventListener('click', blockAction, true);
      el.removeEventListener('change', blockAction, true);
      el.removeEventListener('submit', blockSubmit, true);
    };
  }, [isLocked, openUnlockModal, toast]);

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = accessCode.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setCodeError('Vui lòng nhập đủ 6 chữ số.');
      return;
    }
    setCodeSubmitting(true);
    setCodeError('');
    try {
      const res = await fetch('/api/auth/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: cleaned, deviceName: deviceName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCodeError(data.message || 'Mã xác thực không hợp lệ.');
        return;
      }
      setAccessCode('');
      setCodeModalOpen(false);
      toast('Đã xác thực phiên 12 giờ thành công.', 'success');
      window.location.reload();
    } catch {
      setCodeError('Không thể kết nối máy chủ.');
    } finally {
      setCodeSubmitting(false);
    }
  };

  return (
    <div ref={containerRef} className="relative z-10 h-full flex flex-col gap-3">
      {isLocked && (
        <div
          data-view-allow="true"
          className="print:hidden flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-2.5 text-xs text-amber-900 shadow-sm"
        >
          <div className="flex items-center gap-2 font-semibold">
            <Lock className="h-4 w-4 text-amber-600 shrink-0" />
            <span>
              Đang ở <strong>Chế độ xem (Chỉ đọc)</strong> — Mục này chỉ được xem, cần mật khẩu Quản lý để thao tác và chỉnh sửa.
            </span>
          </div>
          <Button
            variant="primary"
            size="sm"
            icon={<KeyRound className="h-3.5 w-3.5" />}
            onClick={openUnlockModal}
          >
            Mở khóa Quản lý
          </Button>
        </div>
      )}
      <div className="flex-1 min-h-0">{children}</div>
    </div>
  );
}

export function ModeHeaderControls() {
  const { isAdmin, loading, openUnlockModal, lockToViewMode, copyShareLink } = useAppMode();

  if (loading) return null;

  if (isAdmin) {
    const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = accessCode.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setCodeError('Vui lòng nhập đủ 6 chữ số.');
      return;
    }
    setCodeSubmitting(true);
    setCodeError('');
    try {
      const res = await fetch('/api/auth/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: cleaned, deviceName: deviceName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCodeError(data.message || 'Mã xác thực không hợp lệ.');
        return;
      }
      setAccessCode('');
      setCodeModalOpen(false);
      toast('Đã xác thực phiên 12 giờ thành công.', 'success');
      window.location.reload();
    } catch {
      setCodeError('Không thể kết nối máy chủ.');
    } finally {
      setCodeSubmitting(false);
    }
  };

  return (
      <div className="flex items-center gap-2">
        <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-bold text-teal-700">
          <ShieldCheck className="h-3.5 w-3.5" /> Chế độ Quản lý
        </span>
        <Button
          variant="secondary"
          size="sm"
          icon={<Share2 className="h-3.5 w-3.5" />}
          onClick={copyShareLink}
          title="Sao chép link ở chế độ chỉ xem để gửi cho người khác"
        >
          <span className="hidden sm:inline">Chia sẻ link xem</span>
          <span className="sm:hidden">Chia sẻ</span>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          icon={<Lock className="h-3.5 w-3.5" />}
          onClick={lockToViewMode}
          title="Chuyển về chế độ xem"
        >
          <span className="hidden md:inline">Khóa</span>
        </Button>
      </div>
    );
  }

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = accessCode.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setCodeError('Vui lòng nhập đủ 6 chữ số.');
      return;
    }
    setCodeSubmitting(true);
    setCodeError('');
    try {
      const res = await fetch('/api/auth/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: cleaned, deviceName: deviceName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCodeError(data.message || 'Mã xác thực không hợp lệ.');
        return;
      }
      setAccessCode('');
      setCodeModalOpen(false);
      toast('Đã xác thực phiên 12 giờ thành công.', 'success');
      window.location.reload();
    } catch {
      setCodeError('Không thể kết nối máy chủ.');
    } finally {
      setCodeSubmitting(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700">
        <Eye className="h-3.5 w-3.5" /> Chế độ xem
      </span>
      <Button
        variant="primary"
        size="sm"
        icon={<KeyRound className="h-3.5 w-3.5" />}
        onClick={openUnlockModal}
      >
        <span className="hidden sm:inline">Quản lý</span>
        <span className="sm:hidden">Mở khóa</span>
      </Button>
    </div>
  );
}
