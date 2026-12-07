package http

import (
	"context"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/kalanara/evaluasi360-backend/internal/modules/sik/domain"
	"github.com/kalanara/evaluasi360-backend/pkg/response"
)

type SIKHandler struct {
	usecase domain.SIKUsecase
}

func NewSIKHandler(usecase domain.SIKUsecase) *SIKHandler {
	return &SIKHandler{usecase: usecase}
}

// ListSatuanKerja handles GET /api/v1/sik/satuan-kerja
func (h *SIKHandler) ListSatuanKerja(c *gin.Context) {
	q := c.Query("q")
	list, err := h.usecase.ListSatuanKerja(c.Request.Context(), q)
	if err != nil {
		response.Error(c, http.StatusInternalServerError, "FETCH_FAILED", "Gagal memuat daftar satuan kerja", err.Error())
		return
	}
	response.JSON(c, http.StatusOK, "Daftar satuan kerja berhasil dimuat", list)
}

// ListUnitKerja handles GET /api/v1/sik/unit-kerja
func (h *SIKHandler) ListUnitKerja(c *gin.Context) {
	satkerID := c.Query("satuan_kerja_id")
	q := c.Query("q")
	list, err := h.usecase.ListUnitKerja(c.Request.Context(), satkerID, q)
	if err != nil {
		response.Error(c, http.StatusInternalServerError, "FETCH_FAILED", "Gagal memuat daftar unit kerja", err.Error())
		return
	}
	response.JSON(c, http.StatusOK, "Daftar unit kerja berhasil dimuat", list)
}

// ListSubUnitKerja handles GET /api/v1/sik/sub-unit-kerja
func (h *SIKHandler) ListSubUnitKerja(c *gin.Context) {
	satkerID := c.Query("satuan_kerja_id")
	unitID := c.Query("unit_kerja_id")
	q := c.Query("q")
	list, err := h.usecase.ListSubUnitKerja(c.Request.Context(), satkerID, unitID, q)
	if err != nil {
		response.Error(c, http.StatusInternalServerError, "FETCH_FAILED", "Gagal memuat daftar sub unit kerja", err.Error())
		return
	}
	response.JSON(c, http.StatusOK, "Daftar sub unit kerja berhasil dimuat", list)
}

// SyncInstansi handles POST /api/v1/sik/sync/instansi
func (h *SIKHandler) SyncInstansi(c *gin.Context) {
	var req struct {
		TriggeredBy string `json:"triggered_by"`
	}
	_ = c.ShouldBindJSON(&req)

	soapCtx, cancel := context.WithTimeout(context.WithoutCancel(c.Request.Context()), 90*time.Second)
	defer cancel()

	res, err := h.usecase.SyncInstansi(soapCtx, req.TriggeredBy)
	if err != nil {
		response.Error(c, http.StatusInternalServerError, "SYNC_INSTANSI_FAILED", err.Error(), nil)
		return
	}
	response.JSON(c, http.StatusOK, res.Message, res)
}

// SyncPegawai handles POST /api/v1/sik/sync/pegawai and POST /api/v1/sik/sync
func (h *SIKHandler) SyncPegawai(c *gin.Context) {
	var req domain.SIKSyncRequest
	_ = c.ShouldBindJSON(&req)

	if len(req.UnitKerjaIDs) > 5 || len(req.UnitKerjaNames) > 5 {
		response.Error(c, http.StatusBadRequest, "MAX_UNITS_EXCEEDED", "Maksimal 5 unit kerja untuk disinkronkan secara bersamaan", nil)
		return
	}

	soapCtx, cancel := context.WithTimeout(context.WithoutCancel(c.Request.Context()), 90*time.Second)
	defer cancel()

	res, err := h.usecase.SyncPegawai(soapCtx, req)
	if err != nil {
		response.Error(c, http.StatusInternalServerError, "SYNC_PEGAWAI_FAILED", err.Error(), nil)
		return
	}
	response.JSON(c, http.StatusOK, res.Message, res)
}

// LookupPegawai handles POST /api/v1/sik/pegawai/lookup
func (h *SIKHandler) LookupPegawai(c *gin.Context) {
	var req domain.SIKPegawaiLookupRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_BODY", "Format JSON tidak valid", err.Error())
		return
	}

	soapCtx, cancel := context.WithTimeout(context.WithoutCancel(c.Request.Context()), 45*time.Second)
	defer cancel()

	res, err := h.usecase.LookupPegawaiSIK(soapCtx, req)
	if err != nil {
		response.Error(c, http.StatusBadRequest, "LOOKUP_FAILED", err.Error(), nil)
		return
	}
	response.JSON(c, http.StatusOK, "Pencarian pegawai SIK selesai", res)
}

// SyncPegawaiIndividual handles POST /api/v1/sik/pegawai/sync
func (h *SIKHandler) SyncPegawaiIndividual(c *gin.Context) {
	var req domain.SIKIndividualSyncRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_BODY", "Format JSON tidak valid", err.Error())
		return
	}

	soapCtx, cancel := context.WithTimeout(context.WithoutCancel(c.Request.Context()), 45*time.Second)
	defer cancel()

	res, err := h.usecase.SyncPegawaiIndividual(soapCtx, req)
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INDIVIDUAL_SYNC_FAILED", err.Error(), nil)
		return
	}
	response.JSON(c, http.StatusOK, res.Message, res)
}

// CheckAtasan handles GET /api/v1/sik/pegawai/:nip/atasan
func (h *SIKHandler) CheckAtasan(c *gin.Context) {
	nip := c.Param("nip")
	soapCtx, cancel := context.WithTimeout(context.WithoutCancel(c.Request.Context()), 45*time.Second)
	defer cancel()

	res, err := h.usecase.CheckAtasanSIK(soapCtx, nip)
	if err != nil {
		response.Error(c, http.StatusBadRequest, "CHECK_ATASAN_FAILED", err.Error(), nil)
		return
	}
	response.JSON(c, http.StatusOK, "Pemeriksaan atasan langsung dari SIK selesai", res)
}
