'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Copy, KeyRound, Laptop, LogOut, Plus, RefreshCw, ShieldAlert, Trash2 } from 'lucide-react';

interface CodeDoc {
  _id: string;
  code: string;
  label?: string;
  usedCount: number;
  maxUses: number;
  expiresAt: string;
  revoked: boolean;
  createdAt: string;
}

interface SessionDoc {
  _id: string;
  sessionId: string;
  code: string;
  label?: string;
  ip?: string;
  userAgent?: string;
  lastActiveAt: string;
  expiresAt: string;
  revoked: boolean;
  createdAt: string;
}

const STORAGE_KEY = 'nhontam_admin_key';

function fmtTime(v: string): string {
  try {
    return new Date(v).toLocaleString('vi-VN');
  } catch {
    return v;
  }
}

export default function AdminCodesPage() {
  const [adminKey, setAdminKey] = useState('');
  const [keyInput, setKeyInput] = useState('');
  const [authed, setAuthed] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [codes, setCodes] = useState<CodeDoc[]>([]);
  const [sessions, setSessions] = useState<SessionDoc[]>([]);

  const [label, setLabel] = useState('');
  const [maxUses, setMaxUses] = useState(1);
  const [validHours, setValidHours] = useState(24);
  const [latestCode, setLatestCode] = useState('');

  const fetchDashboard = useCallback(async (key: string) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/codes', {
        headers: { 'x-admin-key': key },
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthed(false);
        sessionStorage.removeItem(STORAGE_KEY);
        setError(data.message || 'Xác thực thất bại.');
        return;
      }
      setAuthed(true);
      setAdminKey(key);
      sessionStorage.setItem(STORAGE_KEY, key);
      setCodes(data.codes || []);
      setSessions(data.sessions || []);
    } catch {
      setError('Không thể kết nối máy chủ.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    if (saved) {
      fetchDashboard(saved);
    }
  }, [fetchDashboard]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyInput.trim()) return;
    fetchDashboard(keyInput.trim());
  };

  const handleCreateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/codes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-key': adminKey },
        body: JSON.stringify({ label, maxUses, validHours }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Lỗi tạo mã');
        return;
      }
      setLatestCode(data.code.code);
      setLabel('');
      await fetchDashboard(adminKey);
    } finally {
      setLoading(false);
    }
  };

  const revokeItem = async (params: string) => {
    await fetch(`/api/admin/codes?${params}`, {
      method: 'DELETE',
      headers: { 'x-admin-key': adminKey },
    });
    await fetchDashboard(adminKey);
  };

  if (!authed) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <form onSubmit={handleLogin} className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-slate-900">
            <KeyRound className="h-5 w-5 text-teal-600" />
            <h1 className="text-base font-extrabold uppercase tracking-wide">Quản trị cấp mã 6 số</h1>
          </div>
          <p className="text-xs text-slate-500">
            Nhập <code>ADMIN_KEY</code> (cấu hình trong biến môi trường Vercel) để truy cập.
          </p>
          <input
            type="password"
            autoFocus
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            placeholder="Nhập ADMIN_KEY..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
          />
          {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-bold text-white hover:bg-teal-700 disabled:opacity-60"
          >
            {loading ? 'Đang kiểm tra...' : 'Đăng nhập Admin'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8 text-slate-900">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-black tracking-tight">QUẢN LÝ MÃ TRUY CẬP 6 SỐ & THIẾT BỊ</h1>
            <p className="text-xs text-slate-500">Phiên xác thực có hiệu lực 12 giờ (43.200 giây) qua cookie HttpOnly.</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => fetchDashboard(adminKey)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold hover:bg-slate-100"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Làm mới
            </button>
            <button
              type="button"
              onClick={() => {
                sessionStorage.removeItem(STORAGE_KEY);
                setAuthed(false);
                setAdminKey('');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50"
            >
              <LogOut className="h-3.5 w-3.5" /> Thoát
            </button>
          </div>
        </div>

        {/* Create Code */}
        <form onSubmit={handleCreateCode} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-extrabold uppercase text-slate-700">Cấp mã 6 số mới</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Nhãn (vd: Quầy tiếp nhận 1)"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold outline-none focus:border-teal-600 sm:col-span-2"
            />
            <select
              value={maxUses}
              onChange={(e) => setMaxUses(Number(e.target.value))}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold outline-none focus:border-teal-600"
            >
              <option value={1}>Dùng cho 1 máy</option>
              <option value={3}>Tối đa 3 máy</option>
              <option value={10}>Tối đa 10 máy</option>
              <option value={0}>Không giới hạn</option>
            </select>
            <select
              value={validHours}
              onChange={(e) => setValidHours(Number(e.target.value))}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold outline-none focus:border-teal-600"
            >
              <option value={12}>Mã hiệu lực 12 giờ</option>
              <option value={24}>Mã hiệu lực 24 giờ</option>
              <option value={168}>Mã hiệu lực 7 ngày</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700"
            >
              <Plus className="h-4 w-4" /> Tạo mã 6 số
            </button>
            {latestCode && (
              <div className="inline-flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5">
                <span className="text-xs font-semibold text-teal-800">Mã vừa tạo:</span>
                <span className="font-mono text-lg font-black tracking-widest text-teal-700">{latestCode}</span>
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(latestCode)}
                  className="rounded p-1 text-teal-700 hover:bg-teal-100"
                  title="Sao chép mã"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
          {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}
        </form>

        {/* Active Devices */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2">
            <Laptop className="h-4 w-4 text-teal-600" />
            <h2 className="text-sm font-extrabold uppercase text-slate-700">
              Danh sách máy đang dùng ({sessions.filter((s) => !s.revoked && new Date(s.expiresAt) > new Date()).length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-[11px] font-bold uppercase text-slate-500">
                  <th className="p-2.5">Thiết bị / Nhãn</th>
                  <th className="p-2.5">Mã</th>
                  <th className="p-2.5">IP</th>
                  <th className="p-2.5">Hoạt động cuối</th>
                  <th className="p-2.5">Hết hạn (12h)</th>
                  <th className="p-2.5">Trạng thái</th>
                  <th className="p-2.5 text-center">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {sessions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-400 font-semibold">
                      Chưa có thiết bị nào đăng nhập bằng mã 6 số.
                    </td>
                  </tr>
                ) : (
                  sessions.map((s) => {
                    const expired = new Date(s.expiresAt) < new Date();
                    const active = !s.revoked && !expired;
                    return (
                      <tr key={s._id} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="p-2.5">
                          <div className="font-bold text-slate-800">{s.label || 'Thiết bị'}</div>
                          <div className="max-w-[260px] truncate text-[10px] text-slate-400" title={s.userAgent}>
                            {s.userAgent}
                          </div>
                        </td>
                        <td className="p-2.5 font-mono font-bold text-teal-700">{s.code}</td>
                        <td className="p-2.5 text-slate-600">{s.ip}</td>
                        <td className="p-2.5 text-slate-600">{fmtTime(s.lastActiveAt)}</td>
                        <td className="p-2.5 text-slate-600">{fmtTime(s.expiresAt)}</td>
                        <td className="p-2.5">
                          {active ? (
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                              Đang dùng
                            </span>
                          ) : s.revoked ? (
                            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                              Đã thu hồi
                            </span>
                          ) : (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                              Hết hạn
                            </span>
                          )}
                        </td>
                        <td className="p-2.5 text-center">
                          {active && (
                            <button
                              type="button"
                              onClick={() => revokeItem(`sessionId=${s._id}`)}
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-50"
                            >
                              <ShieldAlert className="h-3.5 w-3.5" /> Ngắt
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Issued Codes */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <h2 className="text-sm font-extrabold uppercase text-slate-700">Mã 6 số đã cấp ({codes.length})</h2>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-[11px] font-bold uppercase text-slate-500">
                  <th className="p-2.5">Mã 6 số</th>
                  <th className="p-2.5">Nhãn</th>
                  <th className="p-2.5">Đã dùng</th>
                  <th className="p-2.5">Hạn mã</th>
                  <th className="p-2.5">Trạng thái</th>
                  <th className="p-2.5 text-center">Thu hồi</th>
                </tr>
              </thead>
              <tbody>
                {codes.map((c) => {
                  const expired = new Date(c.expiresAt) < new Date();
                  const usable = !c.revoked && !expired && (c.maxUses === 0 || c.usedCount < c.maxUses);
                  return (
                    <tr key={c._id} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="p-2.5 font-mono text-sm font-black tracking-wider text-slate-800">{c.code}</td>
                      <td className="p-2.5 text-slate-700">{c.label || '—'}</td>
                      <td className="p-2.5 text-slate-600">
                        {c.usedCount} / {c.maxUses === 0 ? '∞' : c.maxUses}
                      </td>
                      <td className="p-2.5 text-slate-600">{fmtTime(c.expiresAt)}</td>
                      <td className="p-2.5">
                        {usable ? (
                          <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-700">
                            Còn hiệu lực
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                            {c.revoked ? 'Đã thu hồi' : expired ? 'Hết hạn' : 'Hết lượt'}
                          </span>
                        )}
                      </td>
                      <td className="p-2.5 text-center">
                        {!c.revoked && (
                          <button
                            type="button"
                            onClick={() => revokeItem(`codeId=${c._id}`)}
                            className="inline-flex items-center rounded-lg p-1 text-rose-600 hover:bg-rose-50"
                            title="Thu hồi mã"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
