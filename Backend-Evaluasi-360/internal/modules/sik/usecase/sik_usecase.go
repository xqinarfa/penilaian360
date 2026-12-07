package usecase

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"strings"
	"sync"
	"time"

	"github.com/kalanara/evaluasi360-backend/internal/config"
	pegawaidomain "github.com/kalanara/evaluasi360-backend/internal/modules/pegawai/domain"
	"github.com/kalanara/evaluasi360-backend/internal/modules/sik/domain"
	"github.com/kalanara/evaluasi360-backend/internal/modules/sik/repository"
)

type sikUsecase struct {
	repo       domain.SIKRepository
	cfg        config.SIKConfig
	soapClient *repository.SOAPClient
}

func NewSIKUsecase(repo domain.SIKRepository, cfg config.SIKConfig) domain.SIKUsecase {
	slog.Info("Initializing SIK Usecase",
		"base_url", cfg.BaseURL,
		"username", cfg.Username,
		"password_len", len(cfg.Password),
	)
	return &sikUsecase{
		repo:       repo,
		cfg:        cfg,
		soapClient: repository.NewSOAPClient(cfg.BaseURL, cfg.Username, cfg.Password),
	}
}

func (u *sikUsecase) ListSatuanKerja(ctx context.Context, query string) ([]domain.RefSatuanKerja, error) {
	return u.repo.ListSatuanKerja(ctx, query)
}

func (u *sikUsecase) ListUnitKerja(ctx context.Context, satkerID, query string) ([]domain.RefUnitKerja, error) {
	return u.repo.ListUnitKerja(ctx, satkerID, query)
}

func (u *sikUsecase) ListSubUnitKerja(ctx context.Context, satkerID, unitID, query string) ([]domain.RefSubUnitKerja, error) {
	return u.repo.ListSubUnitKerja(ctx, satkerID, unitID, query)
}

func (u *sikUsecase) mapSOAPToRecord(item repository.SOAPItemPegawai, fallbackUnit string) domain.SIKPegawaiRecord {
	nip := strings.TrimSpace(item.NIP)
	if nip == "" {
		nip = strings.TrimSpace(item.NIK)
	}

	jabatan := strings.TrimSpace(item.JabatanStruktural)
	jenisJabatan := "Struktural"
	if jabatan == "" {
		jabatan = strings.TrimSpace(item.JabatanFungsional)
		jenisJabatan = "Fungsional"
	}
	if jabatan == "" {
		jabatan = "Pelaksana"
		jenisJabatan = "Pelaksana"
	}

	unitKerja := strings.TrimSpace(item.Kantor)
	if unitKerja == "" {
		unitKerja = strings.TrimSpace(fallbackUnit)
	}

	statusKepegawaian := "PNS"
	jp := strings.ToLower(strings.TrimSpace(item.JenisPegawai))
	if strings.Contains(jp, "pppk") {
		statusKepegawaian = "PPPK"
	} else if jp != "" && jp != "pns" {
		statusKepegawaian = "NON_PNS"
	}

	return domain.SIKPegawaiRecord{
		NIP:               nip,
		Nama:              strings.TrimSpace(item.Nama),
		Email:             strings.TrimSpace(item.Email),
		Phone:             strings.TrimSpace(item.Telepon),
		Jabatan:           jabatan,
		JenisJabatan:      jenisJabatan,
		UnitKerja:         unitKerja,
		SubUnitKerja:      strings.TrimSpace(item.Subkantor),
		SubUnitKerjaKode:  strings.TrimSpace(item.KodeSubkantor),
		SatuanKerja:       strings.TrimSpace(item.Unit),
		Pangkat:           strings.TrimSpace(item.Pangkat),
		Golongan:          strings.TrimSpace(item.Golongan),
		Eselon:            strings.TrimSpace(item.Eselon),
		StatusKepegawaian: statusKepegawaian,
		AvatarURL:         strings.TrimSpace(item.Foto),
	}
}

func (u *sikUsecase) resolveKantorInfo(ctx context.Context, input string) (string, string) {
	trimmed := strings.TrimSpace(input)
	lower := strings.ToLower(trimmed)

	if trimmed != "" {
		if unit, err := u.repo.FindUnitKerja(ctx, trimmed); err == nil && unit != nil && len(unit.Kode) == 15 {
			return unit.Kode, unit.Nama
		}
	}

	if len(trimmed) == 15 {
		return trimmed, trimmed
	}

	switch {
	case strings.Contains(lower, "aparatur") || strings.Contains(lower, "pusbang-aparatur"):
		return "008006000000000", "Pusat Pengembangan Sumber Daya Manusia Aparatur Perhubungan"
	case strings.Contains(lower, "darat") || strings.Contains(lower, "pusbang-darat"):
		return "008002000000000", "Pusat Pengembangan Sumber Daya Manusia Perhubungan Darat"
	case strings.Contains(lower, "laut") || strings.Contains(lower, "pusbang-laut"):
		return "008003000000000", "Pusat Pengembangan Sumber Daya Manusia Perhubungan Laut"
	case strings.Contains(lower, "udara") || strings.Contains(lower, "pusbang-udara"):
		return "008004000000000", "Pusat Pengembangan Sumber Daya Manusia Perhubungan Udara"
	case strings.Contains(lower, "sekretariat"):
		return "008001000000000", "Sekretariat Badan Pengembangan Sumber Daya Manusia Perhubungan"
	}

	return "008006000000000", "Pusat Pengembangan Sumber Daya Manusia Aparatur Perhubungan"
}

// SyncInstansi fetches all Kemenhub offices (unit kerja) across all 10 Satuan Kerja codes concurrently from SIK SOAP.
func (u *sikUsecase) SyncInstansi(ctx context.Context, triggeredBy string) (*domain.InstansiSyncResult, error) {
	if u.soapClient == nil {
		return nil, errors.New("SIK SOAP client belum terkonfigurasi")
	}

	startTime := time.Now()
	satkerMap := map[string]struct {
		ID   string
		Nama string
	}{
		"001": {ID: "setjen", Nama: "Sekretariat Jenderal"},
		"002": {ID: "itjen", Nama: "Inspektorat Jenderal"},
		"003": {ID: "hubdat", Nama: "Ditjen Perhubungan Darat"},
		"004": {ID: "hubla", Nama: "Ditjen Perhubungan Laut"},
		"005": {ID: "hubud", Nama: "Ditjen Perhubungan Udara"},
		"006": {ID: "djka", Nama: "Ditjen Perkeretaapian"},
		"007": {ID: "bkt", Nama: "Badan Kebijakan Transportasi"},
		"008": {ID: "bpsdm", Nama: "Badan Pengembangan Sumber Daya Manusia Perhubungan"},
		"009": {ID: "bptj", Nama: "Badan Pengelola Transportasi Jabodetabek"},
		"018": {ID: "djitm", Nama: "Ditjen Integrasi Transportasi dan Multimoda"},
	}

	satkerCodes := []string{"001", "002", "003", "004", "005", "006", "007", "008", "009", "018"}
	type satkerResult struct {
		code    string
		kantors []repository.SOAPItemKantor
		err     error
	}

	resultsChan := make(chan satkerResult, len(satkerCodes))
	var wg sync.WaitGroup

	for _, code := range satkerCodes {
		wg.Add(1)
		go func(c string) {
			defer wg.Done()
			callCtx, cancel := context.WithTimeout(ctx, 30*time.Second)
			defer cancel()
			kantors, err := u.soapClient.GetListDataKantor(callCtx, c)
			resultsChan <- satkerResult{code: c, kantors: kantors, err: err}
		}(code)
	}

	wg.Wait()
	close(resultsChan)

	var totalFetched, inserted, updated, failed int64
	for res := range resultsChan {
		if res.err != nil {
			slog.Warn("Failed to fetch kantor list for satker", "kode_unit", res.code, "error", res.err)
			failed++
			continue
		}
		sInfo := satkerMap[res.code]
		for _, k := range res.kantors {
			cleanKode := strings.TrimSpace(k.KodeKantor)
			cleanNama := strings.TrimSpace(k.NamaKantor)
			if cleanKode == "" || cleanNama == "" {
				continue
			}
			totalFetched++
			unit := &domain.RefUnitKerja{
				ID:              cleanKode,
				Kode:            cleanKode,
				Nama:            cleanNama,
				SatuanKerjaID:   sInfo.ID,
				SatuanKerjaNama: sInfo.Nama,
				Eselon:          strings.TrimSpace(k.Jenis),
				Lokasi:          strings.TrimSpace(k.Alamat),
				Alamat:          strings.TrimSpace(k.Alamat),
			}
			action, err := u.repo.UpsertUnitKerja(ctx, unit)
			if err != nil {
				failed++
				continue
			}
			if action == "INSERT" {
				inserted++
			} else {
				updated++
			}
		}
	}

	totalSatker, _ := u.repo.CountSatuanKerja(ctx)
	totalUnit, _ := u.repo.CountUnitKerja(ctx)
	source := fmt.Sprintf("SIK Kemenhub SOAP (%s)", u.cfg.Username)
	msg := fmt.Sprintf("Sinkronisasi instansi/unit kerja SIK selesai: %d unit kerja (%d baru, %d diperbarui)", totalFetched, inserted, updated)
	status := "SUCCESS"
	if totalFetched == 0 && failed > 0 {
		status = "FAILED"
		msg = "Gagal mengambil daftar instansi dari server SIK Kemenhub"
	}

	historyID, _ := u.repo.RecordSyncHistory(
		ctx,
		"INSTANSI_SYNC",
		status,
		triggeredBy,
		source,
		msg,
		int(totalFetched),
		int(inserted),
		int(updated),
		int(failed),
		time.Since(startTime).Milliseconds(),
		"[]",
	)

	if status == "FAILED" {
		return nil, errors.New(msg)
	}

	return &domain.InstansiSyncResult{
		TotalSatuanKerja: totalSatker,
		TotalUnitKerja:   totalUnit,
		Inserted:         inserted,
		Updated:          updated,
		Source:           source,
		SyncedAt:         time.Now(),
		Message:          msg,
		HistoryID:        historyID,
	}, nil
}

// SyncPegawai synchronizes employees from SIK SOAP for selected offices (up to 5 concurrently).
func (u *sikUsecase) SyncPegawai(ctx context.Context, req domain.SIKSyncRequest) (*domain.SIKSyncResult, error) {
	if u.soapClient == nil {
		return nil, errors.New("SIK SOAP client belum terkonfigurasi")
	}

	startTime := time.Now()
	seen := make(map[string]bool)
	var rawTargets []string

	for _, id := range req.UnitKerjaIDs {
		t := strings.TrimSpace(id)
		if t != "" && !seen[strings.ToLower(t)] {
			seen[strings.ToLower(t)] = true
			rawTargets = append(rawTargets, t)
		}
	}
	for _, name := range req.UnitKerjaNames {
		t := strings.TrimSpace(name)
		if t != "" && !seen[strings.ToLower(t)] {
			seen[strings.ToLower(t)] = true
			rawTargets = append(rawTargets, t)
		}
	}

	if len(rawTargets) == 0 {
		rawTargets = []string{"008006000000000"} // Default: Pusbang SDM Aparatur Perhubungan
	}
	if len(rawTargets) > 5 {
		return nil, errors.New("maksimal 5 kantor/unit kerja dapat disinkronkan secara bersamaan")
	}

	type resolvedTarget struct {
		original   string
		kodeKantor string
		namaKantor string
	}
	targets := make([]resolvedTarget, len(rawTargets))
	for i, raw := range rawTargets {
		kode, nama := u.resolveKantorInfo(ctx, raw)
		targets[i] = resolvedTarget{original: raw, kodeKantor: kode, namaKantor: nama}
	}

	var wg sync.WaitGroup
	var mu sync.Mutex
	unitResults := make([]domain.UnitSyncResult, len(targets))
	var changesLog []pegawaidomain.SyncChangeLogItem
	var totalFetched, totalInserted, totalUpdated, totalUnchanged, totalFailed int64

	for idx, tgt := range targets {
		wg.Add(1)
		go func(i int, target resolvedTarget) {
			defer wg.Done()
			callCtx, cancel := context.WithTimeout(ctx, 45*time.Second)
			defer cancel()

			rawItems, err := u.soapClient.GetPegawaiPerKantor(callCtx, target.kodeKantor, target.namaKantor)
			if err != nil {
				mu.Lock()
				totalFailed++
				unitResults[i] = domain.UnitSyncResult{
					UnitKerjaID:   target.kodeKantor,
					UnitKerjaNama: target.namaKantor,
					Success:       false,
					Message:       fmt.Sprintf("Gagal mengambil data SIK: %v", err),
				}
				mu.Unlock()
				return
			}

			var uInserted, uUpdated, uUnchanged int64
			var localChanges []pegawaidomain.SyncChangeLogItem
			nowStr := time.Now().Format("02 Jan 2006 15:04 WIB")

			for _, item := range rawItems {
				rec := u.mapSOAPToRecord(item, target.namaKantor)
				if rec.NIP == "" || rec.Nama == "" {
					continue
				}
				if rec.SubUnitKerja != "" {
					subKode := rec.SubUnitKerjaKode
					if subKode == "" {
						subKode = target.kodeKantor + "-" + strings.ToUpper(strings.ReplaceAll(rec.SubUnitKerja, " ", "_"))
						if len(subKode) > 90 {
							subKode = subKode[:90]
						}
					}
					_ = u.repo.UpsertSubUnitKerja(ctx, &domain.RefSubUnitKerja{
						ID:              subKode,
						Kode:            subKode,
						Nama:            rec.SubUnitKerja,
						UnitKerjaID:     target.kodeKantor,
						UnitKerjaNama:   target.namaKantor,
						SatuanKerjaID:   "bpsdm",
						SatuanKerjaNama: rec.SatuanKerja,
					})
				}
				action, field, oldVal, newVal, saveErr := u.repo.UpsertPegawaiFromSIK(ctx, &rec)
				if saveErr != nil {
					mu.Lock()
					totalFailed++
					mu.Unlock()
					continue
				}
				switch action {
				case "INSERT":
					uInserted++
					if len(localChanges) < 50 {
						localChanges = append(localChanges, pegawaidomain.SyncChangeLogItem{
							NIP:        rec.NIP,
							Nama:       rec.Nama,
							Field:      field,
							OldValue:   oldVal,
							NewValue:   newVal,
							ChangeType: "INSERT",
							Timestamp:  nowStr,
						})
					}
				case "UPDATE":
					uUpdated++
					if len(localChanges) < 50 && field != "" {
						localChanges = append(localChanges, pegawaidomain.SyncChangeLogItem{
							NIP:        rec.NIP,
							Nama:       rec.Nama,
							Field:      field,
							OldValue:   oldVal,
							NewValue:   newVal,
							ChangeType: "UPDATE",
							Timestamp:  nowStr,
						})
					}
				default:
					uUnchanged++
				}
			}

			// Auto-assign default Atasan Langsung based on SIK structural hierarchy (highest echelon in same subkantor first, then office head)
			echelonRank := func(es string) int {
				e := strings.ToUpper(strings.TrimSpace(es))
				switch {
				case strings.HasPrefix(e, "I.") || e == "I" || strings.Contains(e, "ESELON I "):
					return 1
				case strings.HasPrefix(e, "II.") || e == "II" || strings.Contains(e, "ESELON II"):
					return 2
				case strings.HasPrefix(e, "III.") || e == "III" || strings.Contains(e, "ESELON III"):
					return 3
				case strings.HasPrefix(e, "IV.") || e == "IV" || strings.Contains(e, "ESELON IV"):
					return 4
				default:
					return 99
				}
			}
			isStruct := func(it repository.SOAPItemPegawai) bool {
				if strings.TrimSpace(it.JabatanStruktural) != "" {
					return true
				}
				return echelonRank(it.Eselon) < 99
			}
			type bossInfo struct {
				nip  string
				rank int
			}
			subBoss := make(map[string]bossInfo)
			var officeBoss bossInfo
			officeBoss.rank = 999
			for _, it := range rawItems {
				nip := strings.TrimSpace(it.NIP)
				if nip == "" || !isStruct(it) {
					continue
				}
				rk := echelonRank(it.Eselon)
				sub := strings.ToLower(strings.TrimSpace(it.Subkantor))
				if sub != "" {
					if cur, ok := subBoss[sub]; !ok || rk < cur.rank {
						subBoss[sub] = bossInfo{nip: nip, rank: rk}
					}
				}
				if rk < officeBoss.rank {
					officeBoss = bossInfo{nip: nip, rank: rk}
				}
			}
			for _, it := range rawItems {
				nip := strings.TrimSpace(it.NIP)
				if nip == "" {
					continue
				}
				sub := strings.ToLower(strings.TrimSpace(it.Subkantor))
				bossNIP := ""
				if sub != "" && subBoss[sub].nip != "" && subBoss[sub].nip != nip {
					bossNIP = subBoss[sub].nip
				} else if officeBoss.nip != "" && officeBoss.nip != nip {
					bossNIP = officeBoss.nip
				}
				if bossNIP != "" {
					_ = u.repo.AssignDefaultAtasanByNIP(ctx, nip, bossNIP)
				}
			}

			fetched := int64(len(rawItems))
			mu.Lock()
			totalFetched += fetched
			totalInserted += uInserted
			totalUpdated += uUpdated
			totalUnchanged += uUnchanged
			changesLog = append(changesLog, localChanges...)
			unitResults[i] = domain.UnitSyncResult{
				UnitKerjaID:   target.kodeKantor,
				UnitKerjaNama: target.namaKantor,
				TotalPegawai:  fetched,
				Inserted:      uInserted,
				Updated:       uUpdated,
				Unchanged:     uUnchanged,
				Success:       true,
				Message:       fmt.Sprintf("%d pegawai disinkronkan (%d baru, %d diperbarui)", fetched, uInserted, uUpdated),
			}
			mu.Unlock()
		}(idx, tgt)
	}

	wg.Wait()

	if len(changesLog) > 100 {
		changesLog = changesLog[:100]
	}
	changesBytes, _ := json.Marshal(changesLog)

	source := fmt.Sprintf("SIK Kemenhub SOAP (%s)", u.cfg.Username)
	status := "SUCCESS"
	if totalFetched == 0 && totalFailed > 0 {
		status = "FAILED"
	} else if totalFailed > 0 {
		status = "PARTIAL"
	}

	msg := fmt.Sprintf(
		"Sinkronisasi %d unit kerja selesai: %d pegawai diproses (%d baru, %d diperbarui, %d tetap)",
		len(unitResults), totalFetched, totalInserted, totalUpdated, totalUnchanged,
	)

	historyID, _ := u.repo.RecordSyncHistory(
		ctx,
		"PEGAWAI_SYNC",
		status,
		req.TriggeredBy,
		source,
		msg,
		int(totalFetched),
		int(totalInserted),
		int(totalUpdated),
		int(totalFailed),
		time.Since(startTime).Milliseconds(),
		string(changesBytes),
	)

	return &domain.SIKSyncResult{
		TotalPegawai:   totalFetched,
		TotalInserted:  totalInserted,
		TotalUpdated:   totalUpdated,
		TotalUnchanged: totalUnchanged,
		TotalFailed:    totalFailed,
		Source:         source,
		SyncedAt:       time.Now(),
		Message:        msg,
		Units:          unitResults,
		HistoryID:      historyID,
	}, nil
}

// LookupPegawaiSIK searches live employee candidates from SIK SOAP by NIP or Nama.
func (u *sikUsecase) LookupPegawaiSIK(ctx context.Context, req domain.SIKPegawaiLookupRequest) (*domain.SIKPegawaiLookupResult, error) {
	if u.soapClient == nil {
		return nil, errors.New("SIK SOAP client belum terkonfigurasi")
	}

	cleanNIP := strings.ReplaceAll(strings.TrimSpace(req.NIP), " ", "")
	cleanNama := strings.ToLower(strings.TrimSpace(req.Nama))
	cleanUnit := strings.TrimSpace(req.UnitKerja)

	if cleanNIP == "" && cleanNama == "" {
		return nil, errors.New("masukkan NIP atau Nama pegawai yang ingin dicari di SIK")
	}

	var items []domain.SIKPegawaiLookupItem
	searchedScope := ""

	if cleanNIP != "" {
		raw, err := u.soapClient.GetPegawaiByNIP(ctx, cleanNIP)
		if err == nil && raw != nil {
			rec := u.mapSOAPToRecord(*raw, "")
			if rec.NIP != "" {
				items = append(items, domain.SIKPegawaiLookupItem{
					Pegawai:       rec,
					AlreadyExists: u.repo.ExistsPegawaiByNIP(ctx, rec.NIP),
				})
				searchedScope = fmt.Sprintf("Pencarian langsung NIP %s di seluruh SIK Kemenhub", cleanNIP)
			}
		}
	}

	if len(items) == 0 && (cleanUnit != "" || cleanNama != "") {
		kode, nama := u.resolveKantorInfo(ctx, cleanUnit)
		searchedScope = fmt.Sprintf("Pencarian live SIK pada unit: %s", nama)
		rawItems, err := u.soapClient.GetPegawaiPerKantor(ctx, kode, nama)
		if err != nil {
			return nil, fmt.Errorf("gagal mencari pegawai di SIK: %w", err)
		}
		for _, raw := range rawItems {
			rec := u.mapSOAPToRecord(raw, nama)
			if rec.NIP == "" {
				continue
			}
			if cleanNIP != "" && !strings.Contains(rec.NIP, cleanNIP) {
				continue
			}
			if cleanNama != "" && !strings.Contains(strings.ToLower(rec.Nama), cleanNama) {
				continue
			}
			items = append(items, domain.SIKPegawaiLookupItem{
				Pegawai:       rec,
				AlreadyExists: u.repo.ExistsPegawaiByNIP(ctx, rec.NIP),
			})
			if len(items) >= 50 {
				break
			}
		}
	}

	return &domain.SIKPegawaiLookupResult{
		Items:         items,
		Total:         len(items),
		Source:        fmt.Sprintf("SIK Kemenhub SOAP (%s)", u.cfg.Username),
		SearchedScope: searchedScope,
	}, nil
}

// SyncPegawaiIndividual syncs specific employee(s) by NIP from SIK into users table.
func (u *sikUsecase) SyncPegawaiIndividual(ctx context.Context, req domain.SIKIndividualSyncRequest) (*domain.SIKIndividualSyncResult, error) {
	if u.soapClient == nil {
		return nil, errors.New("SIK SOAP client belum terkonfigurasi")
	}

	startTime := time.Now()
	seen := make(map[string]bool)
	var nips []string
	addNIP := func(n string) {
		c := strings.ReplaceAll(strings.TrimSpace(n), " ", "")
		if c != "" && !seen[c] {
			seen[c] = true
			nips = append(nips, c)
		}
	}
	for _, n := range req.NIPs {
		addNIP(n)
	}
	addNIP(req.NIP)

	if len(nips) == 0 {
		return nil, errors.New("minimal satu NIP pegawai wajib diisi")
	}
	if len(nips) > 20 {
		return nil, errors.New("maksimal 20 pegawai dapat disinkronkan sekaligus")
	}

	var synced, inserted, updated, unchanged, failed int
	var changesLog []pegawaidomain.SyncChangeLogItem
	nowStr := time.Now().Format("02 Jan 2006 15:04 WIB")

	for _, nip := range nips {
		raw, err := u.soapClient.GetPegawaiByNIP(ctx, nip)
		if err != nil || raw == nil {
			failed++
			continue
		}
		rec := u.mapSOAPToRecord(*raw, "")
		if rec.NIP == "" {
			rec.NIP = nip
		}
		action, field, oldVal, newVal, saveErr := u.repo.UpsertPegawaiFromSIK(ctx, &rec)
		if saveErr != nil {
			failed++
			continue
		}
		synced++
		switch action {
		case "INSERT":
			inserted++
			changesLog = append(changesLog, pegawaidomain.SyncChangeLogItem{
				NIP: rec.NIP, Nama: rec.Nama, Field: field, OldValue: oldVal, NewValue: newVal, ChangeType: "INSERT", Timestamp: nowStr,
			})
		case "UPDATE":
			updated++
			if field != "" {
				changesLog = append(changesLog, pegawaidomain.SyncChangeLogItem{
					NIP: rec.NIP, Nama: rec.Nama, Field: field, OldValue: oldVal, NewValue: newVal, ChangeType: "UPDATE", Timestamp: nowStr,
				})
			}
		default:
			unchanged++
		}
	}

	changesBytes, _ := json.Marshal(changesLog)
	source := fmt.Sprintf("SIK Kemenhub SOAP (%s)", u.cfg.Username)
	msg := fmt.Sprintf("Sinkronisasi individu selesai: %d berhasil (%d baru, %d diperbarui, %d tetap)", synced, inserted, updated, unchanged)
	status := "SUCCESS"
	if synced == 0 && failed > 0 {
		status = "FAILED"
	} else if failed > 0 {
		status = "PARTIAL"
	}

	historyID, _ := u.repo.RecordSyncHistory(
		ctx,
		"INDIVIDUAL_SYNC",
		status,
		req.TriggeredBy,
		source,
		msg,
		synced,
		inserted,
		updated,
		failed,
		time.Since(startTime).Milliseconds(),
		string(changesBytes),
	)

	return &domain.SIKIndividualSyncResult{
		TotalSynced:    synced,
		TotalInserted:  inserted,
		TotalUpdated:   updated,
		TotalUnchanged: unchanged,
		TotalFailed:    failed,
		Source:         source,
		SyncedAt:       time.Now(),
		Message:        msg,
		HistoryID:      historyID,
	}, nil
}

// CheckAtasanSIK queries live SIK SOAP to find structural supervisor candidates in the employee's office.
func (u *sikUsecase) CheckAtasanSIK(ctx context.Context, nip string) (*domain.SIKAtasanCheckResult, error) {
	if u.soapClient == nil {
		return nil, errors.New("SIK SOAP client belum terkonfigurasi")
	}

	cleanNIP := strings.ReplaceAll(strings.TrimSpace(nip), " ", "")
	if cleanNIP == "" {
		return nil, errors.New("NIP pegawai wajib diisi")
	}

	emp, err := u.soapClient.GetPegawaiByNIP(ctx, cleanNIP)
	if err != nil || emp == nil {
		return nil, fmt.Errorf("pegawai dengan NIP %s tidak ditemukan di SIK Kemenhub", cleanNIP)
	}

	kodeKantor := strings.TrimSpace(emp.KodeKantor)
	namaKantor := strings.TrimSpace(emp.Kantor)
	empSubkantor := strings.TrimSpace(emp.Subkantor)

	officeStaff, err := u.soapClient.GetPegawaiPerKantor(ctx, kodeKantor, namaKantor)
	if err != nil {
		return nil, fmt.Errorf("gagal mengambil struktur pejabat kantor dari SIK: %w", err)
	}

	isStructural := func(item repository.SOAPItemPegawai) bool {
		if strings.TrimSpace(item.JabatanStruktural) != "" {
			return true
		}
		es := strings.ToLower(strings.TrimSpace(item.Eselon))
		return es != "" && es != "-" && es != "0" && !strings.Contains(es, "non") && es != "tidak ada" && es != "n/a"
	}

	var sameSub []domain.SIKAtasanCandidate
	var otherStruct []domain.SIKAtasanCandidate

	for _, s := range officeStaff {
		sNIP := strings.TrimSpace(s.NIP)
		if sNIP == "" || sNIP == cleanNIP {
			continue
		}
		if !isStructural(s) {
			continue
		}

		jab := strings.TrimSpace(s.JabatanStruktural)
		if jab == "" {
			jab = strings.TrimSpace(s.JabatanFungsional)
		}
		if jab == "" {
			jab = "Pejabat Struktural"
		}
		sNama := strings.TrimSpace(s.Nama)
		sSub := strings.TrimSpace(s.Subkantor)
		same := empSubkantor != "" && strings.EqualFold(empSubkantor, sSub)

		cand := domain.SIKAtasanCandidate{
			NIP:             sNIP,
			Nama:            sNama,
			Jabatan:         jab,
			Eselon:          strings.TrimSpace(s.Eselon),
			UnitKerja:       strings.TrimSpace(s.Kantor),
			SubUnitKerja:    sSub,
			IsSameSubkantor: same,
			DisplayLabel:    fmt.Sprintf("%s — %s", sNama, jab),
		}

		if same {
			sameSub = append(sameSub, cand)
		} else {
			otherStruct = append(otherStruct, cand)
		}
	}

	candidates := append(sameSub, otherStruct...)
	if len(candidates) > 15 {
		candidates = candidates[:15]
	}

	return &domain.SIKAtasanCheckResult{
		PegawaiNIP:   cleanNIP,
		PegawaiNama:  strings.TrimSpace(emp.Nama),
		UnitKerja:    namaKantor,
		SubUnitKerja: empSubkantor,
		Candidates:   candidates,
		Source:       fmt.Sprintf("SIK Kemenhub SOAP (%s)", u.cfg.Username),
	}, nil
}
