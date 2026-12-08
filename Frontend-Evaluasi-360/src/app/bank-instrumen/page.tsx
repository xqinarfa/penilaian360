"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  RefreshCw,
  Search,
  ChevronDown,
  ChevronRight,
  Eye,
  Pencil,
  Trash2,
  CheckCircle2,
  AlertCircle,
  X,
  Loader2,
  FileText,
  Save,
  Info,
  ArrowDown,
} from "lucide-react";
import { Sidebar, Topbar } from "@/components/dashboard";
import {
  PreviewQuestionnaireModal,
  LiveQuestionnaireModal,
} from "@/components/bank-instrumen";
import type { KategoriPenilaiCode } from "@/components/bank-instrumen/PreviewQuestionnaireModal";
import type {
  JenisPelatihanItem,
  FokusItem,
  ButirPertanyaanItem,
} from "@/types";
import {
  fetchPelatihanList,
  fetchFokusList,
  createPelatihan,
  updatePelatihan,
  deletePelatihan,
  createFokus,
  updateFokus,
  deleteFokus,
  createSubdimensi,
  updateSubdimensi,
  deleteSubdimensi,
  createIndikator,
  updateIndikator,
  deleteIndikator,
  createButir,
  updateButir,
  deleteButir,
} from "@/lib/api";
import "./bank-instrumen.css";

const KATEGORI_OPTIONS: { code: string; label: string }[] = [
  { code: "D", label: "Diri" },
  { code: "A", label: "Atasan" },
  { code: "R", label: "Rekan" },
  { code: "B", label: "Bawahan" },
];

export default function BankInstrumenPage() {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [pelatihanList, setPelatihanList] = useState<JenisPelatihanItem[]>([]);
  const [selectedPelatihanId, setSelectedPelatihanId] = useState<string>("");
  const [pelatihanSearch, setPelatihanSearch] = useState("");
  const [butirSearch, setButirSearch] = useState("");
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [fokusList, setFokusList] = useState<FokusItem[]>([]);
  const [expandedFokusIds, setExpandedFokusIds] = useState<Record<string, boolean>>({});

  const [isLoadingPelatihan, setIsLoadingPelatihan] = useState(true);
  const [isLoadingFokus, setIsLoadingFokus] = useState(false);
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Preview Modal
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isLivePreviewOpen, setIsLivePreviewOpen] = useState(false);
  const [previewKategori, setPreviewKategori] = useState<KategoriPenilaiCode>("D");

  // Modals (clean & lightweight — support both create & edit)
  const [isPelatihanModalOpen, setIsPelatihanModalOpen] = useState(false);
  const [editingPelatihanId, setEditingPelatihanId] = useState<string | null>(null);
  const [pelNama, setPelNama] = useState("");
  const [pelUseInti, setPelUseInti] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [isFokusModalOpen, setIsFokusModalOpen] = useState(false);
  const [editingFokusId, setEditingFokusId] = useState<string | null>(null);
  const [fokusTitle, setFokusTitle] = useState("");
  const [fokusIsOpenEnded, setFokusIsOpenEnded] = useState(false);

  const [subModalFokus, setSubModalFokus] = useState<FokusItem | null>(null);
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [subCode, setSubCode] = useState("");
  const [subTitle, setSubTitle] = useState("");

  const [indModalSub, setIndModalSub] = useState<{
    id: string;
    code: string;
    title: string;
  } | null>(null);
  const [editingIndId, setEditingIndId] = useState<string | null>(null);
  const [indCode, setIndCode] = useState("");
  const [indTitle, setIndTitle] = useState("");

  const [butirModal, setButirModal] = useState<{
    mode: "create" | "edit";
    fokusId: string;
    indikatorId?: string;
    isOpenEnded: boolean;
    editingId?: string;
  } | null>(null);
  const [butirCode, setButirCode] = useState("");
  const [butirText, setButirText] = useState("");
  const [butirHint, setButirHint] = useState("");
  const [butirCats, setButirCats] = useState<string[]>(["D", "A", "R", "B"]);

  const [deleteTarget, setDeleteTarget] = useState<{
    kind: "pelatihan" | "fokus" | "subdimensi" | "indikator" | "butir";
    id: string;
    label: string;
  } | null>(null);

  useEffect(() => {
    if (notification) {
      const t = setTimeout(() => setNotification(null), 4500);
      return () => clearTimeout(t);
    }
  }, [notification]);

  const loadPelatihan = useCallback(async () => {
    setIsLoadingPelatihan(true);
    try {
      const list = await fetchPelatihanList();
      setPelatihanList(list);
      if (list.length > 0) {
        setSelectedPelatihanId((prev) =>
          list.some((p) => p.id === prev) ? prev : list[0].id
        );
      }
    } catch (err) {
      setNotification({
        type: "error",
        message: err instanceof Error ? err.message : "Gagal memuat daftar pelatihan.",
      });
    } finally {
      setIsLoadingPelatihan(false);
    }
  }, []);

  const loadFokus = useCallback(async (pelatihanId: string) => {
    if (!pelatihanId) return;
    setIsLoadingFokus(true);
    setFokusList([]);
    try {
      const data = await fetchFokusList(pelatihanId);
      setFokusList(data);
      // Auto-expand first fokus for immediate clarity
      if (data.length > 0) {
        setExpandedFokusIds({ [data[0].id]: true });
      } else {
        setExpandedFokusIds({});
      }
    } catch (err) {
      setNotification({
        type: "error",
        message: err instanceof Error ? err.message : "Gagal memuat fokus evaluasi.",
      });
    } finally {
      setIsLoadingFokus(false);
    }
  }, []);

  useEffect(() => {
    loadPelatihan();
  }, [loadPelatihan]);

  useEffect(() => {
    if (selectedPelatihanId) {
      loadFokus(selectedPelatihanId);
    }
  }, [selectedPelatihanId, loadFokus]);

  const activePelatihan = useMemo(
    () => pelatihanList.find((p) => p.id === selectedPelatihanId) || pelatihanList[0],
    [pelatihanList, selectedPelatihanId]
  );

  const filteredPelatihan = useMemo(() => {
    const q = pelatihanSearch.trim().toLowerCase();
    if (!q) return pelatihanList;
    return pelatihanList.filter((p) => p.nama.toLowerCase().includes(q));
  }, [pelatihanList, pelatihanSearch]);

  const filteredFokusList = useMemo(() => {
    const q = butirSearch.trim().toLowerCase();
    if (!q) return fokusList;
    return fokusList
      .map((f) => {
        const fokusMatch = f.title.toLowerCase().includes(q);
        if (f.isIsianTerbuka) {
          const matchedOpen = (f.openQuestions || []).filter(
            (oq) => oq.text.toLowerCase().includes(q) || oq.code.toLowerCase().includes(q)
          );
          if (fokusMatch || matchedOpen.length > 0) {
            return { ...f, openQuestions: fokusMatch ? f.openQuestions : matchedOpen };
          }
          return null;
        }
        const matchedSubs = (f.subdimensis || [])
          .map((s) => {
            const subMatch = s.title.toLowerCase().includes(q);
            const matchedInds = (s.indikators || [])
              .map((ind) => {
                const indMatch = ind.title.toLowerCase().includes(q);
                const matchedItems = (ind.items || []).filter(
                  (it) =>
                    it.text.toLowerCase().includes(q) ||
                    (it.agendaHint || "").toLowerCase().includes(q)
                );
                if (fokusMatch || subMatch || indMatch || matchedItems.length > 0) {
                  return {
                    ...ind,
                    items: fokusMatch || subMatch || indMatch ? ind.items : matchedItems,
                  };
                }
                return null;
              })
              .filter((x): x is NonNullable<typeof x> => x !== null);
            if (fokusMatch || subMatch || matchedInds.length > 0) {
              return { ...s, indikators: matchedInds };
            }
            return null;
          })
          .filter((x): x is NonNullable<typeof x> => x !== null);
        if (fokusMatch || matchedSubs.length > 0) {
          return { ...f, subdimensis: matchedSubs };
        }
        return null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [fokusList, butirSearch]);

  const totalButir = useMemo(
    () =>
      fokusList.reduce(
        (acc, f) => acc + (f.isIsianTerbuka ? f.openQuestions?.length || 0 : f.butirCount || 0),
        0
      ),
    [fokusList]
  );

  const allExpanded =
    fokusList.length > 0 && fokusList.every((f) => expandedFokusIds[f.id]);

  const toggleAllFokus = () => {
    const next: Record<string, boolean> = {};
    fokusList.forEach((f) => {
      next[f.id] = !allExpanded;
    });
    setExpandedFokusIds(next);
  };

  // Handlers
  const handleSavePelatihan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pelNama.trim()) return;
    setIsSubmitting(true);
    try {
      if (editingPelatihanId) {
        const updated = await updatePelatihan(editingPelatihanId, {
          nama: pelNama.trim(),
          useInstrumenInti: pelUseInti,
        });
        setIsPelatihanModalOpen(false);
        setEditingPelatihanId(null);
        await Promise.all([loadPelatihan(), loadFokus(updated.id)]);
        setNotification({ type: "success", message: `Pelatihan "${updated.nama}" berhasil diperbarui.` });
      } else {
        const created = await createPelatihan({
          nama: pelNama.trim(),
          useInstrumenInti: pelUseInti,
        });
        setIsPelatihanModalOpen(false);
        setPelNama("");
        setPelUseInti(false);
        await loadPelatihan();
        setSelectedPelatihanId(created.id);
        setNotification({ type: "success", message: `Pelatihan "${created.nama}" berhasil ditambahkan.` });
      }
    } catch (err) {
      setNotification({
        type: "error",
        message: err instanceof Error ? err.message : "Gagal menyimpan pelatihan.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveFokus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fokusTitle.trim() || !selectedPelatihanId) return;
    setIsSubmitting(true);
    try {
      if (editingFokusId) {
        await updateFokus(editingFokusId, {
          title: fokusTitle.trim(),
          isIsianTerbuka: fokusIsOpenEnded,
        });
        setIsFokusModalOpen(false);
        setEditingFokusId(null);
        await Promise.all([loadFokus(selectedPelatihanId), loadPelatihan()]);
        setNotification({ type: "success", message: "Fokus evaluasi berhasil diperbarui." });
      } else {
        const nextNum = fokusList.length + 1;
        const created = await createFokus({
          pelatihanId: selectedPelatihanId,
          number: nextNum,
          title: fokusTitle.trim(),
          isIsianTerbuka: fokusIsOpenEnded,
        });
        setIsFokusModalOpen(false);
        setFokusTitle("");
        setFokusIsOpenEnded(false);
        await Promise.all([loadFokus(selectedPelatihanId), loadPelatihan()]);
        setExpandedFokusIds((prev) => ({ ...prev, [created.id]: true }));
        setNotification({ type: "success", message: `Fokus "${created.title}" berhasil ditambahkan.` });
      }
    } catch (err) {
      setNotification({
        type: "error",
        message: err instanceof Error ? err.message : "Gagal menyimpan fokus.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveSubdimensi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subTitle.trim()) return;
    setIsSubmitting(true);
    try {
      if (editingSubId) {
        await updateSubdimensi(editingSubId, { title: subTitle.trim() });
        setEditingSubId(null);
        setSubModalFokus(null);
        setSubTitle("");
        await loadFokus(selectedPelatihanId);
        setNotification({ type: "success", message: "Subdimensi berhasil diperbarui." });
      } else if (subModalFokus) {
        await createSubdimensi({
          fokusId: subModalFokus.id,
          code: subCode.trim() || `${subModalFokus.number}.1`,
          title: subTitle.trim(),
        });
        setSubModalFokus(null);
        setSubCode("");
        setSubTitle("");
        await loadFokus(selectedPelatihanId);
        setNotification({ type: "success", message: "Subdimensi berhasil ditambahkan." });
      }
    } catch (err) {
      setNotification({
        type: "error",
        message: err instanceof Error ? err.message : "Gagal menyimpan subdimensi.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveIndikator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!indTitle.trim()) return;
    setIsSubmitting(true);
    try {
      if (editingIndId) {
        await updateIndikator(editingIndId, { title: indTitle.trim() });
        setEditingIndId(null);
        setIndModalSub(null);
        setIndTitle("");
        await loadFokus(selectedPelatihanId);
        setNotification({ type: "success", message: "Indikator berhasil diperbarui." });
      } else if (indModalSub) {
        await createIndikator({
          subdimensiId: indModalSub.id,
          code: indCode.trim() || `${indModalSub.code}.1`,
          title: indTitle.trim(),
        });
        setIndModalSub(null);
        setIndCode("");
        setIndTitle("");
        await loadFokus(selectedPelatihanId);
        setNotification({ type: "success", message: "Indikator berhasil ditambahkan." });
      }
    } catch (err) {
      setNotification({
        type: "error",
        message: err instanceof Error ? err.message : "Gagal menyimpan indikator.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const openCreateButirModal = (
    fokusId: string,
    isOpenEnded: boolean,
    suggestedCode: string,
    indikatorId?: string
  ) => {
    setButirModal({ mode: "create", fokusId, indikatorId, isOpenEnded });
    setButirCode(suggestedCode);
    setButirText("");
    setButirHint("");
    setButirCats(["D", "A", "R", "B"]);
  };

  const openEditButirModal = (
    fokusId: string,
    isOpenEnded: boolean,
    item: ButirPertanyaanItem | { id: string; code: string; text: string }
  ) => {
    setButirModal({ mode: "edit", fokusId, isOpenEnded, editingId: item.id });
    setButirCode(item.code);
    setButirText(item.text);
    setButirHint("agendaHint" in item ? item.agendaHint || "" : "");
    setButirCats("categories" in item && item.categories?.length ? item.categories : ["D", "A", "R", "B"]);
  };

  const handleSaveButir = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!butirModal || !butirText.trim()) return;
    setIsSubmitting(true);
    try {
      if (butirModal.mode === "edit" && butirModal.editingId) {
        await updateButir(butirModal.editingId, {
          text: butirText.trim(),
          agendaHint: butirHint.trim(),
          categories: butirCats.length > 0 ? butirCats : ["D", "A", "R", "B"],
          isOpenEnded: butirModal.isOpenEnded,
        });
        setNotification({ type: "success", message: "Butir pertanyaan berhasil diperbarui." });
      } else {
        await createButir({
          pelatihanId: selectedPelatihanId,
          fokusId: butirModal.fokusId,
          indikatorId: butirModal.indikatorId,
          code: butirCode.trim() || "1.1.1.1",
          text: butirText.trim(),
          agendaHint: butirHint.trim(),
          categories: butirCats.length > 0 ? butirCats : ["D", "A", "R", "B"],
          isOpenEnded: butirModal.isOpenEnded,
        });
        setNotification({ type: "success", message: "Butir pertanyaan berhasil disimpan ke database." });
      }
      setButirModal(null);
      await Promise.all([loadFokus(selectedPelatihanId), loadPelatihan()]);
    } catch (err) {
      setNotification({
        type: "error",
        message: err instanceof Error ? err.message : "Gagal menyimpan butir pertanyaan.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsSubmitting(true);
    try {
      if (deleteTarget.kind === "pelatihan") {
        await deletePelatihan(deleteTarget.id);
        setDeleteTarget(null);
        await loadPelatihan();
        setNotification({ type: "success", message: `Pelatihan "${deleteTarget.label}" berhasil dihapus.` });
      } else if (deleteTarget.kind === "fokus") {
        await deleteFokus(deleteTarget.id);
        setDeleteTarget(null);
        await Promise.all([loadFokus(selectedPelatihanId), loadPelatihan()]);
        setNotification({ type: "success", message: `Fokus "${deleteTarget.label}" berhasil dihapus.` });
      } else if (deleteTarget.kind === "subdimensi") {
        await deleteSubdimensi(deleteTarget.id);
        setDeleteTarget(null);
        await Promise.all([loadFokus(selectedPelatihanId), loadPelatihan()]);
        setNotification({ type: "success", message: `Subdimensi "${deleteTarget.label}" berhasil dihapus.` });
      } else if (deleteTarget.kind === "indikator") {
        await deleteIndikator(deleteTarget.id);
        setDeleteTarget(null);
        await Promise.all([loadFokus(selectedPelatihanId), loadPelatihan()]);
        setNotification({ type: "success", message: `Indikator "${deleteTarget.label}" berhasil dihapus.` });
      } else {
        await deleteButir(deleteTarget.id);
        setDeleteTarget(null);
        await Promise.all([loadFokus(selectedPelatihanId), loadPelatihan()]);
        setNotification({ type: "success", message: `Butir ${deleteTarget.label} berhasil dihapus.` });
      }
    } catch (err) {
      setNotification({
        type: "error",
        message: err instanceof Error ? err.message : "Gagal menghapus data.",
      });
    } finally {
      setIsSubmitting(false);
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
          breadcrumbMain="DATA"
          breadcrumbSub="BANK INSTRUMEN"
          onToggleSidebar={() => setIsMobileSidebarOpen((prev) => !prev)}
        />

        <main className="dash-content-body">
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

          {/* Minimalist Page Header */}
          <div className="dash-page-header">
            <div>
              <h1 className="dash-page-title">Bank Instrumen</h1>
              <p className="dash-page-subtitle">
                Kelola struktur fokus evaluasi, subdimensi, indikator, dan butir pertanyaan per jenis pelatihan.
              </p>
            </div>
            <div className="dash-pegawai-actions">
              <button
                type="button"
                className="dash-btn-action-outline"
                onClick={() => {
                  loadPelatihan();
                  if (selectedPelatihanId) loadFokus(selectedPelatihanId);
                }}
                disabled={isLoadingFokus || isLoadingPelatihan}
              >
                <RefreshCw
                  size={14}
                  className={isLoadingFokus || isLoadingPelatihan ? "animate-spin" : ""}
                />
                <span>Segarkan</span>
              </button>
              <button
                type="button"
                className="dash-btn-action-outline"
                onClick={() => setIsFokusModalOpen(true)}
                disabled={!selectedPelatihanId}
              >
                <Plus size={14} />
                <span>Tambah Fokus</span>
              </button>
              <Link
                href={`/bank-instrumen/tambah-butir${selectedPelatihanId ? `?pelatihanId=${encodeURIComponent(selectedPelatihanId)}` : ""}`}
                className="dash-btn-action-primary"
              >
                <Plus size={15} />
                <span>Tambah Butir</span>
              </Link>
            </div>
          </div>

          {/* 2-Column Clean Layout */}
          <div className="bi-layout">
            {/* Left Sticky Sidebar: Jenis Pelatihan */}
            <aside className="bi-sidebar" aria-label="Daftar Jenis Pelatihan">
              <div className="bi-sidebar-head">
                <h2 className="bi-sidebar-title">Jenis Pelatihan ({pelatihanList.length})</h2>
                <button
                  type="button"
                  className="bi-btn-ghost"
                  onClick={() => {
                    setEditingPelatihanId(null);
                    setPelNama("");
                    setPelUseInti(false);
                    setIsPelatihanModalOpen(true);
                  }}
                >
                  <Plus size={12} />
                  <span>Baru</span>
                </button>
              </div>

              <div className="bi-sidebar-search">
                <Search size={13} className="bi-sidebar-search-icon" />
                <input
                  type="text"
                  className="bi-sidebar-search-input"
                  placeholder="Cari pelatihan..."
                  value={pelatihanSearch}
                  onChange={(e) => setPelatihanSearch(e.target.value)}
                />
              </div>

              <div className="bi-sidebar-list" role="tablist" aria-orientation="vertical">
                {isLoadingPelatihan ? (
                  <div className="bi-empty">Memuat pelatihan...</div>
                ) : filteredPelatihan.length === 0 ? (
                  <div className="bi-empty">Tidak ditemukan.</div>
                ) : (
                  filteredPelatihan.map((p) => {
                    const isActive = p.id === selectedPelatihanId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        className={`bi-pel-item ${isActive ? "active" : ""}`}
                        onClick={() => {
                          setSelectedPelatihanId(p.id);
                          setExpandedFokusIds({});
                        }}
                      >
                        <div className="bi-pel-name">{p.nama}</div>
                        <div className="bi-pel-meta">
                          {p.useInstrumenInti ? (
                            <span>Instrumen Inti</span>
                          ) : (
                            <>
                              <span>{p.fokusCount} fokus</span>
                              <span>·</span>
                              <span>{p.butirCount} butir</span>
                            </>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Footer: Collapsible Panduan & Skema Alur Instrumen */}
              <div className="bi-sidebar-guide">
                <button
                  type="button"
                  className="bi-guide-toggle"
                  onClick={() => setIsGuideOpen((v) => !v)}
                  aria-expanded={isGuideOpen}
                >
                  <span className="bi-guide-head">
                    <Info size={13} color="#1d4ed8" />
                    <span>Skema &amp; Alur Instrumen</span>
                  </span>
                  {isGuideOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                </button>

                {isGuideOpen && (
                  <div className="bi-guide-content">
                    <p className="bi-guide-desc">
                      Susun kuesioner secara berurutan dari atas ke bawah:
                    </p>

                    <ol className="bi-schema-flow">
                      <li className="bi-schema-step">
                        <span className="bi-schema-num">1</span>
                        <div>
                          <div className="bi-schema-name">Jenis Pelatihan</div>
                          <div className="bi-schema-sub">Program diklat / pelatihan</div>
                        </div>
                      </li>
                      <li className="bi-schema-arrow" aria-hidden="true">
                        <ArrowDown size={11} />
                      </li>
                      <li className="bi-schema-step">
                        <span className="bi-schema-num">2</span>
                        <div>
                          <div className="bi-schema-name">Fokus Evaluasi</div>
                          <div className="bi-schema-sub">Aspek utama yang dinilai</div>
                        </div>
                      </li>
                      <li className="bi-schema-arrow" aria-hidden="true">
                        <ArrowDown size={11} />
                      </li>
                      <li className="bi-schema-step">
                        <span className="bi-schema-num">3</span>
                        <div>
                          <div className="bi-schema-name">Subdimensi &amp; Indikator</div>
                          <div className="bi-schema-sub">Kelompok perilaku terukur</div>
                        </div>
                      </li>
                      <li className="bi-schema-arrow" aria-hidden="true">
                        <ArrowDown size={11} />
                      </li>
                      <li className="bi-schema-step">
                        <span className="bi-schema-num">4</span>
                        <div>
                          <div className="bi-schema-name">Butir Pertanyaan</div>
                          <div className="bi-schema-sub">Soal Likert / uraian penilai</div>
                        </div>
                      </li>
                    </ol>

                    <div className="bi-guide-legend">
                      <span className="bi-legend-title">Penilai 360°:</span>
                      <div className="bi-legend-pills">
                        <span><strong className="bi-cat-pill cat-D">D</strong> Diri</span>
                        <span><strong className="bi-cat-pill cat-A">A</strong> Atasan</span>
                        <span><strong className="bi-cat-pill cat-R">R</strong> Rekan</span>
                        <span><strong className="bi-cat-pill cat-B">B</strong> Bawahan</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </aside>

            {/* Right Main Panel */}
            <section className="bi-main" aria-label="Struktur Instrumen">
              {/* Summary Bar */}
              <div className="bi-summary-bar">
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <h2 className="bi-summary-title">
                      {activePelatihan ? activePelatihan.nama : "Pilih Jenis Pelatihan"}
                    </h2>
                    {activePelatihan && (
                      <div style={{ display: "inline-flex", alignItems: "center", gap: "2px" }}>
                        <button
                          type="button"
                          className="bi-icon-btn"
                          title="Edit jenis pelatihan"
                          onClick={() => {
                            setEditingPelatihanId(activePelatihan.id);
                            setPelNama(activePelatihan.nama);
                            setPelUseInti(!!activePelatihan.useInstrumenInti);
                            setIsPelatihanModalOpen(true);
                          }}
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          className="bi-icon-btn danger"
                          title="Hapus jenis pelatihan"
                          onClick={() =>
                            setDeleteTarget({
                              kind: "pelatihan",
                              id: activePelatihan.id,
                              label: activePelatihan.nama,
                            })
                          }
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="bi-summary-meta">
                    <span>{fokusList.length} Fokus Evaluasi</span>
                    <span>·</span>
                    <span>{totalButir} Total Butir</span>
                    <span>·</span>
                    <span>Kategori: D (Diri), A (Atasan), R (Rekan), B (Bawahan)</span>
                  </div>
                </div>
                <div className="bi-summary-actions">
                  <div className="bi-inline-search">
                    <Search size={13} className="bi-inline-search-icon" />
                    <input
                      type="text"
                      className="bi-inline-search-input"
                      placeholder="Cari fokus / butir..."
                      value={butirSearch}
                      onChange={(e) => setButirSearch(e.target.value)}
                    />
                  </div>
                  {fokusList.length > 0 && (
                    <button type="button" className="bi-btn-ghost" onClick={toggleAllFokus}>
                      {allExpanded ? "Tutup Semua" : "Buka Semua"}
                    </button>
                  )}
                  <button
                    type="button"
                    className="bi-btn-ghost"
                    onClick={() => setIsPreviewOpen(true)}
                    disabled={fokusList.length === 0}
                  >
                    <Eye size={13} />
                    <span>Preview</span>
                  </button>
                </div>
              </div>

              {/* Info Banner when Pelatihan uses Instrumen Inti */}
              {activePelatihan?.useInstrumenInti && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    padding: "10px 14px",
                    borderRadius: "10px",
                    background: "#eff6ff",
                    border: "1px solid #bfdbfe",
                    fontSize: "12.5px",
                    color: "#1e40af",
                  }}
                >
                  <Info size={15} style={{ flexShrink: 0 }} />
                  <span>
                    Pelatihan <strong>{activePelatihan.nama}</strong> menggunakan <strong>Instrumen Inti</strong> (umum). Jika Anda menambahkan fokus baru, instrumen akan menjadi khusus untuk pelatihan ini.
                  </span>
                </div>
              )}

              {/* Fokus List */}
              {isLoadingFokus ? (
                <div className="bi-fokus-card bi-empty">
                  <Loader2 size={20} className="animate-spin" style={{ margin: "0 auto 8px" }} />
                  <div>Memuat struktur instrumen...</div>
                </div>
              ) : fokusList.length === 0 ? (
                <div className="bi-fokus-card bi-empty">
                  <FileText size={24} style={{ margin: "0 auto 8px", color: "#94a3b8" }} />
                  <div style={{ fontWeight: 600, color: "#0f172a" }}>Belum ada fokus evaluasi</div>
                  <div style={{ marginTop: "4px", marginBottom: "14px" }}>
                    Tambahkan Fokus Evaluasi pertama untuk mulai menyusun butir pertanyaan.
                  </div>
                  <button
                    type="button"
                    className="dash-btn-primary"
                    onClick={() => setIsFokusModalOpen(true)}
                  >
                    <Plus size={14} />
                    <span>Tambah Fokus Pertama</span>
                  </button>
                </div>
              ) : filteredFokusList.length === 0 && butirSearch.trim() ? (
                <div className="bi-fokus-card bi-empty">
                  Tidak ada fokus atau butir yang cocok dengan kata kunci <strong>&ldquo;{butirSearch}&rdquo;</strong>.
                </div>
              ) : (
                filteredFokusList.map((fokus, fokusIdx) => {
                  const isOpen = butirSearch.trim() ? true : !!expandedFokusIds[fokus.id];
                  const subCount = fokus.subdimensis?.length || 0;
                  const openCount = fokus.openQuestions?.length || 0;

                  return (
                    <div key={fokus.id} className="bi-fokus-card">
                      <div
                        className="bi-fokus-head"
                        onClick={() =>
                          setExpandedFokusIds((prev) => ({ ...prev, [fokus.id]: !prev[fokus.id] }))
                        }
                      >
                        <div className="bi-fokus-left">
                          <span className={`bi-fokus-badge ${fokus.isIsianTerbuka ? "open" : ""}`}>
                            Fokus {fokusIdx + 1}
                          </span>
                          <div>
                            <h3 className="bi-fokus-title">{fokus.title}</h3>
                            <div className="bi-fokus-sub">
                              {fokus.isIsianTerbuka
                                ? `Isian Terbuka · ${openCount} pertanyaan`
                                : `${subCount} subdimensi · ${fokus.butirCount} butir`}
                            </div>
                          </div>
                        </div>

                        <div
                          className="bi-fokus-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {fokus.isIsianTerbuka ? (
                            <button
                              type="button"
                              className="bi-btn-ghost"
                              onClick={() =>
                                openCreateButirModal(fokus.id, true, `T.${openCount + 1}`)
                              }
                            >
                              <Plus size={12} />
                              <span>Pertanyaan</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="bi-btn-ghost"
                              onClick={() => {
                                setEditingSubId(null);
                                setSubModalFokus(fokus);
                                setSubCode(`${fokus.number}.${subCount + 1}`);
                                setSubTitle("");
                              }}
                            >
                              <Plus size={12} />
                              <span>Subdimensi</span>
                            </button>
                          )}
                          <button
                            type="button"
                            className="bi-icon-btn"
                            title="Edit fokus"
                            onClick={() => {
                              setEditingFokusId(fokus.id);
                              setFokusTitle(fokus.title);
                              setFokusIsOpenEnded(!!fokus.isIsianTerbuka);
                              setIsFokusModalOpen(true);
                            }}
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            className="bi-icon-btn danger"
                            title="Hapus fokus"
                            onClick={() =>
                              setDeleteTarget({ kind: "fokus", id: fokus.id, label: fokus.title })
                            }
                          >
                            <Trash2 size={13} />
                          </button>
                          <button
                            type="button"
                            className="bi-icon-btn"
                            aria-label={isOpen ? "Tutup fokus" : "Buka fokus"}
                            onClick={() =>
                              setExpandedFokusIds((prev) => ({ ...prev, [fokus.id]: !prev[fokus.id] }))
                            }
                          >
                            {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                          </button>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="bi-fokus-body">
                          {fokus.isIsianTerbuka ? (
                            openCount === 0 ? (
                              <div className="bi-empty">Belum ada pertanyaan terbuka pada fokus ini.</div>
                            ) : (
                              <div className="bi-butir-list">
                                {(fokus.openQuestions || []).map((oq, oqIdx) => (
                                  <div key={oq.id} className="bi-butir-row">
                                    <div className="bi-butir-main">
                                      <span className="bi-butir-num">{oqIdx + 1}.</span>
                                      <div className="bi-butir-text">{oq.text}</div>
                                    </div>
                                    <div className="bi-butir-right">
                                      <button
                                        type="button"
                                        className="bi-icon-btn"
                                        title="Edit pertanyaan"
                                        onClick={() => openEditButirModal(fokus.id, true, oq)}
                                      >
                                        <Pencil size={13} />
                                      </button>
                                      <button
                                        type="button"
                                        className="bi-icon-btn danger"
                                        title="Hapus pertanyaan"
                                        onClick={() =>
                                          setDeleteTarget({
                                            kind: "butir",
                                            id: oq.id,
                                            label: `No. ${oqIdx + 1}`,
                                          })
                                        }
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )
                          ) : subCount === 0 ? (
                            <div className="bi-empty">
                              Belum ada subdimensi. Klik <strong>+ Subdimensi</strong> di kanan atas fokus ini.
                            </div>
                          ) : (
                            (fokus.subdimensis || []).map((sub) => {
                              const indList = sub.indikators || [];
                              return (
                                <div key={sub.id} className="bi-sub-block">
                                  <div className="bi-sub-head">
                                    <div className="bi-sub-title">
                                      <span className="bi-sub-badge">Subdimensi</span>
                                      <span>{sub.title}</span>
                                    </div>
                                    <div style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                                      <button
                                        type="button"
                                        className="bi-btn-ghost"
                                        onClick={() => {
                                          setEditingIndId(null);
                                          setIndModalSub({ id: sub.id, code: sub.code, title: sub.title });
                                          setIndCode(`${sub.code}.${indList.length + 1}`);
                                          setIndTitle("");
                                        }}
                                      >
                                        <Plus size={12} />
                                        <span>Indikator</span>
                                      </button>
                                      <button
                                        type="button"
                                        className="bi-icon-btn"
                                        title="Edit subdimensi"
                                        onClick={() => {
                                          setEditingSubId(sub.id);
                                          setSubModalFokus(fokus);
                                          setSubTitle(sub.title);
                                        }}
                                      >
                                        <Pencil size={13} />
                                      </button>
                                      <button
                                        type="button"
                                        className="bi-icon-btn danger"
                                        title="Hapus subdimensi"
                                        onClick={() =>
                                          setDeleteTarget({
                                            kind: "subdimensi",
                                            id: sub.id,
                                            label: sub.title,
                                          })
                                        }
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </div>
                                  </div>

                                  <div className="bi-ind-list">
                                    {indList.length === 0 ? (
                                      <div style={{ fontSize: "12.5px", color: "#94a3b8", padding: "6px 0" }}>
                                        Belum ada indikator pada subdimensi ini.
                                      </div>
                                    ) : (
                                      indList.map((ind) => {
                                        const items = ind.items || [];
                                        return (
                                          <div key={ind.id} className="bi-ind-block">
                                            <div className="bi-ind-head">
                                              <div className="bi-ind-title">
                                                <span className="bi-ind-label">Indikator</span>
                                                <span className="bi-ind-sep">·</span>
                                                <span>{ind.title}</span>
                                              </div>
                                              <div style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                                                <button
                                                  type="button"
                                                  className="bi-btn-ghost"
                                                  onClick={() =>
                                                    openCreateButirModal(
                                                      fokus.id,
                                                      false,
                                                      `${ind.code}.${items.length + 1}`,
                                                      ind.id
                                                    )
                                                  }
                                                >
                                                  <Plus size={12} />
                                                  <span>Butir</span>
                                                </button>
                                                <button
                                                  type="button"
                                                  className="bi-icon-btn"
                                                  title="Edit indikator"
                                                  onClick={() => {
                                                    setEditingIndId(ind.id);
                                                    setIndModalSub({ id: sub.id, code: sub.code, title: sub.title });
                                                    setIndTitle(ind.title);
                                                  }}
                                                >
                                                  <Pencil size={13} />
                                                </button>
                                                <button
                                                  type="button"
                                                  className="bi-icon-btn danger"
                                                  title="Hapus indikator"
                                                  onClick={() =>
                                                    setDeleteTarget({
                                                      kind: "indikator",
                                                      id: ind.id,
                                                      label: ind.title,
                                                    })
                                                  }
                                                >
                                                  <Trash2 size={13} />
                                                </button>
                                              </div>
                                            </div>

                                            {items.length > 0 && (
                                              <div className="bi-butir-list">
                                                {items.map((item, itemIdx) => (
                                                  <div key={item.id} className="bi-butir-row">
                                                    <div className="bi-butir-main">
                                                      <span className="bi-butir-num" title={`Kode sistem: ${item.code}`}>
                                                        {itemIdx + 1}.
                                                      </span>
                                                      <div>
                                                        <div className="bi-butir-text">{item.text}</div>
                                                        {item.agendaHint && (
                                                          <div className="bi-butir-hint">
                                                            Catatan: {item.agendaHint}
                                                          </div>
                                                        )}
                                                      </div>
                                                    </div>
                                                    <div className="bi-butir-right">
                                                      <div className="bi-cat-group">
                                                        {(item.categories || []).map((c) => (
                                                          <span key={c} className={`bi-cat-pill cat-${c}`}>
                                                            {c}
                                                          </span>
                                                        ))}
                                                      </div>
                                                      <button
                                                        type="button"
                                                        className="bi-icon-btn"
                                                        title="Edit butir"
                                                        onClick={() =>
                                                          openEditButirModal(fokus.id, false, item)
                                                        }
                                                      >
                                                        <Pencil size={13} />
                                                      </button>
                                                      <button
                                                        type="button"
                                                        className="bi-icon-btn danger"
                                                        title="Hapus butir"
                                                        onClick={() =>
                                                          setDeleteTarget({
                                                            kind: "butir",
                                                            id: item.id,
                                                            label: `No. ${itemIdx + 1}`,
                                                          })
                                                        }
                                                      >
                                                        <Trash2 size={13} />
                                                      </button>
                                                    </div>
                                                  </div>
                                                ))}
                                              </div>
                                            )}
                                          </div>
                                        );
                                      })
                                    )}
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </section>
          </div>
        </main>
      </div>

      {/* Preview Questionnaire Modal */}
      <PreviewQuestionnaireModal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        onOpenLivePreview={(kat) => {
          setPreviewKategori(kat);
          setIsPreviewOpen(false);
          setIsLivePreviewOpen(true);
        }}
      />

      <LiveQuestionnaireModal
        isOpen={isLivePreviewOpen}
        onClose={() => setIsLivePreviewOpen(false)}
        pelatihanNama={activePelatihan?.nama || "Instrumen"}
        kategori={previewKategori}
        onChangeKategori={setPreviewKategori}
        fokusList={fokusList}
      />

      {/* Modal: Tambah Pelatihan */}
      <AnimatePresence>
        {isPelatihanModalOpen && (
          <motion.div
            className="dash-modal-backdrop"
            onClick={() => !isSubmitting && setIsPelatihanModalOpen(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="dash-modal-container"
              style={{ maxWidth: "460px", width: "100%" }}
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
            >
              <div className="dash-modal-header">
                <div>
                  <h3 className="dash-modal-title">
                    {editingPelatihanId ? "Edit Jenis Pelatihan" : "Tambah Jenis Pelatihan"}
                  </h3>
                  <p className="dash-modal-subtitle">
                    {editingPelatihanId
                      ? "Perbarui nama atau pengaturan Instrumen Inti."
                      : "Buat kategori pelatihan baru di Bank Instrumen."}
                  </p>
                </div>
                <button
                  type="button"
                  className="dash-modal-close-btn"
                  onClick={() => {
                    setIsPelatihanModalOpen(false);
                    setEditingPelatihanId(null);
                  }}
                >
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={handleSavePelatihan}>
                <div className="pm-form">
                  <div className="pm-field">
                    <label className="pm-label">Nama Pelatihan <span className="pm-req">*</span></label>
                    <input
                      type="text"
                      required
                      className="pm-input"
                      placeholder="Contoh: Pelatihan Kepemimpinan Pengawas (PKP)"
                      value={pelNama}
                      onChange={(e) => setPelNama(e.target.value)}
                    />
                  </div>
                  <div className="pm-toggle-row">
                    <div>
                      <div className="pm-toggle-title">Gunakan Instrumen Inti</div>
                      <div className="pm-toggle-desc">Pakai butir umum tanpa membuat struktur khusus.</div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={pelUseInti}
                      className={`pm-switch ${pelUseInti ? "on" : ""}`}
                      onClick={() => setPelUseInti((v) => !v)}
                    >
                      <span className="pm-switch-thumb" />
                    </button>
                  </div>
                </div>
                <div className="dash-modal-footer">
                  <button type="button" className="dash-btn-outline" onClick={() => setIsPelatihanModalOpen(false)}>
                    Batal
                  </button>
                  <button type="submit" className="dash-btn-primary" disabled={isSubmitting}>
                    {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                    <span>Simpan</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal: Tambah Fokus */}
      <AnimatePresence>
        {isFokusModalOpen && (
          <motion.div
            className="dash-modal-backdrop"
            onClick={() => !isSubmitting && setIsFokusModalOpen(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="dash-modal-container"
              style={{ maxWidth: "460px", width: "100%" }}
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
            >
              <div className="dash-modal-header">
                <div>
                  <h3 className="dash-modal-title">
                    {editingFokusId ? "Edit Fokus Evaluasi" : "Tambah Fokus Evaluasi"}
                  </h3>
                  <p className="dash-modal-subtitle">Untuk pelatihan: {activePelatihan?.nama}</p>
                </div>
                <button
                  type="button"
                  className="dash-modal-close-btn"
                  onClick={() => {
                    setIsFokusModalOpen(false);
                    setEditingFokusId(null);
                  }}
                >
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={handleSaveFokus}>
                <div className="pm-form">
                  <div className="pm-field">
                    <label className="pm-label">Judul Fokus Evaluasi <span className="pm-req">*</span></label>
                    <input
                      type="text"
                      required
                      className="pm-input"
                      placeholder="Contoh: Sikap dan Perilaku Kerja"
                      value={fokusTitle}
                      onChange={(e) => setFokusTitle(e.target.value)}
                    />
                  </div>
                  <div className="pm-toggle-row">
                    <div>
                      <div className="pm-toggle-title">Tipe Isian Terbuka</div>
                      <div className="pm-toggle-desc">Aktifkan jika fokus ini berisi pertanyaan uraian bebas.</div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={fokusIsOpenEnded}
                      className={`pm-switch ${fokusIsOpenEnded ? "on" : ""}`}
                      onClick={() => setFokusIsOpenEnded((v) => !v)}
                    >
                      <span className="pm-switch-thumb" />
                    </button>
                  </div>
                </div>
                <div className="dash-modal-footer">
                  <button type="button" className="dash-btn-outline" onClick={() => setIsFokusModalOpen(false)}>
                    Batal
                  </button>
                  <button type="submit" className="dash-btn-primary" disabled={isSubmitting}>
                    {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                    <span>Simpan Fokus</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal: Tambah Subdimensi */}
      <AnimatePresence>
        {subModalFokus && (
          <motion.div
            className="dash-modal-backdrop"
            onClick={() => !isSubmitting && setSubModalFokus(null)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="dash-modal-container"
              style={{ maxWidth: "460px", width: "100%" }}
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
            >
              <div className="dash-modal-header">
                <div>
                  <h3 className="dash-modal-title">
                    {editingSubId ? "Edit Subdimensi" : "Tambah Subdimensi"}
                  </h3>
                  <p className="dash-modal-subtitle">Fokus: {subModalFokus.title}</p>
                </div>
                <button
                  type="button"
                  className="dash-modal-close-btn"
                  onClick={() => {
                    setSubModalFokus(null);
                    setEditingSubId(null);
                  }}
                >
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={handleSaveSubdimensi}>
                <div className="pm-form">
                  <div className="pm-field">
                    <label className="pm-label">Nama Subdimensi <span className="pm-req">*</span></label>
                    <input
                      type="text"
                      required
                      className="pm-input"
                      placeholder="Contoh: Integritas & Akuntabilitas"
                      value={subTitle}
                      onChange={(e) => setSubTitle(e.target.value)}
                    />
                  </div>
                </div>
                <div className="dash-modal-footer">
                  <button type="button" className="dash-btn-outline" onClick={() => setSubModalFokus(null)}>
                    Batal
                  </button>
                  <button type="submit" className="dash-btn-primary" disabled={isSubmitting}>
                    {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                    <span>Simpan</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal: Tambah Indikator */}
      <AnimatePresence>
        {indModalSub && (
          <motion.div
            className="dash-modal-backdrop"
            onClick={() => !isSubmitting && setIndModalSub(null)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="dash-modal-container"
              style={{ maxWidth: "460px", width: "100%" }}
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
            >
              <div className="dash-modal-header">
                <div>
                  <h3 className="dash-modal-title">
                    {editingIndId ? "Edit Indikator" : "Tambah Indikator"}
                  </h3>
                  <p className="dash-modal-subtitle">Subdimensi: {indModalSub.title}</p>
                </div>
                <button
                  type="button"
                  className="dash-modal-close-btn"
                  onClick={() => {
                    setIndModalSub(null);
                    setEditingIndId(null);
                  }}
                >
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={handleSaveIndikator}>
                <div className="pm-form">
                  <div className="pm-field">
                    <label className="pm-label">Nama Indikator <span className="pm-req">*</span></label>
                    <input
                      type="text"
                      required
                      className="pm-input"
                      placeholder="Contoh: Kedisiplinan dalam pelaksanaan tugas"
                      value={indTitle}
                      onChange={(e) => setIndTitle(e.target.value)}
                    />
                  </div>
                </div>
                <div className="dash-modal-footer">
                  <button type="button" className="dash-btn-outline" onClick={() => setIndModalSub(null)}>
                    Batal
                  </button>
                  <button type="submit" className="dash-btn-primary" disabled={isSubmitting}>
                    {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                    <span>Simpan</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal: Tambah / Edit Butir */}
      <AnimatePresence>
        {butirModal && (
          <motion.div
            className="dash-modal-backdrop"
            onClick={() => !isSubmitting && setButirModal(null)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="dash-modal-container"
              style={{ maxWidth: "540px", width: "100%" }}
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
            >
              <div className="dash-modal-header">
                <div>
                  <h3 className="dash-modal-title">
                    {butirModal.mode === "edit" ? "Edit Butir Pertanyaan" : "Tambah Butir Pertanyaan"}
                  </h3>
                  <p className="dash-modal-subtitle">
                    {butirModal.isOpenEnded ? "Tipe Isian Terbuka" : "Tipe Skala Likert 360"}
                  </p>
                </div>
                <button type="button" className="dash-modal-close-btn" onClick={() => setButirModal(null)}>
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={handleSaveButir}>
                <div className="pm-form">
                  <div className="pm-field">
                    <label className="pm-label">Teks Pertanyaan <span className="pm-req">*</span></label>
                    <textarea
                      required
                      rows={3}
                      className="pm-input"
                      style={{ height: "auto", padding: "10px 12px" }}
                      placeholder="Tuliskan redaksi pernyataan/pertanyaan evaluasi..."
                      value={butirText}
                      onChange={(e) => setButirText(e.target.value)}
                    />
                  </div>
                  {!butirModal.isOpenEnded && (
                    <>
                      <div className="pm-field">
                        <label className="pm-label">Catatan / Panduan Penilai (Opsional)</label>
                        <input
                          type="text"
                          className="pm-input"
                          placeholder="Misal: Mengacu pada Agenda II Nilai BerAKHLAK"
                          value={butirHint}
                          onChange={(e) => setButirHint(e.target.value)}
                        />
                      </div>
                      <div className="pm-field">
                        <span className="pm-label">Kategori Penilai</span>
                        <div className="pm-check-group">
                          {KATEGORI_OPTIONS.map((opt) => {
                            const checked = butirCats.includes(opt.code);
                            return (
                              <button
                                key={opt.code}
                                type="button"
                                className={`pm-check-pill ${checked ? "checked" : ""}`}
                                onClick={() =>
                                  setButirCats((prev) =>
                                    prev.includes(opt.code)
                                      ? prev.filter((x) => x !== opt.code)
                                      : [...prev, opt.code]
                                  )
                                }
                              >
                                <CheckCircle2 size={13} />
                                <span>{opt.code} · {opt.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}
                </div>
                <div className="dash-modal-footer">
                  <button type="button" className="dash-btn-outline" onClick={() => setButirModal(null)}>
                    Batal
                  </button>
                  <button type="submit" className="dash-btn-primary" disabled={isSubmitting}>
                    {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                    <span>{butirModal.mode === "edit" ? "Simpan Perubahan" : "Simpan Butir"}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal: Konfirmasi Hapus */}
      <AnimatePresence>
        {deleteTarget && (
          <motion.div
            className="dash-modal-backdrop"
            onClick={() => !isSubmitting && setDeleteTarget(null)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="dash-modal-container"
              style={{ maxWidth: "420px", width: "100%" }}
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
            >
              <div className="dash-modal-header">
                <div>
                  <h3 className="dash-modal-title">
                    Hapus{" "}
                    {deleteTarget.kind === "pelatihan"
                      ? "Jenis Pelatihan"
                      : deleteTarget.kind === "fokus"
                      ? "Fokus Evaluasi"
                      : deleteTarget.kind === "subdimensi"
                      ? "Subdimensi"
                      : deleteTarget.kind === "indikator"
                      ? "Indikator"
                      : "Butir"}{" "}
                    &ldquo;{deleteTarget.label}&rdquo;?
                  </h3>
                  <p className="dash-modal-subtitle">
                    Tindakan ini akan menghapus data beserta seluruh turunannya dari database secara permanen.
                  </p>
                </div>
                <button type="button" className="dash-modal-close-btn" onClick={() => setDeleteTarget(null)}>
                  <X size={18} />
                </button>
              </div>
              <div className="dash-modal-footer">
                <button type="button" className="dash-btn-outline" onClick={() => setDeleteTarget(null)}>
                  Batal
                </button>
                <button
                  type="button"
                  className="dash-btn-primary"
                  style={{ background: "#dc2626", borderColor: "#dc2626" }}
                  disabled={isSubmitting}
                  onClick={handleConfirmDelete}
                >
                  {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                  <span>Hapus Permanen</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
