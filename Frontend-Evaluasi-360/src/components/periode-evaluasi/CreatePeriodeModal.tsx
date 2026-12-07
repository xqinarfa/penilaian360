"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Calendar, Loader2 } from "lucide-react";
import type { JenisPelatihanItem, PeriodeEvaluasiItem } from "@/types";
import { fetchPelatihanList, createPeriode } from "@/lib/api";

interface CreatePeriodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newPeriode: PeriodeEvaluasiItem) => void;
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
  const [isLoadingPelatihan, setIsLoadingPelatihan] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      const now = new Date();
      const future = new Date();
      future.setDate(now.getDate() + 21);

      const toIsoDate = (d: Date) => d.toISOString().split("T")[0];
      setStartDate(toIsoDate(now));
      setEndDate(toIsoDate(future));
      setNama("");
      setStatus("Berjalan");
      setError(null);

      setIsLoadingPelatihan(true);
      fetchPelatihanList()
        .then((list) => {
          setPelatihanList(list);
          if (list.length > 0) {
            setSelectedPelatihanId(list[0].id);
          }
        })
        .catch(() => {
          setError("Gagal memuat daftar jenis pelatihan dari server.");
        })
        .finally(() => setIsLoadingPelatihan(false));
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    document.addEventListener("keydown", handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nama.trim() || !selectedPelatihanId || !startDate || !endDate) {
      setError("Semua kolom bertanda bintang wajib diisi.");
      return;
    }
    if (new Date(endDate) < new Date(startDate)) {
      setError("Batas akhir (deadline) tidak boleh lebih awal dari tanggal mulai.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const created = await createPeriode({
        nama: nama.trim(),
        pelatihanId: selectedPelatihanId,
        startDate,
        endDate,
        status,
      });

      onSuccess(created);
      onClose();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Gagal membuat periode evaluasi.";
      setError(msg);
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
          onClick={onClose}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <motion.div
            className="dash-modal-container"
            style={{ maxWidth: "520px", width: "100%" }}
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 14 }}
            transition={{ type: "spring", stiffness: 380, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="dash-modal-header">
              <div>
                <span className="dash-modal-pill">Periode Evaluasi Manual</span>
                <h3 id="modal-create-periode-title" className="dash-modal-title">
                  Buat Periode Evaluasi Baru
                </h3>
                <p className="dash-modal-subtitle">
                  Buka jendela masa pengisian kuesioner evaluasi 360 untuk angkatan pelatihan
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="dash-modal-close-btn"
                aria-label="Tutup modal"
              >
                <X size={18} />
              </button>
            </div>

            {error && <div className="pm-error">{error}</div>}

            <form onSubmit={handleSubmit}>
              <div className="pm-form">
                <div className="pm-field">
                  <label className="pm-label" htmlFor="pm-nama">
                    Nama Periode Evaluasi <span className="pm-req">*</span>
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

                <div className="pm-field">
                  <label className="pm-label" htmlFor="pm-pelatihan">
                    Jenis Pelatihan &amp; Instrumen <span className="pm-req">*</span>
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
                        {isLoadingPelatihan ? "Memuat jenis pelatihan..." : "Tidak ada pelatihan"}
                      </option>
                    ) : (
                      pelatihanList.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nama} {p.useInstrumenInti ? "(Instrumen Inti)" : ""}
                        </option>
                      ))
                    )}
                  </select>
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
                      Batas Akhir (Deadline) <span className="pm-req">*</span>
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

                <div className="pm-field">
                  <label className="pm-label" htmlFor="pm-status">
                    Status Awal Periode
                  </label>
                  <select
                    id="pm-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="pm-select"
                  >
                    <option value="Berjalan">Berjalan (Aktif Langsung)</option>
                    <option value="Terjadwal">Terjadwal (Akan Datang)</option>
                    <option value="Selesai">Selesai</option>
                  </select>
                </div>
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
                  {isSubmitting ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <Calendar size={15} />
                  )}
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
