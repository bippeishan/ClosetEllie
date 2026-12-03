package api

import (
	"encoding/json"
	"github.com/bippeishan/closetellie/backend/internal/models"
	"github.com/go-chi/chi/v5"
	"net/http"
	"strings"
)

func (s *Server) adminOverview(w http.ResponseWriter, r *http.Request) {
	result, err := s.store.AdminOverview(r.Context())
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, result)
}
func (s *Server) adminReports(w http.ResponseWriter, r *http.Request) {
	result, err := s.store.ListAdminReports(r.Context())
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, result)
}
func (s *Server) updateAdminReport(w http.ResponseWriter, r *http.Request) {
	var in models.AdminReportUpdate
	if !decodeJSON(w, r, &in) {
		return
	}
	id := chi.URLParam(r, "id")
	if !validUUID(id) {
		badRequest(w, "举报 ID 不正确")
		return
	}
	if err := s.store.UpdateAdminReport(r.Context(), id, in.Status); err != nil {
		handleStoreError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
func (s *Server) adminExperiments(w http.ResponseWriter, r *http.Request) {
	result, err := s.store.ListExperiments(r.Context())
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, result)
}
func (s *Server) createAdminExperiment(w http.ResponseWriter, r *http.Request) {
	var in models.ExperimentInput
	if !decodeJSON(w, r, &in) {
		return
	}
	if strings.TrimSpace(in.Name) == "" || strings.TrimSpace(in.Key) == "" {
		badRequest(w, "实验名称和标识不能为空")
		return
	}
	if in.Status == "" {
		in.Status = "draft"
	}
	if !validExperimentStatus(in.Status) || !json.Valid(in.Variants) && len(in.Variants) > 0 {
		badRequest(w, "实验状态或分组格式不正确")
		return
	}
	item, err := s.store.CreateExperiment(r.Context(), in)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, item)
}
func (s *Server) updateAdminExperiment(w http.ResponseWriter, r *http.Request) {
	var in models.ExperimentInput
	if !decodeJSON(w, r, &in) {
		return
	}
	id := chi.URLParam(r, "id")
	if !validUUID(id) {
		badRequest(w, "实验 ID 不正确")
		return
	}
	if in.Status == "" || !validExperimentStatus(in.Status) || !json.Valid(in.Variants) {
		badRequest(w, "实验状态或分组格式不正确")
		return
	}
	if err := s.store.UpdateExperiment(r.Context(), id, in); err != nil {
		handleStoreError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
func (s *Server) trackEvent(w http.ResponseWriter, r *http.Request) {
	var in models.AnalyticsEventInput
	if !decodeJSON(w, r, &in) {
		return
	}
	in.EventName = strings.TrimSpace(in.EventName)
	if in.EventName == "" || len(in.EventName) > 80 || len(in.Properties) > 4096 || len(in.Properties) > 0 && !json.Valid(in.Properties) {
		badRequest(w, "埋点事件格式不正确")
		return
	}
	userID := currentUser(r).ID
	if err := s.store.TrackEvent(r.Context(), userID, in); err != nil {
		handleStoreError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
func validExperimentStatus(status string) bool {
	return status == "draft" || status == "running" || status == "paused" || status == "completed"
}
