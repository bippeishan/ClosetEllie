package store

import (
	"context"

	"github.com/bippeishan/closetellie/backend/internal/models"
)

func (s *Store) GetYuanbaoAccount(ctx context.Context, userID string) (models.YuanbaoAccount, error) {
	var account models.YuanbaoAccount
	err := s.pool.QueryRow(ctx, `
		INSERT INTO yuanbao_accounts (user_id) VALUES ($1::uuid)
		ON CONFLICT (user_id) DO UPDATE SET user_id = EXCLUDED.user_id
		RETURNING balance, updated_at`, userID).Scan(&account.Balance, &account.UpdatedAt)
	return account, err
}

func (s *Store) ListYuanbaoLedger(ctx context.Context, userID string, limit int) ([]models.YuanbaoLedgerEntry, error) {
	if limit < 1 || limit > 100 {
		limit = 20
	}
	rows, err := s.pool.Query(ctx, `
		SELECT id::text, amount, direction, source, reference_id, balance_after, description, created_at
		FROM yuanbao_ledger
		WHERE user_id = $1::uuid
		ORDER BY created_at DESC
		LIMIT $2`, userID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	entries := make([]models.YuanbaoLedgerEntry, 0)
	for rows.Next() {
		var entry models.YuanbaoLedgerEntry
		if err := rows.Scan(&entry.ID, &entry.Amount, &entry.Direction, &entry.Source, &entry.ReferenceID, &entry.BalanceAfter, &entry.Description, &entry.CreatedAt); err != nil {
			return nil, err
		}
		entries = append(entries, entry)
	}
	return entries, rows.Err()
}
