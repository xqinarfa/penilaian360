"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckSquare,
  Clock,
  AlertTriangle,
  Search,
  RefreshCw,
  Send,
  ClipboardEdit,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Bell,
} from "lucide-react";
import { Sidebar, Topbar } from "@/components/dashboard";
import type { PenilaianTertundaItem } from "@/types";
import {
  fetchPenilaianTertundaList,
  fetchFormPenilaian,
  submitFormPenilaian,
  kirimPengingatPenugasan,
  type FormPenilaianResponse,
} from "@/lib/api";
import "./penilaian-aktif.css";

const LIKERT_OPTIONS = [
  { val: 1, label: "Sangat Kurang" },
  { val: 2, label: "Kurang" },
  { val: 3, label: "Cukup" },
  { val: 4, label: "Baik" },
  { val: 5, label: "Sangat Baik" },
];

export default function PenilaianAktifPage() {
  const [items, setItems] = useState<PenilaianTertundaItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterKategori, setFilterKategori] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [remindingId, setRemindingId] = useState<string | null>(null);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Active Questionnaire Modal State
  const [activeForm, setActiveForm] = useState<FormPenilaianResponse | null>(null);
  const [isLoadingForm, setIsLoadingForm] = useState(false);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [openAnswers, setOpenAnswers] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    try {
      if (!isRefresh) setIsLoading(true);
      const data = await fetchPenilaianTertundaList();
      setItems(data);
    } catch (err: unknown) {
      setNotification({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Gagal memuat daftar penilaian aktif.",
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (notification) {
      const t = setTimeout(() => setNotification(null), 5000);
      return () => clearTimeout(t);
    }
  }, [notification]);

  const handleOpenForm = async (penugasanId: string) => {
    setIsLoadingForm(true);
    setFormError(null);
    setScores({});
    setOpenAnswers({});
    try {
      const form = await fetchFormPenilaian(penugasanId);
      setActiveForm(form);
    } catch (err: unknown) {
      setNotification({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Gagal memuat formulir kuesioner 360.",
      });
    } finally {
      setIsLoadingForm(false);
    }
  };

  const handleSendReminder = async (item: PenilaianTertundaItem) => {
    setRemindingId(item.id);
    try {
      await kirimPengingatPenugasan(item.id);
      setNotification({
        type: "success",
        message: `Pengingat evaluasi berhasil dikirim ke ${item.penilaiNama}.`,
      });
    } catch (err: unknown) {
      setNotification({
        type: "error",
        message:
          err instanceof Error ? err.message : "Gagal mengirim pengingat.",
      });
    } finally {
      setRemindingId(null);
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeForm) return;

    const unanswered = activeForm.pertanyaanList.filter((q) => !scores[q.butirId]);
    if (unanswered.length > 0) {
      setFormError(
        `Masih ada ${unanswered.length} butir pertanyaan yang belum diberi skor (1–5).`
      );
      return;
    }

    setIsSubmitting(true);
    setFormError(null);
    try {
      const jawaban = activeForm.pertanyaanList.map((q) => ({
        butirId: q.butirId,
        skor: scores[q.butirId],
      }));
      const jawabanTerbuka = (activeForm.pertanyaanTerbuka || [])
        .filter((t) => (openAnswers[t.code] || "").trim() !== "")
        .map((t) => ({
          fokusId: t.fokusId,
          pertanyaanId: t.code,
          jawaban: openAnswers[t.code].trim(),
        }));

      await submitFormPenilaian({
        penugasanId: activeForm.penugasanId,
        jawaban,
        jawabanTerbuka,
      });

      setNotification({
        type: "success",
        message: `Penilaian 360 untuk ${activeForm.alumniNama} berhasil dikirim!`,
      });
      setActiveForm(null);
      await loadData(true);
    } catch (err: unknown) {
      setFormError(
        err instanceof Error ? err.message : "Gagal mengirim penilaian 360."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (filterKategori !== "all" && item.kategoriLabel !== filterKategori) {
        return false;
      }
      if (filterStatus !== "all" && item.status !== filterStatus) {
        return false;
      }
      if (!q) return true;
      return (
        item.penilaiNama.toLowerCase().includes(q) ||
        item.alumniNama.toLowerCase().includes(q) ||
        item.pelatihan.toLowerCase().includes(q) ||
        (item.penilaiNip || "").toLowerCase().includes(q)
      );
    });
  }, [items, searchQuery, filterKategori, filterStatus]);

  const stats = useMemo(() => {
    const total = items.length;
    const belum = items.filter((i) => i.status === "Belum dibuka").length;
    const sedang = items.filter((i) => i.status === "Sedang mengisi").length;
    const overdue = items.filter((i) => i.isOverdue).length;
    return { total, belum, sedang, overdue };
  }, [items]);

  const groupedQuestions = useMemo(() => {
    if (!activeForm) return [];
    const map = new Map<string, typeof activeForm.pertanyaanList>();
    for (const q of activeForm.pertanyaanList) {
      const key = q.fokusTitle || "Pertanyaan Evaluasi";
      const list = map.get(key) || [];
      list.push(q);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [activeForm]);

  const answeredCount = activeForm
    ? activeForm.pertanyaanList.filter((q) => !!scores[q.butirId]).length
    : 0;
  const totalQuestions = activeForm ? activeForm.pertanyaanList.length : 0;
  const progressPct =
    totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;

  return (
    <div className="dash-layout">
      <Sidebar
        isOpen={isMobileSidebarOpen}
        onClose={() => setIsMobileSidebarOpen(false)}
      />

      <div className="dash-main-column">
        <Topbar
          breadcrumbMain="EVALUASI"
          breadcrumbSub="PENILAIAN AKTIF"
          onToggleSidebar={() => setIsMobileSidebarOpen((prev) => !prev)}
        />

        <main className="dash-content-body">
          {/* Toast Notification */}
          <AnimatePresence>
            {notification && (
              <motion.div
                className={`pgw-toast ${
                  notification.type === "success"
                    ? "pgw-toast--success"
                    : "pgw-toast--error"
                }`}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
              >
                <div className="pgw-toast-left">
                  {notification.type === "success" ? (
                    <CheckCircle2 size={16} />
                  ) : (
                    <AlertCircle size={16} />
                  )}
                  <span>{notification.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setNotification(null)}
                  className="pgw-toast-close"
                >
                  <X size={14} />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Header */}
          <div className="dash-page-header">
            <div>
              <h1 className="dash-page-title">Penilaian Aktif</h1>
              <div className="dash-pegawai-header-meta">
                <span>Daftar penugasan kuesioner 360 yang sedang berjalan</span>
                <span className="dash-meta-dot">·</span>
                <strong>{stats.total} penugasan aktif</strong>
              </div>
            </div>

            <div className="dash-header-action-btns">
              <button
                type="button"
                className="dash-btn-outline"
                onClick={() => loadData(true)}
                disabled={isLoading}
              >
                <RefreshCw size={14} className={isLoading ? "animate-spin" : ""} />
                <span>Segarkan</span>
              </button>
            </div>
          </div>

          {/* 4 KPI Cards */}
          <div className="pa-kpi-grid">
            <div className="pa-kpi-card">
              <div className="pa-kpi-icon pa-kpi-icon--blue">
                <CheckSquare size={20} />
              </div>
              <div>
                <div className="pa-kpi-label">Total Penugasan Aktif</div>
                <div className="pa-kpi-value">{stats.total}</div>
              </div>
            </div>

            <div className="pa-kpi-card">
              <div className="pa-kpi-icon pa-kpi-icon--amber">
                <Clock size={20} />
              </div>
              <div>
                <div className="pa-kpi-label">Belum Dibuka</div>
                <div className="pa-kpi-value">{stats.belum}</div>
              </div>
            </div>

            <div className="pa-kpi-card">
              <div className="pa-kpi-icon pa-kpi-icon--indigo">
                <ClipboardEdit size={20} />
              </div>
              <div>
                <div className="pa-kpi-label">Sedang Mengisi</div>
                <div className="pa-kpi-value">{stats.sedang}</div>
              </div>
            </div>

            <div className="pa-kpi-card">
              <div className="pa-kpi-icon pa-kpi-icon--rose">
                <AlertTriangle size={20} />
              </div>
              <div>
                <div className="pa-kpi-label">Lewat Tenggat</div>
                <div className="pa-kpi-value">{stats.overdue}</div>
              </div>
            </div>
          </div>

          {/* Table Card */}
          <div className="pa-card">
            <div className="pa-toolbar">
              <div className="pa-search-wrap">
                <Search size={15} className="pa-search-icon" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama penilai, alumni, atau pelatihan..."
                  className="pa-search-input"
                />
              </div>

              <div className="pa-filters">
                <select
                  value={filterKategori}
                  onChange={(e) => setFilterKategori(e.target.value)}
                  className="pa-select"
                >
                  <option value="all">Semua Kategori Penilai</option>
                  <option value="Atasan Langsung">Atasan Langsung</option>
                  <option value="Rekan Kerja (Peer)">Rekan Kerja (Peer)</option>
                  <option value="Bawahan Langsung">Bawahan Langsung</option>
                  <option value="Diri Sendiri (Self)">Diri Sendiri (Self)</option>
                </select>

                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="pa-select"
                >
                  <option value="all">Semua Status</option>
                  <option value="Belum dibuka">Belum dibuka</option>
                  <option value="Sedang mengisi">Sedang mengisi</option>
                </select>
              </div>
            </div>

            <div className="pa-table-wrap">
              {isLoading ? (
                <div className="pa-state-box">
                  <Loader2 size={26} className="animate-spin" style={{ color: "#0878f8" }} />
                  <span>Memuat daftar penilaian aktif...</span>
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="pa-state-box">
                  <CheckCircle2 size={28} style={{ color: "#10b981" }} />
                  <span>Tidak ada penugasan penilaian aktif yang tersisa.</span>
                </div>
              ) : (
                <table className="pa-table">
                  <thead>
                    <tr>
                      <th>Penilai</th>
                      <th>Alumni Dinilai</th>
                      <th>Pelatihan &amp; Periode</th>
                      <th>Kategori</th>
                      <th>Tenggat</th>
                      <th>Status</th>
                      <th style={{ textAlign: "right" }}>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredItems.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <span className="pa-cell-title">{item.penilaiNama}</span>
                          <span className="pa-cell-sub">{item.penilaiNip}</span>
                        </td>
                        <td>
                          <span className="pa-cell-title">{item.alumniNama}</span>
                          <span className="pa-cell-sub">{item.alumniNip || "-"}</span>
                        </td>
                        <td>
                          <span className="pa-cell-title">{item.pelatihan}</span>
                          <span className="pa-cell-sub">{item.periode}</span>
                        </td>
                        <td>
                          <span className="pa-pill pa-pill--blue">{item.kategoriLabel}</span>
                        </td>
                        <td>
                          <span className="pa-cell-title">{item.deadline}</span>
                          <span
                            className={`pa-pill ${
                              item.isOverdue ? "pa-pill--rose" : "pa-pill--muted"
                            }`}
                            style={{ marginTop: 3 }}
                          >
                            {item.deadlineStatus}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`pa-pill ${
                              item.status === "Sedang mengisi"
                                ? "pa-pill--amber"
                                : "pa-pill--muted"
                            }`}
                          >
                            {item.status}
                          </span>
                        </td>
                        <td>
                          <div className="pa-actions">
                            <button
                              type="button"
                              className="pa-btn-remind"
                              disabled={remindingId === item.id}
                              onClick={() => handleSendReminder(item)}
                              title="Kirim pengingat ke penilai"
                            >
                              <Bell size={13} />
                              <span>
                                {remindingId === item.id ? "Mengirim..." : "Ingatkan"}
                              </span>
                            </button>
                            <button
                              type="button"
                              className="pa-btn-fill"
                              disabled={isLoadingForm}
                              onClick={() => handleOpenForm(item.id)}
                            >
                              <ClipboardEdit size={13} />
                              <span>Isi Kuesioner</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </main>
      </div>

      {/* Interactive 360 Questionnaire Modal */}
      <AnimatePresence>
        {activeForm && (
          <motion.div
            className="dash-modal-backdrop"
            role="dialog"
            aria-modal="true"
            onClick={() => !isSubmitting && setActiveForm(null)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="dash-modal-container pa-q-modal"
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
            >
              <div className="dash-modal-header">
                <div>
                  <span className="dash-modal-pill">
                    {activeForm.kategoriLabel} · {activeForm.pelatihanNama}
                  </span>
                  <h3 className="dash-modal-title">
                    Kuesioner Evaluasi 360 — {activeForm.alumniNama}
                  </h3>
                  <p className="dash-modal-subtitle">
                    NIP: {activeForm.alumniNip} · Tenggat: {activeForm.deadline}
                  </p>
                </div>
                <button
                  type="button"
                  className="dash-modal-close-btn"
                  onClick={() => setActiveForm(null)}
                  disabled={isSubmitting}
                >
                  <X size={18} />
                </button>
              </div>

              {/* Progress Bar */}
              <div className="pa-q-progress-bar">
                <span>
                  Terjawab: <strong>{answeredCount}</strong> / {totalQuestions} butir
                </span>
                <div className="pa-q-track">
                  <div className="pa-q-fill" style={{ width: `${progressPct}%` }} />
                </div>
                <strong>{progressPct}%</strong>
              </div>

              {formError && <div className="pm-error">{formError}</div>}

              <form onSubmit={handleSubmitForm} style={{ display: "flex", flexDirection: "column", minHeight: 0, flex: 1 }}>
                <div className="pa-q-body">
                  {groupedQuestions.map(([fokusTitle, qs]) => (
                    <div key={fokusTitle}>
                      <div className="pa-q-group-title">{fokusTitle}</div>
                      {qs.map((q) => (
                        <div key={q.butirId} className="pa-q-item">
                          <div className="pa-q-item-head">
                            <span className="pa-q-code">{q.code}</span>
                            <span className="pa-q-text">{q.text}</span>
                          </div>
                          <div className="pa-likert-row">
                            {LIKERT_OPTIONS.map((opt) => {
                              const selected = scores[q.butirId] === opt.val;
                              return (
                                <button
                                  key={opt.val}
                                  type="button"
                                  onClick={() =>
                                    setScores((prev) => ({
                                      ...prev,
                                      [q.butirId]: opt.val,
                                    }))
                                  }
                                  className={`pa-likert-btn ${selected ? "selected" : ""}`}
                                >
                                  <span className="pa-likert-num">{opt.val}</span>
                                  <span className="pa-likert-lbl">{opt.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}

                  {activeForm.pertanyaanTerbuka &&
                    activeForm.pertanyaanTerbuka.length > 0 && (
                      <div>
                        <div className="pa-q-group-title">
                          Isian Terbuka &amp; Masukan Kualitatif
                        </div>
                        {activeForm.pertanyaanTerbuka.map((t) => (
                          <div key={t.code} className="pa-q-item">
                            <div className="pa-q-item-head">
                              <span className="pa-q-code">{t.code}</span>
                              <span className="pa-q-text">{t.text}</span>
                            </div>
                            <textarea
                              className="pa-textarea"
                              placeholder="Tuliskan observasi, contoh nyata, atau saran pengembangan..."
                              value={openAnswers[t.code] || ""}
                              onChange={(e) =>
                                setOpenAnswers((prev) => ({
                                  ...prev,
                                  [t.code]: e.target.value,
                                }))
                              }
                            />
                          </div>
                        ))}
                      </div>
                    )}
                </div>

                <div className="dash-modal-footer">
                  <button
                    type="button"
                    className="dash-btn-outline"
                    onClick={() => setActiveForm(null)}
                    disabled={isSubmitting}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="dash-btn-primary"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <Send size={15} />
                    )}
                    <span>
                      {isSubmitting ? "Mengirim Penilaian..." : "Kirim Penilaian 360"}
                    </span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
