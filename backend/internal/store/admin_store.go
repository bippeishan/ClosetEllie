package store

import (
	"context"
	"encoding/json"
	"errors"
	"strings"

	"github.com/bippeishan/closetellie/backend/internal/models"
)

func (s *Store) AdminOverview(ctx context.Context) (models.AdminOverview, error) {
	var out models.AdminOverview
	err := s.pool.QueryRow(ctx, `SELECT
		(SELECT count(*) FROM users), (SELECT count(*) FROM families), (SELECT count(*) FROM babies WHERE archived_at IS NULL),
		(SELECT count(*) FROM garments), (SELECT count(*) FROM outfits),
		(SELECT count(*) FROM admin_reports WHERE status IN ('open','reviewing')),
		(SELECT count(DISTINCT user_id) FROM analytics_events WHERE user_id IS NOT NULL AND created_at >= now() - interval '30 days'),
		(SELECT count(*) FROM analytics_events WHERE event_name = 'recommendation_clicked' AND created_at >= now() - interval '30 days'),
		(SELECT count(*) FROM outfits WHERE created_at >= now() - interval '30 days')`).Scan(
		&out.Users, &out.Families, &out.Babies, &out.Garments, &out.Outfits, &out.OpenReports,
		&out.ActiveUsers30d, &out.RecommendationClicks30d, &out.OutfitRecords30d,
	)
	return out, err
}

func (s *Store) ListAdminReports(ctx context.Context) ([]models.AdminReport, error) {
	rows, err := s.pool.Query(ctx, `SELECT id::text, target_type, target_id::text, reason, status, created_at FROM admin_reports ORDER BY created_at DESC LIMIT 100`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	result := make([]models.AdminReport, 0)
	for rows.Next() {
		var item models.AdminReport
		if err := rows.Scan(&item.ID, &item.TargetType, &item.TargetID, &item.Reason, &item.Status, &item.CreatedAt); err != nil {
			return nil, err
		}
		result = append(result, item)
	}
	return result, rows.Err()
}

func (s *Store) UpdateAdminReport(ctx context.Context, id, status string) error {
	if status != "open" && status != "reviewing" && status != "resolved" && status != "dismissed" {
		return errors.New("invalid report status")
	}
	_, err := s.pool.Exec(ctx, `UPDATE admin_reports SET status = $2, resolved_at = CASE WHEN $2 IN ('resolved','dismissed') THEN now() ELSE NULL END WHERE id = $1::uuid`, id, status)
	return err
}

func (s *Store) ListExperiments(ctx context.Context) ([]models.Experiment, error) {
	rows, err := s.pool.Query(ctx, `SELECT id::text, name, key, description, status, variants, created_at, updated_at FROM experiments ORDER BY created_at DESC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	result := make([]models.Experiment, 0)
	for rows.Next() {
		var item models.Experiment
		if err := rows.Scan(&item.ID, &item.Name, &item.Key, &item.Description, &item.Status, &item.Variants, &item.CreatedAt, &item.UpdatedAt); err != nil {
			return nil, err
		}
		result = append(result, item)
	}
	return result, rows.Err()
}

func (s *Store) CreateExperiment(ctx context.Context, in models.ExperimentInput) (models.Experiment, error) {
	variants := in.Variants
	if len(variants) == 0 {
		variants = json.RawMessage(`[{"key":"control","weight":50},{"key":"treatment","weight":50}]`)
	}
	var item models.Experiment
	err := s.pool.QueryRow(ctx, `INSERT INTO experiments (name,key,description,status,variants) VALUES ($1,$2,$3,$4,$5) RETURNING id::text,name,key,description,status,variants,created_at,updated_at`, strings.TrimSpace(in.Name), strings.TrimSpace(in.Key), strings.TrimSpace(in.Description), in.Status, variants).Scan(
		&item.ID, &item.Name, &item.Key, &item.Description, &item.Status, &item.Variants, &item.CreatedAt, &item.UpdatedAt,
	)
	return item, err
}

func (s *Store) UpdateExperiment(ctx context.Context, id string, in models.ExperimentInput) error {
	_, err := s.pool.Exec(ctx, `UPDATE experiments SET name=$2, description=$3, status=$4, variants=$5, updated_at=now() WHERE id=$1::uuid`, id, strings.TrimSpace(in.Name), strings.TrimSpace(in.Description), in.Status, in.Variants)
	return err
}

func (s *Store) TrackEvent(ctx context.Context, userID string, in models.AnalyticsEventInput) error {
	properties := in.Properties
	if len(properties) == 0 {
		properties = json.RawMessage(`{}`)
	}
	_, err := s.pool.Exec(ctx, `INSERT INTO analytics_events (user_id,event_name,properties) VALUES ($1::uuid,$2,$3)`, userID, strings.TrimSpace(in.EventName), properties)
	return err
}
