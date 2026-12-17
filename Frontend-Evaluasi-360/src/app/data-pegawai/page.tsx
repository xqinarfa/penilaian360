"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Download,
  Plus,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  X,
  Loader2,
  UserCheck,
  Database,
  Building2,
} from "lucide-react";
import { Sidebar, Topbar } from "@/components/dashboard";
import {
  PegawaiTable,
  RelasiKerjaPanel,
  SyncHistoryModal,
  TambahSyncPegawaiModal,
} from "@/components/data-pegawai";
import type { TambahPegawaiTab } from "@/components/data-pegawai/TambahSyncPegawaiModal";
import { useAuth } from "@/contexts/AuthContext";
import type { PegawaiItem } from "@/types";
import {
  fetchPegawaiList,
  fetchSIKSatuanKerja,
  fetchSIKUnitKerja,
  fetchSIKSubUnitKerja,
  updatePegawaiRelasi,
  updatePegawai,
  deletePegawaiBatch,
  syncSIKPegawaiIndividual,
  resetPegawaiPasswordToNIP,
  type RefSatuanKerjaItem,
  type RefUnitKerjaItem,
  type RefSubUnitKerjaItem,
} from "@/lib/api";

export default function DataPegawaiPage() {
  const { user } = useAuth();
  const isSuperAdmin = (user?.role || "").toLowerCase() === "super_admin";
  const [pegawaiList, setPegawaiList] = useState<PegawaiItem[]>([]);
  const [satuanKerjaList, setSatuanKerjaList] = useState<RefSatuanKerjaItem[]>([]);
  const [unitKerjaList, setUnitKerjaList] = useState<RefUnitKerjaItem[]>([]);
  const [subUnitKerjaList, setSubUnitKerjaList] = useState<RefSubUnitKerjaItem[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<PegawaiItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addModalTab, setAddModalTab] = useState<TambahPegawaiTab>("individu");
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<string>("memuat...");
  const [syncingPegawaiId, setSyncingPegawaiId] = useState<string | null>(null);
  const [resettingPegawaiId, setResettingPegawaiId] = useState<string | null>(null);
  const [updatingRolePegawaiId, setUpdatingRolePegawaiId] = useState<string | null>(null);
  const [isBulkUpdatingRole, setIsBulkUpdatingRole] = useState(false);

  // Form state for Edit Pegawai
  const [editPegawaiForm, setEditPegawaiForm] = useState({
    id: "",
    nip: "",
    nama: "",
    jabatan: "",
    unitKerja: "Ditjen Perhubungan Laut",
    email: "",
    phone: "",
    role: "pegawai",
    statusLabels: [] as string[],
    password: "",
  });
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);

  // Load data from live backend API
  const loadData = useCallback(async (isRefresh = false) => {
    try {
      if (!isRefresh) setIsLoading(true);
      setError(null);
      const [res, satkers, units, subUnits] = await Promise.all([
        fetchPegawaiList({ limit: 500 }),
        fetchSIKSatuanKerja().catch(() => []),
        fetchSIKUnitKerja().catch(() => []),
        fetchSIKSubUnitKerja().catch(() => []),
      ]);
      setPegawaiList(res.items);
      setSatuanKerjaList(satkers);
      setUnitKerjaList(units);
      setSubUnitKerjaList(subUnits);

      const now = new Date();
      setLastSyncTime(
        `${now.getHours().toString().padStart(2, "0")}:${now
          .getMinutes()
          .toString()
          .padStart(2, "0")} WIB`
      );

      // Keep current selected if still present, or select the first item
      setSelectedEmployee((prev) => {
        if (prev) {
          const found = res.items.find((p) => p.id === prev.id);
          if (found) return found;
        }
        return res.items.length > 0 ? res.items[0] : null;
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Gagal memuat data pegawai dari backend.";
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Auto clear notification after 4 seconds
  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  // Handle saving relations to backend
  const handleSaveRelasi = async (updated: PegawaiItem) => {
    setIsSaving(true);
    try {
      const saved = await updatePegawaiRelasi(updated.id, {
        atasan: updated.atasan,
        rekanKerja: updated.rekanKerja,
        bawahan: updated.bawahan,
      });

      setPegawaiList((prev) =>
        prev.map((item) => (item.id === saved.id ? saved : item))
      );
      setSelectedEmployee(saved);
      setNotification({
        type: "success",
        message: `Relasi kerja ${saved.nama} berhasil diperbarui di database!`,
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Gagal memperbarui relasi kerja.";
      setNotification({
        type: "error",
        message: msg,
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Handle syncing a single employee with SI-K
  const handleSyncSinglePegawai = async (emp: PegawaiItem) => {
    if (!emp.nip) {
      setNotification({
        type: "error",
        message: `NIP ${emp.nama} kosong sehingga tidak dapat disinkronkan dengan SI-K.`,
      });
      return;
    }

    setSyncingPegawaiId(emp.id);
    try {
      await syncSIKPegawaiIndividual({
        nip: emp.nip,
        triggered_by: user?.full_name || "Administrator Evaluasi 360",
      });
      await loadData(true);
      setNotification({
        type: "success",
        message: `Data pegawai ${emp.nama} (${emp.nip}) berhasil disinkronkan dengan SI-K.`,
      });
    } catch (err: unknown) {
      setNotification({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : `Gagal menyinkronkan ${emp.nama} dengan SI-K.`,
      });
    } finally {
      setSyncingPegawaiId(null);
    }
  };

  // Handle resetting an employee's password to their NIP
  const handleResetPasswordToNIP = async (emp: PegawaiItem) => {
    if (!emp.nip) {
      setNotification({
        type: "error",
        message: `NIP ${emp.nama} kosong sehingga kata sandi tidak dapat direset.`,
      });
      return;
    }

    const ok = confirm(
      `Reset kata sandi ${emp.nama} ke NIP (${emp.nip})?\nPegawai dapat login menggunakan NIP sebagai username dan password.`
    );
    if (!ok) return;

    setResettingPegawaiId(emp.id);
    try {
      await resetPegawaiPasswordToNIP(emp.id, emp.nip);
      setNotification({
        type: "success",
        message: `Kata sandi ${emp.nama} berhasil direset ke NIP (${emp.nip}). Login menggunakan NIP sebagai username dan password.`,
      });
    } catch (err: unknown) {
      setNotification({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : `Gagal mereset kata sandi ${emp.nama}.`,
      });
    } finally {
      setResettingPegawaiId(null);
    }
  };

  // Handle single employee role change (Super Admin only)
  const handleChangeRole = async (
    emp: PegawaiItem,
    newRole: "pegawai" | "admin" | "super_admin"
  ) => {
    if (!isSuperAdmin || emp.role === newRole) return;
    const roleLabel =
      newRole === "super_admin"
        ? "Super Admin"
        : newRole === "admin"
        ? "Admin"
        : "Pegawai";

    setUpdatingRolePegawaiId(emp.id);
    try {
      const updated = await updatePegawai(emp.id, { role: newRole });
      setPegawaiList((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      if (selectedEmployee?.id === updated.id) {
        setSelectedEmployee(updated);
      }
      setNotification({
        type: "success",
        message: `Role ${updated.nama} berhasil diubah menjadi ${roleLabel}.`,
      });
    } catch (err: unknown) {
      setNotification({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : `Gagal mengubah role ${emp.nama} menjadi ${roleLabel}.`,
      });
    } finally {
      setUpdatingRolePegawaiId(null);
    }
  };

  // Handle bulk role change (Super Admin only)
  const handleBulkChangeRole = async (
    ids: string[],
    newRole: "pegawai" | "admin" | "super_admin"
  ) => {
    if (!isSuperAdmin || ids.length === 0) return;
    const roleLabel =
      newRole === "super_admin"
        ? "Super Admin"
        : newRole === "admin"
        ? "Admin"
        : "Pegawai";

    setIsBulkUpdatingRole(true);
    try {
      const results = await Promise.all(
        ids.map((id) => updatePegawai(id, { role: newRole }))
      );
      const updatedMap = new Map(results.map((r) => [r.id, r]));
      setPegawaiList((prev) =>
        prev.map((item) => updatedMap.get(item.id) || item)
      );
      if (selectedEmployee && updatedMap.has(selectedEmployee.id)) {
        setSelectedEmployee(updatedMap.get(selectedEmployee.id) || selectedEmployee);
      }
      setNotification({
        type: "success",
        message: `${results.length} pegawai berhasil ditetapkan sebagai ${roleLabel}.`,
      });
    } catch (err: unknown) {
      setNotification({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : `Gagal mengubah role pegawai terpilih menjadi ${roleLabel}.`,
      });
    } finally {
      setIsBulkUpdatingRole(false);
    }
  };

  // Handle deleting employees from backend
  const handleDeleteEmployees = async (ids: string[]) => {
    try {
      await deletePegawaiBatch(ids);
      setPegawaiList((prev) => prev.filter((item) => !ids.includes(item.id)));
      if (selectedEmployee && ids.includes(selectedEmployee.id)) {
        setSelectedEmployee(null);
      }
      setNotification({
        type: "success",
        message: `${ids.length} pegawai berhasil dihapus dari database.`,
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Gagal menghapus pegawai.";
      setNotification({
        type: "error",
        message: msg,
      });
    }
  };

  // Handle opening Edit Pegawai modal

  const handleOpenEditModal = (emp: PegawaiItem) => {
    setEditPegawaiForm({
      id: emp.id,
      nip: emp.nip || "",
      nama: emp.nama || "",
      jabatan: emp.jabatan || "",
      unitKerja: emp.unitKerja || "Ditjen Perhubungan Laut",
      email: emp.email || "",
      phone: emp.phone || "",
      role: emp.role || "pegawai",
      statusLabels:
        emp.statusLabels
          ? [...emp.statusLabels]
          : (emp.statusPegawai || "")
              .split(",")
              .map((s) => s.trim())
              .filter((s) => s === "Alumni" || s === "Evaluator"),
      password: "",
    });
    setIsEditModalOpen(true);
  };

  const handleUpdateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editPegawaiForm.id || !editPegawaiForm.nama || !editPegawaiForm.nip) {
      setNotification({
        type: "error",
        message: "NIP dan Nama tidak boleh kosong.",
      });
      return;
    }

    setIsSubmittingEdit(true);
    try {
      const payload: {
        nama?: string;
        nip?: string;
        jabatan?: string;
        unitKerja?: string;
        email?: string;
        phone?: string;
        role?: string;
        statusLabels?: string[];
        password?: string;
      } = {
        nama: editPegawaiForm.nama,
        nip: editPegawaiForm.nip,
        jabatan: editPegawaiForm.jabatan,
        unitKerja: editPegawaiForm.unitKerja,
        email: editPegawaiForm.email,
        phone: editPegawaiForm.phone,
        statusLabels: editPegawaiForm.statusLabels,
      };
      if (isSuperAdmin) {
        payload.role = editPegawaiForm.role;
      }
      if (editPegawaiForm.password) {
        payload.password = editPegawaiForm.password;
      }

      const updated = await updatePegawai(editPegawaiForm.id, payload);
      setPegawaiList((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      if (selectedEmployee?.id === updated.id) {
        setSelectedEmployee(updated);
      }
      setIsEditModalOpen(false);
      setNotification({
        type: "success",
        message: `Data pegawai ${updated.nama} berhasil diperbarui!`,
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Gagal memperbarui pegawai.";
      setNotification({
        type: "error",
        message: msg,
      });
    } finally {
      setIsSubmittingEdit(false);
    }
  };

  return (
    <div className="dash-layout">
      {/* Sidebar Navigasi Kiri */}
      <Sidebar
        isOpen={isMobileSidebarOpen}
        onClose={() => setIsMobileSidebarOpen(false)}
      />

      {/* Main Column */}
      <div className="dash-main-column">
        {/* Topbar Header */}
        <Topbar
          breadcrumbMain="DATA"
          breadcrumbSub="DATA PEGAWAI"
          onToggleSidebar={() => setIsMobileSidebarOpen((prev) => !prev)}
        />

        {/* Page Content Body */}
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

          {/* Header Bar */}
          <div className="dash-page-header">
            <div>
              <h1 className="dash-page-title">Data Pegawai</h1>
              <div className="dash-pegawai-header-meta">
                <span>Terhubung ke Backend Database</span>
                <span className="dash-meta-dot">·</span>
                <strong>{pegawaiList.length} pegawai terdaftar</strong>
                <span className="dash-meta-dot">·</span>
                <button
                  type="button"
                  onClick={() => setIsSyncModalOpen(true)}
                  className="dash-sync-badge-green cursor-pointer hover:opacity-85 transition"
                  title="Klik untuk membuka riwayat perubahan & sinkronisasi SI-K"
                >
                  <CheckCircle2 size={12} aria-hidden="true" />
                  <span>sinkron {lastSyncTime}</span>
                </button>
              </div>
            </div>

            <div className="dash-header-action-btns">
              <Link
                href="/riwayat-sync-sik"
                className="dash-btn-outline"
                title="Buka halaman Riwayat Sync SI-K"
              >
                <Database size={14} className="text-primary-600" aria-hidden="true" />
                <span>Riwayat Sync SI-K</span>
              </Link>
              <motion.button
                type="button"
                className="dash-btn-outline"
                onClick={() => {
                  setAddModalTab("kantor");
                  setIsAddModalOpen(true);
                }}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                title="Sinkronkan pegawai berdasarkan kantor / unit kerja dari SI-K"
              >
                <Building2 size={14} aria-hidden="true" />
                <span>Sync Kantor SI-K</span>
              </motion.button>
              <motion.button
                type="button"
                className="dash-btn-outline"
                onClick={() => loadData(true)}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                title="Muat ulang data dari backend"
              >
                <RefreshCw size={14} className={isLoading ? "animate-spin" : ""} aria-hidden="true" />
                <span>Segarkan</span>
              </motion.button>
              <motion.button
                type="button"
                className="dash-btn-outline"
                onClick={() => {
                  const blob = new Blob([JSON.stringify(pegawaiList, null, 2)], {
                    type: "application/json",
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `data-pegawai-360-${Date.now()}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <Download size={14} aria-hidden="true" />
                <span>Unduh JSON</span>
              </motion.button>
              <motion.button
                type="button"
                className="dash-btn-primary"
                onClick={() => {
                  setAddModalTab("individu");
                  setIsAddModalOpen(true);
                }}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <Plus size={16} aria-hidden="true" />
                <span>Tambah Pegawai</span>
              </motion.button>
            </div>
          </div>

          {/* Error Alert with Retry */}
          {error && (
            <div className="pgw-error-banner">
              <div className="pgw-error-left">
                <AlertCircle size={20} />
                <div>
                  <h4 className="pgw-error-title">Koneksi Backend Terkendala</h4>
                  <p className="pgw-error-desc">{error}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => loadData()}
                className="pgw-error-retry"
              >
                Coba Lagi
              </button>
            </div>
          )}

          {/* Split Layout: Kolom Kiri (Tabel) + Kolom Kanan (Panel Relasi Kerja) */}
          <div className="dash-split-layout">
            <div className="dash-split-table-side">
              <PegawaiTable
                data={pegawaiList}
                satuanKerjaList={satuanKerjaList}
                unitKerjaList={unitKerjaList}
                subUnitKerjaList={subUnitKerjaList}
                isLoading={isLoading}
                isSuperAdmin={isSuperAdmin}
                selectedEmployee={selectedEmployee}
                syncingPegawaiId={syncingPegawaiId}
                resettingPegawaiId={resettingPegawaiId}
                updatingRolePegawaiId={updatingRolePegawaiId}
                isBulkUpdatingRole={isBulkUpdatingRole}
                onSelectEmployee={(emp) => setSelectedEmployee(emp)}
                onDeleteEmployees={handleDeleteEmployees}
                onSyncPegawai={handleSyncSinglePegawai}
                onResetPassword={handleResetPasswordToNIP}
                onChangeRole={handleChangeRole}
                onBulkChangeRole={handleBulkChangeRole}
              />
            </div>

            <AnimatePresence>
              {selectedEmployee && (
                <div className="dash-split-panel-side">
                  <RelasiKerjaPanel
                    pegawai={selectedEmployee}
                    allPegawai={pegawaiList}
                    currentUserRole={user?.role}
                    isSaving={isSaving}
                    isSyncingPegawai={syncingPegawaiId === selectedEmployee.id}
                    isResettingPassword={resettingPegawaiId === selectedEmployee.id}
                    onClose={() => setSelectedEmployee(null)}
                    onSave={handleSaveRelasi}
                    onEditPegawai={handleOpenEditModal}
                    onSyncPegawai={handleSyncSinglePegawai}
                    onResetPassword={handleResetPasswordToNIP}
                    onUpdateAccess={async (empId, payload) => {
                      try {
                        const updated = await updatePegawai(empId, payload);
                        setPegawaiList((prev) =>
                          prev.map((item) => (item.id === updated.id ? updated : item))
                        );
                        setSelectedEmployee(updated);
                        setNotification({
                          type: "success",
                          message: `Hak akses & status ${updated.nama} berhasil diperbarui!`,
                        });
                      } catch (err: unknown) {
                        setNotification({
                          type: "error",
                          message:
                            err instanceof Error
                              ? err.message
                              : "Gagal memperbarui hak akses / status pegawai.",
                        });
                      }
                    }}
                  />
                </div>
              )}
            </AnimatePresence>
          </div>

          {/* Modal Tambah & Sync Pegawai (1 per 1 SI-K, Sync Kantor, Input Manual) */}
          <TambahSyncPegawaiModal
            isOpen={isAddModalOpen}
            initialTab={addModalTab}
            isSuperAdmin={isSuperAdmin}
            triggeredByName={user?.full_name || "Administrator Evaluasi 360"}
            onClose={() => setIsAddModalOpen(false)}
            onSuccess={(msg, created) => {
              setNotification({ type: "success", message: msg });
              if (created) {
                setPegawaiList((prev) => [created, ...prev]);
                setSelectedEmployee(created);
              } else {
                loadData(true);
              }
            }}
          />

          {/* Modal Edit Pegawai / Akun */}
          <AnimatePresence>
            {isEditModalOpen && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                <motion.div
                  className="bg-white dark:bg-gray-900 rounded-xl max-w-md w-full p-6 shadow-2xl border border-gray-200 dark:border-gray-800"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                >
                  <div className="flex items-center justify-between pb-4 border-b border-gray-200 dark:border-gray-800">
                    <div className="flex items-center gap-2">
                      <UserCheck size={18} className="text-primary-600" />
                      <h3 className="text-base font-semibold text-gray-900 dark:text-white">
                        Edit Data & Akun Pegawai
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsEditModalOpen(false)}
                      className="text-gray-400 hover:text-gray-600"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  <form onSubmit={handleUpdateEmployee} className="mt-4 space-y-3">
                    <div>
                      <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                        NIP <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={editPegawaiForm.nip}
                        onChange={(e) =>
                          setEditPegawaiForm({ ...editPegawaiForm, nip: e.target.value })
                        }
                        className="w-full mt-1 px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                        Nama Lengkap <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={editPegawaiForm.nama}
                        onChange={(e) =>
                          setEditPegawaiForm({ ...editPegawaiForm, nama: e.target.value })
                        }
                        className="w-full mt-1 px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                        Jabatan
                      </label>
                      <input
                        type="text"
                        value={editPegawaiForm.jabatan}
                        onChange={(e) =>
                          setEditPegawaiForm({ ...editPegawaiForm, jabatan: e.target.value })
                        }
                        className="w-full mt-1 px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                        Unit Kerja
                      </label>
                      <select
                        value={editPegawaiForm.unitKerja}
                        onChange={(e) =>
                          setEditPegawaiForm({ ...editPegawaiForm, unitKerja: e.target.value })
                        }
                        className="w-full mt-1 px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                      >
                        <option value="Ditjen Perhubungan Laut">Ditjen Perhubungan Laut</option>
                        <option value="BPSDM Perhubungan">BPSDM Perhubungan</option>
                        <option value="Ditjen Perhubungan Darat">Ditjen Perhubungan Darat</option>
                        <option value="Ditjen Perhubungan Udara">Ditjen Perhubungan Udara</option>
                        <option value="Sekretariat Jenderal">Sekretariat Jenderal</option>
                        <option value="Inspektorat Jenderal">Inspektorat Jenderal</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                          Peran / Role
                        </label>
                        <select
                          value={editPegawaiForm.role}
                          onChange={(e) =>
                            setEditPegawaiForm({ ...editPegawaiForm, role: e.target.value })
                          }
                          disabled={!isSuperAdmin}
                          className="pm-select"
                        >
                          <option value="pegawai">Pegawai</option>
                          {isSuperAdmin && <option value="admin">Admin</option>}
                          {isSuperAdmin && <option value="super_admin">Super Admin</option>}
                        </select>
                      </div>

                      <div>
                        <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                          Status / Label (Opsional, Multi-pilih)
                        </label>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                          {["Alumni", "Evaluator"].map((lbl) => {
                            const checked = editPegawaiForm.statusLabels.includes(lbl);
                            return (
                              <button
                                key={lbl}
                                type="button"
                                onClick={() => {
                                  setEditPegawaiForm((prev) => ({
                                    ...prev,
                                    statusLabels: prev.statusLabels.includes(lbl)
                                      ? prev.statusLabels.filter((x) => x !== lbl)
                                      : [...prev.statusLabels, lbl],
                                  }));
                                }}
                                className={`pm-check-pill ${checked ? "checked" : ""}`}
                              >
                                <span>{lbl}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                        Kata Sandi Baru
                      </label>
                      <input
                        type="password"
                        placeholder="Kosongkan bila tetap"
                        value={editPegawaiForm.password}
                        onChange={(e) =>
                          setEditPegawaiForm({ ...editPegawaiForm, password: e.target.value })
                        }
                        className="pm-input"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                        Email Resmi
                      </label>
                      <input
                        type="email"
                        value={editPegawaiForm.email}
                        onChange={(e) =>
                          setEditPegawaiForm({ ...editPegawaiForm, email: e.target.value })
                        }
                        className="w-full mt-1 px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                        Nomor Handphone
                      </label>
                      <input
                        type="tel"
                        value={editPegawaiForm.phone}
                        onChange={(e) =>
                          setEditPegawaiForm({ ...editPegawaiForm, phone: e.target.value })
                        }
                        className="w-full mt-1 px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                      />
                    </div>

                    <div className="flex justify-end gap-2 pt-4">
                      <button
                        type="button"
                        onClick={() => setIsEditModalOpen(false)}
                        className="px-4 py-2 text-xs font-medium rounded-lg border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmittingEdit}
                        className="px-4 py-2 text-xs font-medium rounded-lg bg-primary-600 text-white hover:bg-primary-700 flex items-center gap-1.5"
                      >
                        {isSubmittingEdit ? (
                          <>
                            <Loader2 size={12} className="animate-spin" />
                            <span>Menyimpan...</span>
                          </>
                        ) : (
                          <span>Simpan Perubahan</span>
                        )}
                      </button>
                    </div>
                  </form>
                </motion.div>
              </div>
            )}
          </AnimatePresence>

          {/* Modal Riwayat Sinkronisasi SI-K */}
          <SyncHistoryModal
            isOpen={isSyncModalOpen}
            onClose={() => setIsSyncModalOpen(false)}
            onSyncSuccess={() => {
              loadData(true);
              setNotification({
                type: "success",
                message: "Sinkronisasi SI-K berhasil diproses dan data diperbarui!",
              });
            }}
          />

          {/* Footer Note */}
          <footer className="dash-footer-note">
            Data Pegawai Evaluasi 360 terintegrasi langsung dengan database PostgreSQL Backend (Port 8081).
          </footer>
        </main>
      </div>
    </div>
  );
}
