"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { Sidebar, Topbar } from "@/components/dashboard";
import { TambahButirForm } from "@/components/bank-instrumen/tambah-butir";

export default function TambahButirPage() {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  return (
    <>
      <a href="#konten" className="skip-to-content">
        Lewati ke konten utama
      </a>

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
            breadcrumbMain="BANK INSTRUMEN"
            breadcrumbSub="LATSAR CPNS / TAMBAH BUTIR"
            onToggleSidebar={() => setIsMobileSidebarOpen((prev) => !prev)}
          />

          {/* Content Body */}
          <main id="konten" className="dash-content-body" style={{ paddingBottom: "48px" }}>
            {/* Header Row: Title & Action */}
            <motion.div
              className="dash-page-header"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.2 }}
            >
              <div>
                <h1 className="dash-page-title">Tambah Butir Pertanyaan</h1>
                <div className="dash-pegawai-header-meta">
                  <span>Instrumen</span>
                  <strong>Latsar CPNS</strong>
                  <span className="dash-meta-dot">·</span>
                  <span>Fokus</span>
                  <strong>3. Sikap dan perilaku kerja</strong>
                </div>
              </div>

              <div className="dash-header-action-btns">
                <Link href="/bank-instrumen" className="dash-btn-outline" style={{ textDecoration: "none" }}>
                  <ArrowLeft size={14} aria-hidden="true" />
                  <span>Kembali ke Bank Instrumen</span>
                </Link>
              </div>
            </motion.div>

            {/* Form Tambah Butir (Componentized with Inline Validation) */}
            <TambahButirForm />
          </main>
        </div>
      </div>
    </>
  );
}
