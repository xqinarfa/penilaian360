-- Seed realistic evaluation answers & open-ended notes for seeded completed assignments (penilai-1 & penilai-2)
-- Idempotent: only inserts when no answers exist yet for the given penugasan_id

UPDATE penugasan_penilais
SET submitted_at = COALESCE(submitted_at, '2026-10-03 09:12:00+07')
WHERE id = 'penilai-1' AND status = 'Selesai';

UPDATE penugasan_penilais
SET submitted_at = COALESCE(submitted_at, '2026-10-04 15:40:00+07')
WHERE id = 'penilai-2' AND status = 'Selesai';

-- Likert answers for penilai-1 (Diri Sendiri - Dimas Prakoso)
INSERT INTO penilaian_jawabans (id, penugasan_id, butir_id, skor, catatan, created_at, updated_at)
SELECT v.id::uuid, v.penugasan_id, v.butir_id, v.skor, v.catatan, '2026-10-03 09:12:00+07', '2026-10-03 09:12:00+07'
FROM (VALUES
    ('b1000000-0000-0000-0000-000000000001', 'penilai-1', 'butir-1-1-1-1', 4, 'Materi manajemen kebijakan sudah mulai diterapkan pada penyusunan telaah staf.'),
    ('b1000000-0000-0000-0000-000000000002', 'penilai-1', 'butir-1-1-1-2', 5, 'Mampu mengidentifikasi peluang digitalisasi laporan operasional harian.'),
    ('b1000000-0000-0000-0000-000000000003', 'penilai-1', 'butir-1-2-1-1', 4, 'Template analisis dari Latsar mempercepat penyusunan dokumen evaluasi.'),
    ('b1000000-0000-0000-0000-000000000004', 'penilai-1', 'butir-2-1-1-1', 4, 'Ketelitian dokumen meningkat dibanding sebelum pelatihan.'),
    ('b1000000-0000-0000-0000-000000000005', 'penilai-1', 'butir-3-1-1-1', 4, 'Atasan mendukung penerapan gagasan baru di unit kerja.'),
    ('b1000000-0000-0000-0000-000000000006', 'penilai-1', 'butir-4-1-1-1', 5, 'Selalu menyelesaikan target sebelum tenggat waktu.')
) AS v(id, penugasan_id, butir_id, skor, catatan)
WHERE EXISTS (SELECT 1 FROM penugasan_penilais WHERE id = v.penugasan_id)
  AND EXISTS (SELECT 1 FROM butir_pertanyaans WHERE id = v.butir_id)
  AND NOT EXISTS (
      SELECT 1 FROM penilaian_jawabans pj
      WHERE pj.penugasan_id = v.penugasan_id AND pj.butir_id = v.butir_id
  );

-- Likert answers for penilai-2 (Atasan Langsung - Ir. Bambang Trihatmojo, M.T.)
INSERT INTO penilaian_jawabans (id, penugasan_id, butir_id, skor, catatan, created_at, updated_at)
SELECT v.id::uuid, v.penugasan_id, v.butir_id, v.skor, v.catatan, '2026-10-04 15:40:00+07', '2026-10-04 15:40:00+07'
FROM (VALUES
    ('b2000000-0000-0000-0000-000000000001', 'penilai-2', 'butir-1-1-1-1', 4, 'Sudah menerapkan metode analisis risiko pada laporan berkala.'),
    ('b2000000-0000-0000-0000-000000000002', 'penilai-2', 'butir-1-1-1-2', 4, 'Inisiatif baik, perlu diperluas ke koordinasi lintas seksi.'),
    ('b2000000-0000-0000-0000-000000000003', 'penilai-2', 'butir-1-2-1-1', 4, 'Penyelesaian tugas rutin lebih terstruktur dan cepat.'),
    ('b2000000-0000-0000-0000-000000000004', 'penilai-2', 'butir-2-1-1-1', 5, 'Kualitas paparan dan akurasi data meningkat signifikan.'),
    ('b2000000-0000-0000-0000-000000000005', 'penilai-2', 'butir-3-1-1-1', 3, 'Perlu dukungan tambahan perangkat dan akses data terintegrasi.'),
    ('b2000000-0000-0000-0000-000000000006', 'penilai-2', 'butir-4-1-1-1', 4, 'Disiplin dan responsif terhadap arahan pimpinan.')
) AS v(id, penugasan_id, butir_id, skor, catatan)
WHERE EXISTS (SELECT 1 FROM penugasan_penilais WHERE id = v.penugasan_id)
  AND EXISTS (SELECT 1 FROM butir_pertanyaans WHERE id = v.butir_id)
  AND NOT EXISTS (
      SELECT 1 FROM penilaian_jawabans pj
      WHERE pj.penugasan_id = v.penugasan_id AND pj.butir_id = v.butir_id
  );

-- Open-ended answers (Hambatan & Saran) for penilai-1 & penilai-2
INSERT INTO penilaian_jawaban_terbukas (id, penugasan_id, fokus_id, pertanyaan_id, jawaban, kategori_hambatan, created_at, updated_at)
SELECT v.id::uuid, v.penugasan_id, v.fokus_id, v.pertanyaan_id, v.jawaban, v.kategori_hambatan, v.ts::timestamptz, v.ts::timestamptz
FROM (VALUES
    ('c1000000-0000-0000-0000-000000000001', 'penilai-1', 'fokus-6', '6.1', 'Belum banyak kesempatan memimpin rapat koordinasi lintas unit sehingga materi komunikasi efektif belum optimal dipraktikkan.', 'Kurang kesempatan menerapkan', '2026-10-03 09:12:00+07'),
    ('c1000000-0000-0000-0000-000000000002', 'penilai-1', 'fokus-6', '6.2', 'Perlu studi kasus kebijakan perhubungan laut yang lebih aktual pada modul pelatihan.', 'Lainnya', '2026-10-03 09:12:00+07'),
    ('c2000000-0000-0000-0000-000000000001', 'penilai-2', 'fokus-6', '6.1', 'Beban administrasi akhir tahun cukup tinggi; perlu penugasan proyek kecil agar hasil pelatihan lebih terpakai.', 'Beban kerja rutin tinggi', '2026-10-04 15:40:00+07'),
    ('c2000000-0000-0000-0000-000000000002', 'penilai-2', 'fokus-6', '6.2', 'Sebaiknya disediakan sesi coaching pasca pelatihan bersama atasan langsung.', 'Koordinasi lintas fungsi', '2026-10-04 15:40:00+07')
) AS v(id, penugasan_id, fokus_id, pertanyaan_id, jawaban, kategori_hambatan, ts)
WHERE EXISTS (SELECT 1 FROM penugasan_penilais WHERE id = v.penugasan_id)
  AND EXISTS (SELECT 1 FROM fokus_evaluasis WHERE id = v.fokus_id)
  AND NOT EXISTS (
      SELECT 1 FROM penilaian_jawaban_terbukas pjt
      WHERE pjt.penugasan_id = v.penugasan_id AND pjt.pertanyaan_id = v.pertanyaan_id
  );
