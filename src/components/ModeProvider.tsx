'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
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

  // Intercept mutating API responses (403 VIEW_ONLY_MODE) globally so any page gets a clean prompt
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const originalFetch = window.fetch.bind(window);

    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const res = await originalFetch(input, init);
      if (res.status === 403) {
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
      // Remove ?mode=view from URL if present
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
      const url = new URL(window.location.href);
      url.searchParams.set('mode', 'view');
      navigator.clipboard.writeText(url.toString());
      toast('Đã sao chép link Chế độ xem để chia sẻ.', 'success');
    } catch {
      toast('Không thể sao chép link.', 'error');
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
            được phép thêm, sửa, xóa và nhập dữ liệu.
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
    </ModeContext.Provider>
  );
}

export function ModeHeaderControls() {
  const { isAdmin, loading, openUnlockModal, lockToViewMode, copyShareLink } = useAppMode();

  if (loading) return null;

  if (isAdmin) {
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
