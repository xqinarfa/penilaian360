"use client";

import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  UserPlus,
  Building2,
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  UserCheck,
  Check,
} from "lucide-react";
import type { PegawaiItem } from "@/types";
import {
  createPegawai,
  fetchSIKSatuanKerja,
  fetchSIKUnitKerja,
  lookupSIKPegawai,
  syncSIKPegawaiIndividual,
  syncSIKPegawai,
  type RefSatuanKerjaItem,
  type RefUnitKerjaItem,
  type SIKPegawaiLookupItem,
} from "@/lib/api";

export type TambahPegawaiTab = "individu" | "kantor" | "manual";

interface TambahSyncPegawaiModalProps {
  isOpen: boolean;
  initialTab?: TambahPegawaiTab;
  isSuperAdmin: boolean;
  triggeredByName?: string;
  onClose: () => void;
  onSuccess: (message: string, created?: PegawaiItem) => void;
}

export default function TambahSyncPegawaiModal({
  isOpen,
  initialTab = "individu",
  isSuperAdmin,
  triggeredByName = "Administrator Evaluasi 360",
  onClose,
  onSuccess,
}: TambahSyncPegawaiModalProps) {
  const [activeTab, setActiveTab] = useState<TambahPegawaiTab>(initialTab);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Tab 1: Sync 1 per 1 (SI-K)
  const [lookupNip, setLookupNip] = useState("");
  const [lookupNama, setLookupNama] = useState("");
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupResults, setLookupResults] = useState<SIKPegawaiLookupItem[]>([]);
  const [lookupHint, setLookupHint] = useState<string | null>(null);
  const [selectedNips, setSelectedNips] = useState<string[]>([]);
  const [isSyncingIndividual, setIsSyncingIndividual] = useState(false);

  // Tab 2: Sync per Kantor (SI-K)
  const [satkerList, setSatkerList] = useState<RefSatuanKerjaItem[]>([]);
  const [unitList, setUnitList] = useState<RefUnitKerjaItem[]>([]);
  const [selectedSatkerId, setSelectedSatkerId] = useState("");
  const [unitSearch, setUnitSearch] = useState("");
  const [selectedUnitIds, setSelectedUnitIds] = useState<string[]>([]);
  const [isLoadingMaster, setIsLoadingMaster] = useState(false);
  const [isSyncingKantor, setIsSyncingKantor] = useState(false);

  // Tab 3: Input Manual
  const [manualForm, setManualForm] = useState({
    nip: "",
    nama: "",
    jabatan: "",
    unitKerja: "BPSDM Perhubungan",
    email: "",
    phone: "",
    role: "pegawai",
    statusLabels: [] as string[],
    password: "password123",
  });
  const [isSubmittingManual, setIsSubmittingManual] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    setErrorMsg(null);
    setLookupHint(null);
  }, [isOpen, initialTab]);

  // Load Satuan Kerja & Unit Kerja when opening Kantor tab (or modal)
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const loadMaster = async () => {
      setIsLoadingMaster(true);
      try {
        const [satkers, units] = await Promise.all([
          fetchSIKSatuanKerja().catch(() => []),
          fetchSIKUnitKerja().catch(() => []),
        ]);
        if (!cancelled) {
          setSatkerList(satkers);
          setUnitList(units);
        }
      } finally {
        if (!cancelled) setIsLoadingMaster(false);
      }
    };
    loadMaster();
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSyncingKantor && !isSyncingIndividual && !isSubmittingManual) {
        onClose();
      }
    };
    if (isOpen) window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, isSyncingKantor, isSyncingIndividual, isSubmittingManual, onClose]);

  const filteredUnits = useMemo(() => {
    const q = unitSearch.trim().toLowerCase();
    return unitList.filter((u) => {
      if (selectedSatkerId && u.satuan_kerja_id !== selectedSatkerId) return false;
      if (!q) return true;
      return (
        u.nama.toLowerCase().includes(q) ||
        (u.kode || "").toLowerCase().includes(q) ||
        (u.satuan_kerja_nama || "").toLowerCase().includes(q)
      );
    });
  }, [unitList, selectedSatkerId, unitSearch]);

  const toggleUnit = (unitId: string) => {
    setErrorMsg(null);
    setSelectedUnitIds((prev) => {
      if (prev.includes(unitId)) return prev.filter((id) => id !== unitId);
      if (prev.length >= 5) {
        setErrorMsg("Maksimal 5 kantor / unit kerja dapat disinkronkan sekaligus.");
        return prev;
      }
      return [...prev, unitId];
    });
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLookupHint(null);
    if (!lookupNip.trim() && !lookupNama.trim()) {
      setErrorMsg("Masukkan NIP (18 digit) atau Nama pegawai untuk mencari di SI-K.");
      return;
    }
    setIsLookingUp(true);
    try {
      const res = await lookupSIKPegawai({
        nip: lookupNip.trim() || undefined,
        nama: lookupNama.trim() || undefined,
      });
      setLookupResults(res.items || []);
      setSelectedNips([]);
      if ((res.items || []).length === 0) {
        setLookupHint(res.hint || "Pegawai tidak ditemukan di SI-K dengan kriteria tersebut.");
      } else {
        setLookupHint(`Ditemukan ${res.total} kandidat dari ${res.source || "SIK Kemenhub"}.`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal mencari pegawai di SI-K.");
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleSyncSingleOrSelected = async (nipsToSync: string[]) => {
    const clean = nipsToSync.map((n) => n.trim()).filter(Boolean);
    if (clean.length === 0) {
      setErrorMsg("Pilih minimal satu pegawai untuk disinkronkan.");
      return;
    }
    setErrorMsg(null);
    setIsSyncingIndividual(true);
    try {
      const res = await syncSIKPegawaiIndividual({
        nips: clean,
        triggered_by: triggeredByName,
      });
      onSuccess(
        res.message ||
          `Berhasil sinkron ${res.total_synced} pegawai dari SI-K (${res.total_inserted} baru, ${res.total_updated} diperbarui).`
      );
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menyinkronkan pegawai dari SI-K.");
    } finally {
      setIsSyncingIndividual(false);
    }
  };

  const handleSyncKantorSubmit = async () => {
    if (selectedUnitIds.length === 0) {
      setErrorMsg("Pilih minimal 1 kantor / unit kerja untuk disinkronkan.");
      return;
    }
    setErrorMsg(null);
    setIsSyncingKantor(true);
    try {
      const res = await syncSIKPegawai({
        unit_kerja_ids: selectedUnitIds,
        triggered_by: triggeredByName,
      });
      onSuccess(
        res.message ||
          `Sync kantor selesai: ${res.total_pegawai} pegawai diproses (${res.total_inserted} baru, ${res.total_updated} diperbarui) beserta atasan otomatis dari SI-K.`
      );
      setSelectedUnitIds([]);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal sinkronisasi kantor dari SI-K.");
    } finally {
      setIsSyncingKantor(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!manualForm.nip.trim() || !manualForm.nama.trim() || !manualForm.email.trim()) {
      setErrorMsg("NIP, Nama Lengkap, dan Email Resmi wajib diisi.");
      return;
    }
    setIsSubmittingManual(true);
    try {
      const created = await createPegawai(manualForm);
      setManualForm({
        nip: "",
        nama: "",
        jabatan: "",
        unitKerja: "BPSDM Perhubungan",
        email: "",
        phone: "",
        role: "pegawai",
        statusLabels: [],
        password: "password123",
      });
      onSuccess(`Pegawai ${created.nama} berhasil ditambahkan secara manual!`, created);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menambahkan pegawai.");
    } finally {
      setIsSubmittingManual(false);
    }
  };

  const isBusy = isSyncingKantor || isSyncingIndividual || isSubmittingManual;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="dash-modal-backdrop"
          onClick={() => !isBusy && onClose()}
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-add-pegawai-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            className="dash-modal-container"
            style={{ maxWidth: "680px", width: "100%" }}
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.95, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 14 }}
            transition={{ type: "spring", stiffness: 380, damping: 28 }}
          >
            {/* Header */}
            <div className="dash-modal-header">
              <div>
                <span className="dash-modal-pill">Manajemen Pegawai &amp; SI-K</span>
                <h3 id="modal-add-pegawai-title" className="dash-modal-title">
                  Tambah &amp; Sinkronisasi Pegawai
                </h3>
                <p className="dash-modal-subtitle">
                  Tambahkan pegawai 1 per 1 dari SI-K, sinkronkan sekaligus per kantor/unit kerja, atau input manual.
                </p>
              </div>
              <button
                type="button"
                className="dash-modal-close-btn"
                onClick={onClose}
                disabled={isBusy}
                aria-label="Tutup modal"
              >
                <X size={18} />
              </button>
            </div>

            {/* 3 Tabs */}
            <div className="pm-modal-tabs">
              <button
                type="button"
                className={`pm-modal-tab ${activeTab === "individu" ? "active" : ""}`}
                onClick={() => {
                  setActiveTab("individu");
                  setErrorMsg(null);
                }}
              >
                <UserPlus size={14} />
                <span>Sync 1 per 1 (SI-K)</span>
              </button>
              <button
                type="button"
                className={`pm-modal-tab ${activeTab === "kantor" ? "active" : ""}`}
                onClick={() => {
                  setActiveTab("kantor");
                  setErrorMsg(null);
                }}
              >
                <Building2 size={14} />
                <span>Sync per Kantor ({selectedUnitIds.length}/5)</span>
              </button>
              <button
                type="button"
                className={`pm-modal-tab ${activeTab === "manual" ? "active" : ""}`}
                onClick={() => {
                  setActiveTab("manual");
                  setErrorMsg(null);
                }}
              >
                <UserCheck size={14} />
                <span>Input Manual</span>
              </button>
            </div>

            {errorMsg && (
              <div className="pm-error" style={{ margin: "12px 24px 0" }}>
                <AlertCircle size={15} />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* TAB 1: SYNC 1 PER 1 (SI-K) */}
            {activeTab === "individu" && (
              <>
                <div className="pm-form">
                  <form onSubmit={handleLookup} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    <div className="pm-grid-2">
                      <div className="pm-field">
                        <label className="pm-label" htmlFor="sik-lookup-nip">
                          NIP Pegawai (18 Digit)
                        </label>
                        <input
                          id="sik-lookup-nip"
                          type="text"
                          className="pm-input"
                          placeholder="Contoh: 198501012010121001"
                          value={lookupNip}
                          onChange={(e) => setLookupNip(e.target.value)}
                        />
                      </div>
                      <div className="pm-field">
                        <label className="pm-label" htmlFor="sik-lookup-nama">
                          Atau Nama Pegawai
                        </label>
                        <input
                          id="sik-lookup-nama"
                          type="text"
                          className="pm-input"
                          placeholder="Contoh: Budi Santoso"
                          value={lookupNama}
                          onChange={(e) => setLookupNama(e.target.value)}
                        />
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <button
                        type="submit"
                        className="dash-btn-primary"
                        disabled={isLookingUp || isSyncingIndividual}
                      >
                        {isLookingUp ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Search size={14} />
                        )}
                        <span>{isLookingUp ? "Mencari di SI-K..." : "Cari di SI-K Kemenhub"}</span>
                      </button>

                      {lookupNip.trim().length >= 8 && (
                        <button
                          type="button"
                          className="dash-btn-outline"
                          disabled={isSyncingIndividual || isLookingUp}
                          onClick={() => handleSyncSingleOrSelected([lookupNip.trim()])}
                        >
                          <RefreshCw size={13} />
                          <span>Langsung Sync NIP Ini</span>
                        </button>
                      )}
                    </div>
                  </form>

                  {lookupHint && (
                    <div style={{ fontSize: "12.5px", color: "#475569", background: "#f8fafc", padding: "8px 12px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                      {lookupHint}
                    </div>
                  )}

                  {lookupResults.length > 0 && (
                    <div style={{ maxHeight: "260px", overflowY: "auto", border: "1px solid #e2e8f0", borderRadius: "10px" }}>
                      {lookupResults.map((item) => {
                        const p = item.pegawai;
                        const isChecked = selectedNips.includes(p.nip);
                        return (
                          <div
                            key={p.nip}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: "12px",
                              padding: "10px 14px",
                              borderBottom: "1px solid #f1f5f9",
                              background: isChecked ? "#eff6ff" : "#ffffff",
                            }}
                          >
                            <label style={{ display: "flex", alignItems: "flex-start", gap: "10px", cursor: "pointer", flex: 1 }}>
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() =>
                                  setSelectedNips((prev) =>
                                    prev.includes(p.nip)
                                      ? prev.filter((x) => x !== p.nip)
                                      : [...prev, p.nip]
                                  )
                                }
                                style={{ marginTop: "3px" }}
                              />
                              <div>
                                <div style={{ fontSize: "13.5px", fontWeight: 600, color: "#0f172a" }}>
                                  {p.nama}{" "}
                                  {item.already_exists ? (
                                    <span style={{ fontSize: "11px", padding: "2px 7px", borderRadius: "999px", background: "#ecfdf5", color: "#047857", fontWeight: 600 }}>
                                      Sudah Terdaftar
                                    </span>
                                  ) : (
                                    <span style={{ fontSize: "11px", padding: "2px 7px", borderRadius: "999px", background: "#eff6ff", color: "#1d4ed8", fontWeight: 600 }}>
                                      Baru
                                    </span>
                                  )}
                                </div>
                                <div style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
                                  NIP: <strong>{p.nip}</strong> · {p.jabatan || "-"}
                                </div>
                                <div style={{ fontSize: "11.5px", color: "#64748b" }}>
                                  {p.unit_kerja || "-"}
                                  {p.sub_unit_kerja ? ` · ${p.sub_unit_kerja}` : ""}
                                </div>
                              </div>
                            </label>
                            <button
                              type="button"
                              className="dash-btn-outline"
                              style={{ padding: "6px 10px", fontSize: "12px", flexShrink: 0 }}
                              disabled={isSyncingIndividual}
                              onClick={() => handleSyncSingleOrSelected([p.nip])}
                            >
                              {item.already_exists ? "Perbarui" : "Tambah"}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="dash-modal-footer">
                  <span className="dash-modal-footer-note">
                    Data pegawai &amp; atasan langsung otomatis ditarik dari SI-K Kemenhub.
                  </span>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <button type="button" className="dash-btn-outline" onClick={onClose} disabled={isBusy}>
                      Tutup
                    </button>
                    {selectedNips.length > 0 && (
                      <button
                        type="button"
                        className="dash-btn-primary"
                        disabled={isSyncingIndividual}
                        onClick={() => handleSyncSingleOrSelected(selectedNips)}
                      >
                        {isSyncingIndividual ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <CheckCircle2 size={14} />
                        )}
                        <span>Sync {selectedNips.length} Terpilih</span>
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}

            {/* TAB 2: SYNC PER KANTOR (SI-K) */}
            {activeTab === "kantor" && (
              <>
                <div className="pm-form">
                  <div className="pm-grid-2">
                    <div className="pm-field">
                      <label className="pm-label" htmlFor="sik-satker-filter">
                        Filter Satuan Kerja (Eselon I)
                      </label>
                      <select
                        id="sik-satker-filter"
                        className="pm-select"
                        value={selectedSatkerId}
                        onChange={(e) => setSelectedSatkerId(e.target.value)}
                      >
                        <option value="">Semua Satuan Kerja ({satkerList.length})</option>
                        {satkerList.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.nama}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="pm-field">
                      <label className="pm-label" htmlFor="sik-unit-search">
                        Cari Unit Kerja / Kantor
                      </label>
                      <input
                        id="sik-unit-search"
                        type="text"
                        className="pm-input"
                        placeholder="Ketik nama kantor / unit kerja..."
                        value={unitSearch}
                        onChange={(e) => setUnitSearch(e.target.value)}
                      />
                    </div>
                  </div>

                  {selectedUnitIds.length > 0 && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                      {selectedUnitIds.map((uid) => {
                        const unit = unitList.find((u) => u.id === uid);
                        return (
                          <span
                            key={uid}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "6px",
                              padding: "4px 10px",
                              borderRadius: "999px",
                              background: "#eff6ff",
                              color: "#1d4ed8",
                              fontSize: "12px",
                              fontWeight: 600,
                              border: "1px solid #bfdbfe",
                            }}
                          >
                            <span>{unit?.nama || uid}</span>
                            <button
                              type="button"
                              onClick={() => toggleUnit(uid)}
                              style={{ border: "none", background: "transparent", color: "#1d4ed8", cursor: "pointer", padding: 0, display: "flex" }}
                            >
                              <X size={12} />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}

                  <div style={{ maxHeight: "250px", overflowY: "auto", border: "1px solid #e2e8f0", borderRadius: "10px" }}>
                    {isLoadingMaster ? (
                      <div style={{ padding: "28px", textAlign: "center", color: "#64748b", fontSize: "13px" }}>
                        Memuat daftar kantor / unit kerja...
                      </div>
                    ) : filteredUnits.length === 0 ? (
                      <div style={{ padding: "28px", textAlign: "center", color: "#64748b", fontSize: "13px" }}>
                        Tidak ada kantor / unit kerja yang cocok.
                      </div>
                    ) : (
                      filteredUnits.slice(0, 120).map((unit) => {
                        const checked = selectedUnitIds.includes(unit.id);
                        return (
                          <div
                            key={unit.id}
                            onClick={() => toggleUnit(unit.id)}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: "12px",
                              padding: "10px 14px",
                              borderBottom: "1px solid #f1f5f9",
                              cursor: "pointer",
                              background: checked ? "#eff6ff" : "#ffffff",
                            }}
                          >
                            <div>
                              <div style={{ fontSize: "13px", fontWeight: 600, color: "#0f172a" }}>
                                {unit.nama}
                              </div>
                              <div style={{ fontSize: "11.5px", color: "#64748b", marginTop: "2px" }}>
                                {unit.satuan_kerja_nama || "-"} · {unit.total_pegawai ?? 0} pegawai lokal
                              </div>
                            </div>
                            <div
                              style={{
                                width: "20px",
                                height: "20px",
                                borderRadius: "6px",
                                border: checked ? "1px solid #1d4ed8" : "1px solid #cbd5e1",
                                background: checked ? "#1d4ed8" : "#ffffff",
                                color: "#ffffff",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                flexShrink: 0,
                              }}
                            >
                              {checked && <Check size={13} />}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="dash-modal-footer">
                  <span className="dash-modal-footer-note">
                    Pilih 1–5 kantor. Pegawai &amp; atasan langsung otomatis disinkronkan dari SI-K.
                  </span>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <button type="button" className="dash-btn-outline" onClick={onClose} disabled={isBusy}>
                      Batal
                    </button>
                    <button
                      type="button"
                      className="dash-btn-primary"
                      disabled={isSyncingKantor || selectedUnitIds.length === 0}
                      onClick={handleSyncKantorSubmit}
                    >
                      {isSyncingKantor ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <RefreshCw size={14} />
                      )}
                      <span>
                        {isSyncingKantor
                          ? "Menyinkronkan Kantor..."
                          : `Sync ${selectedUnitIds.length} Kantor Terpilih`}
                      </span>
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* TAB 3: INPUT MANUAL */}
            {activeTab === "manual" && (
              <form onSubmit={handleManualSubmit}>
                <div className="pm-form">
                  <div className="pm-grid-2">
                    <div className="pm-field">
                      <label className="pm-label" htmlFor="man-nip">
                        NIP <span className="pm-req">*</span>
                      </label>
                      <input
                        id="man-nip"
                        type="text"
                        required
                        className="pm-input"
                        placeholder="199501012022031001"
                        value={manualForm.nip}
                        onChange={(e) => setManualForm({ ...manualForm, nip: e.target.value })}
                      />
                    </div>
                    <div className="pm-field">
                      <label className="pm-label" htmlFor="man-nama">
                        Nama Lengkap <span className="pm-req">*</span>
                      </label>
                      <input
                        id="man-nama"
                        type="text"
                        required
                        className="pm-input"
                        placeholder="Dr. Budi Santoso, S.T., M.T."
                        value={manualForm.nama}
                        onChange={(e) => setManualForm({ ...manualForm, nama: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="pm-grid-2">
                    <div className="pm-field">
                      <label className="pm-label" htmlFor="man-jabatan">
                        Jabatan
                      </label>
                      <input
                        id="man-jabatan"
                        type="text"
                        className="pm-input"
                        placeholder="Analis Kebijakan Ahli Muda"
                        value={manualForm.jabatan}
                        onChange={(e) => setManualForm({ ...manualForm, jabatan: e.target.value })}
                      />
                    </div>
                    <div className="pm-field">
                      <label className="pm-label" htmlFor="man-unit">
                        Unit Kerja / Kantor
                      </label>
                      <input
                        id="man-unit"
                        type="text"
                        list="sik-unit-datalist"
                        className="pm-input"
                        value={manualForm.unitKerja}
                        onChange={(e) => setManualForm({ ...manualForm, unitKerja: e.target.value })}
                      />
                      <datalist id="sik-unit-datalist">
                        {unitList.slice(0, 100).map((u) => (
                          <option key={u.id} value={u.nama} />
                        ))}
                      </datalist>
                    </div>
                  </div>

                  <div className="pm-grid-2">
                    <div className="pm-field">
                      <label className="pm-label" htmlFor="man-email">
                        Email Resmi <span className="pm-req">*</span>
                      </label>
                      <input
                        id="man-email"
                        type="email"
                        required
                        className="pm-input"
                        placeholder="nama@kemenhub.go.id"
                        value={manualForm.email}
                        onChange={(e) => setManualForm({ ...manualForm, email: e.target.value })}
                      />
                    </div>
                    <div className="pm-field">
                      <label className="pm-label" htmlFor="man-phone">
                        Nomor Handphone
                      </label>
                      <input
                        id="man-phone"
                        type="tel"
                        className="pm-input"
                        placeholder="+62 812-xxxx-xxxx"
                        value={manualForm.phone}
                        onChange={(e) => setManualForm({ ...manualForm, phone: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="pm-grid-2">
                    <div className="pm-field">
                      <label className="pm-label" htmlFor="man-role">
                        Peran / Role
                      </label>
                      <select
                        id="man-role"
                        className="pm-select"
                        disabled={!isSuperAdmin}
                        value={manualForm.role}
                        onChange={(e) => setManualForm({ ...manualForm, role: e.target.value })}
                      >
                        <option value="pegawai">Pegawai</option>
                        {isSuperAdmin && <option value="admin">Admin</option>}
                        {isSuperAdmin && <option value="super_admin">Super Admin</option>}
                      </select>
                    </div>
                    <div className="pm-field">
                      <label className="pm-label" htmlFor="man-pass">
                        Kata Sandi Awal
                      </label>
                      <input
                        id="man-pass"
                        type="text"
                        className="pm-input"
                        value={manualForm.password}
                        onChange={(e) => setManualForm({ ...manualForm, password: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="pm-field">
                    <span className="pm-label">Status / Label (Opsional, Multi-pilih)</span>
                    <div className="pm-check-group">
                      {["Alumni", "Evaluator"].map((lbl) => {
                        const checked = manualForm.statusLabels.includes(lbl);
                        return (
                          <button
                            key={lbl}
                            type="button"
                            className={`pm-check-pill ${checked ? "checked" : ""}`}
                            onClick={() =>
                              setManualForm((prev) => ({
                                ...prev,
                                statusLabels: prev.statusLabels.includes(lbl)
                                  ? prev.statusLabels.filter((x) => x !== lbl)
                                  : [...prev.statusLabels, lbl],
                              }))
                            }
                          >
                            <CheckCircle2 size={13} />
                            <span>{lbl}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="dash-modal-footer">
                  <button type="button" className="dash-btn-outline" onClick={onClose} disabled={isBusy}>
                    Batal
                  </button>
                  <button type="submit" className="dash-btn-primary" disabled={isSubmittingManual}>
                    {isSubmittingManual ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <UserPlus size={14} />
                    )}
                    <span>{isSubmittingManual ? "Menyimpan..." : "Simpan Pegawai"}</span>
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
