"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  Users,
  Building2,
  FileText,
  Calendar,
  CheckSquare,
  TrendingUp,
  Cloud,
  History,
  Settings,
  HelpCircle,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

interface NavItem {
  name: string;
  href: string;
  icon: typeof LayoutDashboard;
  badge?: number;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const navSections: NavSection[] = [
  {
    title: "Workspace",
    items: [{ name: "Beranda", href: "/dashboard", icon: LayoutDashboard }],
  },
  {
    title: "Data",
    items: [
      { name: "Data Pegawai", href: "/data-pegawai", icon: Users },
      { name: "Data Instansi", href: "/data-instansi", icon: Building2 },
      { name: "Bank Instrumen", href: "/bank-instrumen", icon: FileText },
    ],
  },
  {
    title: "Evaluasi",
    items: [
      { name: "Periode Evaluasi", href: "/periode-evaluasi", icon: Calendar },
      { name: "Penilaian Aktif", href: "/penilaian-aktif", icon: CheckSquare },
      { name: "Hasil & Laporan", href: "/laporan", icon: TrendingUp },
    ],
  },
  {
    title: "Sistem",
    items: [
      { name: "Integrasi", href: "/integrasi", icon: Cloud },
      { name: "Riwayat Sync SI-K", href: "/riwayat-sync-sik", icon: History },
      { name: "Pengaturan", href: "/pengaturan", icon: Settings },
    ],
  },
];

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export default function Sidebar({ isOpen = false, onClose }: SidebarProps) {
  const pathname = usePathname();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [hoveredTooltip, setHoveredTooltip] = useState<{
    label: string;
    badge?: number;
    top: number;
  } | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("evaluasi360_sidebar_collapsed");
      if (saved === "true") setIsCollapsed(true);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      setHoveredTooltip(null);
      try {
        localStorage.setItem("evaluasi360_sidebar_collapsed", String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            className="dash-sidebar-overlay"
            onClick={onClose}
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          />
        )}
      </AnimatePresence>

      <aside
        className={`dash-sidebar ${isOpen ? "mobile-open" : ""} ${
          isCollapsed ? "collapsed" : ""
        }`}
        aria-label="Navigasi Utama"
      >
        {/* Floating Collapse/Expand Button (Right Middle Edge) */}
        <button
          type="button"
          className="dash-sidebar-collapse-btn"
          onClick={toggleCollapse}
          aria-label={isCollapsed ? "Buka sidebar" : "Tutup sidebar"}
          title={isCollapsed ? "Buka sidebar" : "Tutup sidebar"}
        >
          {isCollapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
        </button>

        {/* Brand Header */}
        <div className="dash-sidebar-header">
          <Link
            href="/"
            className="dash-sidebar-logo"
            title="Beranda Penilaian 360"
            onMouseEnter={(e) => {
              if (!isCollapsed) return;
              const rect = e.currentTarget.getBoundingClientRect();
              setHoveredTooltip({
                label: "Penilaian 360",
                top: rect.top + rect.height / 2,
              });
            }}
            onMouseLeave={() => setHoveredTooltip(null)}
          >
            <motion.div
              className="dash-logo-box"
              aria-hidden="true"
              style={{ background: "#ffffff", border: "1px solid rgba(255,255,255,0.2)", padding: 4 }}
              whileHover={{ rotate: 5, scale: 1.05 }}
              transition={{ type: "spring", stiffness: 400, damping: 20 }}
            >
              <img
                src="/assets/fb8f4abf05d878488d8ebc06ad9d8f0f6f6320c7.png"
                alt="Logo Kemenhub"
                style={{ width: "100%", height: "100%", objectFit: "contain" }}
              />
            </motion.div>
            {!isCollapsed && (
              <div className="dash-logo-text">
                <span className="dash-logo-title">Penilaian 360</span>
                <span className="dash-logo-sub">EVALUASI PASCA PELATIHAN</span>
              </div>
            )}
          </Link>

          {onClose && (
            <motion.button
              type="button"
              className="dash-sidebar-close-btn"
              onClick={onClose}
              aria-label="Tutup navigasi"
              whileTap={{ scale: 0.9 }}
            >
              <X size={18} />
            </motion.button>
          )}
        </div>

        {/* Nav Menu Items */}
        <nav className="dash-sidebar-nav">
          {navSections.map((section) => (
            <div key={section.title} className="dash-nav-section">
              {!isCollapsed && (
                <div className="dash-nav-section-title">{section.title}</div>
              )}
              <ul className="dash-nav-list">
                {section.items.map((item) => {
                  const isActive =
                    pathname === item.href ||
                    (item.href !== "/" &&
                      item.href !== "#" &&
                      !item.href.startsWith("#") &&
                      pathname.startsWith(`${item.href}/`));
                  const Icon = item.icon;
                  return (
                    <li key={item.name}>
                      <Link
                        href={item.href}
                        className={`dash-nav-item ${isActive ? "active" : ""}`}
                        aria-current={isActive ? "page" : undefined}
                        title={isCollapsed ? item.name : undefined}
                        onClick={onClose}
                        onMouseEnter={(e) => {
                          if (!isCollapsed) return;
                          const rect = e.currentTarget.getBoundingClientRect();
                          setHoveredTooltip({
                            label: item.name,
                            badge: item.badge,
                            top: rect.top + rect.height / 2,
                          });
                        }}
                        onMouseLeave={() => setHoveredTooltip(null)}
                      >
                        <Icon size={18} className="dash-nav-icon" aria-hidden="true" />
                        {!isCollapsed && (
                          <span className="dash-nav-label">{item.name}</span>
                        )}
                        {!isCollapsed && item.badge !== undefined && (
                          <span className="dash-nav-badge">{item.badge}</span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Floating Tooltip when Collapsed */}
        {isCollapsed && hoveredTooltip && (
          <div
            className="dash-sidebar-tooltip"
            style={{ top: hoveredTooltip.top }}
            role="tooltip"
          >
            <span>{hoveredTooltip.label}</span>
            {hoveredTooltip.badge !== undefined && (
              <span className="dash-sidebar-tooltip-badge">
                {hoveredTooltip.badge}
              </span>
            )}
          </div>
        )}

        {/* Help Card & Version Footer */}
        <div className="dash-sidebar-footer">
          <motion.div
            className="dash-help-card"
            whileHover={{ scale: 1.02 }}
            transition={{ type: "spring", stiffness: 400, damping: 25 }}
          >
            <div className="dash-help-icon-box" aria-hidden="true">
              <HelpCircle size={15} color="#ffffff" />
            </div>
            <div className="dash-help-text">
              <div className="dash-help-title">Butuh bantuan?</div>
              <Link href="#panduan" className="dash-help-link">
                Lihat panduan penilaian
              </Link>
            </div>
          </motion.div>
          <div className="dash-version-tag">v1.0 · PPSDMAP</div>
        </div>
      </aside>
    </>
  );
}
