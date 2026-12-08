"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { X, Check, AlertTriangle, ChevronDown, Loader2, Search, Shield, Lock, RefreshCw, KeyRound, Pencil } from "lucide-react";
import type { PegawaiItem } from "@/types";
import { checkAtasanSIK, type SIKAtasanCandidate } from "@/lib/api";

interface RelasiKerjaPanelProps {
  pegawai: PegawaiItem | null;
  allPegawai?: PegawaiItem[];
  currentUserRole?: string;
  isSaving?: boolean;
  isSyncingPegawai?: boolean;
  isResettingPassword?: boolean;
  onClose: () => void;
  onSave: (updated: PegawaiItem) => void;
  onEditPegawai?: (emp: PegawaiItem) => void;
  onSyncPegawai?: (emp: PegawaiItem) => void;
  onResetPassword?: (emp: PegawaiItem) => void;
  onUpdateAccess?: (
    empId: string,
    payload: { role?: string; statusLabels?: string[] }
  ) => Promise<void>;
}

const ALL_STATUS_LABELS = ["Alumni", "Evaluator"] as const;

export default function RelasiKerjaPanel({
  pegawai,
  allPegawai = [],
  currentUserRole = "",
  isSaving = false,
  isSyncingPegawai = false,
  isResettingPassword = false,
  onClose,
  onSave,
  onEditPegawai,
  onSyncPegawai,
  onResetPassword,
  onUpdateAccess,
}: RelasiKerjaPanelProps) {
  const [atasan, setAtasan] = useState("");
  const [rekanList, setRekanList] = useState<string[]>([]);
  const [bawahanList, setBawahanList] = useState<string[]>([]);
  const [newRekanInput, setNewRekanInput] = useState("");
  const [newBawahanInput, setNewBawahanInput] = useState("");
  const [hasChanges, setHasChanges] = useState(false);
  const [isCheckingSIK, setIsCheckingSIK] = useState(false);
  const [sikCandidates, setSikCandidates] = useState<SIKAtasanCandidate[] | null>(null);
  const [sikError, setSikError] = useState<string | null>(null);

  // Role & Multi-Status state
  const [selectedRole, setSelectedRole] = useState<string>("pegawai");
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([]);
  const [isSavingAccess, setIsSavingAccess] = useState(false);

  const isSuperAdmin = currentUserRole === "super_admin";
  const canEditStatus = currentUserRole === "super_admin" || currentUserRole === "admin";

  // Generate dynamic atasan options from live employees in the database (excluding current pegawai)
  const candidateList = allPegawai.filter((p) => p.id !== pegawai?.id);

  const atasanOptions = candidateList.map(
    (p) => `${p.nama} — ${p.jabatan || p.unitKerja}`
  );

  useEffect(() => {
    if (pegawai) {
      setAtasan(pegawai.atasan || "");
      setRekanList(pegawai.rekanKerja || []);
      setBawahanList(pegawai.bawahan || []);
      setSelectedRole(pegawai.role || "pegawai");
      const parsedStatuses =
        pegawai.statusLabels
          ? [...pegawai.statusLabels]
          : (pegawai.statusPegawai || "")
              .split(",")
              .map((s) => s.trim())
              .filter((s) => s === "Alumni" || s === "Evaluator");
      setSelectedStatuses(parsedStatuses);
      setHasChanges(false);
      setSikCandidates(null);
      setSikError(null);
    }
  }, [pegawai]);

  const handleCheckAtasanSIK = async () => {
    if (!pegawai?.nip) return;
    setIsCheckingSIK(true);
    setSikError(null);
    try {
      const res = await checkAtasanSIK(pegawai.nip);
      const cands = res.candidates || [];
      setSikCandidates(cands);
      if (cands.length > 0) {
        setAtasan(cands[0].display_label);
        setHasChanges(true);
      } else {
        setSikError("Tidak ditemukan pejabat struktural di kantor pegawai ini pada SI-K.");
      }
    } catch (err: unknown) {
      setSikError(err instanceof Error ? err.message : "Gagal memeriksa atasan di SI-K.");
    } finally {
      setIsCheckingSIK(false);
    }
  };

  if (!pegawai) return null;

  const initials = pegawai.nama
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const handleAddRekan = (nameToAdd?: string) => {
    const val = (nameToAdd || newRekanInput).trim();
    if (!val || rekanList.includes(val)) return;
    setRekanList((prev) => [...prev, val]);
    setNewRekanInput("");
    setHasChanges(true);
  };

  const handleRemoveRekan = (index: number) => {
    setRekanList((prev) => prev.filter((_, i) => i !== index));
    setHasChanges(true);
  };

  const handleAddBawahan = (nameToAdd?: string) => {
    const val = (nameToAdd || newBawahanInput).trim();
    if (!val || bawahanList.includes(val)) return;
    setBawahanList((prev) => [...prev, val]);
    setNewBawahanInput("");
    setHasChanges(true);
  };

  const handleRemoveBawahan = (index: number) => {
    setBawahanList((prev) => prev.filter((_, i) => i !== index));
    setHasChanges(true);
  };

  const handleSave = () => {
    onSave({
      ...pegawai,
      atasan,
      rekanKerja: rekanList,
      bawahan: bawahanList,
      statusRelasi:
        !atasan
          ? "Atasan kosong"
          : rekanList.length < 2
          ? "Rekan kurang"
          : "Lengkap",
    });
    setHasChanges(false);
  };

  return (
    <motion.aside
      className="dash-relasi-panel"
      aria-label="Edit Relasi Kerja Pegawai"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      transition={{ type: "spring", stiffness: 380, damping: 28 }}
    >
      {/* Header Panel */}
      <div className="dash-relasi-header">
        <div>
          <h2 className="dash-relasi-title">Relasi Kerja</h2>
          {hasChanges && (
            <div className="dash-relasi-unsaved">
              <span className="dash-unsaved-dot" />
              <span>Ada perubahan belum disimpan</span>
            </div>
          )}
        </div>
        <motion.button
          type="button"
          className="dash-relasi-close-btn"
          onClick={onClose}
          aria-label="Tutup panel relasi"
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
        >
          <X size={16} />
        </motion.button>
      </div>

      {/* Body Formulir */}
      <div className="dash-relasi-body">
        {/* Ringkasan Profil Pegawai Terpilih */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 10,
            paddingBottom: 12,
            borderBottom: "1px solid #f1f5f9",
          }}
        >
          <div className="dash-relasi-profile">
            <div className="dash-relasi-avatar" aria-hidden="true">
              {initials}
            </div>
            <div className="dash-relasi-info">
              <span className="dash-relasi-name">{pegawai.nama}</span>
              <span className="dash-relasi-role">
                {pegawai.nip || "-"} ·{" "}
                <strong style={{ textTransform: "uppercase", color: "#334155" }}>
                  {pegawai.role === "super_admin"
                    ? "Super Admin"
                    : pegawai.role === "admin"
                    ? "Admin"
                    : "Pegawai"}
                </strong>
                {selectedStatuses.length > 0 && (
                  <> · <span>{selectedStatuses.join(", ")}</span></>
                )}
              </span>
              <span
                style={{
                  fontSize: "11.5px",
                  color: "#64748b",
                  lineHeight: 1.35,
                  wordBreak: "break-word",
                }}
              >
                {pegawai.unitKerja || "-"}
              </span>
            </div>
          </div>

          {/* Aksi Cepat Pegawai (Responsive Grid) */}
          {(onEditPegawai || onSyncPegawai || onResetPassword) && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(92px, 1fr))",
                gap: 6,
                width: "100%",
              }}
            >
              {onEditPegawai && (
                <button
                  type="button"
                  onClick={() => onEditPegawai(pegawai)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 5,
                    height: 32,
                    padding: "0 8px",
                    fontSize: "11.5px",
                    fontWeight: 600,
                    borderRadius: 8,
                    border: "1px solid #cbd5e1",
                    background: "#ffffff",
                    color: "#334155",
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                  }}
                >
                  <Pencil size={12} />
                  <span>Edit Data</span>
                </button>
              )}
              {onSyncPegawai && (
                <button
                  type="button"
                  disabled={isSyncingPegawai || !pegawai.nip}
                  onClick={() => onSyncPegawai(pegawai)}
                  title={`Sinkronkan data ${pegawai.nama} dengan SI-K`}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 5,
                    height: 32,
                    padding: "0 8px",
                    fontSize: "11.5px",
                    fontWeight: 600,
                    borderRadius: 8,
                    border: "1px solid #bfdbfe",
                    background: "#eff6ff",
                    color: "#1d4ed8",
                    cursor: isSyncingPegawai || !pegawai.nip ? "not-allowed" : "pointer",
                    opacity: isSyncingPegawai || !pegawai.nip ? 0.6 : 1,
                    whiteSpace: "nowrap",
                  }}
                >
                  <RefreshCw size={12} className={isSyncingPegawai ? "animate-spin" : ""} />
                  <span>{isSyncingPegawai ? "Sync..." : "Sync SI-K"}</span>
                </button>
              )}
              {onResetPassword && (
                <button
                  type="button"
                  disabled={isResettingPassword || !pegawai.nip}
                  onClick={() => onResetPassword(pegawai)}
                  title={`Reset kata sandi menjadi NIP (${pegawai.nip})`}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 5,
                    height: 32,
                    padding: "0 8px",
                    fontSize: "11.5px",
                    fontWeight: 600,
                    borderRadius: 8,
                    border: "1px solid #fde68a",
                    background: "#fffbeb",
                    color: "#b45309",
                    cursor: isResettingPassword || !pegawai.nip ? "not-allowed" : "pointer",
                    opacity: isResettingPassword || !pegawai.nip ? 0.6 : 1,
                    whiteSpace: "nowrap",
                  }}
                >
                  {isResettingPassword ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <KeyRound size={12} />
                  )}
                  <span>{isResettingPassword ? "Reset..." : "Reset PW"}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Hak Akses (Super Admin) & Status Multi-Label (Admin & Super Admin) */}
        {onUpdateAccess && (isSuperAdmin || canEditStatus) && (
          <div
            style={{
              padding: "12px",
              borderRadius: "10px",
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: "12px", fontWeight: 700, color: "#0b2e59", display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Shield size={13} color="#0878f8" />
                Hak Akses &amp; Status Evaluasi
              </span>
            </div>

            {/* Role Selector (Super Admin Only) */}
            <div>
              <div style={{ fontSize: "11px", fontWeight: 600, color: "#475569", marginBottom: 5, display: "flex", alignItems: "center", gap: 4 }}>
                <span>Role Sistem</span>
                {!isSuperAdmin && (
                  <span style={{ fontSize: "10px", color: "#94a3b8", display: "inline-flex", alignItems: "center", gap: 3 }}>
                    <Lock size={10} /> Khusus Super Admin
                  </span>
                )}
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                  gap: 6,
                }}
              >
                {[
                  { value: "pegawai", label: "Pegawai" },
                  { value: "admin", label: "Admin" },
                  { value: "super_admin", label: "Super Admin" },
                ].map((r) => {
                  const active = selectedRole === r.value;
                  return (
                    <button
                      key={r.value}
                      type="button"
                      disabled={!isSuperAdmin}
                      onClick={() => setSelectedRole(r.value)}
                      style={{
                        padding: "6px 6px",
                        fontSize: "11.5px",
                        fontWeight: 600,
                        borderRadius: "7px",
                        border: active ? "1px solid #0878f8" : "1px solid #cbd5e1",
                        background: active ? "#0878f8" : "#ffffff",
                        color: active ? "#ffffff" : "#334155",
                        cursor: isSuperAdmin ? "pointer" : "not-allowed",
                        opacity: !isSuperAdmin && !active ? 0.55 : 1,
                        textAlign: "center",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {r.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Stackable Multi-Status Labels (Admin & Super Admin) */}
            <div>
              <div style={{ fontSize: "11px", fontWeight: 600, color: "#475569", marginBottom: 5 }}>
                Status / Label <span style={{ fontWeight: 400, color: "#64748b" }}>(opsional, dapat ditumpuk)</span>
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {ALL_STATUS_LABELS.map((lbl) => {
                  const checked = selectedStatuses.includes(lbl);
                  return (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => {
                        setSelectedStatuses((prev) =>
                          prev.includes(lbl)
                            ? prev.filter((x) => x !== lbl)
                            : [...prev, lbl]
                        );
                      }}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                        padding: "4px 10px",
                        fontSize: "11.5px",
                        fontWeight: 600,
                        borderRadius: "999px",
                        border: checked ? "1px solid #10b981" : "1px solid #cbd5e1",
                        background: checked ? "#ecfdf5" : "#ffffff",
                        color: checked ? "#065f46" : "#475569",
                        cursor: "pointer",
                      }}
                    >
                      {checked && <Check size={11} />}
                      <span>{lbl}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              disabled={isSavingAccess}
              onClick={async () => {
                setIsSavingAccess(true);
                try {
                  const payload: { role?: string; statusLabels?: string[] } = {
                    statusLabels: selectedStatuses,
                  };
                  if (isSuperAdmin) {
                    payload.role = selectedRole;
                  }
                  await onUpdateAccess(pegawai.id, payload);
                } finally {
                  setIsSavingAccess(false);
                }
              }}
              style={{
                marginTop: 2,
                padding: "6px 12px",
                fontSize: "12px",
                fontWeight: 600,
                borderRadius: "8px",
                border: "none",
                background: "#0b2e59",
                color: "#ffffff",
                cursor: isSavingAccess ? "wait" : "pointer",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
              }}
            >
              {isSavingAccess ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
              <span>{isSavingAccess ? "Menyimpan..." : "Simpan Role & Status"}</span>
            </button>
          </div>
        )}

        {/* Input Atasan */}
        <div className="dash-relasi-field">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 6, marginBottom: 4 }}>
            <label className="dash-field-label" htmlFor="select-atasan" style={{ marginBottom: 0 }}>
              Atasan Langsung <span className="text-danger">*</span>
            </label>
            <button
              type="button"
              onClick={handleCheckAtasanSIK}
              disabled={isCheckingSIK}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "4px 9px",
                fontSize: 11.5,
                fontWeight: 600,
                color: "#0878f8",
                background: "#f0f7ff",
                border: "1px solid #b9daff",
                borderRadius: 6,
                cursor: isCheckingSIK ? "wait" : "pointer",
                whiteSpace: "nowrap",
              }}
              title="Periksa kandidat pejabat struktural / atasan langsung dari SI-K Kemenhub"
            >
              {isCheckingSIK ? <Loader2 size={12} className="animate-spin" /> : <Search size={12} />}
              <span>{isCheckingSIK ? "Memeriksa SI-K..." : "Cek SI-K"}</span>
            </button>
          </div>
          <div className="dash-select-wrapper">
            <select
              id="select-atasan"
              value={atasan}
              onChange={(e) => {
                setAtasan(e.target.value);
                setHasChanges(true);
              }}
              className="dash-relasi-select"
              style={{ width: "100%", minWidth: 0, textOverflow: "ellipsis" }}
            >
              <option value="">-- Pilih Atasan Langsung --</option>
              {/* If current atasan not in candidates list, keep it as option */}
              {atasan && !atasanOptions.includes(atasan) && (
                <option value={atasan}>{atasan}</option>
              )}
              {atasanOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
            <ChevronDown size={14} className="dash-select-chevron" aria-hidden="true" />
          </div>

          {sikError && (
            <div style={{ marginTop: 6, fontSize: 12, color: "#be123c", background: "#fff1f2", border: "1px solid #fecdd3", padding: "6px 10px", borderRadius: 7 }}>
              {sikError}
            </div>
          )}

          {sikCandidates && sikCandidates.length > 0 && (
            <div style={{ marginTop: 8, border: "1px solid #dbeafe", background: "#f8fbff", borderRadius: 8, padding: 8 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#1e40af", marginBottom: 6, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>Kandidat Atasan dari SI-K ({sikCandidates.length})</span>
                <button
                  type="button"
                  onClick={() => setSikCandidates(null)}
                  style={{ background: "transparent", border: "none", cursor: "pointer", color: "#64748b" }}
                >
                  <X size={12} />
                </button>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 5, maxHeight: 170, overflowY: "auto" }}>
                {sikCandidates.map((cand) => (
                  <button
                    key={cand.nip}
                    type="button"
                    onClick={() => {
                      setAtasan(cand.display_label);
                      setHasChanges(true);
                      setSikCandidates(null);
                    }}
                    style={{
                      textAlign: "left",
                      padding: "6px 8px",
                      borderRadius: 6,
                      border: "1px solid #e2e8f0",
                      background: "#ffffff",
                      cursor: "pointer",
                      fontSize: 12,
                    }}
                  >
                    <div style={{ fontWeight: 600, color: "#0a1d37", display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                      <span>{cand.nama}</span>
                      {cand.is_same_subkantor && (
                        <span style={{ fontSize: 10, fontWeight: 700, padding: "1px 6px", borderRadius: 999, background: "#d1fae5", color: "#065f46" }}>
                          1 Sub-Unit
                        </span>
                      )}
                      {cand.eselon && (
                        <span style={{ fontSize: 10, fontWeight: 600, padding: "1px 6px", borderRadius: 999, background: "#eff6ff", color: "#1d4ed8" }}>
                          {cand.eselon}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>{cand.jabatan}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Input Rekan Kerja (Peers) */}
        <div className="dash-relasi-field">
          <label className="dash-field-label">
            Rekan Kerja (Peer) <span className="text-danger">*</span>{" "}
            <span className="text-muted">(min. 2 orang)</span>
          </label>
          <div className="dash-chips-box">
            {rekanList.map((rekan, idx) => (
              <motion.div
                key={idx}
                className="dash-chip-item"
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.8, opacity: 0 }}
              >
                <span>{rekan}</span>
                <button
                  type="button"
                  className="dash-chip-remove"
                  onClick={() => handleRemoveRekan(idx)}
                  aria-label={`Hapus ${rekan}`}
                >
                  <X size={12} />
                </button>
              </motion.div>
            ))}
            <input
              type="text"
              placeholder="+ Tambah rekan (Tekan Enter)"
              value={newRekanInput}
              onChange={(e) => setNewRekanInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAddRekan())}
              className="dash-chip-input"
            />
          </div>

          {/* Quick suggestions from candidate employees */}
          {candidateList.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1 items-center">
              <span className="text-xs text-muted mr-1">Rekomendasi:</span>
              {candidateList
                .filter((c) => !rekanList.includes(c.nama) && !atasan.includes(c.nama))
                .slice(0, 4)
                .map((cand) => (
                  <button
                    key={cand.id}
                    type="button"
                    onClick={() => handleAddRekan(cand.nama)}
                    className="text-xs px-2 py-0.5 rounded border border-dashed border-gray-300 dark:border-gray-600 hover:bg-primary-50 dark:hover:bg-primary-950/30 transition-colors"
                  >
                    + {cand.nama.split(" ")[0]}
                  </button>
                ))}
            </div>
          )}

          {rekanList.length < 2 && (
            <div className="dash-relasi-warning-box">
              <AlertTriangle size={14} className="dash-warning-icon" aria-hidden="true" />
              <p className="dash-warning-text">
                Rekan kerja minimal 2 orang untuk objektivitas penilaian 360°. Saat ini baru {rekanList.length} orang.
              </p>
            </div>
          )}
        </div>

        {/* Input Bawahan (Optional) */}
        <div className="dash-relasi-field">
          <label className="dash-field-label">
            Bawahan <span className="text-muted">(opsional, maks. 3)</span>
          </label>
          <div className="dash-chips-box">
            {bawahanList.map((bawahan, idx) => (
              <motion.div
                key={idx}
                className="dash-chip-item"
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.8, opacity: 0 }}
              >
                <span>{bawahan}</span>
                <button
                  type="button"
                  className="dash-chip-remove"
                  onClick={() => handleRemoveBawahan(idx)}
                  aria-label={`Hapus ${bawahan}`}
                >
                  <X size={12} />
                </button>
              </motion.div>
            ))}
            {bawahanList.length < 3 && (
              <input
                type="text"
                placeholder="+ Tambah bawahan (Tekan Enter)"
                value={newBawahanInput}
                onChange={(e) => setNewBawahanInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAddBawahan())}
                className="dash-chip-input"
              />
            )}
          </div>
        </div>
      </div>

      {/* Footer Aksi */}
      <div className="dash-relasi-footer">
        <motion.button
          type="button"
          className="dash-btn-panel-cancel"
          onClick={onClose}
          disabled={isSaving}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          Batal
        </motion.button>
        <motion.button
          type="button"
          className="dash-btn-panel-save"
          onClick={handleSave}
          disabled={isSaving || (!hasChanges && (pegawai.rekanKerja || []).length === rekanList.length)}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          {isSaving ? (
            <Loader2 size={14} className="animate-spin mr-1" />
          ) : (
            <Check size={14} aria-hidden="true" />
          )}
          <span>{isSaving ? "Menyimpan..." : "Simpan"}</span>
        </motion.button>
      </div>
    </motion.aside>
  );
}
