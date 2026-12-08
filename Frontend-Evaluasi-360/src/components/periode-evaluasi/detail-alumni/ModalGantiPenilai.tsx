"use client";

import React, { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, X, Check, Loader2 } from "lucide-react";
import { CandidatePegawai, PenilaiItem, KategoriPenilai } from "./types";

export interface SelectedAddPenilai {
  candidate: CandidatePegawai;
  kategori: KategoriPenilai;
}

interface ModalGantiPenilaiProps {
  isOpen: boolean;
  onClose: () => void;
  targetPenilai: PenilaiItem | null;
  alumniNama: string;
  candidates: CandidatePegawai[];
  existingPenilai?: PenilaiItem[];
  onConfirm: (
    selectedCandidate: CandidatePegawai,
    targetPenilai: PenilaiItem | null
  ) => Promise<void> | void;
  onConfirmAddMultiple?: (items: SelectedAddPenilai[]) => Promise<void> | void;
}

const KATEGORI_TABS: { value: KategoriPenilai; label: string }[] = [
  { value: "D", label: "Diri" },
  { value: "A", label: "Atasan" },
  { value: "R", label: "Rekan" },
  { value: "B", label: "Bawahan" },
];

export const ModalGantiPenilai: React.FC<ModalGantiPenilaiProps> = ({
  isOpen,
  onClose,
  targetPenilai,
  alumniNama,
  candidates,
  existingPenilai = [],
  onConfirm,
  onConfirmAddMultiple,
}) => {
  const isAddMode = targetPenilai === null;

  const [activeKategori, setActiveKategori] = useState<KategoriPenilai>("R");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>("");
  const [selectedMap, setSelectedMap] = useState<Record<string, KategoriPenilai>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setActiveKategori("R");
      setSearchQuery("");
      setSelectedId(candidates[0]?.id || "");
      setSelectedMap({});
      setIsSubmitting(false);
    }
  }, [isOpen, targetPenilai, candidates]);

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

  const existingNips = useMemo(
    () => new Set(existingPenilai.map((p) => p.nip)),
    [existingPenilai]
  );

  const filteredCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return candidates;
    return candidates.filter(
      (c) =>
        c.nama.toLowerCase().includes(q) ||
        c.nip.toLowerCase().includes(q) ||
        (c.unitKerja || "").toLowerCase().includes(q)
    );
  }, [candidates, searchQuery]);

  const counts = useMemo(() => {
    const c: Record<KategoriPenilai, number> = { D: 0, A: 0, R: 0, B: 0 };
    Object.values(selectedMap).forEach((k) => {
      c[k] = (c[k] || 0) + 1;
    });
    return c;
  }, [selectedMap]);

  const selectedIds = Object.keys(selectedMap);

  const toggleCandidate = (candId: string) => {
    setSelectedMap((prev) => {
      const next = { ...prev };
      if (next[candId] === activeKategori) {
        delete next[candId];
      } else {
        next[candId] = activeKategori;
      }
      return next;
    });
  };

  const handleConfirm = async () => {
    if (isAddMode) {
      const items: SelectedAddPenilai[] = selectedIds
        .map((id) => {
          const cand = candidates.find((c) => c.id === id);
          if (!cand) return null;
          return { candidate: cand, kategori: selectedMap[id] };
        })
        .filter((x): x is SelectedAddPenilai => x !== null);

      if (items.length === 0) return;

      setIsSubmitting(true);
      try {
        if (onConfirmAddMultiple) {
          await onConfirmAddMultiple(items);
        } else {
          await onConfirm(items[0].candidate, null);
        }
        onClose();
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    const selected = candidates.find((c) => c.id === selectedId);
    if (selected) {
      setIsSubmitting(true);
      try {
        await onConfirm(selected, targetPenilai);
        onClose();
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="dash-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-ganti-penilai-title"
          onClick={() => !isSubmitting && onClose()}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <motion.div
            className="dash-modal-container"
            style={{
              maxWidth: "480px",
              width: "100%",
              maxHeight: "88vh",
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
                <h3 id="modal-ganti-penilai-title" className="dash-modal-title">
                  {isAddMode ? "Tambah Penilai" : "Ganti Penilai"}
                </h3>
                <p className="dash-modal-subtitle">
                  {targetPenilai
                    ? `Ganti ${targetPenilai.nama} (${targetPenilai.kategori})`
                    : alumniNama}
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

            {/* Body */}
            <div className="pm-form" style={{ overflowY: "auto", flex: 1, minHeight: 0, gap: 12 }}>
              {/* Simple 4-tab role selector */}
              {isAddMode && (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(4, 1fr)",
                    gap: 4,
                    padding: 4,
                    borderRadius: 10,
                    background: "#F1F5F9",
                  }}
                >
                  {KATEGORI_TABS.map((tab) => {
                    const active = activeKategori === tab.value;
                    const count = counts[tab.value];
                    return (
                      <button
                        key={tab.value}
                        type="button"
                        onClick={() => setActiveKategori(tab.value)}
                        style={{
                          padding: "7px 4px",
                          borderRadius: 7,
                          border: "none",
                          fontSize: "12px",
                          fontWeight: 600,
                          cursor: "pointer",
                          background: active ? "#FFFFFF" : "transparent",
                          color: active ? "#1F6FD1" : "#64748B",
                          boxShadow: active ? "0 1px 2px rgba(15,23,42,0.08)" : "none",
                        }}
                      >
                        {tab.value} · {tab.label}
                        {count > 0 ? ` (${count})` : ""}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Search */}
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
                  placeholder="Cari nama atau NIP..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              {/* Clean List */}
              <div
                style={{
                  border: "1px solid #E2E8F0",
                  borderRadius: 10,
                  maxHeight: 280,
                  overflowY: "auto",
                  background: "#FFFFFF",
                }}
              >
                {filteredCandidates.length === 0 ? (
                  <div style={{ padding: "20px", textAlign: "center", fontSize: "12px", color: "#94A3B8" }}>
                    Pegawai tidak ditemukan.
                  </div>
                ) : (
                  filteredCandidates.map((cand) => {
                    const assignedKat = selectedMap[cand.id];
                    const isSelectedInTab = isAddMode
                      ? assignedKat === activeKategori
                      : cand.id === selectedId;
                    const alreadyAssigned = existingNips.has(cand.nip);

                    return (
                      <button
                        key={cand.id}
                        type="button"
                        onClick={() =>
                          isAddMode ? toggleCandidate(cand.id) : setSelectedId(cand.id)
                        }
                        style={{
                          width: "100%",
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                          padding: "9px 12px",
                          border: "none",
                          borderBottom: "1px solid #F1F5F9",
                          background: isSelectedInTab ? "#EFF6FF" : "#FFFFFF",
                          textAlign: "left",
                          cursor: "pointer",
                        }}
                      >
                        <span
                          style={{
                            width: 16,
                            height: 16,
                            borderRadius: isAddMode ? 4 : "50%",
                            border: isSelectedInTab
                              ? "1px solid #1F6FD1"
                              : "1px solid #CBD5E1",
                            background: isSelectedInTab ? "#1F6FD1" : "#FFFFFF",
                            color: "#FFFFFF",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                          }}
                        >
                          {isSelectedInTab && <Check size={11} strokeWidth={3} />}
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

                        {isAddMode && assignedKat && assignedKat !== activeKategori && (
                          <span
                            style={{
                              fontSize: "10.5px",
                              fontWeight: 700,
                              padding: "2px 7px",
                              borderRadius: 9999,
                              background: "#F1F5F9",
                              color: "#475569",
                              flexShrink: 0,
                            }}
                          >
                            {assignedKat}
                          </span>
                        )}

                        {alreadyAssigned && !assignedKat && (
                          <span
                            style={{
                              fontSize: "10px",
                              color: "#94A3B8",
                              flexShrink: 0,
                            }}
                          >
                            Terdaftar
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Footer */}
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
                type="button"
                onClick={handleConfirm}
                className="dash-btn-primary"
                disabled={
                  isSubmitting || (isAddMode ? selectedIds.length === 0 : !selectedId)
                }
              >
                {isSubmitting && <Loader2 size={14} className="animate-spin" />}
                <span>
                  {isSubmitting
                    ? "Menyimpan..."
                    : isAddMode
                    ? `Simpan${selectedIds.length > 0 ? ` (${selectedIds.length})` : ""}`
                    : "Ganti"}
                </span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
