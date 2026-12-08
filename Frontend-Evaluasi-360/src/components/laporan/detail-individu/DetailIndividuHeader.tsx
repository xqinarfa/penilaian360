"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  Building2,
  Briefcase,
  IdCard,
  CheckCircle2,
} from "lucide-react";
import { AlumniDetailData } from "./types";

interface DetailIndividuHeaderProps {
  data: AlumniDetailData;
}

export const DetailIndividuHeader: React.FC<DetailIndividuHeaderProps> = ({
  data,
}) => {
  const initials = (data.nama || "AL")
    .split(" ")
    .map((word) => word[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="dhi-hero-card">
      <div className="dhi-hero-profile">
        <div className="dhi-hero-avatar" aria-hidden="true">
          {initials}
        </div>

        <div className="dhi-hero-info">
          <div className="dhi-hero-title-row">
            <h1 className="dhi-hero-name">
              Hasil Penilaian 360: {data.nama}
            </h1>
            <span className="dhi-progress-chip">
              <CheckCircle2 size={13} />
              {data.penilaiSelesai} dari {data.penilaiTotal} Penilai Selesai
            </span>
          </div>

          <div className="dhi-hero-tags">
            <span className="dhi-hero-tag">
              <IdCard size={13} style={{ color: "#64748B" }} />
              NIP {data.nip}
            </span>
            <span className="dhi-hero-tag">
              <Briefcase size={13} style={{ color: "#64748B" }} />
              {data.jabatan}
            </span>
            <span className="dhi-hero-tag">
              <Building2 size={13} style={{ color: "#64748B" }} />
              {data.unitKerja}
            </span>
          </div>

          <p className="dhi-hero-sub">
            {data.periode} &bull; Indeks keseluruhan dihitung dari penilaian pihak lain
          </p>
        </div>
      </div>

      <div className="dhi-hero-side-status">
        <span className="dhi-status-pill-pulse">
          <motion.span
            className="dhi-pulse-dot"
            aria-hidden="true"
            animate={{
              scale: [1, 1.25, 1],
              opacity: [1, 0.75, 1],
            }}
            transition={{
              duration: 2,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
          <span>Data diperbarui otomatis</span>
        </span>
        <span style={{ fontSize: "11px", color: "#64748B" }}>
          Terakhir:{" "}
          <strong style={{ fontWeight: 600, color: "#334155" }}>
            {data.terakhirDiperbarui}
          </strong>
        </span>
      </div>
    </div>
  );
};
