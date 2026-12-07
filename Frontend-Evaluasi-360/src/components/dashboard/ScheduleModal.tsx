"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Calendar, CheckCircle2, Clock, Settings2, Save, Loader2, AlertCircle } from "lucide-react";
import {
  fetchScheduleRules,
  updateScheduleRules,
  fetchPeriodeList,
  type ScheduleRulesData,
} from "@/lib/api";
import type { PeriodeEvaluasiItem } from "@/types";

export type ScheduleRules = ScheduleRulesData;

const DEFAULT_RULES: ScheduleRulesData = {
  autoScheduleEnabled: true,
  delayDaysAfterLms: 90,
  prepDays: 7,
  durationDays: 21,
  minRekanThreshold: 2,
  reminders: ["H-7", "H-3", "H-1"],
  channel: "both",
};

interface ScheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialRules?: ScheduleRulesData | null;
  periodeList?: PeriodeEvaluasiItem[];
  onSaveRules?: (rules: ScheduleRulesData) => void;
}

export default function ScheduleModal({
  isOpen,
  onClose,
  initialRules,
  periodeList: propPeriodeList,
  onSaveRules,
}: ScheduleModalProps) {
  const [activeTab, setActiveTab] = useState<"rules" | "calendar">("rules");
  const [rules, setRules] = useState<ScheduleRulesData>(DEFAULT_RULES);
  const [delayInput, setDelayInput] = useState("90");
  const [prepInput, setPrepInput] = useState("7");
  const [durationInput, setDurationInput] = useState("21");
  const [minRekanInput, setMinRekanInput] = useState("2");
  const [waves, setWaves] = useState<PeriodeEvaluasiItem[]>(propPeriodeList || []);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const syncNumericInputs = (data: ScheduleRulesData) => {
    setDelayInput(String(data.delayDaysAfterLms ?? 90));
    setPrepInput(String(data.prepDays ?? 7));
    setDurationInput(String(data.durationDays ?? 21));
    setMinRekanInput(String(data.minRekanThreshold ?? 2));
  };

  useEffect(() => {
    if (propPeriodeList) {
      setWaves(propPeriodeList);
    }
  }, [propPeriodeList]);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);

    if (initialRules) {
      const merged: ScheduleRulesData = {
        ...DEFAULT_RULES,
        ...initialRules,
        reminders: Array.isArray(initialRules.reminders)
          ? initialRules.reminders
          : DEFAULT_RULES.reminders,
      };
      setRules(merged);
      syncNumericInputs(merged);
    }

    let cancelled = false;
    const loadData = async () => {
      setIsLoading(true);
      try {
        const fetched = await fetchScheduleRules();
        if (!cancelled && fetched) {
          const merged: ScheduleRulesData = {
            ...DEFAULT_RULES,
            ...fetched,
            reminders: Array.isArray(fetched.reminders)
              ? fetched.reminders
              : DEFAULT_RULES.reminders,
          };
          setRules(merged);
          syncNumericInputs(merged);
        }
        if (!propPeriodeList) {
          const list = await fetchPeriodeList();
          if (!cancelled) {
            setWaves(list);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error ? err.message : "Gagal memuat aturan penjadwalan dari database."
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    loadData();
    return () => {
      cancelled = true;
    };
  }, [isOpen, initialRules, propPeriodeList]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSaving) onClose();
    };
    if (isOpen) window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSaving, onClose]);

  const toggleReminder = (tag: string) => {
    setRules((prev) => {
      const exists = prev.reminders.includes(tag);
      return {
        ...prev,
        reminders: exists
          ? prev.reminders.filter((r) => r !== tag)
          : [...prev.reminders, tag],
      };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsedDelay = parseInt(delayInput, 10);
    const parsedPrep = parseInt(prepInput, 10);
    const parsedDuration = parseInt(durationInput, 10);
    const parsedMinRekan = parseInt(minRekanInput, 10);

    if (isNaN(parsedDelay) || parsedDelay < 1 || parsedDelay > 365) {
      setErrorMsg("Jeda pasca lulus LMS harus antara 1 sampai 365 hari.");
      return;
    }
    if (isNaN(parsedPrep) || parsedPrep < 1 || parsedPrep > 60) {
      setErrorMsg("Hari persiapan harus antara 1 sampai 60 hari.");
      return;
    }
    if (isNaN(parsedDuration) || parsedDuration < 3 || parsedDuration > 90) {
      setErrorMsg("Durasi masa pengisian harus antara 3 sampai 90 hari.");
      return;
    }
    if (isNaN(parsedMinRekan) || parsedMinRekan < 1 || parsedMinRekan > 10) {
      setErrorMsg("Ambang kerahasiaan (Min. Rekan) harus antara 1 sampai 10.");
      return;
    }

    const payload: ScheduleRulesData = {
      ...rules,
      delayDaysAfterLms: parsedDelay,
      prepDays: parsedPrep,
      durationDays: parsedDuration,
      minRekanThreshold: parsedMinRekan,
    };

    setIsSaving(true);
    try {
      const saved = await updateScheduleRules(payload);
      const normalized: ScheduleRulesData = {
        ...DEFAULT_RULES,
        ...saved,
        reminders: Array.isArray(saved.reminders) ? saved.reminders : payload.reminders,
      };
      setRules(normalized);
      syncNumericInputs(normalized);
      if (onSaveRules) {
        onSaveRules(normalized);
      }
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal menyimpan aturan penjadwalan ke database."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="dash-modal-backdrop"
          onClick={() => !isSaving && onClose()}
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-sched-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <motion.div
            className="dash-modal-container"
            style={{ maxWidth: "600px", width: "100%" }}
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ type: "spring", stiffness: 380, damping: 28 }}
          >
            <div className="dash-modal-header">
              <div>
                <span className="dash-modal-pill">Penjadwalan Evaluasi 360</span>
                <h3 id="modal-sched-title" className="dash-modal-title">
                  Aturan Penjadwalan &amp; Kalender
                </h3>
                <p className="dash-modal-subtitle">
                  Atur otomatisasi pembukaan periode pasca kelulusan LMS dan pengingat penilai
                </p>
              </div>
              <motion.button
                type="button"
                className="dash-modal-close-btn"
                onClick={onClose}
                disabled={isSaving}
                aria-label="Tutup modal"
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
              >
                <X size={20} />
              </motion.button>
            </div>

            {/* Modal Tabs */}
            <div className="pm-modal-tabs">
              <button
                type="button"
                className={`pm-modal-tab ${activeTab === "rules" ? "active" : ""}`}
                onClick={() => setActiveTab("rules")}
              >
                <Settings2 size={14} />
                <span>Aturan Penjadwalan</span>
              </button>
              <button
                type="button"
                className={`pm-modal-tab ${activeTab === "calendar" ? "active" : ""}`}
                onClick={() => setActiveTab("calendar")}
              >
                <Calendar size={14} />
                <span>Kalender Gelombang ({waves.length})</span>
              </button>
            </div>

            {activeTab === "rules" ? (
              <form onSubmit={handleSave}>
                <div className="pm-form">
                  {errorMsg && (
                    <div className="pm-error">
                      <AlertCircle size={15} />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <div className="pm-toggle-row">
                    <div>
                      <div className="pm-toggle-title">Penjadwalan Otomatis Pasca Lulus LMS</div>
                      <div className="pm-toggle-desc">
                        Buka periode evaluasi secara otomatis setelah alumni dinyatakan lulus pelatihan.
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={rules.autoScheduleEnabled}
                      className={`pm-switch ${rules.autoScheduleEnabled ? "on" : ""}`}
                      disabled={isLoading || isSaving}
                      onClick={() =>
                        setRules((p) => ({
                          ...p,
                          autoScheduleEnabled: !p.autoScheduleEnabled,
                        }))
                      }
                    >
                      <span className="pm-switch-thumb" />
                    </button>
                  </div>

                  <div className="pm-grid-2">
                    <div className="pm-field">
                      <label className="pm-label" htmlFor="sched-delay">
                        Jeda Pasca Lulus LMS (Hari)
                      </label>
                      <input
                        id="sched-delay"
                        type="number"
                        min={1}
                        max={365}
                        value={delayInput}
                        disabled={isLoading || isSaving}
                        onChange={(e) => setDelayInput(e.target.value)}
                        className="pm-input"
                      />
                    </div>

                    <div className="pm-field">
                      <label className="pm-label" htmlFor="sched-prep">
                        Hari Persiapan (Hari)
                      </label>
                      <input
                        id="sched-prep"
                        type="number"
                        min={1}
                        max={60}
                        value={prepInput}
                        disabled={isLoading || isSaving}
                        onChange={(e) => setPrepInput(e.target.value)}
                        className="pm-input"
                      />
                    </div>
                  </div>

                  <div className="pm-grid-2">
                    <div className="pm-field">
                      <label className="pm-label" htmlFor="sched-duration">
                        Durasi Masa Pengisian (Hari)
                      </label>
                      <input
                        id="sched-duration"
                        type="number"
                        min={3}
                        max={90}
                        value={durationInput}
                        disabled={isLoading || isSaving}
                        onChange={(e) => setDurationInput(e.target.value)}
                        className="pm-input"
                      />
                    </div>

                    <div className="pm-field">
                      <label className="pm-label" htmlFor="sched-threshold">
                        Ambang Kerahasiaan (Min. Rekan)
                      </label>
                      <input
                        id="sched-threshold"
                        type="number"
                        min={1}
                        max={10}
                        value={minRekanInput}
                        disabled={isLoading || isSaving}
                        onChange={(e) => setMinRekanInput(e.target.value)}
                        className="pm-input"
                      />
                    </div>
                  </div>

                  <div className="pm-field">
                    <label className="pm-label" htmlFor="sched-channel">
                      Kanal Pengingat Penilai
                    </label>
                    <select
                      id="sched-channel"
                      value={rules.channel}
                      disabled={isLoading || isSaving}
                      onChange={(e) =>
                        setRules((p) => ({
                          ...p,
                          channel: e.target.value as ScheduleRulesData["channel"],
                        }))
                      }
                      className="pm-select"
                    >
                      <option value="both">Email Dinas &amp; WhatsApp</option>
                      <option value="email">Email Dinas Saja</option>
                      <option value="wa">WhatsApp Saja</option>
                    </select>
                  </div>

                  <div className="pm-field">
                    <span className="pm-label">Jadwal Pengingat Otomatis</span>
                    <div className="pm-check-group">
                      {["H-14", "H-7", "H-3", "H-1"].map((tag) => {
                        const checked = rules.reminders.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            disabled={isLoading || isSaving}
                            onClick={() => toggleReminder(tag)}
                            className={`pm-check-pill ${checked ? "checked" : ""}`}
                          >
                            <CheckCircle2 size={13} />
                            <span>{tag} Deadline</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="dash-modal-footer">
                  <button
                    type="button"
                    className="dash-btn-outline"
                    onClick={onClose}
                    disabled={isSaving}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="dash-btn-primary"
                    disabled={isLoading || isSaving}
                  >
                    {isSaving ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        <span>Menyimpan...</span>
                      </>
                    ) : (
                      <>
                        <Save size={14} />
                        <span>Simpan Aturan</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="dash-modal-body">
                  {waves.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "32px 16px", color: "#64748b", fontSize: "13px" }}>
                      Belum ada periode evaluasi terdaftar di database.
                    </div>
                  ) : (
                    <div className="dash-sched-list">
                      {waves.map((wave, idx) => {
                        const statusClass =
                          wave.status === "Berjalan" || wave.status === "Diperpanjang"
                            ? "status-live"
                            : wave.status === "Selesai"
                            ? "status-ready"
                            : "status-upcoming";
                        return (
                          <motion.div
                            key={wave.id || idx}
                            className="dash-sched-card"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: idx * 0.04, duration: 0.25 }}
                          >
                            <div className="dash-sched-icon-box">
                              <Calendar size={18} />
                            </div>
                            <div className="dash-sched-content">
                              <div className="dash-sched-top">
                                <span className="dash-sched-wave">{wave.nama}</span>
                                <span className={`dash-sched-status ${statusClass}`}>
                                  {(wave.status === "Berjalan" || wave.status === "Diperpanjang") && (
                                    <Clock size={12} />
                                  )}
                                  {wave.status === "Selesai" && <CheckCircle2 size={12} />}
                                  <span>{wave.status}</span>
                                </span>
                              </div>
                              <h4 className="dash-sched-program">{wave.instrumen}</h4>
                              <div className="dash-sched-meta-row">
                                <span className="dash-sched-meta-item">
                                  <strong>Periode:</strong> {wave.masaPengisian}
                                </span>
                                <span className="dash-sched-meta-sep">·</span>
                                <span className="dash-sched-meta-item">
                                  <strong>Target:</strong> {wave.alumniCount} Alumni Pegawai
                                </span>
                              </div>
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="dash-modal-footer">
                  <span className="dash-modal-footer-note">
                    Jeda aktif: {rules.delayDaysAfterLms} hari pasca LMS · Persiapan {rules.prepDays} hari · Durasi {rules.durationDays} hari.
                  </span>
                  <button
                    type="button"
                    className="dash-btn-primary"
                    onClick={onClose}
                  >
                    Tutup Kalender
                  </button>
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
