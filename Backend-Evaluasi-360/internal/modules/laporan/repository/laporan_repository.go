package repository

import (
	"context"
	"fmt"
	"math"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"

	"gorm.io/gorm"
	instrumendomain "github.com/kalanara/evaluasi360-backend/internal/modules/instrumen/domain"
	"github.com/kalanara/evaluasi360-backend/internal/modules/laporan/domain"
	penilaiandomain "github.com/kalanara/evaluasi360-backend/internal/modules/penilaian/domain"
	periodedomain "github.com/kalanara/evaluasi360-backend/internal/modules/periode/domain"
	userdomain "github.com/kalanara/evaluasi360-backend/internal/modules/user/domain"
	sharederrors "github.com/kalanara/evaluasi360-backend/internal/shared/domain"
)

var leadingNumberPrefix = regexp.MustCompile(`^\s*\d+\.\s*`)

type GormLaporanRepository struct {
	db *gorm.DB
}

func NewGormLaporanRepository(db *gorm.DB) *GormLaporanRepository {
	return &GormLaporanRepository{db: db}
}

func round2(v float64) float64 {
	return math.Round(v*100) / 100
}

func stripLeadingNumber(title string) string {
	return strings.TrimSpace(leadingNumberPrefix.ReplaceAllString(title, ""))
}

func (r *GormLaporanRepository) getMaxScale(ctx context.Context) int {
	var row struct {
		DefaultLikertScale int
	}
	err := r.db.WithContext(ctx).
		Table("system_settings").
		Select("default_likert_scale").
		Limit(1).
		Scan(&row).Error
	if err == nil && row.DefaultLikertScale >= 4 && row.DefaultLikertScale <= 10 {
		return row.DefaultLikertScale
	}
	return 5
}

func kategoriNilaiFromIndeks(indeks float64, maxScale int) string {
	if indeks <= 0 {
		return "Belum Dinilai"
	}
	if maxScale <= 4 {
		switch {
		case indeks >= 3.25:
			return "Sangat Baik"
		case indeks >= 2.75:
			return "Baik"
		case indeks >= 2.25:
			return "Cukup"
		default:
			return "Perlu Perhatian"
		}
	}
	// Default Likert 1-5
	switch {
	case indeks >= 4.2:
		return "Sangat Baik"
	case indeks >= 3.4:
		return "Baik"
	case indeks >= 2.6:
		return "Cukup"
	default:
		return "Perlu Perhatian"
	}
}

func isAllFilter(val string) bool {
	v := strings.ToLower(strings.TrimSpace(val))
	return v == "" || v == "semua" || strings.HasPrefix(v, "semua ")
}

func parseYearFilter(val string) int {
	v := strings.TrimSpace(val)
	if isAllFilter(v) {
		return 0
	}
	v = strings.TrimPrefix(strings.ToLower(v), "tahun")
	v = strings.TrimSpace(v)
	yr, err := strconv.Atoi(v)
	if err != nil {
		return 0
	}
	return yr
}

// applyAlumniFilter joins users, periode_evaluasis, jenis_pelatihans on alumni_evaluasis (alias ae)
func (r *GormLaporanRepository) filteredAlumniQuery(ctx context.Context, filter domain.RekapFilter) *gorm.DB {
	q := r.db.WithContext(ctx).
		Table("alumni_evaluasis ae").
		Joins("JOIN users u ON u.id = ae.pegawai_id").
		Joins("JOIN periode_evaluasis pe ON pe.id = ae.periode_id").
		Joins("JOIN jenis_pelatihans jp ON jp.id = ae.pelatihan_id")

	if !isAllFilter(filter.PeriodeID) {
		p := strings.TrimSpace(filter.PeriodeID)
		q = q.Where("(ae.periode_id = ? OR LOWER(pe.nama) = LOWER(?))", p, p)
	}
	if !isAllFilter(filter.Pelatihan) {
		p := strings.TrimSpace(filter.Pelatihan)
		q = q.Where("(ae.pelatihan_id = ? OR LOWER(jp.nama) = LOWER(?) OR LOWER(jp.nama) LIKE LOWER(?))", p, p, "%"+p+"%")
	}
	if yr := parseYearFilter(filter.Tahun); yr > 0 {
		q = q.Where("EXTRACT(YEAR FROM pe.start_date) = ?", yr)
	}
	if !isAllFilter(filter.UnitKerja) {
		uk := strings.TrimSpace(filter.UnitKerja)
		q = q.Where("LOWER(u.unit_kerja) = LOWER(?)", uk)
	}
	if s := strings.TrimSpace(filter.Search); s != "" {
		like := "%" + strings.ToLower(s) + "%"
		q = q.Where("(LOWER(u.full_name) LIKE ? OR LOWER(u.nip) LIKE ? OR LOWER(u.jabatan) LIKE ? OR LOWER(u.unit_kerja) LIKE ?)", like, like, like, like)
	}

	return q
}

func (r *GormLaporanRepository) getFilteredAlumniIDs(ctx context.Context, filter domain.RekapFilter) ([]string, error) {
	var ids []string
	err := r.filteredAlumniQuery(ctx, filter).Pluck("ae.id", &ids).Error
	return ids, err
}

func (r *GormLaporanRepository) GetDashboardMetrics(ctx context.Context, year string) (*domain.DashboardMetrics, error) {
	var totalAlumni int64
	var berjalan int64
	var selesai int64
	var tertunda int64

	r.db.WithContext(ctx).Model(&periodedomain.AlumniEvaluasi{}).Count(&totalAlumni)
	r.db.WithContext(ctx).Model(&periodedomain.PeriodeEvaluasi{}).Where("status = ?", "Berjalan").Count(&berjalan)
	r.db.WithContext(ctx).Model(&periodedomain.PenugasanPenilai{}).Where("status = ?", "Selesai").Count(&selesai)
	r.db.WithContext(ctx).Model(&periodedomain.PenugasanPenilai{}).Where("status != ?", "Selesai").Count(&tertunda)

	totalPenugasan := selesai + tertunda
	tingkatPengisian := 0.0
	if totalPenugasan > 0 {
		tingkatPengisian = math.Round((float64(selesai)/float64(totalPenugasan))*1000.0) / 10.0
	}

	var avgRow struct {
		Val float64
	}
	_ = r.db.WithContext(ctx).
		Table("penilaian_jawabans pj").
		Select("COALESCE(AVG(pj.skor), 0) AS val").
		Joins("JOIN penugasan_penilais pp ON pp.id = pj.penugasan_id").
		Where("pp.kategori != ?", "D").
		Scan(&avgRow).Error

	return &domain.DashboardMetrics{
		TotalAlumni:       totalAlumni,
		EvaluasiBerjalan:  berjalan,
		PenilaianSelesai:  selesai,
		PenilaianTertunda: tertunda,
		TingkatPengisian:  tingkatPengisian,
		IndeksRataRata:    round2(avgRow.Val),
	}, nil
}

func (r *GormLaporanRepository) GetFilterOptions(ctx context.Context) (*domain.RekapFilterOptions, error) {
	var pelatihans []string
	_ = r.db.WithContext(ctx).
		Table("jenis_pelatihans").
		Order("nama ASC").
		Pluck("nama", &pelatihans).Error

	var unitKerjas []string
	_ = r.db.WithContext(ctx).
		Table("alumni_evaluasis ae").
		Joins("JOIN users u ON u.id = ae.pegawai_id").
		Where("TRIM(COALESCE(u.unit_kerja, '')) != ''").
		Distinct("u.unit_kerja").
		Order("u.unit_kerja ASC").
		Pluck("u.unit_kerja", &unitKerjas).Error

	var periodes []string
	_ = r.db.WithContext(ctx).
		Table("periode_evaluasis").
		Order("start_date DESC").
		Pluck("nama", &periodes).Error

	var rawYears []int
	_ = r.db.WithContext(ctx).
		Table("periode_evaluasis").
		Select("DISTINCT EXTRACT(YEAR FROM start_date)::int AS yr").
		Order("yr DESC").
		Pluck("yr", &rawYears).Error

	tahunOpts := make([]string, 0, len(rawYears))
	for _, y := range rawYears {
		if y > 0 {
			tahunOpts = append(tahunOpts, fmt.Sprintf("Tahun %d", y))
		}
	}

	return &domain.RekapFilterOptions{
		Pelatihan: pelatihans,
		Tahun:     tahunOpts,
		UnitKerja: unitKerjas,
		Periode:   periodes,
	}, nil
}

func (r *GormLaporanRepository) GetRekapStats(ctx context.Context, filter domain.RekapFilter) (*domain.RekapStats, error) {
	maxScale := r.getMaxScale(ctx)
	alumniIDs, err := r.getFilteredAlumniIDs(ctx, filter)
	if err != nil {
		return nil, err
	}

	totalAlumni := len(alumniIDs)

	var alumniDievaluasi int64
	var selesaiPenugasan int64
	var totalPenugasan int64
	var avgIndeks float64

	if totalAlumni > 0 {
		// Distinct alumni who have at least 1 completed penugasan
		_ = r.db.WithContext(ctx).
			Model(&periodedomain.PenugasanPenilai{}).
			Where("alumni_id IN ? AND status = ?", alumniIDs, "Selesai").
			Distinct("alumni_id").
			Count(&alumniDievaluasi).Error

		_ = r.db.WithContext(ctx).
			Model(&periodedomain.PenugasanPenilai{}).
			Where("alumni_id IN ? AND status = ?", alumniIDs, "Selesai").
			Count(&selesaiPenugasan).Error

		_ = r.db.WithContext(ctx).
			Model(&periodedomain.PenugasanPenilai{}).
			Where("alumni_id IN ?", alumniIDs).
			Count(&totalPenugasan).Error

		var avgRow struct {
			Val float64
		}
		_ = r.db.WithContext(ctx).
			Table("penilaian_jawabans pj").
			Select("COALESCE(AVG(pj.skor), 0) AS val").
			Joins("JOIN penugasan_penilais pp ON pp.id = pj.penugasan_id").
			Where("pp.alumni_id IN ? AND pp.kategori != ?", alumniIDs, "D").
			Scan(&avgRow).Error
		avgIndeks = round2(avgRow.Val)
	}

	// Count periodes matching pelatihan/tahun filter
	perQuery := r.db.WithContext(ctx).
		Table("periode_evaluasis pe").
		Joins("JOIN jenis_pelatihans jp ON jp.id = pe.pelatihan_id")
	if !isAllFilter(filter.PeriodeID) {
		p := strings.TrimSpace(filter.PeriodeID)
		perQuery = perQuery.Where("(pe.id = ? OR LOWER(pe.nama) = LOWER(?))", p, p)
	}
	if !isAllFilter(filter.Pelatihan) {
		p := strings.TrimSpace(filter.Pelatihan)
		perQuery = perQuery.Where("(pe.pelatihan_id = ? OR LOWER(jp.nama) = LOWER(?) OR LOWER(jp.nama) LIKE LOWER(?))", p, p, "%"+p+"%")
	}
	if yr := parseYearFilter(filter.Tahun); yr > 0 {
		perQuery = perQuery.Where("EXTRACT(YEAR FROM pe.start_date) = ?", yr)
	}

	type perRow struct {
		ID            string
		Nama          string
		PelatihanNama string
	}
	var perRows []perRow
	_ = perQuery.Select("pe.id, pe.nama, jp.nama AS pelatihan_nama").Order("pe.start_date DESC").Scan(&perRows).Error

	seenPel := make(map[string]bool)
	pelNames := make([]string, 0, len(perRows))
	for _, pr := range perRows {
		label := strings.TrimSpace(pr.PelatihanNama)
		if label == "" {
			label = pr.Nama
		}
		if !seenPel[label] {
			seenPel[label] = true
			pelNames = append(pelNames, label)
		}
	}
	periodeListStr := "Belum ada periode"
	if len(pelNames) > 0 {
		periodeListStr = strings.Join(pelNames, " · ")
	}

	rate := 0.0
	if totalPenugasan > 0 {
		rate = math.Round((float64(selesaiPenugasan)/float64(totalPenugasan))*1000.0) / 10.0
	}

	trenStr := fmt.Sprintf("%d dari %d penilai selesai", selesaiPenugasan, totalPenugasan)
	if totalPenugasan == 0 {
		trenStr = "Belum ada penugasan"
	}

	return &domain.RekapStats{
		AlumniDievaluasi: int(alumniDievaluasi),
		AlumniTotal:      totalAlumni,
		IndeksRataRata:   avgIndeks,
		IndeksKategori:   kategoriNilaiFromIndeks(avgIndeks, maxScale),
		TingkatPengisian: rate,
		TrenPengisian:    trenStr,
		PeriodeCount:     len(perRows),
		PeriodeListStr:   periodeListStr,
		MaxScale:         maxScale,
	}, nil
}

func classifyPelatihanBucket(pelatihanID, pelatihanNama string) string {
	id := strings.ToLower(strings.TrimSpace(pelatihanID))
	nama := strings.ToLower(strings.TrimSpace(pelatihanNama))
	switch {
	case id == "pel-1" || strings.Contains(nama, "latsar"):
		return "latsar"
	case id == "pel-2" || strings.Contains(nama, "ecm") || strings.Contains(nama, "coaching"):
		return "ecm"
	case id == "pel-3" || strings.Contains(nama, "pka") || strings.Contains(nama, "kepemimpinan"):
		return "pka"
	default:
		return "other"
	}
}

func (r *GormLaporanRepository) GetFokusList(ctx context.Context, filter domain.RekapFilter) ([]domain.FokusEvaluasiItem, error) {
	// Fetch canonical non-open-ended fokus_evaluasis ordered by number
	var fokusRows []instrumendomain.FokusEvaluasi
	_ = r.db.WithContext(ctx).
		Where("is_isian_terbuka = false").
		Order("number ASC, id ASC").
		Find(&fokusRows).Error

	// Deduplicate by fokus number (in case multiple pelatihans define fokus 1..5)
	type fokusMeta struct {
		Number int
		ID     string
		Label  string
	}
	byNumber := make(map[int]fokusMeta)
	var numbers []int
	for _, f := range fokusRows {
		if _, exists := byNumber[f.Number]; !exists {
			byNumber[f.Number] = fokusMeta{
				Number: f.Number,
				ID:     f.ID,
				Label:  stripLeadingNumber(f.Title),
			}
			numbers = append(numbers, f.Number)
		}
	}
	sort.Ints(numbers)

	alumniIDs, err := r.getFilteredAlumniIDs(ctx, filter)
	if err != nil {
		return nil, err
	}

	type scoreRow struct {
		FokusNumber   int
		PelatihanID   string
		PelatihanNama string
		AvgSkor       float64
		Cnt           int64
	}
	var scoreRows []scoreRow
	if len(alumniIDs) > 0 {
		_ = r.db.WithContext(ctx).
			Table("penilaian_jawabans pj").
			Select("fe.number AS fokus_number, ae.pelatihan_id AS pelatihan_id, jp.nama AS pelatihan_nama, AVG(pj.skor) AS avg_skor, COUNT(pj.id) AS cnt").
			Joins("JOIN penugasan_penilais pp ON pp.id = pj.penugasan_id").
			Joins("JOIN alumni_evaluasis ae ON ae.id = pp.alumni_id").
			Joins("JOIN jenis_pelatihans jp ON jp.id = ae.pelatihan_id").
			Joins("JOIN butir_pertanyaans bp ON bp.id = pj.butir_id").
			Joins("JOIN fokus_evaluasis fe ON fe.id = bp.fokus_id").
			Where("pp.alumni_id IN ? AND pp.kategori != ? AND fe.is_isian_terbuka = false", alumniIDs, "D").
			Group("fe.number, ae.pelatihan_id, jp.nama").
			Scan(&scoreRows).Error
	}

	type agg struct {
		latsarSum float64
		latsarCnt int64
		ecmSum    float64
		ecmCnt    int64
		pkaSum    float64
		pkaCnt    int64
		allSum    float64
		allCnt    int64
	}
	aggByNum := make(map[int]*agg)
	for _, sr := range scoreRows {
		a, ok := aggByNum[sr.FokusNumber]
		if !ok {
			a = &agg{}
			aggByNum[sr.FokusNumber] = a
		}
		bucket := classifyPelatihanBucket(sr.PelatihanID, sr.PelatihanNama)
		weighted := sr.AvgSkor * float64(sr.Cnt)
		a.allSum += weighted
		a.allCnt += sr.Cnt
		switch bucket {
		case "latsar":
			a.latsarSum += weighted
			a.latsarCnt += sr.Cnt
		case "ecm":
			a.ecmSum += weighted
			a.ecmCnt += sr.Cnt
		case "pka":
			a.pkaSum += weighted
			a.pkaCnt += sr.Cnt
		}
	}

	results := make([]domain.FokusEvaluasiItem, 0, len(numbers))
	for _, num := range numbers {
		meta := byNumber[num]
		item := domain.FokusEvaluasiItem{
			ID:    meta.ID,
			Label: meta.Label,
		}
		if a, ok := aggByNum[num]; ok {
			if a.latsarCnt > 0 {
				item.Latsar = round2(a.latsarSum / float64(a.latsarCnt))
			}
			if a.ecmCnt > 0 {
				item.ECM = round2(a.ecmSum / float64(a.ecmCnt))
			}
			if a.pkaCnt > 0 {
				item.PKA = round2(a.pkaSum / float64(a.pkaCnt))
			}
			if a.allCnt > 0 {
				item.RataRata = round2(a.allSum / float64(a.allCnt))
			}
		}
		results = append(results, item)
	}

	return results, nil
}

func (r *GormLaporanRepository) GetHambatanList(ctx context.Context, filter domain.RekapFilter) ([]domain.HambatanItem, error) {
	alumniIDs, err := r.getFilteredAlumniIDs(ctx, filter)
	if err != nil {
		return nil, err
	}
	if len(alumniIDs) == 0 {
		return []domain.HambatanItem{}, nil
	}

	type hambatanRow struct {
		Kategori string
		Cnt      int
	}
	var rows []hambatanRow
	_ = r.db.WithContext(ctx).
		Table("penilaian_jawaban_terbukas pjt").
		Select("COALESCE(NULLIF(TRIM(pjt.kategori_hambatan), ''), 'Lainnya / Belum dikategorikan') AS kategori, COUNT(*) AS cnt").
		Joins("JOIN penugasan_penilais pp ON pp.id = pjt.penugasan_id").
		Where("pp.alumni_id IN ? AND TRIM(COALESCE(pjt.jawaban, '')) != ''", alumniIDs).
		Group("COALESCE(NULLIF(TRIM(pjt.kategori_hambatan), ''), 'Lainnya / Belum dikategorikan')").
		Order("cnt DESC, kategori ASC").
		Scan(&rows).Error

	if len(rows) == 0 {
		return []domain.HambatanItem{}, nil
	}

	total := 0
	maxCnt := 0
	for _, row := range rows {
		total += row.Cnt
		if row.Cnt > maxCnt {
			maxCnt = row.Cnt
		}
	}

	results := make([]domain.HambatanItem, 0, len(rows))
	for i, row := range rows {
		pct := 0
		if total > 0 {
			pct = int(math.Round((float64(row.Cnt) / float64(total)) * 100.0))
		}
		barW := 0
		if maxCnt > 0 {
			barW = int(math.Round((float64(row.Cnt) / float64(maxCnt)) * 100.0))
		}
		results = append(results, domain.HambatanItem{
			ID:              fmt.Sprintf("hambatan-%d", i+1),
			Label:           row.Kategori,
			Count:           row.Cnt,
			Percentage:      pct,
			BarWidthPercent: barW,
		})
	}

	return results, nil
}

func (r *GormLaporanRepository) GetUnitKerjaHeatmap(ctx context.Context, filter domain.RekapFilter) ([]domain.UnitKerjaHeatmapRow, error) {
	type unitCountRow struct {
		UnitKerja   string
		AlumniCount int
	}
	var unitRows []unitCountRow
	_ = r.filteredAlumniQuery(ctx, filter).
		Select("COALESCE(NULLIF(TRIM(u.unit_kerja), ''), 'Unit Kerja Tidak Diketahui') AS unit_kerja, COUNT(DISTINCT ae.id) AS alumni_count").
		Group("COALESCE(NULLIF(TRIM(u.unit_kerja), ''), 'Unit Kerja Tidak Diketahui')").
		Order("alumni_count DESC, unit_kerja ASC").
		Scan(&unitRows).Error

	if len(unitRows) == 0 {
		return []domain.UnitKerjaHeatmapRow{}, nil
	}

	alumniIDs, err := r.getFilteredAlumniIDs(ctx, filter)
	if err != nil {
		return nil, err
	}

	type unitFokusScore struct {
		UnitKerja   string
		FokusNumber int
		AvgSkor     float64
	}
	var scoreRows []unitFokusScore
	if len(alumniIDs) > 0 {
		_ = r.db.WithContext(ctx).
			Table("penilaian_jawabans pj").
			Select("COALESCE(NULLIF(TRIM(u.unit_kerja), ''), 'Unit Kerja Tidak Diketahui') AS unit_kerja, fe.number AS fokus_number, AVG(pj.skor) AS avg_skor").
			Joins("JOIN penugasan_penilais pp ON pp.id = pj.penugasan_id").
			Joins("JOIN alumni_evaluasis ae ON ae.id = pp.alumni_id").
			Joins("JOIN users u ON u.id = ae.pegawai_id").
			Joins("JOIN butir_pertanyaans bp ON bp.id = pj.butir_id").
			Joins("JOIN fokus_evaluasis fe ON fe.id = bp.fokus_id").
			Where("pp.alumni_id IN ? AND pp.kategori != ? AND fe.is_isian_terbuka = false", alumniIDs, "D").
			Group("COALESCE(NULLIF(TRIM(u.unit_kerja), ''), 'Unit Kerja Tidak Diketahui'), fe.number").
			Scan(&scoreRows).Error
	}

	scoreMap := make(map[string]map[int]float64)
	for _, sr := range scoreRows {
		if _, ok := scoreMap[sr.UnitKerja]; !ok {
			scoreMap[sr.UnitKerja] = make(map[int]float64)
		}
		scoreMap[sr.UnitKerja][sr.FokusNumber] = round2(sr.AvgSkor)
	}

	results := make([]domain.UnitKerjaHeatmapRow, 0, len(unitRows))
	for i, ur := range unitRows {
		scores := scoreMap[ur.UnitKerja]
		f1 := scores[1]
		f2 := scores[2]
		f3 := scores[3]
		f4 := scores[4]
		f5 := scores[5]

		var sum float64
		var cnt int
		for _, v := range []float64{f1, f2, f3, f4, f5} {
			if v > 0 {
				sum += v
				cnt++
			}
		}
		rata := 0.0
		if cnt > 0 {
			rata = round2(sum / float64(cnt))
		}

		results = append(results, domain.UnitKerjaHeatmapRow{
			ID:               fmt.Sprintf("uk-%d", i+1),
			UnitKerja:        ur.UnitKerja,
			Relevansi:        f1,
			Dukungan:         f2,
			Sikap:            f3,
			Ketepatan:        f4,
			Manfaat:          f5,
			RataRata:         rata,
			AlumniCount:      ur.AlumniCount,
			IsUnderThreshold: ur.AlumniCount < 3 && rata == 0,
		})
	}

	return results, nil
}

func (r *GormLaporanRepository) computeAlumniIndeksPihakLain(ctx context.Context, alumniID string) float64 {
	var avg struct {
		Val float64
	}
	err := r.db.WithContext(ctx).
		Table("penilaian_jawabans pj").
		Select("COALESCE(AVG(pj.skor), 0) AS val").
		Joins("JOIN penugasan_penilais pp ON pp.id = pj.penugasan_id").
		Where("pp.alumni_id = ? AND pp.kategori != ?", alumniID, "D").
		Scan(&avg).Error
	if err != nil {
		return 0
	}
	return round2(avg.Val)
}

func (r *GormLaporanRepository) GetHasilIndividuList(ctx context.Context, filter domain.RekapFilter) ([]domain.AlumniHasilIndividu, error) {
	maxScale := r.getMaxScale(ctx)

	type alumniRow struct {
		ID            string
		FullName      string
		NIP           string
		Jabatan       string
		PeriodeNama   string
		PelatihanNama string
	}
	var rows []alumniRow
	err := r.filteredAlumniQuery(ctx, filter).
		Select("ae.id AS id, u.full_name AS full_name, u.nip AS nip, u.jabatan AS jabatan, pe.nama AS periode_nama, jp.nama AS pelatihan_nama").
		Order("ae.created_at DESC").
		Scan(&rows).Error
	if err != nil {
		return nil, err
	}

	results := make([]domain.AlumniHasilIndividu, 0, len(rows))
	for _, row := range rows {
		periodeLabel := row.PeriodeNama
		if periodeLabel == "" {
			periodeLabel = row.PelatihanNama
		}

		var selCount int64
		var totCount int64
		r.db.WithContext(ctx).Model(&periodedomain.PenugasanPenilai{}).Where("alumni_id = ? AND status = ?", row.ID, "Selesai").Count(&selCount)
		r.db.WithContext(ctx).Model(&periodedomain.PenugasanPenilai{}).Where("alumni_id = ?", row.ID).Count(&totCount)

		status := "Belum Mulai"
		if selCount == totCount && totCount > 0 {
			status = "Selesai"
		} else if selCount > 0 {
			status = "Sebagian"
		}

		indeks := r.computeAlumniIndeksPihakLain(ctx, row.ID)

		results = append(results, domain.AlumniHasilIndividu{
			ID:             row.ID,
			Nama:           row.FullName,
			NIP:            row.NIP,
			Jabatan:        row.Jabatan,
			Periode:        periodeLabel,
			PenilaiSelesai: int(selCount),
			PenilaiTotal:   int(totCount),
			Indeks:         indeks,
			KategoriNilai:  kategoriNilaiFromIndeks(indeks, maxScale),
			Status:         status,
		})
	}

	return results, nil
}

func (r *GormLaporanRepository) GetDetailIndividu(ctx context.Context, alumniID string) (*domain.AlumniDetailData, error) {
	maxScale := r.getMaxScale(ctx)

	var alm periodedomain.AlumniEvaluasi
	if alumniID == "" || alumniID == "default" || alumniID == "first" {
		if err := r.db.WithContext(ctx).Order("created_at ASC").First(&alm).Error; err != nil {
			return nil, sharederrors.ErrAlumniNotFound
		}
	} else {
		if err := r.db.WithContext(ctx).First(&alm, "id = ?", alumniID).Error; err != nil {
			return nil, sharederrors.ErrAlumniNotFound
		}
	}

	var user userdomain.User
	_ = r.db.WithContext(ctx).First(&user, "id = ?", alm.PegawaiID).Error

	var per periodedomain.PeriodeEvaluasi
	_ = r.db.WithContext(ctx).First(&per, "id = ?", alm.PeriodeID).Error

	var penugasanList []periodedomain.PenugasanPenilai
	_ = r.db.WithContext(ctx).Where("alumni_id = ?", alm.ID).Find(&penugasanList).Error

	selCount := 0
	totCount := len(penugasanList)
	var latestUpdate time.Time
	for _, pen := range penugasanList {
		if pen.Status == "Selesai" {
			selCount++
		}
		if pen.SubmittedAt != nil && pen.SubmittedAt.After(latestUpdate) {
			latestUpdate = *pen.SubmittedAt
		} else if pen.UpdatedAt.After(latestUpdate) {
			latestUpdate = pen.UpdatedAt
		}
	}

	terakhirLabel := "Belum ada penilaian masuk"
	if !latestUpdate.IsZero() {
		terakhirLabel = latestUpdate.Format("2 Jan 2006, 15:04 WIB")
	}

	// Fetch real Fokus Evaluasi for this alumni's pelatihan (fallback to pel-1 if UseInstrumenInti or empty)
	var fokusList []instrumendomain.FokusEvaluasi
	_ = r.db.WithContext(ctx).Where("pelatihan_id = ? AND is_isian_terbuka = false", alm.PelatihanID).Order("number ASC").Find(&fokusList).Error
	if len(fokusList) == 0 {
		_ = r.db.WithContext(ctx).Where("pelatihan_id = 'pel-1' AND is_isian_terbuka = false").Order("number ASC").Find(&fokusList).Error
	}

	// Query real scores aggregated by fokus_id and kategori from penilaian_jawabans
	type scoreRow struct {
		FokusID  string
		Kategori string
		AvgSkor  float64
	}
	var scoreRows []scoreRow
	_ = r.db.WithContext(ctx).
		Table("penilaian_jawabans pj").
		Select("bp.fokus_id AS fokus_id, pp.kategori AS kategori, AVG(pj.skor) AS avg_skor").
		Joins("JOIN penugasan_penilais pp ON pp.id = pj.penugasan_id").
		Joins("JOIN butir_pertanyaans bp ON bp.id = pj.butir_id").
		Where("pp.alumni_id = ?", alm.ID).
		Group("bp.fokus_id, pp.kategori").
		Scan(&scoreRows).Error

	scoreMap := make(map[string]map[string]float64)
	for _, row := range scoreRows {
		if _, ok := scoreMap[row.FokusID]; !ok {
			scoreMap[row.FokusID] = make(map[string]float64)
		}
		scoreMap[row.FokusID][row.Kategori] = round2(row.AvgSkor)
	}

	radarScores := make([]domain.RadarFokusScore, 0, len(fokusList))
	rincianFokus := make([]domain.RincianFokusItem, 0, len(fokusList))

	var sumDiri, sumOther float64
	var cntDiri, cntOther int

	for idx, f := range fokusList {
		catScores := scoreMap[f.ID]
		diri := catScores["D"]
		atasan := catScores["A"]

		var rekanPtr *float64
		if v, ok := catScores["R"]; ok && v > 0 {
			vv := v
			rekanPtr = &vv
		}
		var bawahanPtr *float64
		if v, ok := catScores["B"]; ok && v > 0 {
			vv := v
			bawahanPtr = &vv
		}

		var otherSum float64
		var otherCnt int
		for _, k := range []string{"A", "R", "B"} {
			if v, ok := catScores[k]; ok && v > 0 {
				otherSum += v
				otherCnt++
			}
		}
		pihakLain := 0.0
		if otherCnt > 0 {
			pihakLain = round2(otherSum / float64(otherCnt))
		}

		if diri > 0 {
			sumDiri += diri
			cntDiri++
		}
		if pihakLain > 0 {
			sumOther += pihakLain
			cntOther++
		}

		selisih := 0.0
		if diri > 0 && pihakLain > 0 {
			selisih = round2(diri - pihakLain)
		}

		selisihType := "neutral"
		switch {
		case selisih >= 0.30:
			selisihType = "pos-high"
		case selisih >= 0.10:
			selisihType = "pos-low"
		case selisih <= -0.10:
			selisihType = "neg"
		}

		cleanTitle := stripLeadingNumber(f.Title)
		shortLabel := cleanTitle
		if words := strings.Fields(cleanTitle); len(words) > 2 {
			shortLabel = strings.Join(words[:2], " ")
		}

		radarScores = append(radarScores, domain.RadarFokusScore{
			ID:         f.ID,
			Label:      cleanTitle,
			ShortLabel: shortLabel,
			Diri:       diri,
			PihakLain:  pihakLain,
		})

		rincianFokus = append(rincianFokus, domain.RincianFokusItem{
			ID:          f.ID,
			Fokus:       fmt.Sprintf("%d. %s", idx+1, cleanTitle),
			Diri:        diri,
			Atasan:      atasan,
			Rekan:       rekanPtr,
			Bawahan:     bawahanPtr,
			PihakLain:   pihakLain,
			Selisih:     selisih,
			SelisihType: selisihType,
		})
	}

	indeksPihakLain := 0.0
	if cntOther > 0 {
		indeksPihakLain = round2(sumOther / float64(cntOther))
	}
	penilaianDiri := 0.0
	if cntDiri > 0 {
		penilaianDiri = round2(sumDiri / float64(cntDiri))
	}

	// Real cohort average & percentile across same periode
	type cohortAlumniScore struct {
		AlumniID string
		AvgSkor  float64
	}
	var cohortScores []cohortAlumniScore
	_ = r.db.WithContext(ctx).
		Table("penilaian_jawabans pj").
		Select("pp.alumni_id AS alumni_id, AVG(pj.skor) AS avg_skor").
		Joins("JOIN penugasan_penilais pp ON pp.id = pj.penugasan_id").
		Where("pp.periode_id = ? AND pp.kategori != ?", alm.PeriodeID, "D").
		Group("pp.alumni_id").
		Scan(&cohortScores).Error

	rataAngkatan := 0.0
	persentil := 0
	if len(cohortScores) > 0 {
		var totalCohort float64
		belowOrEqual := 0
		for _, cs := range cohortScores {
			totalCohort += cs.AvgSkor
			if indeksPihakLain > 0 && cs.AvgSkor <= indeksPihakLain {
				belowOrEqual++
			}
		}
		rataAngkatan = round2(totalCohort / float64(len(cohortScores)))
		if indeksPihakLain > 0 {
			persentil = int(math.Round((float64(belowOrEqual) / float64(len(cohortScores))) * 100.0))
		}
	}

	// Fetch real open-ended quotes from penilaian_jawaban_terbukas
	type openRow struct {
		ID            string
		Jawaban       string
		KategoriLabel string
	}
	var openRows []openRow
	_ = r.db.WithContext(ctx).
		Table("penilaian_jawaban_terbukas pjt").
		Select("pjt.id::text AS id, pjt.jawaban AS jawaban, pp.kategori_label AS kategori_label").
		Joins("JOIN penugasan_penilais pp ON pp.id = pjt.penugasan_id").
		Where("pp.alumni_id = ?", alm.ID).
		Order("pjt.created_at DESC").
		Scan(&openRows).Error

	kutipan := make([]domain.KutipanHambatanItem, 0, len(openRows))
	for _, row := range openRows {
		if strings.TrimSpace(row.Jawaban) == "" {
			continue
		}
		sumber := row.KategoriLabel
		if sumber == "" {
			sumber = "Komentar Penilai"
		}
		kutipan = append(kutipan, domain.KutipanHambatanItem{
			ID:      row.ID,
			Kutipan: row.Jawaban,
			Sumber:  sumber,
		})
	}
	_ = penilaiandomain.PenilaianJawabanTerbuka{}

	selisihTotal := 0.0
	if penilaianDiri > 0 && indeksPihakLain > 0 {
		selisihTotal = round2(penilaianDiri - indeksPihakLain)
	}

	// Build complete recap of all answers from every assigned evaluator
	rekapJawabanPenilai := r.buildRekapJawabanPenilai(ctx, alm.ID, penugasanList)

	return &domain.AlumniDetailData{
		ID:                     alm.ID,
		Nama:                   user.FullName,
		NIP:                    user.NIP,
		Jabatan:                user.Jabatan,
		UnitKerja:              user.UnitKerja,
		Periode:                per.Nama,
		PenilaiSelesai:         selCount,
		PenilaiTotal:           totCount,
		IndeksPihakLain:        indeksPihakLain,
		KategoriPihakLain:      kategoriNilaiFromIndeks(indeksPihakLain, maxScale),
		PenilaianDiri:          penilaianDiri,
		SelisihDiriVsPihakLain: selisihTotal,
		RataRataAngkatan:       rataAngkatan,
		PersentilAngkatan:      persentil,
		TerakhirDiperbarui:     terakhirLabel,
		MaxScale:               maxScale,
		RadarScores:            radarScores,
		RincianFokus:           rincianFokus,
		KutipanHambatan:        kutipan,
		RekapJawabanPenilai:    rekapJawabanPenilai,
	}, nil
}

func kategoriSortRank(k string) int {
	switch strings.ToUpper(strings.TrimSpace(k)) {
	case "D":
		return 1
	case "A":
		return 2
	case "R":
		return 3
	case "B":
		return 4
	default:
		return 5
	}
}

func (r *GormLaporanRepository) buildRekapJawabanPenilai(
	ctx context.Context,
	alumniID string,
	penugasanList []periodedomain.PenugasanPenilai,
) []domain.RekapPenilaiJawaban {
	if len(penugasanList) == 0 {
		return []domain.RekapPenilaiJawaban{}
	}

	// Sort penugasan by D -> A -> R -> B, then created_at ASC
	sorted := make([]periodedomain.PenugasanPenilai, len(penugasanList))
	copy(sorted, penugasanList)
	sort.Slice(sorted, func(i, j int) bool {
		ri, rj := kategoriSortRank(sorted[i].Kategori), kategoriSortRank(sorted[j].Kategori)
		if ri != rj {
			return ri < rj
		}
		return sorted[i].CreatedAt.Before(sorted[j].CreatedAt)
	})

	// 1. Batch fetch penilai user profiles
	userIDs := make([]string, 0, len(sorted))
	for _, p := range sorted {
		userIDs = append(userIDs, p.PenilaiPegawaiID.String())
	}
	var users []userdomain.User
	_ = r.db.WithContext(ctx).Where("id IN ?", userIDs).Find(&users).Error
	userMap := make(map[string]userdomain.User, len(users))
	for _, u := range users {
		userMap[u.ID.String()] = u
	}

	// 2. Batch fetch all Likert answers for this alumni
	type butirAnswerRow struct {
		PenugasanID string
		ButirID     string
		Kode        string
		Pertanyaan  string
		FokusID     string
		FokusNumber int
		FokusTitle  string
		Skor        int
		Catatan     string
	}
	var butirRows []butirAnswerRow
	_ = r.db.WithContext(ctx).
		Table("penilaian_jawabans pj").
		Select("pj.penugasan_id, pj.butir_id, bp.code AS kode, bp.text AS pertanyaan, bp.fokus_id, fe.number AS fokus_number, fe.title AS fokus_title, pj.skor, COALESCE(pj.catatan, '') AS catatan").
		Joins("JOIN penugasan_penilais pp ON pp.id = pj.penugasan_id").
		Joins("JOIN butir_pertanyaans bp ON bp.id = pj.butir_id").
		Joins("LEFT JOIN fokus_evaluasis fe ON fe.id = bp.fokus_id").
		Where("pp.alumni_id = ?", alumniID).
		Order("fe.number ASC, bp.code ASC").
		Scan(&butirRows).Error

	butirByPenugasan := make(map[string][]domain.JawabanButirItem)
	for _, br := range butirRows {
		butirByPenugasan[br.PenugasanID] = append(butirByPenugasan[br.PenugasanID], domain.JawabanButirItem{
			ButirID:    br.ButirID,
			Kode:       br.Kode,
			Pertanyaan: br.Pertanyaan,
			FokusID:    br.FokusID,
			FokusTitle: stripLeadingNumber(br.FokusTitle),
			Skor:       br.Skor,
			Catatan:    strings.TrimSpace(br.Catatan),
		})
	}

	// 3. Batch fetch all open-ended answers for this alumni
	type openAnswerRow struct {
		ID               string
		PenugasanID      string
		FokusTitle       string
		PertanyaanID     string
		PertanyaanText   string
		Jawaban          string
		KategoriHambatan string
	}
	var openRows []openAnswerRow
	_ = r.db.WithContext(ctx).
		Table("penilaian_jawaban_terbukas pjt").
		Select("pjt.id::text AS id, pjt.penugasan_id, COALESCE(fe.title, 'Isian Terbuka') AS fokus_title, pjt.pertanyaan_id, COALESCE(bp.text, '') AS pertanyaan_text, pjt.jawaban, COALESCE(pjt.kategori_hambatan, '') AS kategori_hambatan").
		Joins("JOIN penugasan_penilais pp ON pp.id = pjt.penugasan_id").
		Joins("LEFT JOIN fokus_evaluasis fe ON fe.id = pjt.fokus_id").
		Joins("LEFT JOIN butir_pertanyaans bp ON (bp.id = pjt.pertanyaan_id OR bp.code = pjt.pertanyaan_id)").
		Where("pp.alumni_id = ?", alumniID).
		Order("pjt.created_at ASC").
		Scan(&openRows).Error

	openByPenugasan := make(map[string][]domain.JawabanTerbukaItem)
	for _, or := range openRows {
		if strings.TrimSpace(or.Jawaban) == "" {
			continue
		}
		pertanyaan := strings.TrimSpace(or.PertanyaanText)
		if pertanyaan == "" {
			pertanyaan = fmt.Sprintf("Pertanyaan %s", or.PertanyaanID)
		}
		openByPenugasan[or.PenugasanID] = append(openByPenugasan[or.PenugasanID], domain.JawabanTerbukaItem{
			ID:               or.ID,
			FokusTitle:       stripLeadingNumber(or.FokusTitle),
			Pertanyaan:       pertanyaan,
			Jawaban:          strings.TrimSpace(or.Jawaban),
			KategoriHambatan: strings.TrimSpace(or.KategoriHambatan),
		})
	}

	result := make([]domain.RekapPenilaiJawaban, 0, len(sorted))
	for _, pen := range sorted {
		u := userMap[pen.PenilaiPegawaiID.String()]
		jawabans := butirByPenugasan[pen.ID]
		if jawabans == nil {
			jawabans = []domain.JawabanButirItem{}
		}
		terbukas := openByPenugasan[pen.ID]
		if terbukas == nil {
			terbukas = []domain.JawabanTerbukaItem{}
		}

		avgSkor := 0.0
		if len(jawabans) > 0 {
			sum := 0
			for _, j := range jawabans {
				sum += j.Skor
			}
			avgSkor = round2(float64(sum) / float64(len(jawabans)))
		}

		submittedStr := "Belum diserahkan"
		if pen.SubmittedAt != nil {
			submittedStr = pen.SubmittedAt.Format("2 Jan 2006, 15:04 WIB")
		} else if pen.Status == "Selesai" && pen.AktivitasTerakhir != "" && pen.AktivitasTerakhir != "—" {
			submittedStr = pen.AktivitasTerakhir
		}

		nama := u.FullName
		if nama == "" {
			nama = pen.KategoriLabel
		}

		result = append(result, domain.RekapPenilaiJawaban{
			PenugasanID:    pen.ID,
			PenilaiNama:    nama,
			PenilaiNIP:     u.NIP,
			PenilaiJabatan: u.Jabatan,
			Kategori:       pen.Kategori,
			KategoriLabel:  pen.KategoriLabel,
			Status:         pen.Status,
			SubmittedAt:    submittedStr,
			RataRataSkor:   avgSkor,
			TotalJawaban:   len(jawabans),
			JawabanButir:   jawabans,
			JawabanTerbuka: terbukas,
		})
	}

	return result
}
