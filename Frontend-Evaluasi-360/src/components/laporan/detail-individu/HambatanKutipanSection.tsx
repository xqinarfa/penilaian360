"use client";

import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { User, Briefcase, Shield } from "lucide-react";
import { KutipanHambatanItem } from "./types";

interface HambatanKutipanSectionProps {
  items: KutipanHambatanItem[];
}

const EASE_SMOOTH: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const HambatanKutipanSection: React.FC<HambatanKutipanSectionProps> = ({
  items,
}) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <section
      className="dhi-card dhi-hambatan-card"
      aria-label="Hambatan penerapan yang disampaikan"
    >
      <div className="dhi-card-header">
        <h2 className="dhi-card-title">Hambatan penerapan yang disampaikan</h2>
        <p className="dhi-card-subtitle">
          Kutipan catatan evaluasi (isian verbatim tanpa identitas penilai rekan dan bawahan)
        </p>
      </div>

      {items.length === 0 ? (
        <div
          style={{
            padding: "24px 16px",
            textAlign: "center",
            color: "#94a3b8",
            fontSize: "13px",
            background: "#f8fafc",
            borderRadius: "10px",
            border: "1px dashed #cbd5e1",
          }}
        >
          Belum ada catatan hambatan atau saran perbaikan yang masuk dari penilai di database.
        </div>
      ) : (
        <div className="dhi-quotes-grid">
          {items.map((item, idx) => {
            const isDiri = item.sumber.toLowerCase().includes("diri");

            return (
              <motion.div
                key={item.id}
                className="dhi-quote-box"
                initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.22,
                  delay: idx * 0.04,
                  ease: EASE_SMOOTH,
                }}
              >
                <p className="dhi-quote-text">
                  &ldquo;{item.kutipan}&rdquo;
                </p>

                <div className="dhi-quote-footer">
                  <span className="dhi-quote-source-badge">
                    {isDiri ? (
                      <User size={13} style={{ color: "#0B2E59" }} />
                    ) : (
                      <Briefcase size={13} style={{ color: "#1F6FD1" }} />
                    )}
                    <span>Penilai: {item.sumber}</span>
                  </span>

                  <span className="dhi-quote-privacy-pill">
                    <Shield size={11} style={{ display: "inline", verticalAlign: "-1px", marginRight: 3, color: "#10B981" }} />
                    Kerahasiaan terjamin
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </section>
  );
};
