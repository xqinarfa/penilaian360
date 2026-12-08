"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Loader2, Search, Check, Lock } from "lucide-react";
import type { JenisPelatihanItem, PeriodeEvaluasiItem, PegawaiItem } from "@/types";
import {
  fetchPelatihanList,
  fetchPegawaiList,
  createPeriode,
  type CreatePeriodePenilaiInput,
} from "@/lib/api";

interface CreatePeriodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newPeriode: PeriodeEvaluasiItem) => void;
}

interface ResolvedSIKRelations {
  atasan: PegawaiItem | null;
  bawahan: PegawaiItem[];
  rekanDefaultIds: string[];
}

function resolveSIKRelations(
  alumni: PegawaiItem | undefined,
  list: PegawaiItem[]
): ResolvedSIKRelations {
  if (!alumni) return { atasan: null, bawahan: [], rekanDefaultIds: [] };

  const byId = new Map(list.map((p) => [p.id, p]));
  const findByName = (raw?: string) => {
    if (!raw) return undefined;
    // Backend formats atasan as "Nama — Jabatan"; strip suffix before matching
    const cleanName = raw.split("—")[0].split(" - ")[0].trim().toLowerCase();
    return list.find((p) => p.nama.trim().toLowerCase() === cleanName);
  };

  // A: Atasan Langsung (from SI-K)
  let atasan: PegawaiItem | null = null;
  if (alumni.atasanId && byId.has(alumni.atasanId)) {
    atasan = byId.get(alumni.atasanId) || null;
  } else if (alumni.atasan) {
    atasan = findByName(alumni.atasan) || null;
  }
  if (atasan && atasan.id === alumni.id) atasan = null;

  // B: Bawahan Langsung (from SI-K)
  const bawahanMap = new Map<string, PegawaiItem>();
  if (alumni.bawahanIds && alumni.bawahanIds.length > 0) {
    alumni.bawahanIds.forEach((id) => {
      const p = byId.get(id);
      if (p && p.id !== alumni.id && p.id !== atasan?.id) bawahanMap.set(p.id, p);
    });
  } else {
    (alumni.bawahan || []).forEach((name) => {
      const p = findByName(name);
      if (p && p.id !== alumni.id && p.id !== atasan?.id) bawahanMap.set(p.id, p);
    });
  }
  const bawahan = Array.from(bawahanMap.values());

  // R: Rekan Kerja default (from SI-K, editable)
  const rekanSet = new Set<string>();
  const lockedIds = new Set<string>([
    alumni.id,
    ...(atasan ? [atasan.id] : []),
    ...bawahan.map((b) => b.id),
  ]);

  if (alumni.rekanIds && alumni.rekanIds.length > 0) {
    alumni.rekanIds.forEach((id) => {
      if (byId.has(id) && !lockedIds.has(id)) rekanSet.add(id);
    });
  } else {
    (alumni.rekanKerja || []).forEach((name) => {
      const p = findByName(name);
      if (p && !lockedIds.has(p.id)) rekanSet.add(p.id);
    });
  }

  return {
    atasan,
    bawahan,
    rekanDefaultIds: Array.from(rekanSet),
  };
}

export default function CreatePeriodeModal({
  isOpen,
  onClose,
  onSuccess,
}: CreatePeriodeModalProps) {
  const [nama, setNama] = useState("");
  const [pelatihanList, setPelatihanList] = useState<JenisPelatihanItem[]>([]);
  const [selectedPelatihanId, setSelectedPelatihanId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [status, setStatus] = useState("Berjalan");

  const [pegawaiList, setPegawaiList] = useState<PegawaiItem[]>([]);
  const [selectedAlumniIds, setSelectedAlumniIds] = useState<string[]>([]);
  const [activeAlumniId, setActiveAlumniId] = useState("");
  // Only Rekan Kerja (R) can be added/removed; D, A, B are auto-locked from SI-K
  const [rekanIdsByAlumni, setRekanIdsByAlumni] = useState<Record<string, string[]>>({});
  const [rekanSearch, setRekanSearch] = useState("");

  const [isLoadingPelatihan, setIsLoadingPelatihan] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      const now = new Date();
      const future = new Date();
      future.setDate(now.getDate() + 21);
      const toIso = (d: Date) => d.toISOString().split("T")[0];

      setStartDate(toIso(now));
      setEndDate(toIso(future));
      setNama("");
      setStatus("Berjalan");
      setSelectedAlumniIds([]);
      setActiveAlumniId("");
      setRekanIdsByAlumni({});
      setRekanSearch("");
      setError(null);

      setIsLoadingPelatihan(true);
      fetchPelatihanList()
        .then((list) => {
          setPelatihanList(list);
          if (list.length > 0) setSelectedPelatihanId(list[0].id);
        })
        .catch(() => setError("Gagal memuat daftar pelatihan."))
        .finally(() => setIsLoadingPelatihan(false));

      fetchPegawaiList({ limit: 200 })
        .then((res) => setPegawaiList(res.items || []))
        .catch(() => {});
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen, isSubmitting, onClose]);

  const availableAlumniOptions = useMemo(
    () => pegawaiList.filter((p) => !selectedAlumniIds.includes(p.id)),
    [pegawaiList, selectedAlumniIds]
  );

  const activeAlumni = useMemo(
    () => pegawaiList.find((p) => p.id === activeAlumniId) || null,
    [pegawaiList, activeAlumniId]
  );

  const activeSIK = useMemo(
    () => resolveSIKRelations(activeAlumni || undefined, pegawaiList),
    [activeAlumni, pegawaiList]
  );

  const activeLockedIds = useMemo(() => {
    const s = new Set<string>();
    if (activeAlumni) s.add(activeAlumni.id);
    if (activeSIK.atasan) s.add(activeSIK.atasan.id);
    activeSIK.bawahan.forEach((b) => s.add(b.id));
    return s;
  }, [activeAlumni, activeSIK]);

  const activeRekanIds = useMemo(
    () => (activeAlumniId ? rekanIdsByAlumni[activeAlumniId] || [] : []),
    [activeAlumniId, rekanIdsByAlumni]
  );

  const filteredRekanCandidates = useMemo(() => {
    const q = rekanSearch.trim().toLowerCase();
    return pegawaiList.filter((p) => {
      if (activeLockedIds.has(p.id)) return false;
      if (!q) return true;
      return (
        p.nama.toLowerCase().includes(q) ||
        p.nip.toLowerCase().includes(q) ||
        (p.unitKerja || "").toLowerCase().includes(q)
      );
    });
  }, [pegawaiList, activeLockedIds, rekanSearch]);

  const handleAddAlumni = useCallback(
    (alumniId: string) => {
      if (!alumniId || selectedAlumniIds.includes(alumniId)) return;
      const alm = pegawaiList.find((p) => p.id === alumniId);
      const sik = resolveSIKRelations(alm, pegawaiList);

      setSelectedAlumniIds((prev) => [...prev, alumniId]);
      setActiveAlumniId(alumniId);
      setRekanIdsByAlumni((prev) =>
        prev[alumniId] ? prev : { ...prev, [alumniId]: sik.rekanDefaultIds }
      );
    },
    [pegawaiList, selectedAlumniIds]
  );

  const handleRemoveAlumni = (alumniId: string) => {
    setSelectedAlumniIds((prev) => {
      const next = prev.filter((id) => id !== alumniId);
      if (activeAlumniId === alumniId) {
        setActiveAlumniId(next[0] || "");
      }
      return next;
    });
  };

  const toggleRekan = (pegawaiId: string) => {
    if (!activeAlumniId) return;
    setRekanIdsByAlumni((prev) => {
      const curr = prev[activeAlumniId] || [];
      const next = curr.includes(pegawaiId)
        ? curr.filter((id) => id !== pegawaiId)
        : [...curr, pegawaiId];
      return { ...prev, [activeAlumniId]: next };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nama.trim() || !selectedPelatihanId || !startDate || !endDate) {
      setError("Semua kolom bertanda bintang wajib diisi.");
      return;
    }
    if (new Date(endDate) < new Date(startDate)) {
      setError("Batas akhir tidak boleh lebih awal dari tanggal mulai.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const alumniAssignments =
        selectedAlumniIds.length > 0
          ? selectedAlumniIds.map((alumniId) => {
              const alm = pegawaiList.find((p) => p.id === alumniId);
              const sik = resolveSIKRelations(alm, pegawaiList);
              const rekanIds = rekanIdsByAlumni[alumniId] ?? sik.rekanDefaultIds;

              const penilai: CreatePeriodePenilaiInput[] = [
                { pegawaiId: alumniId, kategori: "D", kanal: "both" },
              ];
              if (sik.atasan) {
                penilai.push({ pegawaiId: sik.atasan.id, kategori: "A", kanal: "both" });
              }
              sik.bawahan.forEach((b) => {
                penilai.push({ pegawaiId: b.id, kategori: "B", kanal: "both" });
              });
              rekanIds.forEach((rId) => {
                penilai.push({ pegawaiId: rId, kategori: "R", kanal: "both" });
              });

              return { pegawaiId: alumniId, penilai };
            })
          : undefined;

      const created = await createPeriode({
        nama: nama.trim(),
        pelatihanId: selectedPelatihanId,
        startDate,
        endDate,
        status,
        alumniPegawaiIds: selectedAlumniIds,
        alumniAssignments,
      });

      onSuccess(created);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal membuat periode evaluasi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="dash-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-create-periode-title"
          onClick={() => !isSubmitting && onClose()}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <motion.div
            className="dash-modal-container"
            style={{
              maxWidth: "540px",
              width: "100%",
              maxHeight: "90vh",
              display: "flex",
              flexDirection: "column",
            }}
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="dash-modal-header">
              <div>
                <h3 id="modal-create-periode-title" className="dash-modal-title">
                  Buat Periode Baru
                </h3>
                <p className="dash-modal-subtitle">
                  Penilai otomatis dari sinkronisasi SI-K (Rekan Kerja dapat disesuaikan)
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="dash-modal-close-btn"
                aria-label="Tutup"
              >
                <X size={18} />
              </button>
            </div>

            {error && <div className="pm-error">{error}</div>}

            <form
              onSubmit={handleSubmit}
              style={{ display: "flex", flexDirection: "column", minHeight: 0, flex: 1 }}
            >
              <div className="pm-form" style={{ overflowY: "auto", flex: 1, minHeight: 0 }}>
                <div className="pm-field">
                  <label className="pm-label" htmlFor="pm-nama">
                    Nama Periode <span className="pm-req">*</span>
                  </label>
                  <input
                    id="pm-nama"
                    type="text"
                    required
                    placeholder="Contoh: Latsar CPNS Gelombang IV 2026"
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    className="pm-input"
                  />
                </div>

                <div className="pm-grid-2">
                  <div className="pm-field">
                    <label className="pm-label" htmlFor="pm-pelatihan">
                      Jenis Pelatihan <span className="pm-req">*</span>
                    </label>
                    <select
                      id="pm-pelatihan"
                      disabled={isLoadingPelatihan}
                      value={selectedPelatihanId}
                      onChange={(e) => setSelectedPelatihanId(e.target.value)}
                      className="pm-select"
                    >
                      {pelatihanList.length === 0 ? (
                        <option value="">
                          {isLoadingPelatihan ? "Memuat..." : "Tidak ada pelatihan"}
                        </option>
                      ) : (
                        pelatihanList.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nama}
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div className="pm-field">
                    <label className="pm-label" htmlFor="pm-status">
                      Status Awal
                    </label>
                    <select
                      id="pm-status"
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                      className="pm-select"
                    >
                      <option value="Berjalan">Berjalan</option>
                      <option value="Terjadwal">Terjadwal</option>
                      <option value="Selesai">Selesai</option>
                    </select>
                  </div>
                </div>

                <div className="pm-grid-2">
                  <div className="pm-field">
                    <label className="pm-label" htmlFor="pm-start">
                      Tanggal Mulai <span className="pm-req">*</span>
                    </label>
                    <input
                      id="pm-start"
                      type="date"
                      required
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="pm-input"
                    />
                  </div>
                  <div className="pm-field">
                    <label className="pm-label" htmlFor="pm-end">
                      Batas Akhir <span className="pm-req">*</span>
                    </label>
                    <input
                      id="pm-end"
                      type="date"
                      required
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="pm-input"
                    />
                  </div>
                </div>

                {/* Peserta Alumni */}
                <div className="pm-field">
                  <label className="pm-label" htmlFor="pm-add-alumni">
                    Peserta Alumni ({selectedAlumniIds.length})
                  </label>
                  <select
                    id="pm-add-alumni"
                    className="pm-select"
                    value=""
                    onChange={(e) => handleAddAlumni(e.target.value)}
                  >
                    <option value="">+ Tambah peserta alumni...</option>
                    {availableAlumniOptions.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nama} — {p.nip}
                      </option>
                    ))}
                  </select>

                  {selectedAlumniIds.length > 0 && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
                      {selectedAlumniIds.map((id) => {
                        const alm = pegawaiList.find((p) => p.id === id);
                        const isActive = id === activeAlumniId;
                        return (
                          <span
                            key={id}
                            onClick={() => setActiveAlumniId(id)}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 6,
                              padding: "4px 10px",
                              borderRadius: 9999,
                              fontSize: "12px",
                              fontWeight: 600,
                              cursor: "pointer",
                              background: isActive ? "#1F6FD1" : "#F1F5F9",
                              color: isActive ? "#FFFFFF" : "#334155",
                            }}
                          >
                            <span>{alm ? alm.nama : id}</span>
                            <button
                              type="button"
                              aria-label={`Hapus ${alm?.nama || "alumni"}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveAlumni(id);
                              }}
                              style={{
                                background: "none",
                                border: "none",
                                color: "inherit",
                                cursor: "pointer",
                                padding: 0,
                                display: "inline-flex",
                                opacity: 0.85,
                              }}
                            >
                              <X size={12} />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Penilai Otomatis SI-K + Rekan Kerja Editable */}
                {activeAlumni && (
                  <div className="pm-field" style={{ gap: 10 }}>
                    {/* Otomatis dari SI-K (Terkunci) */}
                    <div
                      style={{
                        border: "1px solid #E2E8F0",
                        borderRadius: 10,
                        background: "#F8FAFC",
                        padding: "10px 12px",
                        display: "flex",
                        flexDirection: "column",
                        gap: 6,
                        fontSize: "12px",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 5,
                          fontSize: "11px",
                          fontWeight: 700,
                          color: "#64748B",
                          textTransform: "uppercase",
                          letterSpacing: "0.04em",
                        }}
                      >
                        <Lock size={11} />
                        <span>Otomatis dari SI-K — {activeAlumni.nama}</span>
                      </div>

                      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                        <span style={{ color: "#64748B" }}>D · Diri Sendiri</span>
                        <strong style={{ color: "#0F172A", textAlign: "right" }}>
                          {activeAlumni.nama}
                        </strong>
                      </div>

                      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                        <span style={{ color: "#64748B" }}>A · Atasan</span>
                        <strong
                          style={{
                            color: activeSIK.atasan ? "#0F172A" : "#94A3B8",
                            textAlign: "right",
                          }}
                        >
                          {activeSIK.atasan ? activeSIK.atasan.nama : "Belum ada di SI-K"}
                        </strong>
                      </div>

                      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                        <span style={{ color: "#64748B", flexShrink: 0 }}>
                          B · Bawahan ({activeSIK.bawahan.length})
                        </span>
                        <strong
                          style={{
                            color: activeSIK.bawahan.length > 0 ? "#0F172A" : "#94A3B8",
                            textAlign: "right",
                          }}
                        >
                          {activeSIK.bawahan.length > 0
                            ? activeSIK.bawahan.map((b) => b.nama).join(", ")
                            : "Tidak ada di SI-K"}
                        </strong>
                      </div>
                    </div>

                    {/* R · Rekan Kerja (Otomatis dari SI-K, dapat ditambah / dikurangi) */}
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                        <label className="pm-label" style={{ margin: 0 }}>
                          R · Rekan Kerja ({activeRekanIds.length})
                        </label>
                        <span style={{ fontSize: "11px", color: "#64748B" }}>
                          Dapat ditambah / dikurangi
                        </span>
                      </div>

                      {activeRekanIds.length > 0 && (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                          {activeRekanIds.map((rId) => {
                            const r = pegawaiList.find((p) => p.id === rId);
                            return (
                              <span
                                key={rId}
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 5,
                                  padding: "3px 8px",
                                  borderRadius: 9999,
                                  fontSize: "11.5px",
                                  fontWeight: 600,
                                  background: "#DCFCE7",
                                  color: "#166534",
                                }}
                              >
                                <span>{r ? r.nama : rId}</span>
                                <button
                                  type="button"
                                  aria-label={`Hapus rekan ${r?.nama || ""}`}
                                  onClick={() => toggleRekan(rId)}
                                  style={{
                                    background: "none",
                                    border: "none",
                                    color: "inherit",
                                    cursor: "pointer",
                                    padding: 0,
                                    display: "inline-flex",
                                  }}
                                >
                                  <X size={11} />
                                </button>
                              </span>
                            );
                          })}
                        </div>
                      )}

                      <div style={{ position: "relative" }}>
                        <Search
                          size={14}
                          style={{
                            position: "absolute",
                            left: 10,
                            top: "50%",
                            transform: "translateY(-50%)",
                            color: "#94A3B8",
                            pointerEvents: "none",
                          }}
                        />
                        <input
                          type="search"
                          className="pm-input"
                          style={{ paddingLeft: 32, height: 34, fontSize: "12.5px" }}
                          placeholder="Cari untuk tambah / kurangi rekan kerja..."
                          value={rekanSearch}
                          onChange={(e) => setRekanSearch(e.target.value)}
                        />
                      </div>

                      <div
                        style={{
                          border: "1px solid #E2E8F0",
                          borderRadius: 10,
                          maxHeight: 165,
                          overflowY: "auto",
                          background: "#FFFFFF",
                        }}
                      >
                        {filteredRekanCandidates.length === 0 ? (
                          <div style={{ padding: "14px", textAlign: "center", fontSize: "12px", color: "#94A3B8" }}>
                            Pegawai tidak ditemukan.
                          </div>
                        ) : (
                          filteredRekanCandidates.map((cand) => {
                            const checked = activeRekanIds.includes(cand.id);
                            return (
                              <button
                                key={cand.id}
                                type="button"
                                onClick={() => toggleRekan(cand.id)}
                                style={{
                                  width: "100%",
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 10,
                                  padding: "8px 12px",
                                  border: "none",
                                  borderBottom: "1px solid #F1F5F9",
                                  background: checked ? "#EFF6FF" : "#FFFFFF",
                                  textAlign: "left",
                                  cursor: "pointer",
                                }}
                              >
                                <span
                                  style={{
                                    width: 16,
                                    height: 16,
                                    borderRadius: 4,
                                    border: checked
                                      ? "1px solid #1F6FD1"
                                      : "1px solid #CBD5E1",
                                    background: checked ? "#1F6FD1" : "#FFFFFF",
                                    color: "#FFFFFF",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    flexShrink: 0,
                                  }}
                                >
                                  {checked && <Check size={11} strokeWidth={3} />}
                                </span>

                                <div style={{ minWidth: 0, flex: 1 }}>
                                  <div style={{ fontSize: "12.5px", fontWeight: 600, color: "#0F172A" }}>
                                    {cand.nama}
                                  </div>
                                  <div
                                    style={{
                                      fontSize: "11px",
                                      color: "#64748B",
                                      overflow: "hidden",
                                      textOverflow: "ellipsis",
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    {cand.nip} &bull; {cand.unitKerja || cand.jabatan}
                                  </div>
                                </div>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="dash-modal-footer">
                <button
                  type="button"
                  onClick={onClose}
                  className="dash-btn-outline"
                  disabled={isSubmitting}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="dash-btn-primary"
                  disabled={isSubmitting || isLoadingPelatihan}
                >
                  {isSubmitting && <Loader2 size={14} className="animate-spin" />}
                  <span>{isSubmitting ? "Menyimpan..." : "Simpan Periode"}</span>
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
