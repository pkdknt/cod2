'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, ChevronDown, Edit2, Plus, Printer, RotateCcw, Settings2, Syringe, Trash2, X } from 'lucide-react';
import Button from '@/components/ui/Button';
import Card, { CardHeader } from '@/components/ui/Card';
import Modal, { ConfirmDialog } from '@/components/ui/Modal';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { EmptyState } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { useAppMode } from '@/components/ModeProvider';
import { printNow } from '@/lib/pdf';
import {
  DATA,
  DOSE_LABELS,
  fmtDate,
  matchSearch,
  maskDateText,
  monthsAge,
  norm,
  parseAgeRange,
  parseDate,
  type VaccineProtocol,
} from '@/lib/vaccineData';
import { computeDoseDates } from '@/lib/schedule';
import '@/styles/print.css';

const emptySix = () => Array(6).fill('') as string[];
const EMPTY_OVERRIDES = emptySix();

interface ProtocolForm {
  id?: string | null;
  vaccine: string;
  object: string;
  schedule: string;
  route: string;
  disease: string;
}

const EMPTY_PROTOCOL: ProtocolForm = { vaccine: '', object: '', schedule: '', route: '', disease: '' };

const matchesVaccine = (protocolVaccine: string, query: string) => {
  const q = norm(query);
  if (!q) return false;
  const pv = norm(protocolVaccine);
  return pv === q || pv.includes(q) || q.includes(pv);
};

function formatAgeLabel(months: number): string {
  if (months < 0) return 'Chưa sinh';
  if (months < 24) return `${months} tháng tuổi`;
  const years = Math.floor(months / 12);
  const rem = months % 12;
  return rem > 0 ? `${years} tuổi ${rem} tháng` : `${years} tuổi`;
}

export default function LichTiemPage() {
  const { toast } = useToast();
  const { isAdmin } = useAppMode();
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState('');
  const [vaccineInput, setVaccineInput] = useState('');
  const [selectedVaccine, setSelectedVaccine] = useState('');
  const [selectedProtocolId, setSelectedProtocolId] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [isTypingVaccine, setIsTypingVaccine] = useState(false);
  const [dates, setDates] = useState<string[]>(emptySix());
  const [notes, setNotes] = useState<string[]>(emptySix());

  const [customProtocols, setCustomProtocols] = useState<VaccineProtocol[]>([]);
  const [showProtocols, setShowProtocols] = useState(false);
  const [protoForm, setProtoForm] = useState<ProtocolForm | null>(null);
  const [savingProto, setSavingProto] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const allProtocols = useMemo(() => [...DATA.protocols, ...customProtocols], [customProtocols]);

  const fetchProtocols = useCallback(async () => {
    try {
      const res = await fetch('/api/vaccine-protocols');
      const result = await res.json();
      if (res.ok) setCustomProtocols(result.items || []);
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    fetchProtocols();
  }, [fetchProtocols]);

  // Vaccine list = built-ins + any vaccine that only exists in a custom protocol.
  // When user focuses the box with an already-selected vaccine, show all options so switching is 1 tap.
  const vaccineList = useMemo(() => {
    const custom = [...new Set(customProtocols.map((p) => p.vaccine))].filter((v) => !DATA.vaccines.includes(v));
    const full = [...DATA.vaccines, ...custom];
    if (!isTypingVaccine && vaccineInput === selectedVaccine) return full;
    return full.filter((v) => matchSearch(v, vaccineInput));
  }, [customProtocols, vaccineInput, selectedVaccine, isTypingVaccine]);

  const protocolsForVaccine = useCallback(
    (vaccine: string): VaccineProtocol[] => {
      if (!vaccine) return [];
      const raw = vaccine.includes(' - ') ? vaccine.split(' - ').slice(1).join(' - ') : vaccine;
      return allProtocols.filter((p) => matchesVaccine(p.vaccine, raw));
    },
    [allProtocols]
  );

  const availableProtocols = useMemo(() => protocolsForVaccine(selectedVaccine), [protocolsForVaccine, selectedVaccine]);

  const parsedDob = useMemo(() => parseDate(dob), [dob]);
  const ageMonths = useMemo(() => (parsedDob ? monthsAge(parsedDob, new Date()) : null), [parsedDob]);

  // Re-evaluate recommended protocol when DOB changes for the currently selected vaccine
  useEffect(() => {
    if (!selectedVaccine || availableProtocols.length === 0 || ageMonths === null) return;
    const fit = availableProtocols.find((p) => {
      const { min, max } = parseAgeRange(p.object);
      if (min !== null && ageMonths < min) return false;
      if (max !== null && ageMonths > max) return false;
      return true;
    });
    if (fit && fit.id !== selectedProtocolId) {
      setSelectedProtocolId(fit.id);
    }
  }, [ageMonths, availableProtocols, selectedVaccine, selectedProtocolId]);

  const activeProtocol = allProtocols.find((p) => p.id === selectedProtocolId);
  const computedDates = computeDoseDates(selectedProtocolId, dates, EMPTY_OVERRIDES, allProtocols);

  const selectVaccine = (v: string) => {
    setSelectedVaccine(v);
    setVaccineInput(v);
    setIsTypingVaccine(false);
    setShowDropdown(false);
    const protos = protocolsForVaccine(v);
    let best = protos[0]?.id ?? '';
    if (ageMonths !== null && protos.length > 0) {
      const fit = protos.find((p) => {
        const { min, max } = parseAgeRange(p.object);
        if (min !== null && ageMonths < min) return false;
        if (max !== null && ageMonths > max) return false;
        return true;
      });
      best = fit?.id ?? best;
    }
    setSelectedProtocolId(best);
  };

  const clearVaccine = () => {
    setSelectedVaccine('');
    setVaccineInput('');
    setSelectedProtocolId('');
    setIsTypingVaccine(true);
    setShowDropdown(true);
  };

  const resetAll = () => {
    setDob('');
    setGender('');
    setSelectedVaccine('');
    setVaccineInput('');
    setSelectedProtocolId('');
    setIsTypingVaccine(false);
    setDates(emptySix());
    setNotes(emptySix());
  };

  const fillTodayDose1 = () => {
    const todayStr = fmtDate(new Date());
    setDates((prev) => prev.map((v, idx) => (idx === 0 ? todayStr : v)));
  };

  const setAt = (setter: React.Dispatch<React.SetStateAction<string[]>>, i: number, val: string) =>
    setter((prev) => prev.map((v, idx) => (idx === i ? val : v)));

  const saveProtocol = async () => {
    if (!protoForm) return;
    if (!protoForm.vaccine.trim() || !protoForm.object.trim() || !protoForm.schedule.trim()) {
      toast('Vắc xin, đối tượng và phác đồ là bắt buộc', 'error');
      return;
    }
    setSavingProto(true);
    try {
      const res = await fetch('/api/vaccine-protocols', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(protoForm),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.message);
      toast(result.message || 'Đã lưu phác đồ.', 'success');
      setProtoForm(null);
      await fetchProtocols();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSavingProto(false);
    }
  };

  const deleteProtocol = async (id: string) => {
    const res = await fetch(`/api/vaccine-protocols?id=${id}`, { method: 'DELETE' });
    const result = await res.json();
    toast(result.message || 'Đã xóa.', res.ok ? 'success' : 'error');
    if (res.ok) await fetchProtocols();
  };

  return (
    <div className="flex flex-col gap-3 md:gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5 print:hidden">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-black tracking-tight text-ink sm:text-xl md:text-2xl">
            <Syringe className="h-5 w-5 text-primary md:h-6 md:w-6 shrink-0" /> TÍNH LỊCH TIÊM VẮC XIN
          </h1>
          <p className="mt-0.5 text-[11px] font-semibold text-ink-muted md:text-xs">
            Tra cứu phác đồ tiêm chủng & tự động tính ngày hẹn 6 mũi.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={resetAll}>
            Làm mới
          </Button>
          {isAdmin && (
            <Button variant="secondary" size="sm" icon={<Settings2 className="h-3.5 w-3.5" />} onClick={() => setShowProtocols(true)}>
              <span className="hidden sm:inline">Phác đồ tùy chỉnh</span>
              <span className="sm:hidden">Tùy chỉnh</span> ({customProtocols.length})
            </Button>
          )}
          <Button variant="primary" size="sm" icon={<Printer className="h-3.5 w-3.5" />} onClick={printNow}>
            In phiếu
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left Lookup & Input Panel */}
        <div className="print:hidden lg:col-span-5 xl:col-span-4 space-y-4">
          <Card>
            <CardHeader title="Tra cứu & Nhập thông tin" />
            <div className="space-y-3">
              {/* Vaccine Search Dropdown */}
              <div className="relative">
                <label className="block text-xs font-bold text-ink-soft mb-1">Chọn / Tìm vắc xin</label>
                <div className="relative">
                  <Input
                    placeholder="Gõ tên vắc xin hoặc bệnh (vd: Bexsero, Phế cầu...)"
                    value={vaccineInput}
                    onFocus={() => {
                      setIsTypingVaccine(false);
                      setShowDropdown(true);
                    }}
                    onBlur={() => setTimeout(() => setShowDropdown(false), 200)}
                    onChange={(e) => {
                      setVaccineInput(e.target.value);
                      setIsTypingVaccine(true);
                      setShowDropdown(true);
                    }}
                    className="pr-14"
                  />
                  <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                    {vaccineInput && (
                      <button
                        type="button"
                        aria-label="Xóa vắc xin đã chọn"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={clearVaccine}
                        className="rounded-md p-1 text-ink-muted hover:bg-slate-100 hover:text-ink"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label="Mở danh sách vắc xin"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setIsTypingVaccine(false);
                        setShowDropdown((s) => !s);
                      }}
                      className="rounded-md p-1 text-ink-muted hover:bg-slate-100 hover:text-ink"
                    >
                      <ChevronDown className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {showDropdown && (
                  <div
                    className="absolute left-0 right-0 z-40 mt-1 max-h-[260px] overflow-y-auto rounded-2xl border border-line bg-surface shadow-pop"
                    onMouseDown={(e) => e.preventDefault()}
                  >
                    {vaccineList.length === 0 ? (
                      <div className="p-3 text-xs font-bold text-ink-muted">Không tìm thấy vắc xin phù hợp</div>
                    ) : (
                      vaccineList.map((v) => {
                        const isSelected = v === selectedVaccine;
                        return (
                          <button
                            key={v}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              selectVaccine(v);
                            }}
                            className={`w-full border-b border-line px-4 py-2.5 text-left text-xs font-bold last:border-0 hover:bg-primary-soft/60 ${
                              isSelected ? 'bg-primary-soft text-primary-strong' : 'text-ink-soft'
                            }`}
                          >
                            {v}
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              {/* DOB + Gender in 2 compact columns */}
              <div className="grid grid-cols-2 gap-2.5">
                <Field
                  label="Ngày sinh"
                  hint={ageMonths !== null ? formatAgeLabel(ageMonths) : undefined}
                >
                  <Input
                    inputMode="numeric"
                    placeholder="dd/mm/yyyy"
                    value={dob}
                    onChange={(e) => setDob(maskDateText(e.target.value, e.target.value.length < (dob || '').length))}
                  />
                </Field>
                <Field label="Giới tính">
                  <Select value={gender} onChange={(e) => setGender(e.target.value)}>
                    <option value="">—</option>
                    <option value="Nam">Nam</option>
                    <option value="Nữ">Nữ</option>
                  </Select>
                </Field>
              </div>

              {/* Age-group Protocol Selector Cards (touch friendly) */}
              {selectedVaccine && (
                <div>
                  <label className="block text-xs font-bold text-ink-soft mb-1.5">
                    Chọn phác đồ theo đối tượng ({availableProtocols.length})
                  </label>
                  {availableProtocols.length === 0 ? (
                    <p className="rounded-xl border border-line bg-canvas p-3 text-xs font-semibold text-ink-muted">
                      Không tìm thấy phác đồ khớp.
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-[240px] overflow-y-auto pr-0.5">
                      {availableProtocols.map((p) => {
                        const isActive = p.id === selectedProtocolId;
                        const { min, max } = parseAgeRange(p.object);
                        const ageFits =
                          ageMonths !== null &&
                          (min === null || ageMonths >= min) &&
                          (max === null || ageMonths <= max);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setSelectedProtocolId(p.id)}
                            className={`w-full rounded-xl border p-2.5 text-left transition-all ${
                              isActive
                                ? 'border-primary bg-primary-soft/80 ring-1 ring-primary/30'
                                : 'border-line bg-surface hover:border-slate-300 hover:bg-canvas'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className={`text-xs font-bold leading-snug ${isActive ? 'text-primary-strong' : 'text-ink'}`}>
                                {p.object}
                              </span>
                              {ageFits && (
                                <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                  Khớp tuổi
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Active Protocol Summary Box */}
              {activeProtocol && (
                <div className="rounded-2xl border border-teal-100 bg-primary-soft p-3.5 text-xs font-semibold leading-relaxed text-primary-strong">
                  <p><b>Phòng bệnh:</b> {activeProtocol.disease}</p>
                  <p className="mt-0.5"><b>Đường dùng:</b> {activeProtocol.route}</p>
                  <div className="mt-2 border-t border-teal-200/60 pt-2">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-teal-800 mb-1">Chi tiết phác đồ:</p>
                    <p className="whitespace-pre-line font-bold text-ink">{activeProtocol.schedule}</p>
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Right Schedule Table (Desktop & Print) + Mobile Cards */}
        <div className="print-area lg:col-span-7 xl:col-span-8">
          <div className="print-sheet rounded-3xl border border-line bg-surface p-4 sm:p-6 shadow-card">
            <div className="mb-4 flex flex-col items-center text-center sm:flex-row sm:justify-between sm:text-left gap-2">
              <div>
                <h2 className="text-base font-black uppercase tracking-wide text-ink">PHIẾU LỊCH TIÊM VẮC XIN</h2>
                <p className="mt-0.5 text-xs font-semibold text-ink-muted">
                  {selectedVaccine || 'Chưa chọn vắc xin'} · Ngày sinh: {dob || '—'} {gender ? `· ${gender}` : ''}
                </p>
              </div>
              {activeProtocol && (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Calendar className="h-3.5 w-3.5" />}
                  onClick={fillTodayDose1}
                  className="print:hidden shrink-0"
                >
                  Điền Mũi 1 hôm nay
                </Button>
              )}
            </div>

            {!activeProtocol ? (
              <p className="py-14 text-center text-sm font-bold text-ink-muted">
                Chọn vắc xin bên {typeof window !== 'undefined' ? 'trên / trái' : ''} để xem phác đồ và tính ngày hẹn tiêm.
              </p>
            ) : (
              <>
                {/* Desktop & Print Table */}
                <div className="hidden md:block print:block overflow-x-auto">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-primary-soft text-[11px] font-bold text-primary-strong">
                        <th className="border border-line px-3 py-2 text-left">Mũi tiêm</th>
                        <th className="border border-line px-3 py-2">Ngày tiêm thực tế</th>
                        <th className="border border-line px-3 py-2">Ngày hẹn</th>
                        <th className="border border-line px-3 py-2">Đường tiêm</th>
                        <th className="border border-line px-3 py-2 text-left">Ghi chú</th>
                      </tr>
                    </thead>
                    <tbody>
                      {DOSE_LABELS.map((label, idx) => {
                        const dueText = idx === 0
                          ? (dates[0] ? dates[0] : '—')
                          : computedDates[idx]
                            ? fmtDate(computedDates[idx])
                            : '—';
                        return (
                          <tr key={label} className="border-b border-line">
                            <td className="border border-line px-3 py-2 font-bold text-ink whitespace-nowrap">{label}</td>
                            <td className="border border-line px-2 py-1.5">
                              <input
                                inputMode="numeric"
                                placeholder="dd/mm/yyyy"
                                value={dates[idx]}
                                onChange={(e) => {
                                  const isDel = e.target.value.length < (dates[idx] || '').length;
                                  setAt(setDates, idx, maskDateText(e.target.value, isDel));
                                }}
                                className="w-full rounded-lg border border-line px-2 py-1.5 text-center text-xs outline-none focus:border-primary print:border-0"
                              />
                            </td>
                            <td className={`border border-line px-3 py-2 text-center font-bold whitespace-nowrap ${dueText !== '—' ? 'text-primary-strong' : 'text-ink-muted'}`}>
                              {dueText}
                            </td>
                            <td className="border border-line px-3 py-2 text-center text-[10px] italic text-ink-muted">{activeProtocol.route}</td>
                            <td className="border border-line px-2 py-1.5">
                              <input
                                placeholder="Ghi chú..."
                                value={notes[idx]}
                                onChange={(e) => setAt(setNotes, idx, e.target.value)}
                                className="w-full rounded-lg border border-line px-2 py-1.5 text-xs outline-none focus:border-primary print:border-0"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Touch-Friendly Dose Cards */}
                <div className="md:hidden print:hidden space-y-2.5">
                  {DOSE_LABELS.map((label, idx) => {
                    const dueText = idx === 0
                      ? (dates[0] ? dates[0] : '—')
                      : computedDates[idx]
                        ? fmtDate(computedDates[idx])
                        : '—';
                    return (
                      <div
                        key={label}
                        className="rounded-2xl border border-line bg-canvas/70 p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-black text-ink">{label}</span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              dueText !== '—'
                                ? 'bg-primary-soft text-primary-strong border border-teal-200'
                                : 'bg-slate-100 text-ink-muted'
                            }`}
                          >
                            Hẹn: {dueText}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-ink-muted mb-1">
                              Ngày tiêm thực tế
                            </label>
                            <input
                              inputMode="numeric"
                              placeholder="dd/mm/yyyy"
                              value={dates[idx]}
                              onChange={(e) => {
                                const isDel = e.target.value.length < (dates[idx] || '').length;
                                setAt(setDates, idx, maskDateText(e.target.value, isDel));
                              }}
                              className="w-full rounded-xl border border-line bg-surface px-2.5 py-2 text-center text-xs font-semibold outline-none focus:border-primary"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-ink-muted mb-1">
                              Ghi chú
                            </label>
                            <input
                              placeholder="Ghi chú..."
                              value={notes[idx]}
                              onChange={(e) => setAt(setNotes, idx, e.target.value)}
                              className="w-full rounded-xl border border-line bg-surface px-2.5 py-2 text-xs outline-none focus:border-primary"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Custom protocol manager */}
      <Modal
        open={showProtocols}
        onClose={() => setShowProtocols(false)}
        title="Phác đồ tùy chỉnh"
        maxWidth="max-w-3xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowProtocols(false)}>Đóng</Button>
            <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setProtoForm({ ...EMPTY_PROTOCOL })}>
              Thêm phác đồ
            </Button>
          </>
        }
      >
        {customProtocols.length === 0 ? (
          <EmptyState
            title="Chưa có phác đồ tùy chỉnh"
            description="Thêm phác đồ mới với vắc xin, đối tượng (độ tuổi) và lịch tiêm — sẽ xuất hiện cùng các phác đồ có sẵn."
          />
        ) : (
          <div className="max-h-[60vh] overflow-y-auto">
            <table className="w-full border-collapse text-xs">
              <thead className="sticky top-0 bg-slate-50">
                <tr className="border-b border-line text-[10px] font-bold uppercase text-ink-soft">
                  <th className="border border-line px-2 py-2 text-left">Vắc xin</th>
                  <th className="border border-line px-2 py-2 text-left">Đối tượng</th>
                  <th className="border border-line px-2 py-2 text-center">Tác vụ</th>
                </tr>
              </thead>
              <tbody>
                {customProtocols.map((p) => (
                  <tr key={p.id} className="border-b border-line">
                    <td className="border border-line px-2 py-2 font-bold text-ink">{p.vaccine}</td>
                    <td className="border border-line px-2 py-2 text-ink-soft">{p.object}</td>
                    <td className="border border-line px-2 py-2 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          aria-label="Sửa"
                          onClick={() => setProtoForm({ id: p.id, vaccine: p.vaccine, object: p.object, schedule: p.schedule, route: p.route, disease: p.disease })}
                          className="pressable rounded-lg p-1.5 text-primary hover:bg-primary-soft"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label="Xóa"
                          onClick={() => setConfirmDelete(p.id)}
                          className="pressable rounded-lg p-1.5 text-danger hover:bg-danger-soft"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      {/* Create / edit protocol */}
      <Modal
        open={!!protoForm}
        onClose={() => setProtoForm(null)}
        title={protoForm?.id ? 'Sửa phác đồ tùy chỉnh' : 'Thêm phác đồ tùy chỉnh'}
        maxWidth="max-w-xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setProtoForm(null)} disabled={savingProto}>Hủy</Button>
            <Button variant="primary" onClick={saveProtocol} loading={savingProto}>Lưu</Button>
          </>
        }
      >
        {protoForm && (
          <div className="space-y-3">
            <Field label="Tên vắc xin *">
              <Input value={protoForm.vaccine} onChange={(e) => setProtoForm({ ...protoForm, vaccine: e.target.value })} placeholder="VD: Prevenar 13" />
            </Field>
            <Field label="Đối tượng (độ tuổi) *" hint="VD: Từ 2 tháng đến 6 tháng tuổi">
              <Input value={protoForm.object} onChange={(e) => setProtoForm({ ...protoForm, object: e.target.value })} />
            </Field>
            <Field label="Phác đồ *" hint="Mỗi dòng một mũi, VD: 'Mũi 1: Tiêm lần đầu' / 'Mũi 2: 1 tháng sau mũi 1'">
              <Textarea value={protoForm.schedule} onChange={(e) => setProtoForm({ ...protoForm, schedule: e.target.value })} rows={5} />
            </Field>
            <Field label="Đường dùng">
              <Input value={protoForm.route} onChange={(e) => setProtoForm({ ...protoForm, route: e.target.value })} placeholder="VD: Tiêm bắp" />
            </Field>
            <Field label="Phòng bệnh">
              <Input value={protoForm.disease} onChange={(e) => setProtoForm({ ...protoForm, disease: e.target.value })} />
            </Field>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!confirmDelete}
        title="Xác nhận xóa"
        message="Bạn có chắc muốn xóa phác đồ tùy chỉnh này?"
        tone="danger"
        confirmLabel="Xóa"
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) deleteProtocol(confirmDelete);
          setConfirmDelete(null);
        }}
      />
    </div>
  );
}
