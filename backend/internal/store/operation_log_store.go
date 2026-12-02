package store

import (
	"context"
	"encoding/json"

	"github.com/bippeishan/closetellie/backend/internal/models"
)

type OperationLogInput struct {
	FamilyID   string
	ActorID    string
	ActorName  string
	Action     string
	TargetType string
	TargetID   string
	TargetName string
	Detail     map[string]any
}

func (s *Store) CreateOperationLog(ctx context.Context, in OperationLogInput) error {
	detail := []byte("{}")
	if in.Detail != nil {
		if encoded, err := json.Marshal(in.Detail); err == nil {
			detail = encoded
		}
	}
	_, err := s.pool.Exec(ctx, `
		INSERT INTO operation_logs (family_id, actor_id, actor_name, action, target_type, target_id, target_name, detail)
		VALUES ($1::uuid, NULLIF($2, '')::uuid, $3, $4, $5, NULLIF($6, '')::uuid, $7, $8::jsonb)`,
		in.FamilyID, in.ActorID, in.ActorName, in.Action, in.TargetType, in.TargetID, in.TargetName, string(detail),
	)
	return err
}

func (s *Store) ListOperationLogs(ctx context.Context, familyID string, limit, offset int) ([]models.OperationLog, error) {
	if limit <= 0 || limit > 100 {
		limit = 30
	}
	if offset < 0 {
		offset = 0
	}

	rows, err := s.pool.Query(ctx, `
		SELECT id::text, COALESCE(actor_id::text, ''), actor_name, action,
		       target_type, COALESCE(target_id::text, ''), target_name, detail, created_at
		FROM operation_logs
		WHERE family_id = $1
		ORDER BY created_at DESC
		LIMIT $2 OFFSET $3`, familyID, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	logs := make([]models.OperationLog, 0)
	for rows.Next() {
		var log models.OperationLog
		var detail []byte
		if err := rows.Scan(&log.ID, &log.ActorID, &log.ActorName, &log.Action,
			&log.TargetType, &log.TargetID, &log.TargetName, &detail, &log.CreatedAt); err != nil {
			return nil, err
		}
		log.Detail = json.RawMessage(detail)
		logs = append(logs, log)
	}
	return logs, rows.Err()
}
