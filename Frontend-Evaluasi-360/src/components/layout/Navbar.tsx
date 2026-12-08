"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  GraduationCap,
  BookOpen,
  Users,
  ClipboardCheck,
  LayoutGrid,
  User,
  Menu,
  X,
} from "lucide-react";
import { fetchCurrentUser } from "@/lib/api";

export default function Navbar() {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userName, setUserName] = useState<string>("");
  const [userPhoto, setUserPhoto] = useState<string | null>(null);

  const isHome = pathname === "/";
  const isLoginPage = pathname === "/login";

  useEffect(() => {
    if (typeof window === "undefined") return;

    const token =
      localStorage.getItem("access_token") ||
      localStorage.getItem("token") ||
      localStorage.getItem("auth_token");

    if (!token) {
      setIsLoggedIn(false);
      setUserName("");
      setUserPhoto(null);
      return;
    }

    setIsLoggedIn(true);

    const cached = localStorage.getItem("user");
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        setUserName(
          parsed?.full_name || parsed?.nama_lengkap_gelar || parsed?.name || ""
        );
        const photo =
          parsed?.avatar_url || parsed?.foto_url || parsed?.photo || null;
        if (photo && typeof photo === "string" && photo.trim() !== "") {
          setUserPhoto(photo);
        }
      } catch {
        // ignore invalid cached JSON
      }
    }

    fetchCurrentUser()
      .then((user) => {
        if (user) {
          setIsLoggedIn(true);
          setUserName(user.full_name || "");
          if (user.avatar_url && user.avatar_url.trim() !== "") {
            setUserPhoto(user.avatar_url);
          }
        }
      })
      .catch(() => {
        // Keep localStorage auth state if offline/unreachable
      });
  }, [pathname]);

  return (
    <header className="cmc-nav-header">
      <div className="cmc-nav-inner">
        {/* Left: Branding */}
        <div className="cmc-nav-left">
          <Link
            href="/"
            className="cmc-nav-brand"
            title="Beranda Penilaian 360 Kementerian Perhubungan"
            aria-label="Beranda Penilaian 360 Kementerian Perhubungan"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/kemenhub-corpu-logo.png"
              alt="Logo Kemenhub Corporate University"
              className="cmc-nav-logo"
            />

            <div className="cmc-nav-brand-divider" aria-hidden="true" />

            <div className="cmc-nav-brand-text">
              <span className="cmc-nav-brand-title">Penilaian 360</span>
              <span className="cmc-nav-brand-sub">
                Evaluasi Pasca Pelatihan
              </span>
            </div>
          </Link>
        </div>

        {/* Right: External Services, Divider, Login/Dashboard Button & Mobile Hamburger */}
        <div className="cmc-nav-right">
          {/* External Service Links (Desktop & Tablet) */}
          <nav className="cmc-nav-services" aria-label="Ekosistem Layanan">
            <Link
              href="https://bpsdm.kemenhub.go.id/elearning/"
              target="_blank"
              rel="noopener noreferrer"
              className="cmc-nav-service-link"
              title="E-Learning LMS"
            >
              <GraduationCap size={16} className="cmc-icon-teal" aria-hidden="true" />
              <span>LMS</span>
            </Link>

            <Link
              href="https://kms.hulunautika.com"
              target="_blank"
              rel="noopener noreferrer"
              className="cmc-nav-service-link"
              title="Knowledge Management System"
            >
              <BookOpen size={16} className="cmc-icon-blue" aria-hidden="true" />
              <span>KMS</span>
            </Link>

            <Link
              href="https://cmc.hulunautika.com"
              target="_blank"
              rel="noopener noreferrer"
              className="cmc-nav-service-link"
              title="Coaching, Mentoring & Counseling"
            >
              <Users size={16} className="cmc-icon-indigo" aria-hidden="true" />
              <span>CMC</span>
            </Link>

            <Link
              href="/"
              className="cmc-nav-service-link active"
              title="Evaluasi Pasca Pelatihan 360"
            >
              <ClipboardCheck size={16} className="cmc-icon-navy" aria-hidden="true" />
              <span>Penilaian 360</span>
            </Link>
          </nav>

          {/* Divider */}
          <div className="cmc-nav-vdivider" aria-hidden="true" />

          {/* Login / Dashboard Button */}
          {!isLoginPage && (
            <Link
              href={isLoggedIn ? "/dashboard" : "/login"}
              className="cmc-nav-auth-btn"
            >
              {isLoggedIn ? (
                <>
                  {userPhoto ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={userPhoto}
                      alt={userName || "Dashboard"}
                      className="cmc-nav-avatar"
                      onError={() => setUserPhoto(null)}
                    />
                  ) : (
                    <LayoutGrid size={16} aria-hidden="true" />
                  )}
                  <span>Dashboard</span>
                </>
              ) : (
                <>
                  <User size={16} aria-hidden="true" />
                  <span>Masuk</span>
                </>
              )}
            </Link>
          )}

          {/* Mobile Hamburger Button */}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
            className="cmc-nav-mobile-toggle"
            aria-label="Menu navigasi"
            aria-expanded={isMobileMenuOpen}
          >
            {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="cmc-nav-mobile-drawer"
          >
            <Link
              href="/"
              onClick={() => setIsMobileMenuOpen(false)}
              className={`cmc-nav-mobile-link ${isHome ? "active" : ""}`}
            >
              Beranda
            </Link>
            <Link
              href={isHome ? "#tentang" : "/#tentang"}
              onClick={() => setIsMobileMenuOpen(false)}
              className="cmc-nav-mobile-link"
            >
              Tentang Penilaian 360
            </Link>
            <Link
              href={isHome ? "#alur" : "/#alur"}
              onClick={() => setIsMobileMenuOpen(false)}
              className="cmc-nav-mobile-link"
            >
              Alur Evaluasi
            </Link>
            <Link
              href={isHome ? "#panduan" : "/#panduan"}
              onClick={() => setIsMobileMenuOpen(false)}
              className="cmc-nav-mobile-link"
            >
              Panduan
            </Link>

            <div className="cmc-nav-mobile-section">
              <Link
                href="https://bpsdm.kemenhub.go.id/elearning/"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setIsMobileMenuOpen(false)}
                className="cmc-nav-mobile-service"
              >
                <GraduationCap size={16} className="cmc-icon-teal" />
                <span>LMS (E-Learning)</span>
              </Link>
              <Link
                href="https://kms.hulunautika.com"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setIsMobileMenuOpen(false)}
                className="cmc-nav-mobile-service"
              >
                <BookOpen size={16} className="cmc-icon-blue" />
                <span>KMS (Knowledge Management)</span>
              </Link>
              <Link
                href="https://cmc.hulunautika.com"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setIsMobileMenuOpen(false)}
                className="cmc-nav-mobile-service"
              >
                <Users size={16} className="cmc-icon-indigo" />
                <span>CMC (Coaching, Mentoring &amp; Counseling)</span>
              </Link>
              <Link
                href="/"
                onClick={() => setIsMobileMenuOpen(false)}
                className="cmc-nav-mobile-service active"
              >
                <ClipboardCheck size={16} className="cmc-icon-navy" />
                <span>Penilaian 360 (Evaluasi Pasca Pelatihan)</span>
              </Link>
            </div>

            {!isLoginPage && (
              <div className="cmc-nav-mobile-section">
                <Link
                  href={isLoggedIn ? "/dashboard" : "/login"}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="cmc-nav-mobile-auth-btn"
                >
                  {isLoggedIn ? (
                    <>
                      <LayoutGrid size={16} />
                      <span>Dashboard</span>
                    </>
                  ) : (
                    <>
                      <User size={16} />
                      <span>Masuk dengan SIK</span>
                    </>
                  )}
                </Link>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
