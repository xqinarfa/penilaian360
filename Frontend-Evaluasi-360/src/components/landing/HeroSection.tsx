"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowDown, ChevronLeft, ChevronRight } from "lucide-react";
import { easeExpo } from "@/lib/animations";
import type { HeroSlide } from "@/types";

const slides: HeroSlide[] = [
  {
    tag: "Evaluasi Pasca Pelatihan",
    title: "Bersama Membangun",
    highlight: "ASN yang Kompeten",
    desc: "Pahami penerapan hasil pelatihan melalui penilaian diri, atasan, rekan kerja, dan bawahan.",
  },
  {
    tag: "Transparan & Akuntabel",
    title: "Umpan Balik Holistik",
    highlight: "Budaya Kerja Unggul",
    desc: "Menghadirkan penilaian 360 derajat yang objektif untuk memetakan kekuatan dan akselerasi pengembangan kompetensi.",
  },
  {
    tag: "Ekosistem Terintegrasi",
    title: "Terhubung Langsung",
    highlight: "LMS & KMS Kemenhub",
    desc: "Data kelulusan diklat dan knowledge sharing berpadu menghasilkan rekomendasi pelatihan yang terarah.",
  },
];

const directionalSlideVariants = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? 32 : -32,
  }),
  center: {
    opacity: 1,
    x: 0,
    transition: {
      duration: 0.45,
      ease: easeExpo,
    },
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? -32 : 32,
    transition: {
      duration: 0.28,
      ease: easeExpo,
    },
  }),
};

export default function HeroSection() {
  const [[activeSlide, direction], setSlideState] = useState<[number, number]>([0, 1]);
  const [isCarouselPaused, setIsCarouselPaused] = useState(false);

  const handleNextSlide = useCallback(() => {
    setSlideState(([prev]) => [(prev + 1) % slides.length, 1]);
  }, []);

  const handlePrevSlide = useCallback(() => {
    setSlideState(([prev]) => [(prev - 1 + slides.length) % slides.length, -1]);
  }, []);

  const handleSelectSlide = useCallback((targetIdx: number) => {
    setSlideState(([prev]) => {
      if (targetIdx === prev) return [prev, 1];
      return [targetIdx, targetIdx > prev ? 1 : -1];
    });
  }, []);

  // Reset auto-advance timer whenever activeSlide or pause state changes
  useEffect(() => {
    if (isCarouselPaused) return;
    const timer = setTimeout(() => {
      handleNextSlide();
    }, 6000);
    return () => clearTimeout(timer);
  }, [activeSlide, isCarouselPaused, handleNextSlide]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      handlePrevSlide();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      handleNextSlide();
    }
  };

  return (
    <section
      className="hero-wrapper"
      onMouseEnter={() => setIsCarouselPaused(true)}
      onMouseLeave={() => setIsCarouselPaused(false)}
      onKeyDown={handleKeyDown}
      aria-label="Sorotan Utama"
    >
      <Image
        src="/hero-bg.png"
        alt="ASN Kementerian Perhubungan berdiskusi"
        fill
        priority
        sizes="100vw"
        quality={85}
        className="hero-bg-img"
      />
      <div className="hero-gradient-overlay" aria-hidden="true" />

      <div className="hero-stage">
        <div className="hero-curve-decoration" aria-hidden="true" />

        <div className="hero-content">
          <div className="hero-slide-area">
            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={activeSlide}
                custom={direction}
                variants={directionalSlideVariants}
                initial="enter"
                animate="center"
                exit="exit"
              >
                <div className="hero-tag">
                  <span className="hero-tag-dash" aria-hidden="true">—</span>
                  <span className="hero-tag-text">{slides[activeSlide].tag}</span>
                </div>

                <h1 className="hero-heading">
                  {slides[activeSlide].title}
                  <span className="hero-heading-highlight">
                    {slides[activeSlide].highlight}
                  </span>
                </h1>

                <p className="hero-desc">{slides[activeSlide].desc}</p>
              </motion.div>
            </AnimatePresence>
          </div>

          <motion.div
            className="hero-actions"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.5, ease: easeExpo }}
          >
            <Link href="/login" className="animated-button" aria-label="Masuk Aplikasi">
              <svg xmlns="http://www.w3.org/2000/svg" className="arr-2" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M16.1716 10.9999L10.8076 5.63589L12.2218 4.22168L20 11.9999L12.2218 19.778L10.8076 18.3638L16.1716 12.9999H4V10.9999H16.1716Z" />
              </svg>
              <span className="text">Masuk Aplikasi</span>
              <span className="circle" aria-hidden="true" />
              <svg xmlns="http://www.w3.org/2000/svg" className="arr-1" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M16.1716 10.9999L10.8076 5.63589L12.2218 4.22168L20 11.9999L12.2218 19.778L10.8076 18.3638L16.1716 12.9999H4V10.9999H16.1716Z" />
              </svg>
            </Link>

            <motion.a
              href="#alur"
              className="btn-hero-secondary"
              whileHover={{ y: 2 }}
              transition={{ type: "spring", stiffness: 300, damping: 20 }}
            >
              <span>Pelajari alurnya</span>
              <ArrowDown size={20} aria-hidden="true" />
            </motion.a>
          </motion.div>
        </div>

        {/* Unified Bottom Carousel Navigation Bar (Indicators + Counter + Prev/Next) */}
        <div className="hero-carousel-nav">
          <div className="carousel-indicators" role="tablist" aria-label="Pilih slide">
            {slides.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSelectSlide(idx)}
                className="indicator-btn"
                aria-label={`Slide ${idx + 1} dari ${slides.length}`}
                aria-selected={activeSlide === idx}
                role="tab"
              >
                <motion.span
                  className={activeSlide === idx ? "indicator-bar" : "indicator-dot"}
                  animate={{
                    width: activeSlide === idx ? 44 : 10,
                    height: 10,
                    backgroundColor: activeSlide === idx ? "#ffffff" : "rgba(220, 231, 246, 0.55)",
                    borderRadius: 999,
                  }}
                  transition={{ type: "spring", stiffness: 450, damping: 32 }}
                />
              </button>
            ))}
          </div>

          <div className="hero-carousel-controls">
            <span className="carousel-counter" aria-live="polite">
              0{activeSlide + 1} / 0{slides.length}
            </span>
            <div className="hero-nav-btn-group">
              <button
                type="button"
                className="hero-ctrl-btn"
                onClick={handlePrevSlide}
                aria-label="Slide sebelumnya"
                title="Slide sebelumnya"
              >
                <ChevronLeft size={19} />
              </button>
              <button
                type="button"
                className="hero-ctrl-btn"
                onClick={handleNextSlide}
                aria-label="Slide berikutnya"
                title="Slide berikutnya"
              >
                <ChevronRight size={19} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
