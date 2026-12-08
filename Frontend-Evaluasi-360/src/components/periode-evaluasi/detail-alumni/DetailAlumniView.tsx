"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Loader2, AlertCircle, Users, UserPlus, Search, Check, X } from "lucide-react";
import "./detail-alumni.css";
import {
  PenilaiItem,
  CandidatePegawai,
  AlumniProfile,
} from "./types";
import type { AlumniItem } from "@/types";
import {
  fetchAlumniList,
  fetchAlumniDetail,
  fetchPegawaiList,
  addAlumniToPeriode,
  addPenilaiBatch,
  gantiPenilai,
  batalkanPenugasan,
  kirimPengingatPenugasan,
} from "@/lib/api";
import { AlumniIdentityCard } from "./AlumniIdentityCard";
import { PenilaiTableSection } from "./PenilaiTableSection";
import { KelengkapanPenilaiCard } from "./KelengkapanPenilaiCard";
import { AmbangKerahasiaanCard } from "./AmbangKerahasiaanCard";
import { AksiPeriodeCard } from "./AksiPeriodeCard";
import { PenilaiActionMenu } from "./PenilaiActionMenu";
import { ModalGantiPenilai, SelectedAddPenilai } from "./ModalGantiPenilai";
import { ModalBatalkanPenugasan } from "./ModalBatalkanPenugasan";

interface ToastInfo {
  id: number;
  message: string;
  type: "success" | "info" | "warning";
}

export const DetailAlumniView: React.FC = () => {
  const searchParams = useSearchParams();
  const router = useRouter();
  const paramId = searchParams.get("id") || "";
  const paramPeriodeId = searchParams.get("periodeId") || "";

  const [periodeAlumniList, setPeriodeAlumniList] = useState<AlumniItem[]>([]);
  const [activeAlumniId, setActiveAlumniId] = useState<string>(paramId);
  const [alumni, setAlumni] = useState<AlumniProfile | null>(null);
  const [penilaiList, setPenilaiList] = useState<PenilaiItem[]>([]);
  const [candidates, setCandidates] = useState<CandidatePegawai[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Popover menu state
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [menuTarget, setMenuTarget] = useState<PenilaiItem | null>(null);
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);

  // Modal states
  const [isModalGantiOpen, setIsModalGantiOpen] = useState(false);
  const [isModalBatalOpen, setIsModalBatalOpen] = useState(false);
  const [modalTargetPenilai, setModalTargetPenilai] = useState<PenilaiItem | null>(null);

  // Add alumni to periode modal state
  const [isAddAlumniOpen, setIsAddAlumniOpen] = useState(false);
  const [selectedNewPegawaiIds, setSelectedNewPegawaiIds] = useState<string[]>([]);
  const [addAlumniSearch, setAddAlumniSearch] = useState("");
  const [isAddingAlumni, setIsAddingAlumni] = useState(false);

  // Toast state
  const [toast, setToast] = useState<ToastInfo | null>(null);

  const showToast = (message: string, type: "success" | "info" | "warning" = "success") => {
    const id = Date.now();
    setToast({ id, message, type });
    setTimeout(() => {
      setToast((current) => (current?.id === id ? null : current));
    }, 4500);
  };

  // Load real alumni detail and replacement candidates from live PostgreSQL backend
  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      // Always load pegawai candidates so user can add alumni even if periode is currently empty
      const pegList = await fetchPegawaiList({ limit: 200 });
      if (pegList && pegList.items) {
        setCandidates(
          pegList.items.map((p) => {
            const inisial = p.nama
              ? p.nama
                  .split(" ")
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((x) => x[0])
                  .join("")
                  .toUpperCase()
              : "PG";
            return {
              id: p.id,
              nama: p.nama,
              nip: p.nip,
              jabatan: p.jabatan,
              unitKerja: p.unitKerja,
              avatarText: inisial,
            };
          })
        );
      }

      // Load alumni list scoped to periodeId (if provided) so we always match the selected periode
      const list = await fetchAlumniList(paramPeriodeId || undefined);
      setPeriodeAlumniList(list);

      let targetId = paramId;
      if (!targetId) {
        if (list.length === 0) {
          setAlumni(null);
          setPenilaiList([]);
          setActiveAlumniId("");
          setError(
            paramPeriodeId
              ? "Belum ada peserta alumni yang terdaftar pada periode evaluasi ini."
              : "Belum ada data alumni evaluasi di database."
          );
          return;
        }
        targetId = list[0].id;
      }

      setActiveAlumniId(targetId);
      const detail = await fetchAlumniDetail(targetId);
      if (detail && detail.alumni) {
        const a = detail.alumni;
        const initials = a.nama
          ? a.nama
              .split(" ")
              .filter(Boolean)
              .slice(0, 2)
              .map((x: string) => x[0])
              .join("")
              .toUpperCase()
          : "AL";

        setAlumni({
          nama: a.nama || "-",
          nip: a.nip || "-",
          jabatan: a.jabatan || "-",
          unitKerja: a.unitKerja || "-",
          avatarText: initials,
          lulusLms: a.selesaiLms || "-",
          sharingKms: a.sharingKms || "-",
          masaPengisian: a.masaPengisian || a.jatuhTempo || "-",
          periodeNama: a.periodeNama || a.pelatihan || "-",
        });
      } else {
        setAlumni(null);
      }

      setPenilaiList(Array.isArray(detail?.penilaiList) ? detail.penilaiList : []);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Gagal memuat detail penugasan alumni dari database.";
      setError(msg);
      setAlumni(null);
      setPenilaiList([]);
    } finally {
      setIsLoading(false);
    }
  }, [paramId, paramPeriodeId]);

  const handleSelectAlumniInPeriode = (newAlumniId: string) => {
    const qs = new URLSearchParams();
    qs.set("id", newAlumniId);
    if (paramPeriodeId) qs.set("periodeId", paramPeriodeId);
    router.replace(`/periode-evaluasi/detail-alumni?${qs.toString()}`, {
      scroll: false,
    });
  };

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Open popover menu for a specific row
  const handleOpenMenu = (penilai: PenilaiItem, rect: DOMRect) => {
    setMenuTarget(penilai);
    setAnchorRect(rect);
    setIsMenuOpen(true);
  };

  const handleCloseMenu = () => {
    setIsMenuOpen(false);
  };

  // Menu action triggers
  const handleResend = (penilai: PenilaiItem) => {
    showToast(`Undangan evaluasi berhasil dikirim ulang ke ${penilai.nama} via ${penilai.kanal.toUpperCase()}.`);
  };

  const handleRemind = async (penilai: PenilaiItem) => {
    try {
      await kirimPengingatPenugasan(penilai.id, { kanal: penilai.kanal });
      setPenilaiList((prev) =>
        prev.map((item) => {
          if (item.id === penilai.id) {
            return {
              ...item,
              pengingatCount: (item.pengingatCount || 0) + 1,
              aktivitasTerakhir: "Baru saja diingatkan",
            };
          }
          return item;
        })
      );
      showToast(`Pengingat evaluasi telah dikirim ke ${penilai.nama}.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gagal mengirim pengingat.";
      showToast(msg, "warning");
    }
  };

  const handleOpenReplaceModal = (penilai: PenilaiItem | null = null) => {
    setModalTargetPenilai(penilai);
    setIsModalGantiOpen(true);
  };

  const handleOpenCancelModal = (penilai: PenilaiItem) => {
    setModalTargetPenilai(penilai);
    setIsModalBatalOpen(true);
  };

  // Real action: Cancellation confirmed to backend
  const handleConfirmCancel = async (penilai: PenilaiItem, alasan: string) => {
    try {
      await batalkanPenugasan(penilai.id, alasan);
      setPenilaiList((prev) => prev.filter((p) => p.id !== penilai.id));
      showToast(
        `Penugasan ${penilai.nama} (${penilai.kategoriLabel}) berhasil dibatalkan di database.`,
        "warning"
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gagal membatalkan penugasan.";
      showToast(msg, "warning");
    }
  };

  // Real action: Replacement confirmed to backend
  const handleConfirmReplace = async (candidate: CandidatePegawai, targetPenilai: PenilaiItem | null) => {
    if (targetPenilai) {
      try {
        await gantiPenilai(targetPenilai.id, {
          calonPegawaiId: candidate.id,
          kanal: targetPenilai.kanal,
        });
        setPenilaiList((prev) =>
          prev.map((item) => {
            if (item.id === targetPenilai.id) {
              return {
                ...item,
                nama: candidate.nama,
                nip: candidate.nip,
                jabatan: candidate.jabatan,
                avatarText: candidate.avatarText,
                status: "Belum dibuka",
                aktivitasTerakhir: "Baru saja ditugaskan",
                pengingatCount: 0,
              };
            }
            return item;
          })
        );
        showToast(
          `Penilai berhasil diganti dengan ${candidate.nama}. Perubahan tersimpan di database.`,
          "success"
        );
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Gagal mengganti penilai.";
        showToast(msg, "warning");
      }
    }
  };

  // Real action: Add multiple evaluators to alumni in PostgreSQL
  const handleConfirmAddMultiple = async (items: SelectedAddPenilai[]) => {
    if (!activeAlumniId || items.length === 0) return;
    try {
      const updatedList = await addPenilaiBatch(
        activeAlumniId,
        items.map((x) => ({
          pegawaiId: x.candidate.id,
          kategori: x.kategori,
          kanal: "both",
        }))
      );
      setPenilaiList(updatedList);
      showToast(
        `${items.length} penilai baru berhasil ditambahkan ke database dan diterbitkan ke Penilaian Aktif.`,
        "success"
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gagal menambahkan penilai.";
      showToast(msg, "warning");
    }
  };

  // Bulk actions
  const handleKirimSemuaPengingat = async () => {
    const pendingList = penilaiList.filter((p) => p.status !== "Selesai");
    if (pendingList.length === 0) {
      showToast("Semua penilai telah menyelesaikan pengisian evaluasi.", "info");
      return;
    }

    try {
      for (const p of pendingList) {
        await kirimPengingatPenugasan(p.id, { kanal: p.kanal });
      }
      setPenilaiList((prev) =>
        prev.map((item) => {
          if (item.status !== "Selesai") {
            return {
              ...item,
              pengingatCount: (item.pengingatCount || 0) + 1,
              aktivitasTerakhir: "Baru saja diingatkan",
            };
          }
          return item;
        })
      );
      showToast(`Pengingat berhasil dikirimkan ke ${pendingList.length} penilai.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gagal mengirim pengingat massal.";
      showToast(msg, "warning");
    }
  };

  const handleKirimUndanganUlangSemua = () => {
    showToast("Undangan evaluasi telah dikirim ulang ke seluruh penilai.", "success");
  };

  const handleKeluarkanDariPeriode = () => {
    if (!alumni) return;
    if (confirm(`Apakah Anda yakin ingin mengeluarkan ${alumni.nama} dari periode evaluasi ini?`)) {
      showToast(`${alumni.nama} telah dikeluarkan dari periode evaluasi.`, "warning");
    }
  };

  const existingNips = useMemo(
    () => new Set(periodeAlumniList.map((a) => a.nip)),
    [periodeAlumniList]
  );

  const filteredAddCandidates = useMemo(() => {
    const q = addAlumniSearch.trim().toLowerCase();
    return candidates.filter((c) => {
      if (existingNips.has(c.nip)) return false;
      if (!q) return true;
      return (
        c.nama.toLowerCase().includes(q) ||
        c.nip.toLowerCase().includes(q) ||
        (c.unitKerja || "").toLowerCase().includes(q) ||
        (c.jabatan || "").toLowerCase().includes(q)
      );
    });
  }, [candidates, existingNips, addAlumniSearch]);

  const handleConfirmAddAlumni = async () => {
    if (!paramPeriodeId || selectedNewPegawaiIds.length === 0) return;
    setIsAddingAlumni(true);
    try {
      const updated = await addAlumniToPeriode(paramPeriodeId, selectedNewPegawaiIds);
      setIsAddAlumniOpen(false);
      setSelectedNewPegawaiIds([]);
      setAddAlumniSearch("");
      showToast(
        `${selectedNewPegawaiIds.length} peserta alumni dan penugasan penilainya berhasil ditambahkan ke periode.`
      );
      if (updated.length > 0 && !activeAlumniId) {
        handleSelectAlumniInPeriode(updated[0].id);
      }
      await loadData();
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Gagal menambahkan peserta alumni ke periode.";
      showToast(msg, "warning");
    } finally {
      setIsAddingAlumni(false);
    }
  };

  const addAlumniModal = isAddAlumniOpen && paramPeriodeId && (
    <div
      className="dash-modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={() => !isAddingAlumni && setIsAddAlumniOpen(false)}
    >
      <div
        className="dash-modal-container"
        style={{ maxWidth: 520, width: "100%", maxHeight: "85vh", display: "flex", flexDirection: "column" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dash-modal-header">
          <div>
            <span className="dash-modal-pill">Penugasan Peserta 360</span>
            <h3 className="dash-modal-title">Tambah Peserta Alumni ke Periode</h3>
            <p className="dash-modal-subtitle">
              Penilai (Diri Sendiri + Atasan/Rekan/Bawahan) otomatis dibuat dan masuk ke Penilaian Aktif
            </p>
          </div>
          <button
            type="button"
            className="dash-modal-close-btn"
            onClick={() => setIsAddAlumniOpen(false)}
            disabled={isAddingAlumni}
          >
            <X size={18} />
          </button>
        </div>

        <div className="pm-form" style={{ overflowY: "auto", flex: 1 }}>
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
              style={{ paddingLeft: 32, height: 36, fontSize: "12.5px" }}
              placeholder="Cari nama, NIP, atau unit kerja pegawai..."
              value={addAlumniSearch}
              onChange={(e) => setAddAlumniSearch(e.target.value)}
            />
          </div>

          <div
            style={{
              border: "1px solid #E2E8F0",
              borderRadius: 10,
              maxHeight: 260,
              overflowY: "auto",
              background: "#F8FAFC",
            }}
          >
            {filteredAddCandidates.length === 0 ? (
              <div style={{ padding: "24px", textAlign: "center", fontSize: "12.5px", color: "#94A3B8" }}>
                Semua pegawai yang cocok sudah terdaftar di periode ini.
              </div>
            ) : (
              filteredAddCandidates.map((c) => {
                const checked = selectedNewPegawaiIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() =>
                      setSelectedNewPegawaiIds((prev) =>
                        prev.includes(c.id)
                          ? prev.filter((x) => x !== c.id)
                          : [...prev, c.id]
                      )
                    }
                    style={{
                      width: "100%",
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      padding: "9px 12px",
                      border: "none",
                      borderBottom: "1px solid #E2E8F0",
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
                        border: checked ? "1px solid #1F6FD1" : "1px solid #CBD5E1",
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
                        {c.nama}
                      </div>
                      <div style={{ fontSize: "11px", color: "#64748B" }}>
                        {c.nip} &bull; {c.unitKerja || c.jabatan}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="dash-modal-footer">
          <button
            type="button"
            className="dash-btn-outline"
            onClick={() => setIsAddAlumniOpen(false)}
            disabled={isAddingAlumni}
          >
            Batal
          </button>
          <button
            type="button"
            className="dash-btn-primary"
            onClick={handleConfirmAddAlumni}
            disabled={isAddingAlumni || selectedNewPegawaiIds.length === 0}
          >
            {isAddingAlumni ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <UserPlus size={15} />
            )}
            <span>
              {isAddingAlumni
                ? "Menyimpan..."
                : `Tambahkan (${selectedNewPegawaiIds.length})`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );

  if (isLoading) {
    return (
      <div
        style={{
          background: "#ffffff",
          border: "1px solid #e2e8f0",
          borderRadius: 14,
          padding: "56px 20px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 10,
          color: "#64748b",
          fontSize: "13px",
        }}
      >
        <Loader2 size={26} className="animate-spin" color="#1d4ed8" />
        <span>Memuat detail penugasan alumni dari database...</span>
      </div>
    );
  }

  if (error || !alumni) {
    return (
      <>
        <div
          style={{
            background: "#ffffff",
            border: "1px solid #fecaca",
            borderRadius: 14,
            padding: "36px 24px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 10,
            textAlign: "center",
          }}
        >
          <AlertCircle size={26} color="#dc2626" />
          <div style={{ fontSize: "15px", fontWeight: 700, color: "#0f172a" }}>
            Data Detail Alumni Tidak Tersedia
          </div>
          <div style={{ fontSize: "13px", color: "#64748b", maxWidth: 460 }}>
            {error || "Alumni evaluasi tidak ditemukan di database."}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4, flexWrap: "wrap", justifyContent: "center" }}>
            {paramPeriodeId && (
              <button
                type="button"
                className="dash-btn-primary"
                onClick={() => {
                  setSelectedNewPegawaiIds([]);
                  setIsAddAlumniOpen(true);
                }}
              >
                <UserPlus size={15} />
                <span>Tambah Peserta Alumni</span>
              </button>
            )}
            <button type="button" className="dash-btn-outline" onClick={loadData}>
              Coba Muat Ulang
            </button>
          </div>
        </div>
        {addAlumniModal}
      </>
    );
  }

  return (
    <div className="da-container">
      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: "fixed",
            bottom: 24,
            right: 24,
            zIndex: 10000,
            maxWidth: 420,
            padding: "12px 16px",
            borderRadius: 12,
            boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)",
            display: "flex",
            alignItems: "center",
            gap: 12,
            fontSize: "13px",
            fontWeight: 500,
            background: toast.type === "warning" ? "#fffbeb" : toast.type === "info" ? "#f0f9ff" : "#ecfdf5",
            border: `1px solid ${toast.type === "warning" ? "#fde68a" : toast.type === "info" ? "#bae6fd" : "#a7f3d0"}`,
            color: toast.type === "warning" ? "#92400e" : toast.type === "info" ? "#0369a1" : "#065f46",
          }}
        >
          {toast.type === "warning" ? (
            <svg style={{ width: 18, height: 18, color: "#d97706", flexShrink: 0 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          ) : (
            <svg style={{ width: 18, height: 18, color: "#059669", flexShrink: 0 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          )}
          <span style={{ flex: 1, lineHeight: 1.4 }}>{toast.message}</span>
          <button
            onClick={() => setToast(null)}
            style={{
              background: "transparent",
              border: "none",
              color: "#94a3b8",
              cursor: "pointer",
              padding: 4,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
            aria-label="Tutup notifikasi"
          >
            <svg style={{ width: 14, height: 14 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      )}

      {/* Switcher Peserta Alumni dalam Periode */}
      {(periodeAlumniList.length > 1 || paramPeriodeId) && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            flexWrap: "wrap",
            padding: "10px 14px",
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8, flex: 1, minWidth: 220 }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "12.5px", fontWeight: 600, color: "#475569", whiteSpace: "nowrap" }}>
              <Users size={14} color="#1d4ed8" />
              <span>Peserta Alumni ({periodeAlumniList.length}):</span>
            </span>
            {periodeAlumniList.length > 0 && (
              <select
                aria-label="Pilih Peserta Alumni pada Periode ini"
                className="pm-select"
                style={{ maxWidth: 420, height: 34, fontSize: "13px" }}
                value={activeAlumniId}
                onChange={(e) => handleSelectAlumniInPeriode(e.target.value)}
              >
                {periodeAlumniList.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nama} ({a.nip}) — {a.penilai}
                  </option>
                ))}
              </select>
            )}
          </div>
          {paramPeriodeId && (
            <button
              type="button"
              className="dash-btn-primary"
              style={{ height: 34, padding: "0 12px", fontSize: "12.5px" }}
              onClick={() => {
                setSelectedNewPegawaiIds([]);
                setIsAddAlumniOpen(true);
              }}
            >
              <UserPlus size={14} />
              <span>Tambah Peserta</span>
            </button>
          )}
        </div>
      )}

      {/* Alumni Identity Card */}
      <AlumniIdentityCard profile={alumni} />

      {/* Split Grid */}
      <div className="da-split-grid">
        {/* Left Column: Penilai Table */}
        <PenilaiTableSection
          penilaiList={penilaiList}
          onOpenMenu={handleOpenMenu}
          onTambahPenilai={() => handleOpenReplaceModal(null)}
          onKirimSemuaPengingat={handleKirimSemuaPengingat}
        />

        {/* Right Column: Panels */}
        <aside className="da-side-panels">
          <KelengkapanPenilaiCard penilaiList={penilaiList} />
          <AmbangKerahasiaanCard />
          <AksiPeriodeCard
            onKirimUndanganUlang={handleKirimUndanganUlangSemua}
            onKeluarkanDariPeriode={handleKeluarkanDariPeriode}
          />
        </aside>
      </div>

      {/* Popover Action Menu */}
      <PenilaiActionMenu
        isOpen={isMenuOpen}
        targetPenilai={menuTarget}
        anchorRect={anchorRect}
        onClose={handleCloseMenu}
        onResend={handleResend}
        onRemind={handleRemind}
        onReplace={(penilai) => handleOpenReplaceModal(penilai)}
        onCancel={(penilai) => handleOpenCancelModal(penilai)}
      />

      {/* Modal Ganti / Tambah Penilai */}
      <ModalGantiPenilai
        isOpen={isModalGantiOpen}
        onClose={() => setIsModalGantiOpen(false)}
        targetPenilai={modalTargetPenilai}
        alumniNama={alumni.nama}
        candidates={candidates}
        existingPenilai={penilaiList}
        onConfirm={handleConfirmReplace}
        onConfirmAddMultiple={handleConfirmAddMultiple}
      />

      {/* Real Action Modal: Batalkan Penugasan */}
      <ModalBatalkanPenugasan
        isOpen={isModalBatalOpen}
        onClose={() => setIsModalBatalOpen(false)}
        targetPenilai={modalTargetPenilai}
        alumniNama={alumni.nama}
        onConfirmCancel={handleConfirmCancel}
      />

      {addAlumniModal}
    </div>
  );
};
