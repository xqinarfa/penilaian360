package repository

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
	instrumendomain "github.com/kalanara/evaluasi360-backend/internal/modules/instrumen/domain"
	"github.com/kalanara/evaluasi360-backend/internal/modules/periode/domain"
	userdomain "github.com/kalanara/evaluasi360-backend/internal/modules/user/domain"
	sharederrors "github.com/kalanara/evaluasi360-backend/internal/shared/domain"
)

type GormPeriodeRepository struct {
	db *gorm.DB
}

func NewGormPeriodeRepository(db *gorm.DB) *GormPeriodeRepository {
	_ = db.AutoMigrate(&domain.ScheduleRule{})
	return &GormPeriodeRepository{db: db}
}

func (r *GormPeriodeRepository) GetScheduleRules(ctx context.Context) (*domain.ScheduleRule, error) {
	var rule domain.ScheduleRule
	err := r.db.WithContext(ctx).First(&rule, "id = ?", "default").Error
	if err != nil {
		rule = domain.ScheduleRule{
			ID:                  "default",
			AutoScheduleEnabled: true,
			DelayDaysAfterLms:   90,
			PrepDays:            7,
			DurationDays:        21,
			MinRekanThreshold:   2,
			Reminders:           "H-7,H-3,H-1",
			Channel:             "both",
			UpdatedAt:           time.Now(),
		}
		_ = r.db.WithContext(ctx).Create(&rule).Error
	}
	if rule.Reminders != "" {
		parts := strings.Split(rule.Reminders, ",")
		clean := make([]string, 0, len(parts))
		for _, p := range parts {
			if t := strings.TrimSpace(p); t != "" {
				clean = append(clean, t)
			}
		}
		rule.RemindersList = clean
	} else {
		rule.RemindersList = []string{}
	}
	return &rule, nil
}

func (r *GormPeriodeRepository) UpdateScheduleRules(ctx context.Context, req *domain.UpdateScheduleRuleRequest) (*domain.ScheduleRule, error) {
	delay := req.DelayDaysAfterLms
	if delay <= 0 {
		delay = 90
	}
	prep := req.PrepDays
	if prep <= 0 {
		prep = 7
	}
	duration := req.DurationDays
	if duration <= 0 {
		duration = 21
	}
	minRekan := req.MinRekanThreshold
	if minRekan <= 0 {
		minRekan = 2
	}
	channel := strings.TrimSpace(req.Channel)
	if channel == "" {
		channel = "both"
	}
	remStr := strings.Join(req.Reminders, ",")

	rule := domain.ScheduleRule{
		ID:                  "default",
		AutoScheduleEnabled: req.AutoScheduleEnabled,
		DelayDaysAfterLms:   delay,
		PrepDays:            prep,
		DurationDays:        duration,
		MinRekanThreshold:   minRekan,
		Reminders:           remStr,
		RemindersList:       req.Reminders,
		Channel:             channel,
		UpdatedAt:           time.Now(),
	}

	if err := r.db.WithContext(ctx).Save(&rule).Error; err != nil {
		return nil, err
	}
	return &rule, nil
}

func (r *GormPeriodeRepository) ListPeriode(ctx context.Context) ([]domain.PeriodeItemResponse, error) {
	var list []domain.PeriodeEvaluasi
	if err := r.db.WithContext(ctx).Order("start_date DESC").Find(&list).Error; err != nil {
		return nil, err
	}

	results := make([]domain.PeriodeItemResponse, len(list))
	for i, p := range list {
		var alumniCount int64
		r.db.WithContext(ctx).Model(&domain.AlumniEvaluasi{}).Where("periode_id = ?", p.ID).Count(&alumniCount)

		var pelatihan instrumendomain.JenisPelatihan
		_ = r.db.WithContext(ctx).First(&pelatihan, "id = ?", p.PelatihanID).Error

		masaPengisian := fmt.Sprintf("%s – %s", p.StartDate.Format("2 Jan 2006"), p.EndDate.Format("2 Jan 2006"))

		results[i] = domain.PeriodeItemResponse{
			ID:              p.ID,
			Nama:            p.Nama,
			CreatedAt:       p.CreatedAt.Format("2 Jan 2006"),
			Instrumen:       pelatihan.Nama,
			AlumniCount:     int(alumniCount),
			MasaPengisian:   masaPengisian,
			ProgressPercent: p.ProgressPercent,
			Status:          p.Status,
		}
	}

	return results, nil
}

func (r *GormPeriodeRepository) GetPeriode(ctx context.Context, id string) (*domain.PeriodeItemResponse, error) {
	var p domain.PeriodeEvaluasi
	if err := r.db.WithContext(ctx).First(&p, "id = ?", id).Error; err != nil {
		return nil, sharederrors.ErrPeriodeNotFound
	}

	var alumniCount int64
	r.db.WithContext(ctx).Model(&domain.AlumniEvaluasi{}).Where("periode_id = ?", p.ID).Count(&alumniCount)

	var pelatihan instrumendomain.JenisPelatihan
	_ = r.db.WithContext(ctx).First(&pelatihan, "id = ?", p.PelatihanID).Error

	masaPengisian := fmt.Sprintf("%s – %s", p.StartDate.Format("2 Jan 2006"), p.EndDate.Format("2 Jan 2006"))

	return &domain.PeriodeItemResponse{
		ID:              p.ID,
		Nama:            p.Nama,
		CreatedAt:       p.CreatedAt.Format("2 Jan 2006"),
		Instrumen:       pelatihan.Nama,
		AlumniCount:     int(alumniCount),
		MasaPengisian:   masaPengisian,
		ProgressPercent: p.ProgressPercent,
		Status:          p.Status,
	}, nil
}

func (r *GormPeriodeRepository) CreatePeriode(ctx context.Context, req *domain.CreatePeriodeRequest) (*domain.PeriodeItemResponse, error) {
	newID := req.ID
	if newID == "" {
		newID = fmt.Sprintf("periode-%d", time.Now().UnixNano()%10000)
	}

	start, err := time.Parse("2006-01-02", req.StartDate)
	if err != nil {
		start = time.Now()
	}
	end, err := time.Parse("2006-01-02", req.EndDate)
	if err != nil {
		end = start.AddDate(0, 1, 0)
	}

	status := domain.PeriodeStatus(req.Status)
	if status == "" {
		status = domain.PeriodeTerjadwal
		now := time.Now()
		if now.After(start) && now.Before(end) {
			status = domain.PeriodeBerjalan
		}
	}

	now := time.Now().UTC()
	p := domain.PeriodeEvaluasi{
		ID:              newID,
		Nama:            req.Nama,
		PelatihanID:     req.PelatihanID,
		StartDate:       start,
		EndDate:         end,
		Status:          status,
		ProgressPercent: 0.0,
		CreatedAt:       now,
		UpdatedAt:       now,
	}

	err = r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&p).Error; err != nil {
			return err
		}
		if len(req.AlumniAssignments) > 0 {
			return insertAlumniAssignmentsTx(tx, &p, req.AlumniAssignments, now)
		}
		if len(req.AlumniPegawaiIDs) == 0 {
			return nil
		}
		return insertAlumniAndPenugasanTx(tx, &p, req.AlumniPegawaiIDs, now)
	})
	if err != nil {
		return nil, err
	}

	return r.GetPeriode(ctx, newID)
}

func (r *GormPeriodeRepository) AddAlumniToPeriode(ctx context.Context, periodeID string, pegawaiIDs []string) ([]domain.AlumniItemResponse, error) {
	var p domain.PeriodeEvaluasi
	if err := r.db.WithContext(ctx).First(&p, "id = ?", periodeID).Error; err != nil {
		return nil, sharederrors.ErrPeriodeNotFound
	}

	now := time.Now().UTC()
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		return insertAlumniAndPenugasanTx(tx, &p, pegawaiIDs, now)
	})
	if err != nil {
		return nil, err
	}

	return r.ListAlumniByPeriode(ctx, periodeID)
}

func insertAlumniAndPenugasanTx(tx *gorm.DB, p *domain.PeriodeEvaluasi, pegawaiIDs []string, now time.Time) error {
	// Fetch already-registered pegawai_ids in this periode to prevent duplicates
	var existingPegIDs []string
	_ = tx.Model(&domain.AlumniEvaluasi{}).
		Where("periode_id = ?", p.ID).
		Pluck("pegawai_id", &existingPegIDs).Error

	seenPeg := make(map[string]bool, len(existingPegIDs)+len(pegawaiIDs))
	for _, eid := range existingPegIDs {
		seenPeg[eid] = true
	}

	baseIdx := len(existingPegIDs)
	for offset, rawID := range pegawaiIDs {
		if seenPeg[rawID] {
			continue
		}
		pegUUID, parseErr := uuid.Parse(rawID)
		if parseErr != nil {
			continue
		}
		seenPeg[rawID] = true

		type relRow struct {
			TargetPegawaiID uuid.UUID
			RelasiType      string
		}
		var rels []relRow
		_ = tx.Table("pegawai_relasis").
			Select("target_pegawai_id, relasi_type").
			Where("pegawai_id = ?", pegUUID).
			Scan(&rels).Error

		hasAtasan := false
		rekanCount := 0
		for _, rel := range rels {
			switch rel.RelasiType {
			case "ATASAN":
				hasAtasan = true
			case "REKAN":
				rekanCount++
			}
		}
		totalPenilai := 1 + len(rels)
		isLengkap := hasAtasan && rekanCount >= 2

		almID := fmt.Sprintf("alm-%s-%d-%d", p.ID, baseIdx+offset+1, now.UnixNano()%1000)
		if len(almID) > 50 {
			almID = fmt.Sprintf("alm-%d-%d", now.UnixNano()%100000000, baseIdx+offset+1)
		}
		alm := domain.AlumniEvaluasi{
			ID:                  almID,
			PeriodeID:           p.ID,
			PegawaiID:           pegUUID,
			PelatihanID:         p.PelatihanID,
			SelesaiLmsDate:      p.StartDate.Format("2 Jan 2006"),
			SharingKmsStatus:    "Selesai",
			JatuhTempoDate:      p.EndDate.Format("2 Jan 2006"),
			IsPenilaiLengkap:    isLengkap,
			StatusPenilai:       fmt.Sprintf("%d ditetapkan", totalPenilai),
			BulanPascaPelatihan: 6,
			CreatedAt:           now,
			UpdatedAt:           now,
		}
		if err := tx.Create(&alm).Error; err != nil {
			return err
		}

		// 1. Penugasan Diri Sendiri (D)
		selfPenID := fmt.Sprintf("pen-%s-d", almID)
		if len(selfPenID) > 50 {
			selfPenID = fmt.Sprintf("pen-%d-d", now.UnixNano()%100000000)
		}
		selfPen := domain.PenugasanPenilai{
			ID:                selfPenID,
			PeriodeID:         p.ID,
			AlumniID:          almID,
			PenilaiPegawaiID:  pegUUID,
			Kategori:          "D",
			KategoriLabel:     "Diri Sendiri (Self)",
			Kanal:             "both",
			Status:            "Belum dibuka",
			Deadline:          p.EndDate,
			AktivitasTerakhir: "—",
			PengingatCount:    0,
			CreatedAt:         now,
			UpdatedAt:         now,
		}
		if err := tx.Create(&selfPen).Error; err != nil {
			return err
		}

		// 2. Penugasan Atasan / Rekan / Bawahan from pegawai_relasis
		for rIdx, rel := range rels {
			kat := "R"
			katLabel := "Rekan Kerja (Peer)"
			switch rel.RelasiType {
			case "ATASAN":
				kat = "A"
				katLabel = "Atasan Langsung"
			case "REKAN":
				kat = "R"
				katLabel = "Rekan Kerja (Peer)"
			case "BAWAHAN":
				kat = "B"
				katLabel = "Bawahan Langsung"
			}

			penID := fmt.Sprintf("pen-%s-%d", almID, rIdx+1)
			if len(penID) > 50 {
				penID = fmt.Sprintf("pen-%d-%d", now.UnixNano()%100000000, rIdx+1)
			}
			pen := domain.PenugasanPenilai{
				ID:                penID,
				PeriodeID:         p.ID,
				AlumniID:          almID,
				PenilaiPegawaiID:  rel.TargetPegawaiID,
				Kategori:          kat,
				KategoriLabel:     katLabel,
				Kanal:             "both",
				Status:            "Belum dibuka",
				Deadline:          p.EndDate,
				AktivitasTerakhir: "—",
				PengingatCount:    0,
				CreatedAt:         now,
				UpdatedAt:         now,
			}
			if err := tx.Create(&pen).Error; err != nil {
				return err
			}
		}
	}

	return nil
}

func kategoriLabelForCode(kat string) string {
	switch kat {
	case "D":
		return "Diri Sendiri (Self)"
	case "A":
		return "Atasan Langsung"
	case "B":
		return "Bawahan Langsung"
	default:
		return "Rekan Kerja (Peer)"
	}
}

func insertAlumniAssignmentsTx(tx *gorm.DB, p *domain.PeriodeEvaluasi, assignments []domain.CreatePeriodeAlumniAssignment, now time.Time) error {
	var existingPegIDs []string
	_ = tx.Model(&domain.AlumniEvaluasi{}).
		Where("periode_id = ?", p.ID).
		Pluck("pegawai_id", &existingPegIDs).Error

	seenPeg := make(map[string]bool, len(existingPegIDs)+len(assignments))
	for _, eid := range existingPegIDs {
		seenPeg[eid] = true
	}

	baseIdx := len(existingPegIDs)
	for offset, item := range assignments {
		if seenPeg[item.PegawaiID] {
			continue
		}
		pegUUID, parseErr := uuid.Parse(item.PegawaiID)
		if parseErr != nil {
			continue
		}

		// If no manual penilai provided for this alumni, fallback to auto relasi
		if len(item.Penilai) == 0 {
			if err := insertAlumniAndPenugasanTx(tx, p, []string{item.PegawaiID}, now); err != nil {
				return err
			}
			seenPeg[item.PegawaiID] = true
			baseIdx++
			continue
		}

		seenPeg[item.PegawaiID] = true

		// Deduplicate manual penilai by (pegawaiId, kategori)
		type penKey struct {
			id  uuid.UUID
			kat string
		}
		seenPen := make(map[penKey]bool, len(item.Penilai))
		cleanPenilai := make([]domain.AddPenilaiItem, 0, len(item.Penilai))
		hasAtasan := false
		rekanCount := 0
		for _, pen := range item.Penilai {
			kat := pen.Kategori
			if kat != "D" && kat != "A" && kat != "R" && kat != "B" {
				kat = "R"
			}
			k := penKey{id: pen.PegawaiID, kat: kat}
			if seenPen[k] {
				continue
			}
			seenPen[k] = true
			if kat == "A" {
				hasAtasan = true
			}
			if kat == "R" {
				rekanCount++
			}
			kanal := pen.Kanal
			if kanal == "" {
				kanal = "both"
			}
			cleanPenilai = append(cleanPenilai, domain.AddPenilaiItem{
				PegawaiID: pen.PegawaiID,
				Kategori:  kat,
				Kanal:     kanal,
			})
		}

		totalPenilai := len(cleanPenilai)
		isLengkap := hasAtasan && rekanCount >= 2

		almID := fmt.Sprintf("alm-%s-%d-%d", p.ID, baseIdx+offset+1, now.UnixNano()%1000)
		if len(almID) > 50 {
			almID = fmt.Sprintf("alm-%d-%d", now.UnixNano()%100000000, baseIdx+offset+1)
		}
		alm := domain.AlumniEvaluasi{
			ID:                  almID,
			PeriodeID:           p.ID,
			PegawaiID:           pegUUID,
			PelatihanID:         p.PelatihanID,
			SelesaiLmsDate:      p.StartDate.Format("2 Jan 2006"),
			SharingKmsStatus:    "Selesai",
			JatuhTempoDate:      p.EndDate.Format("2 Jan 2006"),
			IsPenilaiLengkap:    isLengkap,
			StatusPenilai:       fmt.Sprintf("%d ditetapkan", totalPenilai),
			BulanPascaPelatihan: 6,
			CreatedAt:           now,
			UpdatedAt:           now,
		}
		if err := tx.Create(&alm).Error; err != nil {
			return err
		}

		for idx, pen := range cleanPenilai {
			penID := fmt.Sprintf("pen-%s-%d", almID, idx+1)
			if len(penID) > 50 {
				penID = fmt.Sprintf("pen-%d-%d-%d", now.UnixNano()%100000000, offset+1, idx+1)
			}
			rec := domain.PenugasanPenilai{
				ID:                penID,
				PeriodeID:         p.ID,
				AlumniID:          almID,
				PenilaiPegawaiID:  pen.PegawaiID,
				Kategori:          pen.Kategori,
				KategoriLabel:     kategoriLabelForCode(pen.Kategori),
				Kanal:             pen.Kanal,
				Status:            "Belum dibuka",
				Deadline:          p.EndDate,
				AktivitasTerakhir: "—",
				PengingatCount:    0,
				CreatedAt:         now,
				UpdatedAt:         now,
			}
			if err := tx.Create(&rec).Error; err != nil {
				return err
			}
		}
	}

	return nil
}

func (r *GormPeriodeRepository) ListAlumniByPeriode(ctx context.Context, periodeID string) ([]domain.AlumniItemResponse, error) {
	var alumniList []domain.AlumniEvaluasi
	query := r.db.WithContext(ctx).Model(&domain.AlumniEvaluasi{})
	if periodeID != "" {
		query = query.Where("periode_id = ?", periodeID)
	}

	if err := query.Find(&alumniList).Error; err != nil {
		return nil, err
	}

	results := make([]domain.AlumniItemResponse, len(alumniList))
	for i, a := range alumniList {
		var user userdomain.User
		_ = r.db.WithContext(ctx).First(&user, "id = ?", a.PegawaiID).Error

		var pelatihan instrumendomain.JenisPelatihan
		_ = r.db.WithContext(ctx).First(&pelatihan, "id = ?", a.PelatihanID).Error

		var evaluators []domain.PenugasanPenilai
		_ = r.db.WithContext(ctx).Where("alumni_id = ?", a.ID).Find(&evaluators).Error

		evaluatorDetails := make([]domain.EvaluatorDetailResponse, len(evaluators))
		for eIdx, ev := range evaluators {
			var evalUser userdomain.User
			_ = r.db.WithContext(ctx).First(&evalUser, "id = ?", ev.PenilaiPegawaiID).Error
			evaluatorDetails[eIdx] = domain.EvaluatorDetailResponse{
				Role:    ev.KategoriLabel,
				Nama:    evalUser.FullName,
				NIP:     evalUser.NIP,
				Jabatan: evalUser.Jabatan,
				Status:  "Terverifikasi",
			}
		}

		penilaiLabel := a.StatusPenilai
		if penilaiLabel == "" {
			if a.IsPenilaiLengkap {
				penilaiLabel = fmt.Sprintf("%d ditetapkan", len(evaluators))
			} else {
				penilaiLabel = "Belum lengkap"
			}
		}

		results[i] = domain.AlumniItemResponse{
			ID:                  a.ID,
			Nama:                user.FullName,
			NIP:                 user.NIP,
			Pelatihan:           pelatihan.Nama,
			SelesaiLms:          a.SelesaiLmsDate,
			SharingKms:          a.SharingKmsStatus,
			JatuhTempo:          a.JatuhTempoDate,
			Penilai:             penilaiLabel,
			IsPenilaiLengkap:    a.IsPenilaiLengkap,
			UnitKerja:           user.UnitKerja,
			Evaluators:          evaluatorDetails,
			BulanPascaPelatihan: a.BulanPascaPelatihan,
			StatusPenilai:       penilaiLabel,
		}
	}

	return results, nil
}

func (r *GormPeriodeRepository) GetAlumniDetail(ctx context.Context, alumniID string) (*domain.AlumniItemResponse, []domain.PenilaiDetailItemResponse, error) {
	var a domain.AlumniEvaluasi
	if alumniID == "" || alumniID == "default" || alumniID == "first" {
		if err := r.db.WithContext(ctx).Order("created_at ASC").First(&a).Error; err != nil {
			return nil, nil, sharederrors.ErrAlumniNotFound
		}
	} else {
		if err := r.db.WithContext(ctx).First(&a, "id = ?", alumniID).Error; err != nil {
			return nil, nil, sharederrors.ErrAlumniNotFound
		}
	}

	var user userdomain.User
	_ = r.db.WithContext(ctx).First(&user, "id = ?", a.PegawaiID).Error

	var pelatihan instrumendomain.JenisPelatihan
	_ = r.db.WithContext(ctx).First(&pelatihan, "id = ?", a.PelatihanID).Error

	var periode domain.PeriodeEvaluasi
	_ = r.db.WithContext(ctx).First(&periode, "id = ?", a.PeriodeID).Error

	masaPengisian := a.JatuhTempoDate
	if !periode.StartDate.IsZero() && !periode.EndDate.IsZero() {
		masaPengisian = fmt.Sprintf("%s – %s", periode.StartDate.Format("2 Jan 2006"), periode.EndDate.Format("2 Jan 2006"))
	}

	var penugasanList []domain.PenugasanPenilai
	_ = r.db.WithContext(ctx).
		Where("alumni_id = ?", a.ID).
		Order("CASE kategori WHEN 'D' THEN 1 WHEN 'A' THEN 2 WHEN 'R' THEN 3 WHEN 'B' THEN 4 ELSE 5 END, created_at ASC").
		Find(&penugasanList).Error

	penilaiResponses := make([]domain.PenilaiDetailItemResponse, len(penugasanList))
	for i, pen := range penugasanList {
		var penUser userdomain.User
		_ = r.db.WithContext(ctx).First(&penUser, "id = ?", pen.PenilaiPegawaiID).Error

		initials := "ID"
		parts := strings.Fields(penUser.FullName)
		if len(parts) >= 2 {
			initials = strings.ToUpper(string([]rune(parts[0])[:1]) + string([]rune(parts[1])[:1]))
		} else if len(parts) == 1 && len(parts[0]) > 0 {
			initials = strings.ToUpper(string([]rune(parts[0])[:1]))
		}

		penilaiResponses[i] = domain.PenilaiDetailItemResponse{
			ID:                pen.ID,
			Nama:              penUser.FullName,
			NIP:               penUser.NIP,
			Jabatan:           penUser.Jabatan,
			Kategori:          pen.Kategori,
			KategoriLabel:     pen.KategoriLabel,
			Kanal:             pen.Kanal,
			Status:            pen.Status,
			AktivitasTerakhir: pen.AktivitasTerakhir,
			PengingatCount:    pen.PengingatCount,
			AvatarText:        initials,
		}
	}

	alumniResp := &domain.AlumniItemResponse{
		ID:                  a.ID,
		Nama:                user.FullName,
		NIP:                 user.NIP,
		Jabatan:             user.Jabatan,
		PeriodeID:           periode.ID,
		PeriodeNama:         periode.Nama,
		PeriodeStatus:       string(periode.Status),
		MasaPengisian:       masaPengisian,
		Pelatihan:           pelatihan.Nama,
		SelesaiLms:          a.SelesaiLmsDate,
		SharingKms:          a.SharingKmsStatus,
		JatuhTempo:          a.JatuhTempoDate,
		Penilai:             fmt.Sprintf("%d ditetapkan", len(penugasanList)),
		IsPenilaiLengkap:    a.IsPenilaiLengkap,
		UnitKerja:           user.UnitKerja,
		BulanPascaPelatihan: a.BulanPascaPelatihan,
		StatusPenilai:       a.StatusPenilai,
	}

	return alumniResp, penilaiResponses, nil
}

func kategoriLabelFromCode(kat string) string {
	switch strings.ToUpper(strings.TrimSpace(kat)) {
	case "D":
		return "Diri Sendiri (Self)"
	case "A":
		return "Atasan Langsung"
	case "R":
		return "Rekan Kerja (Peer)"
	case "B":
		return "Bawahan Langsung"
	default:
		return "Penilai 360"
	}
}

func (r *GormPeriodeRepository) AddPenilaiBatch(ctx context.Context, alumniID string, items []domain.AddPenilaiItem) ([]domain.PenilaiDetailItemResponse, error) {
	var alm domain.AlumniEvaluasi
	if err := r.db.WithContext(ctx).First(&alm, "id = ?", alumniID).Error; err != nil {
		return nil, sharederrors.ErrAlumniNotFound
	}

	var periode domain.PeriodeEvaluasi
	_ = r.db.WithContext(ctx).First(&periode, "id = ?", alm.PeriodeID).Error
	deadline := periode.EndDate
	if deadline.IsZero() {
		deadline = time.Now().UTC().AddDate(0, 0, 21)
	}

	now := time.Now().UTC()
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var existing []domain.PenugasanPenilai
		_ = tx.Where("alumni_id = ?", alm.ID).Find(&existing).Error

		seen := make(map[string]bool, len(existing))
		for _, e := range existing {
			key := fmt.Sprintf("%s:%s", e.PenilaiPegawaiID.String(), strings.ToUpper(e.Kategori))
			seen[key] = true
		}

		for idx, item := range items {
			kat := strings.ToUpper(strings.TrimSpace(item.Kategori))
			key := fmt.Sprintf("%s:%s", item.PegawaiID.String(), kat)
			if seen[key] {
				continue
			}
			seen[key] = true

			kanal := strings.TrimSpace(item.Kanal)
			if kanal == "" {
				kanal = "both"
			}

			penID := fmt.Sprintf("pen-%d-%d", now.UnixNano()%1000000000, idx+1)
			pen := domain.PenugasanPenilai{
				ID:                penID,
				PeriodeID:         alm.PeriodeID,
				AlumniID:          alm.ID,
				PenilaiPegawaiID:  item.PegawaiID,
				Kategori:          kat,
				KategoriLabel:     kategoriLabelFromCode(kat),
				Kanal:             kanal,
				Status:            "Belum dibuka",
				Deadline:          deadline,
				AktivitasTerakhir: "Baru saja ditugaskan",
				PengingatCount:    0,
				CreatedAt:         now,
				UpdatedAt:         now,
			}
			if err := tx.Create(&pen).Error; err != nil {
				return err
			}
		}

		// Recalculate alumni penilai completeness
		var allPen []domain.PenugasanPenilai
		_ = tx.Where("alumni_id = ?", alm.ID).Find(&allPen).Error
		hasAtasan := false
		rekanCnt := 0
		for _, p := range allPen {
			if p.Kategori == "A" {
				hasAtasan = true
			} else if p.Kategori == "R" {
				rekanCnt++
			}
		}
		alm.IsPenilaiLengkap = hasAtasan && rekanCnt >= 2
		alm.StatusPenilai = fmt.Sprintf("%d ditetapkan", len(allPen))
		alm.UpdatedAt = now
		return tx.Save(&alm).Error
	})
	if err != nil {
		return nil, err
	}

	_, penilaiList, err := r.GetAlumniDetail(ctx, alm.ID)
	if err != nil {
		return nil, err
	}
	return penilaiList, nil
}

func (r *GormPeriodeRepository) GantiPenilai(ctx context.Context, penugasanID string, newPegawaiID uuid.UUID, kanal string) error {
	var pen domain.PenugasanPenilai
	if err := r.db.WithContext(ctx).First(&pen, "id = ?", penugasanID).Error; err != nil {
		return sharederrors.ErrPenugasanNotFound
	}

	pen.PenilaiPegawaiID = newPegawaiID
	if kanal != "" {
		pen.Kanal = kanal
	}
	pen.Status = "Belum dibuka"
	pen.AktivitasTerakhir = "Penilai diganti"
	pen.UpdatedAt = time.Now().UTC()

	return r.db.WithContext(ctx).Save(&pen).Error
}

func (r *GormPeriodeRepository) BatalkanPenugasan(ctx context.Context, penugasanID string, alasan string) error {
	return r.db.WithContext(ctx).Delete(&domain.PenugasanPenilai{}, "id = ?", penugasanID).Error
}

func (r *GormPeriodeRepository) KirimPengingat(ctx context.Context, penugasanID string, kanal string) error {
	var pen domain.PenugasanPenilai
	if err := r.db.WithContext(ctx).First(&pen, "id = ?", penugasanID).Error; err != nil {
		return sharederrors.ErrPenugasanNotFound
	}

	pen.PengingatCount++
	if kanal != "" {
		pen.Kanal = kanal
	}
	pen.AktivitasTerakhir = fmt.Sprintf("Pengingat ke-%d dikirim", pen.PengingatCount)
	pen.UpdatedAt = time.Now().UTC()

	return r.db.WithContext(ctx).Save(&pen).Error
}

func (r *GormPeriodeRepository) ListPenilaianTertunda(ctx context.Context) ([]domain.PenilaianTertundaItemResponse, error) {
	var pendingList []domain.PenugasanPenilai
	err := r.db.WithContext(ctx).Where("status != ?", "Selesai").Find(&pendingList).Error
	if err != nil {
		return nil, err
	}

	results := make([]domain.PenilaianTertundaItemResponse, len(pendingList))
	for i, pen := range pendingList {
		var penUser userdomain.User
		_ = r.db.WithContext(ctx).First(&penUser, "id = ?", pen.PenilaiPegawaiID).Error

		var alm domain.AlumniEvaluasi
		_ = r.db.WithContext(ctx).First(&alm, "id = ?", pen.AlumniID).Error

		var almUser userdomain.User
		_ = r.db.WithContext(ctx).First(&almUser, "id = ?", alm.PegawaiID).Error

		var periode domain.PeriodeEvaluasi
		_ = r.db.WithContext(ctx).First(&periode, "id = ?", pen.PeriodeID).Error

		var pelatihan instrumendomain.JenisPelatihan
		_ = r.db.WithContext(ctx).First(&pelatihan, "id = ?", alm.PelatihanID).Error

		isOverdue := time.Now().After(pen.Deadline)
		deadlineStatus := "Dalam batas waktu"
		if isOverdue {
			days := int(time.Since(pen.Deadline).Hours() / 24)
			deadlineStatus = fmt.Sprintf("Lewat %d hari", days)
		}

		results[i] = domain.PenilaianTertundaItemResponse{
			ID:             pen.ID,
			AlumniID:       pen.AlumniID,
			PeriodeID:      pen.PeriodeID,
			PenilaiNama:    penUser.FullName,
			PenilaiNip:     penUser.NIP,
			AlumniNama:     almUser.FullName,
			AlumniNip:      almUser.NIP,
			Pelatihan:      pelatihan.Nama,
			Kategori:       pen.Kategori,
			KategoriLabel:  pen.KategoriLabel,
			Periode:        periode.Nama,
			Deadline:       pen.Deadline.Format("2 Jan 2006"),
			DeadlineStatus: deadlineStatus,
			IsOverdue:      isOverdue,
			Status:         pen.Status,
			Email:          penUser.Email,
			Phone:          penUser.Phone,
		}
	}

	return results, nil
}

