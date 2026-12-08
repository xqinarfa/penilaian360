"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Save,
  Plus,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Eye,
  Check,
} from "lucide-react";
import { Sidebar, Topbar } from "@/components/dashboard";
import type { JenisPelatihanItem, FokusItem } from "@/types";
import { fetchPelatihanList, fetchFokusList, createButir } from "@/lib/api";
import "../bank-instrumen.css";

const KATEGORI_OPTIONS = [
  { code: "D", label: "Diri Sendiri", sub: "Self-assessment" },
  { code: "A", label: "Atasan", sub: "Atasan langsung" },
  { code: "R", label: "Rekan Kerja", sub: "Peer sejawat" },
  { code: "B", label: "Bawahan", sub: "Staf langsung" },
];

function TambahButirContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialPelId = searchParams.get("pelatihanId") || "";

  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [pelatihanList, setPelatihanList] = useState<JenisPelatihanItem[]>([]);
  const [selectedPelatihanId, setSelectedPelatihanId] = useState(initialPelId);

  const [fokusList, setFokusList] = useState<FokusItem[]>([]);
  const [selectedFokusId, setSelectedFokusId] = useState("");
  const [selectedSubId, setSelectedSubId] = useState("");
  const [selectedIndId, setSelectedIndId] = useState("");

  const [code, setCode] = useState("1.1.1.1");
  const [isOpenEnded, setIsOpenEnded] = useState(false);
  const [categories, setCategories] = useState<string[]>(["D", "A", "R", "B"]);
  const [text, setText] = useState("");
  const [agendaHint, setAgendaHint] = useState("");

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    if (notification) {
      const t = setTimeout(() => setNotification(null), 4500);
      return () => clearTimeout(t);
    }
  }, [notification]);

  // Load Pelatihan list
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setIsLoading(true);
      try {
        const list = await fetchPelatihanList();
        if (cancelled) return;
        setPelatihanList(list);
        if (list.length > 0) {
          const valid = list.some((p) => p.id === initialPelId)
            ? initialPelId
            : list[0].id;
          setSelectedPelatihanId(valid);
        }
      } catch (err) {
        if (!cancelled) {
          setNotification({
            type: "error",
            message: err instanceof Error ? err.message : "Gagal memuat jenis pelatihan.",
          });
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [initialPelId]);

  // Load Fokus whenever Pelatihan changes
  useEffect(() => {
    if (!selectedPelatihanId) return;
    let cancelled = false;
    fetchFokusList(selectedPelatihanId)
      .then((data) => {
        if (cancelled) return;
        setFokusList(data);
        if (data.length > 0) {
          setSelectedFokusId(data[0].id);
        } else {
          setSelectedFokusId("");
          setSelectedSubId("");
          setSelectedIndId("");
        }
      })
      .catch(() => {
        if (!cancelled) setFokusList([]);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedPelatihanId]);

  const activePelatihan = useMemo(
    () => pelatihanList.find((p) => p.id === selectedPelatihanId) || null,
    [pelatihanList, selectedPelatihanId]
  );

  const activeFokus = useMemo(
    () => fokusList.find((f) => f.id === selectedFokusId) || null,
    [fokusList, selectedFokusId]
  );

  const subdimensiList = useMemo(
    () => activeFokus?.subdimensis || [],
    [activeFokus]
  );

  useEffect(() => {
    if (!activeFokus) return;
    setIsOpenEnded(!!activeFokus.isIsianTerbuka);
    if (activeFokus.isIsianTerbuka) {
      setSelectedSubId("");
      setSelectedIndId("");
      setCode(`T.${(activeFokus.openQuestions?.length || 0) + 1}`);
    } else if (subdimensiList.length > 0) {
      setSelectedSubId(subdimensiList[0].id);
    } else {
      setSelectedSubId("");
      setSelectedIndId("");
    }
  }, [activeFokus, subdimensiList]);

  const activeSub = useMemo(
    () => subdimensiList.find((s) => s.id === selectedSubId) || null,
    [subdimensiList, selectedSubId]
  );

  const indikatorList = useMemo(
    () => activeSub?.indikators || [],
    [activeSub]
  );

  useEffect(() => {
    if (indikatorList.length > 0) {
      setSelectedIndId(indikatorList[0].id);
    } else {
      setSelectedIndId("");
    }
  }, [indikatorList]);

  const activeInd = useMemo(
    () => indikatorList.find((i) => i.id === selectedIndId) || null,
    [indikatorList, selectedIndId]
  );

  useEffect(() => {
    if (activeInd && !isOpenEnded) {
      const nextIdx = (activeInd.items?.length || 0) + 1;
      setCode(`${activeInd.code}.${nextIdx}`);
    }
  }, [activeInd, isOpenEnded]);

  const handleSave = async (andAddMore: boolean) => {
    if (!selectedFokusId) {
      setNotification({
        type: "error",
        message: "Pilih Fokus Evaluasi terlebih dahulu (atau buat Fokus baru di Bank Instrumen).",
      });
      return;
    }
    if (!text.trim()) {
      setNotification({ type: "error", message: "Teks pertanyaan wajib diisi." });
      return;
    }
    if (!isOpenEnded && categories.length === 0) {
      setNotification({ type: "error", message: "Pilih minimal satu kategori penilai (D/A/R/B)." });
      return;
    }

    setIsSaving(true);
    try {
      await createButir({
        pelatihanId: selectedPelatihanId,
        fokusId: selectedFokusId,
        indikatorId: isOpenEnded ? undefined : selectedIndId || undefined,
        code: code.trim() || "1.1.1.1",
        text: text.trim(),
        agendaHint: agendaHint.trim() || undefined,
        categories: isOpenEnded ? ["D", "A", "R", "B"] : categories,
        isOpenEnded,
      });

      if (andAddMore) {
        setText("");
        setAgendaHint("");
        const refreshed = await fetchFokusList(selectedPelatihanId);
        setFokusList(refreshed);
        setNotification({
          type: "success",
          message: "Butir tersimpan! Silakan lanjutkan mengisi butir berikutnya.",
        });
      } else {
        setNotification({
          type: "success",
          message: "Butir pertanyaan berhasil disimpan ke database.",
        });
        setTimeout(() => router.push("/bank-instrumen"), 600);
      }
    } catch (err) {
      setNotification({
        type: "error",
        message: err instanceof Error ? err.message : "Gagal menyimpan butir pertanyaan.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="dash-layout">
      <Sidebar
        isOpen={isMobileSidebarOpen}
        onClose={() => setIsMobileSidebarOpen(false)}
      />

      <div className="dash-main-column">
        <Topbar
          breadcrumbMain="BANK INSTRUMEN"
          breadcrumbSub="TAMBAH BUTIR"
          onToggleSidebar={() => setIsMobileSidebarOpen((prev) => !prev)}
        />

        <main className="dash-content-body" style={{ paddingBottom: "48px" }}>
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
              <h1 className="dash-page-title">Tambah Butir Pertanyaan</h1>
              <p className="dash-page-subtitle">
                Susun butir pertanyaan evaluasi 360 secara terstruktur dan lihat pratinjau langsung di panel kanan.
              </p>
            </div>
            <div className="dash-pegawai-actions">
              <Link href="/bank-instrumen" className="dash-btn-action-outline">
                <ArrowLeft size={14} />
                <span>Kembali ke Bank Instrumen</span>
              </Link>
            </div>
          </div>

          {/* 2-Column Layout: Form + Live Preview */}
          <div className="bi-tb-grid">
            <form
              className="bi-tb-card"
              onSubmit={(e) => {
                e.preventDefault();
                handleSave(false);
              }}
            >
              {/* Section 1: Lokasi Instrumen */}
              <div className="bi-tb-sec">
                <div className="bi-tb-sec-head">
                  <span className="bi-tb-step">01</span>
                  <div>
                    <h2 className="bi-tb-sec-title">Lokasi Pertanyaan</h2>
                    <p className="bi-tb-sec-desc">
                      Tentukan jenis pelatihan, fokus evaluasi, dan indikator tujuan.
                    </p>
                  </div>
                </div>

                <div className="pm-grid-2">
                  <div className="pm-field">
                    <label className="pm-label" htmlFor="tb-pel">
                      Jenis Pelatihan <span className="pm-req">*</span>
                    </label>
                    <select
                      id="tb-pel"
                      className="pm-select"
                      disabled={isLoading}
                      value={selectedPelatihanId}
                      onChange={(e) => setSelectedPelatihanId(e.target.value)}
                    >
                      {pelatihanList.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nama}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="pm-field">
                    <label className="pm-label" htmlFor="tb-fokus">
                      Fokus Evaluasi <span className="pm-req">*</span>
                    </label>
                    <select
                      id="tb-fokus"
                      className="pm-select"
                      disabled={fokusList.length === 0}
                      value={selectedFokusId}
                      onChange={(e) => setSelectedFokusId(e.target.value)}
                    >
                      {fokusList.length === 0 ? (
                        <option value="">Belum ada fokus pada pelatihan ini</option>
                      ) : (
                        fokusList.map((f, idx) => (
                          <option key={f.id} value={f.id}>
                            Fokus {idx + 1} — {f.title} {f.isIsianTerbuka ? "(Terbuka)" : ""}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </div>

                {!isOpenEnded && (
                  <div className="pm-grid-2">
                    <div className="pm-field">
                      <label className="pm-label" htmlFor="tb-sub">
                        Subdimensi
                      </label>
                      <select
                        id="tb-sub"
                        className="pm-select"
                        disabled={subdimensiList.length === 0}
                        value={selectedSubId}
                        onChange={(e) => setSelectedSubId(e.target.value)}
                      >
                        {subdimensiList.length === 0 ? (
                          <option value="">Belum ada subdimensi</option>
                        ) : (
                          subdimensiList.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.title}
                            </option>
                          ))
                        )}
                      </select>
                    </div>

                    <div className="pm-field">
                      <label className="pm-label" htmlFor="tb-ind">
                        Indikator
                      </label>
                      <select
                        id="tb-ind"
                        className="pm-select"
                        disabled={indikatorList.length === 0}
                        value={selectedIndId}
                        onChange={(e) => setSelectedIndId(e.target.value)}
                      >
                        {indikatorList.length === 0 ? (
                          <option value="">Belum ada indikator</option>
                        ) : (
                          indikatorList.map((i) => (
                            <option key={i.id} value={i.id}>
                              {i.title}
                            </option>
                          ))
                        )}
                      </select>
                    </div>
                  </div>
                )}

                <div className="pm-field">
                  <label className="pm-label" htmlFor="tb-type">
                    Tipe Jawaban
                  </label>
                  <select
                    id="tb-type"
                    className="pm-select"
                    value={isOpenEnded ? "open" : "likert"}
                    onChange={(e) => setIsOpenEnded(e.target.value === "open")}
                  >
                    <option value="likert">Skala Likert (1–5)</option>
                    <option value="open">Isian Terbuka (Uraian)</option>
                  </select>
                </div>
              </div>

              {/* Section 2: Kategori Penilai */}
              {!isOpenEnded && (
                <div className="bi-tb-sec">
                  <div className="bi-tb-sec-head">
                    <span className="bi-tb-step">02</span>
                    <div>
                      <h2 className="bi-tb-sec-title">Kategori Penilai (360°)</h2>
                      <p className="bi-tb-sec-desc">
                        Pilih peran penilai yang akan menerima butir pertanyaan ini.
                      </p>
                    </div>
                  </div>

                  <div className="bi-tb-cat-grid">
                    {KATEGORI_OPTIONS.map((opt) => {
                      const active = categories.includes(opt.code);
                      return (
                        <button
                          key={opt.code}
                          type="button"
                          className={`bi-tb-cat-card ${active ? "active" : ""}`}
                          onClick={() =>
                            setCategories((prev) =>
                              prev.includes(opt.code)
                                ? prev.filter((x) => x !== opt.code)
                                : [...prev, opt.code]
                            )
                          }
                        >
                          <div className="bi-tb-cat-top">
                            <span className="bi-tb-cat-code">{opt.code}</span>
                            {active && <Check size={14} color="#2563eb" />}
                          </div>
                          <span className="bi-tb-cat-label">{opt.label}</span>
                          <span className="bi-tb-cat-sub">{opt.sub}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Section 3: Redaksi Pertanyaan */}
              <div className="bi-tb-sec">
                <div className="bi-tb-sec-head">
                  <span className="bi-tb-step">{isOpenEnded ? "02" : "03"}</span>
                  <div>
                    <h2 className="bi-tb-sec-title">
                      {isOpenEnded ? "Redaksi Pertanyaan Terbuka" : "Redaksi Pertanyaan"}
                    </h2>
                    <p className="bi-tb-sec-desc">
                      Gunakan kalimat yang jelas, terukur, dan mudah dipahami penilai.
                    </p>
                  </div>
                </div>

                <div className="pm-field">
                  <label className="pm-label" htmlFor="tb-text">
                    Teks Pertanyaan / Pernyataan <span className="pm-req">*</span>
                  </label>
                  <textarea
                    id="tb-text"
                    required
                    rows={4}
                    className="pm-input"
                    style={{ height: "auto", padding: "12px 14px", lineHeight: 1.55 }}
                    placeholder="Contoh: Menerapkan nilai-nilai dasar ASN BerAKHLAK secara konsisten dalam pelaksanaan tugas sehari-hari."
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                  />
                </div>

                {!isOpenEnded && (
                  <div className="pm-field">
                    <label className="pm-label" htmlFor="tb-hint">
                      Catatan / Panduan Penilai (Opsional)
                    </label>
                    <input
                      id="tb-hint"
                      type="text"
                      className="pm-input"
                      placeholder="Misal: Fokus pada perubahan perilaku pasca pelatihan di unit kerja"
                      value={agendaHint}
                      onChange={(e) => setAgendaHint(e.target.value)}
                    />
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="bi-form-footer">
                <Link href="/bank-instrumen" className="dash-btn-outline">
                  Batal
                </Link>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="dash-btn-outline"
                    disabled={isSaving || !selectedFokusId}
                    onClick={() => handleSave(true)}
                  >
                    <Plus size={14} />
                    <span>Simpan &amp; Tambah Lagi</span>
                  </button>
                  <button
                    type="submit"
                    className="dash-btn-primary"
                    disabled={isSaving || !selectedFokusId}
                  >
                    {isSaving ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Save size={14} />
                    )}
                    <span>{isSaving ? "Menyimpan..." : "Simpan Butir"}</span>
                  </button>
                </div>
              </div>
            </form>

            {/* Right Column: Live Preview */}
            <aside className="bi-tb-preview" aria-label="Pratinjau Butir">
              <div className="bi-tb-preview-head">
                <span className="bi-tb-preview-title">
                  <Eye size={14} color="#1d4ed8" />
                  <span>Pratinjau Kuesioner</span>
                </span>
                <span className="bi-sub-badge">{isOpenEnded ? "Isian Terbuka" : "Skala Likert"}</span>
              </div>

              <div className="bi-tb-preview-body">
                <div className="bi-tb-preview-crumb">
                  <strong>{activePelatihan?.nama || "Pelatihan"}</strong>
                  {activeFokus && (
                    <>
                      <span>›</span>
                      <span>
                        Fokus {activeFokus.number}: {activeFokus.title}
                      </span>
                    </>
                  )}
                </div>

                <div className="bi-tb-preview-box">
                  <div style={{ fontSize: "13.5px", fontWeight: 600, color: "#0f172a", lineHeight: 1.5 }}>
                    {text.trim() || "Pratinjau teks pertanyaan akan muncul di sini saat Anda mengetik..."}
                  </div>

                  {!isOpenEnded && agendaHint.trim() && (
                    <div style={{ fontSize: "12px", color: "#64748b", background: "#f8fafc", padding: "8px 10px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                      Panduan: {agendaHint}
                    </div>
                  )}

                  {isOpenEnded ? (
                    <div
                      style={{
                        border: "1px dashed #cbd5e1",
                        borderRadius: "8px",
                        padding: "14px 12px",
                        fontSize: "12px",
                        color: "#94a3b8",
                        background: "#ffffff",
                      }}
                    >
                      Kolom jawaban uraian bebas untuk penilai...
                    </div>
                  ) : (
                    <>
                      <div className="bi-tb-likert-row">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <div key={n} className="bi-tb-likert-pill">
                            {n}
                          </div>
                        ))}
                      </div>
                      <div className="bi-tb-likert-labels">
                        <span>1 · Sangat Kurang</span>
                        <span>5 · Sangat Baik</span>
                      </div>
                    </>
                  )}
                </div>

                {!isOpenEnded && (
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "12px", color: "#64748b" }}>
                    <span>Target Penilai:</span>
                    <div className="bi-cat-group">
                      {categories.length === 0 ? (
                        <span style={{ color: "#dc2626" }}>Belum dipilih</span>
                      ) : (
                        categories.map((c) => (
                          <span key={c} className={`bi-cat-pill cat-${c}`}>
                            {c}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </aside>
          </div>
        </main>
      </div>
    </div>
  );
}

export default function TambahButirPage() {
  return (
    <Suspense fallback={null}>
      <TambahButirContent />
    </Suspense>
  );
}
