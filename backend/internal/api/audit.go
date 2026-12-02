package api

import (
	"log/slog"
	"net/http"
	"strconv"

	"github.com/bippeishan/closetellie/backend/internal/store"
)

func (s *Server) logOperation(r *http.Request, action, targetType, targetID, targetName string, detail map[string]any) {
	user := currentUser(r)
	familyID := currentFamilyID(r)
	if user.ID == "" || familyID == "" {
		return
	}
	if err := s.store.CreateOperationLog(r.Context(), store.OperationLogInput{
		FamilyID:   familyID,
		ActorID:    user.ID,
		ActorName:  user.Name,
		Action:     action,
		TargetType: targetType,
		TargetID:   targetID,
		TargetName: targetName,
		Detail:     detail,
	}); err != nil {
		slog.Error("write operation log", "error", err, "action", action)
	}
}

func (s *Server) listOperationLogs(w http.ResponseWriter, r *http.Request) {
	limit := 30
	offset := 0
	if raw := r.URL.Query().Get("limit"); raw != "" {
		if n, err := strconv.Atoi(raw); err == nil {
			limit = n
		}
	}
	if raw := r.URL.Query().Get("offset"); raw != "" {
		if n, err := strconv.Atoi(raw); err == nil {
			offset = n
		}
	}
	logs, err := s.store.ListOperationLogs(r.Context(), currentFamilyID(r), limit, offset)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, logs)
}
