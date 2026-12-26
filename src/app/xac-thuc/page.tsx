'use client';

import React, { useState } from 'react';
import { Activity, KeyRound, Lock } from 'lucide-react';

export default function VerifyCodePage() {
  const [code, setCode] = useState('');
  const [deviceName, setDeviceName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setError('Vui lòng nhập đủ 6 chữ số được cấp.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: cleaned, deviceName: deviceName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Mã 6 số không hợp lệ hoặc đã hết hạn.');
        return;
      }

      const params = new URLSearchParams(window.location.search);
      const nextPath = params.get('next');
      window.location.href = nextPath && nextPath.startsWith('/') ? nextPath : '/lich-tiem';
    } catch {
      setError('Không thể kết nối máy chủ. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-sm">
            <Activity className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-black tracking-tight text-slate-900">CSKH NHƠN TÂM</h1>
          <p className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-800">
            <Lock className="h-3.5 w-3.5" /> Yêu cầu mã truy cập 6 số
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Mã 6 số *
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="• • • • • •"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-3 text-center font-mono text-2xl font-black tracking-[0.4em] text-slate-900 outline-none focus:border-teal-600 focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Tên người dùng / Thiết bị (tùy chọn)
            </label>
            <input
              type="text"
              value={deviceName}
              onChange={(e) => setDeviceName(e.target.value)}
              placeholder="VD: Máy quầy 1, BS Hiền..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-teal-600"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-teal-700 disabled:opacity-60 cursor-pointer"
          >
            <KeyRound className="h-4 w-4" />
            {loading ? 'Đang xác thực...' : 'Truy cập hệ thống'}
          </button>
        </form>

        <p className="text-center text-[11px] text-slate-400">
          Phiên truy cập có hiệu lực 12 giờ sau khi xác thực.
        </p>
      </div>
    </div>
  );
}
