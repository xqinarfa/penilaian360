"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Building2,
  ShieldCheck,
  UserCog,
  Save,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  X,
  Loader2,
  Lock,
  ExternalLink,
} from "lucide-react";
import { Sidebar, Topbar } from "@/components/dashboard";
import type { AuthUser } from "@/types";
import {
  fetchSystemSettings,
  updateSystemSettings,
  fetchCurrentUser,
  updateCurrentUser,
  changePassword,
  type SystemSettingData,
} from "@/lib/api";
import "../sistem.css";

const DEFAULT_SETTINGS: SystemSettingData = {
  appName: "Penilaian 360 PPSDMAP",
  appSubtitle: "Sistem Evaluasi Pasca Pelatihan Aparatur Perhubungan",
  instansiNama: "Pusat Pengembangan SDM Aparatur Perhubungan (PPSDMAP)",
  kementerianNama: "Kementerian Perhubungan Republik Indonesia",
  supportEmail: "ppsdmap@dephub.go.id",
  supportPhone: "+62 21 3811308",
  defaultLikertScale: 5,
  minRekanAnonymity: 2,
  showIndividualScore: false,
  requireKmsBeforeEval: true,
  autoEscalationDays: 18,
  timezone: "Asia/Jakarta",
};

export default function PengaturanPage() {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"umum" | "evaluasi" | "akun">("umum");

  const [settings, setSettings] = useState<SystemSettingData>(DEFAULT_SETTINGS);
  const [likertInput, setLikertInput] = useState("5");
  const [minRekanInput, setMinRekanInput] = useState("2");
  const [escalationInput, setEscalationInput] = useState("18");
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [profileName, setProfileName] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    if (notification) {
      const t = setTimeout(() => setNotification(null), 5000);
      return () => clearTimeout(t);
    }
  }, [notification]);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [sysData, userData] = await Promise.all([
        fetchSystemSettings(),
        fetchCurrentUser().catch(() => null),
      ]);
      setSettings(sysData);
      setLikertInput(String(sysData.defaultLikertScale ?? 5));
      setMinRekanInput(String(sysData.minRekanAnonymity ?? 2));
      setEscalationInput(String(sysData.autoEscalationDays ?? 18));

      if (userData) {
        setCurrentUser(userData);
        setProfileName(userData.full_name || "");
        setProfilePhone(userData.phone || "");
      }
    } catch (err) {
      setNotification({
        type: "error",
        message: err instanceof Error ? err.message : "Gagal memuat pengaturan sistem.",
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedLikert = parseInt(likertInput, 10);
    const parsedMinRekan = parseInt(minRekanInput, 10);
    const parsedEscalation = parseInt(escalationInput, 10);

    if (isNaN(parsedLikert) || parsedLikert < 4 || parsedLikert > 10) {
      setNotification({ type: "error", message: "Skala Likert harus antara 4 sampai 10." });
      return;
    }
    if (isNaN(parsedMinRekan) || parsedMinRekan < 1 || parsedMinRekan > 10) {
      setNotification({ type: "error", message: "Minimal rekan anonimitas harus antara 1 sampai 10." });
      return;
    }
    if (isNaN(parsedEscalation) || parsedEscalation < 1 || parsedEscalation > 90) {
      setNotification({ type: "error", message: "Hari eskalasi harus antara 1 sampai 90." });
      return;
    }

    setIsSavingSettings(true);
    try {
      const saved = await updateSystemSettings({
        ...settings,
        defaultLikertScale: parsedLikert,
        minRekanAnonymity: parsedMinRekan,
        autoEscalationDays: parsedEscalation,
      });
      setSettings(saved);
      setLikertInput(String(saved.defaultLikertScale));
      setMinRekanInput(String(saved.minRekanAnonymity));
      setEscalationInput(String(saved.autoEscalationDays));
      setNotification({
        type: "success",
        message: "Pengaturan sistem berhasil disimpan ke database.",
      });
    } catch (err) {
      setNotification({
        type: "error",
        message: err instanceof Error ? err.message : "Gagal menyimpan pengaturan sistem.",
      });
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileName.trim()) {
      setNotification({ type: "error", message: "Nama lengkap wajib diisi." });
      return;
    }
    setIsSavingProfile(true);
    try {
      const updated = await updateCurrentUser({
        full_name: profileName.trim(),
        phone: profilePhone.trim(),
      });
      setCurrentUser(updated);
      try {
        localStorage.setItem("user", JSON.stringify(updated));
      } catch {
        // ignore storage errors
      }
      setNotification({
        type: "success",
        message: "Profil akun berhasil diperbarui.",
      });
    } catch (err) {
      setNotification({
        type: "error",
        message: err instanceof Error ? err.message : "Gagal memperbarui profil.",
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oldPassword || !newPassword) {
      setNotification({ type: "error", message: "Kata sandi lama dan baru wajib diisi." });
      return;
    }
    if (newPassword.length < 6) {
      setNotification({ type: "error", message: "Kata sandi baru minimal 6 karakter." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setNotification({ type: "error", message: "Konfirmasi kata sandi baru tidak cocok." });
      return;
    }

    setIsChangingPassword(true);
    try {
      await changePassword({
        old_password: oldPassword,
        new_password: newPassword,
      });
      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setNotification({
        type: "success",
        message: "Kata sandi berhasil diperbarui.",
      });
    } catch (err) {
      setNotification({
        type: "error",
        message: err instanceof Error ? err.message : "Gagal mengubah kata sandi.",
      });
    } finally {
      setIsChangingPassword(false);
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
          breadcrumbMain="SISTEM"
          breadcrumbSub="PENGATURAN"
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

          {/* Header */}
          <div className="dash-page-header">
            <div>
              <h1 className="dash-page-title">Pengaturan Sistem</h1>
              <p className="dash-page-subtitle">
                Kelola identitas instansi, kebijakan kerahasiaan evaluasi 360, serta keamanan akun Anda.
              </p>
            </div>
            <div className="dash-pegawai-actions">
              <button
                type="button"
                className="dash-btn-action-outline"
                onClick={loadData}
                disabled={isLoading}
              >
                <RefreshCw size={14} className={isLoading ? "animate-spin" : ""} />
                <span>Segarkan</span>
              </button>
            </div>
          </div>

          <div className="sys-settings-grid">
            {/* Left Settings Navigation */}
            <nav className="sys-settings-nav" aria-label="Kategori Pengaturan">
              <button
                type="button"
                className={`sys-settings-tab ${activeTab === "umum" ? "active" : ""}`}
                onClick={() => setActiveTab("umum")}
              >
                <Building2 size={16} />
                <span>Umum &amp; Instansi</span>
              </button>
              <button
                type="button"
                className={`sys-settings-tab ${activeTab === "evaluasi" ? "active" : ""}`}
                onClick={() => setActiveTab("evaluasi")}
              >
                <ShieldCheck size={16} />
                <span>Evaluasi &amp; Kerahasiaan</span>
              </button>
              <button
                type="button"
                className={`sys-settings-tab ${activeTab === "akun" ? "active" : ""}`}
                onClick={() => setActiveTab("akun")}
              >
                <UserCog size={16} />
                <span>Akun &amp; Keamanan</span>
              </button>
            </nav>

            {/* Right Settings Content */}
            <div>
              {activeTab === "umum" && (
                <form className="sys-panel" onSubmit={handleSaveSettings}>
                  <div className="sys-panel-head">
                    <div>
                      <h2 className="sys-panel-title">Identitas Aplikasi &amp; Instansi</h2>
                      <p className="sys-panel-sub">
                        Informasi ini digunakan pada kop laporan evaluasi 360, email undangan, dan tampilan sistem.
                      </p>
                    </div>
                  </div>
                  <div className="sys-panel-body">
                    <div className="pm-form" style={{ padding: 0 }}>
                      <div className="sys-form-grid-2">
                        <div className="pm-field">
                          <label className="pm-label" htmlFor="set-app-name">
                            Nama Aplikasi
                          </label>
                          <input
                            id="set-app-name"
                            type="text"
                            className="pm-input"
                            value={settings.appName}
                            onChange={(e) =>
                              setSettings((p) => ({ ...p, appName: e.target.value }))
                            }
                          />
                        </div>
                        <div className="pm-field">
                          <label className="pm-label" htmlFor="set-timezone">
                            Zona Waktu Sistem
                          </label>
                          <select
                            id="set-timezone"
                            className="pm-select"
                            value={settings.timezone}
                            onChange={(e) =>
                              setSettings((p) => ({ ...p, timezone: e.target.value }))
                            }
                          >
                            <option value="Asia/Jakarta">Asia/Jakarta (WIB · UTC+7)</option>
                            <option value="Asia/Makassar">Asia/Makassar (WITA · UTC+8)</option>
                            <option value="Asia/Jayapura">Asia/Jayapura (WIT · UTC+9)</option>
                          </select>
                        </div>
                      </div>

                      <div className="pm-field">
                        <label className="pm-label" htmlFor="set-subtitle">
                          Subjudul / Deskripsi Aplikasi
                        </label>
                        <input
                          id="set-subtitle"
                          type="text"
                          className="pm-input"
                          value={settings.appSubtitle}
                          onChange={(e) =>
                            setSettings((p) => ({ ...p, appSubtitle: e.target.value }))
                          }
                        />
                      </div>

                      <div className="sys-form-grid-2">
                        <div className="pm-field">
                          <label className="pm-label" htmlFor="set-instansi">
                            Nama Unit Penyelenggara
                          </label>
                          <input
                            id="set-instansi"
                            type="text"
                            className="pm-input"
                            value={settings.instansiNama}
                            onChange={(e) =>
                              setSettings((p) => ({ ...p, instansiNama: e.target.value }))
                            }
                          />
                        </div>
                        <div className="pm-field">
                          <label className="pm-label" htmlFor="set-kementerian">
                            Kementerian / Lembaga
                          </label>
                          <input
                            id="set-kementerian"
                            type="text"
                            className="pm-input"
                            value={settings.kementerianNama}
                            onChange={(e) =>
                              setSettings((p) => ({ ...p, kementerianNama: e.target.value }))
                            }
                          />
                        </div>
                      </div>

                      <div className="sys-form-grid-2">
                        <div className="pm-field">
                          <label className="pm-label" htmlFor="set-email">
                            Email Layanan Bantuan
                          </label>
                          <input
                            id="set-email"
                            type="email"
                            className="pm-input"
                            value={settings.supportEmail}
                            onChange={(e) =>
                              setSettings((p) => ({ ...p, supportEmail: e.target.value }))
                            }
                          />
                        </div>
                        <div className="pm-field">
                          <label className="pm-label" htmlFor="set-phone">
                            Telepon / WhatsApp Bantuan
                          </label>
                          <input
                            id="set-phone"
                            type="text"
                            className="pm-input"
                            value={settings.supportPhone}
                            onChange={(e) =>
                              setSettings((p) => ({ ...p, supportPhone: e.target.value }))
                            }
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="sys-panel-footer">
                    <span style={{ fontSize: "12px", color: "#64748b" }}>
                      {settings.updatedAt
                        ? `Terakhir disimpan: ${new Date(settings.updatedAt).toLocaleString("id-ID")}`
                        : "Tersimpan di tabel system_settings"}
                    </span>
                    <button
                      type="submit"
                      className="dash-btn-primary"
                      disabled={isSavingSettings || isLoading}
                    >
                      {isSavingSettings ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Save size={14} />
                      )}
                      <span>{isSavingSettings ? "Menyimpan..." : "Simpan Perubahan"}</span>
                    </button>
                  </div>
                </form>
              )}

              {activeTab === "evaluasi" && (
                <form className="sys-panel" onSubmit={handleSaveSettings}>
                  <div className="sys-panel-head">
                    <div>
                      <h2 className="sys-panel-title">Kebijakan Evaluasi 360 &amp; Kerahasiaan</h2>
                      <p className="sys-panel-sub">
                        Atur skala penilaian default, anonimitas rekan sejawat, dan prasyarat KMS.
                      </p>
                    </div>
                    <Link href="/periode-evaluasi" className="sys-btn-sm">
                      <ExternalLink size={13} />
                      <span>Aturan Penjadwalan</span>
                    </Link>
                  </div>
                  <div className="sys-panel-body">
                    <div className="pm-form" style={{ padding: 0 }}>
                      <div className="sys-form-grid-2">
                        <div className="pm-field">
                          <label className="pm-label" htmlFor="set-likert">
                            Skala Likert Default (4–10)
                          </label>
                          <input
                            id="set-likert"
                            type="number"
                            min={4}
                            max={10}
                            className="pm-input"
                            value={likertInput}
                            onChange={(e) => setLikertInput(e.target.value)}
                          />
                        </div>
                        <div className="pm-field">
                          <label className="pm-label" htmlFor="set-rekan">
                            Ambang Anonimitas (Min. Rekan)
                          </label>
                          <input
                            id="set-rekan"
                            type="number"
                            min={1}
                            max={10}
                            className="pm-input"
                            value={minRekanInput}
                            onChange={(e) => setMinRekanInput(e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="pm-field">
                        <label className="pm-label" htmlFor="set-escalation">
                          Eskalasi Otomatis ke Admin (Hari ke-)
                        </label>
                        <input
                          id="set-escalation"
                          type="number"
                          min={1}
                          max={90}
                          className="pm-input"
                          value={escalationInput}
                          onChange={(e) => setEscalationInput(e.target.value)}
                        />
                      </div>

                      <div className="pm-toggle-row">
                        <div>
                          <div className="pm-toggle-title">Wajib Verifikasi Sharing KMS</div>
                          <div className="pm-toggle-desc">
                            Alumni hanya dijadwalkan masuk periode evaluasi setelah menyelesaikan publikasi materi di KMS.
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={settings.requireKmsBeforeEval}
                          className={`pm-switch ${settings.requireKmsBeforeEval ? "on" : ""}`}
                          onClick={() =>
                            setSettings((p) => ({
                              ...p,
                              requireKmsBeforeEval: !p.requireKmsBeforeEval,
                            }))
                          }
                        >
                          <span className="pm-switch-thumb" />
                        </button>
                      </div>

                      <div className="pm-toggle-row">
                        <div>
                          <div className="pm-toggle-title">Tampilkan Rincian Skor per Penilai ke Alumni</div>
                          <div className="pm-toggle-desc">
                            Jika nonaktif (disarankan), alumni hanya melihat skor agregat per kategori untuk menjaga kerahasiaan penilai.
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={settings.showIndividualScore}
                          className={`pm-switch ${settings.showIndividualScore ? "on" : ""}`}
                          onClick={() =>
                            setSettings((p) => ({
                              ...p,
                              showIndividualScore: !p.showIndividualScore,
                            }))
                          }
                        >
                          <span className="pm-switch-thumb" />
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="sys-panel-footer">
                    <span style={{ fontSize: "12px", color: "#64748b" }}>
                      Berlaku untuk seluruh periode evaluasi baru dan laporan 360.
                    </span>
                    <button
                      type="submit"
                      className="dash-btn-primary"
                      disabled={isSavingSettings || isLoading}
                    >
                      {isSavingSettings ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Save size={14} />
                      )}
                      <span>{isSavingSettings ? "Menyimpan..." : "Simpan Kebijakan"}</span>
                    </button>
                  </div>
                </form>
              )}

              {activeTab === "akun" && (
                <>
                  <form className="sys-panel" onSubmit={handleSaveProfile}>
                    <div className="sys-panel-head">
                      <div>
                        <h2 className="sys-panel-title">Profil Pengguna Aktif</h2>
                        <p className="sys-panel-sub">
                          Perbarui informasi kontak akun yang sedang login.
                        </p>
                      </div>
                      {currentUser && (
                        <span className="sys-status-badge connected">
                          Role: {currentUser.role?.toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="sys-panel-body">
                      <div className="pm-form" style={{ padding: 0 }}>
                        <div className="sys-form-grid-2">
                          <div className="pm-field">
                            <label className="pm-label">NIP</label>
                            <input
                              type="text"
                              className="pm-input"
                              value={currentUser?.nip || "-"}
                              disabled
                            />
                          </div>
                          <div className="pm-field">
                            <label className="pm-label">Email Dinas</label>
                            <input
                              type="text"
                              className="pm-input"
                              value={currentUser?.email || "-"}
                              disabled
                            />
                          </div>
                        </div>
                        <div className="sys-form-grid-2">
                          <div className="pm-field">
                            <label className="pm-label" htmlFor="prof-name">
                              Nama Lengkap
                            </label>
                            <input
                              id="prof-name"
                              type="text"
                              className="pm-input"
                              value={profileName}
                              onChange={(e) => setProfileName(e.target.value)}
                            />
                          </div>
                          <div className="pm-field">
                            <label className="pm-label" htmlFor="prof-phone">
                              No. Telepon / WhatsApp
                            </label>
                            <input
                              id="prof-phone"
                              type="text"
                              className="pm-input"
                              value={profilePhone}
                              onChange={(e) => setProfilePhone(e.target.value)}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="sys-panel-footer">
                      <span style={{ fontSize: "12px", color: "#64748b" }}>
                        Unit Kerja: {currentUser?.unit_kerja || "-"}
                      </span>
                      <button
                        type="submit"
                        className="dash-btn-primary"
                        disabled={isSavingProfile || !currentUser}
                      >
                        {isSavingProfile ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Save size={14} />
                        )}
                        <span>{isSavingProfile ? "Menyimpan..." : "Simpan Profil"}</span>
                      </button>
                    </div>
                  </form>

                  <form className="sys-panel" onSubmit={handleChangePassword}>
                    <div className="sys-panel-head">
                      <div>
                        <h2 className="sys-panel-title">Ubah Kata Sandi</h2>
                        <p className="sys-panel-sub">
                          Gunakan kombinasi huruf dan angka minimal 6 karakter untuk keamanan akun.
                        </p>
                      </div>
                    </div>
                    <div className="sys-panel-body">
                      <div className="pm-form" style={{ padding: 0 }}>
                        <div className="pm-field">
                          <label className="pm-label" htmlFor="pw-old">
                            Kata Sandi Saat Ini
                          </label>
                          <input
                            id="pw-old"
                            type="password"
                            className="pm-input"
                            value={oldPassword}
                            onChange={(e) => setOldPassword(e.target.value)}
                            placeholder="Masukkan kata sandi lama"
                          />
                        </div>
                        <div className="sys-form-grid-2">
                          <div className="pm-field">
                            <label className="pm-label" htmlFor="pw-new">
                              Kata Sandi Baru
                            </label>
                            <input
                              id="pw-new"
                              type="password"
                              className="pm-input"
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                              placeholder="Minimal 6 karakter"
                            />
                          </div>
                          <div className="pm-field">
                            <label className="pm-label" htmlFor="pw-confirm">
                              Konfirmasi Kata Sandi Baru
                            </label>
                            <input
                              id="pw-confirm"
                              type="password"
                              className="pm-input"
                              value={confirmPassword}
                              onChange={(e) => setConfirmPassword(e.target.value)}
                              placeholder="Ulangi kata sandi baru"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="sys-panel-footer">
                      <span style={{ fontSize: "12px", color: "#64748b" }}>
                        Membutuhkan sesi login aktif.
                      </span>
                      <button
                        type="submit"
                        className="dash-btn-primary"
                        disabled={isChangingPassword || !currentUser}
                      >
                        {isChangingPassword ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Lock size={14} />
                        )}
                        <span>{isChangingPassword ? "Memproses..." : "Perbarui Kata Sandi"}</span>
                      </button>
                    </div>
                  </form>
                </>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
