package store

import (
	"context"
	"time"

	"github.com/bippeishan/closetellie/backend/internal/models"
	"github.com/jackc/pgx/v5"
)

func (s *Store) GetPlatformSettings(ctx context.Context) (models.PlatformSettings, error) {
	var settings models.PlatformSettings
	var password string
	err := s.pool.QueryRow(ctx, `
		SELECT smtp_host, smtp_port, smtp_username, smtp_password, smtp_secure, from_email, from_name, updated_at
		FROM platform_settings WHERE id = TRUE`).Scan(
		&settings.SMTPHost, &settings.SMTPPort, &settings.SMTPUsername, &password,
		&settings.SMTPSecure, &settings.FromEmail, &settings.FromName, &settings.UpdatedAt,
	)
	if err == pgx.ErrNoRows {
		return models.PlatformSettings{SMTPPort: 587, FromName: "衣橱小象"}, nil
	}
	settings.SMTPPasswordConfigured = password != ""
	settings.SMTPPassword = password
	return settings, err
}

func (s *Store) SavePlatformSettings(ctx context.Context, in models.PlatformSettingsInput) (models.PlatformSettings, error) {
	var settings models.PlatformSettings
	var password string
	err := s.pool.QueryRow(ctx, `
		INSERT INTO platform_settings (id, smtp_host, smtp_port, smtp_username, smtp_password, smtp_secure, from_email, from_name, updated_at)
		VALUES (TRUE, $1, $2, $3, $4, $5, $6, $7, now())
		ON CONFLICT (id) DO UPDATE SET
			smtp_host = EXCLUDED.smtp_host,
			smtp_port = EXCLUDED.smtp_port,
			smtp_username = EXCLUDED.smtp_username,
						smtp_password = CASE WHEN EXCLUDED.smtp_password = '' THEN platform_settings.smtp_password ELSE EXCLUDED.smtp_password END,
			smtp_secure = EXCLUDED.smtp_secure,
			from_email = EXCLUDED.from_email,
			from_name = EXCLUDED.from_name,
			updated_at = now()
		RETURNING smtp_host, smtp_port, smtp_username, smtp_password, smtp_secure, from_email, from_name, updated_at`,
		in.SMTPHost, in.SMTPPort, in.SMTPUsername, in.SMTPPassword, in.SMTPSecure, in.FromEmail, in.FromName,
	).Scan(
		&settings.SMTPHost, &settings.SMTPPort, &settings.SMTPUsername, &password,
		&settings.SMTPSecure, &settings.FromEmail, &settings.FromName, &settings.UpdatedAt,
	)
	settings.SMTPPasswordConfigured = password != ""
	settings.SMTPPassword = password
	return settings, err
}

func (s *Store) SetPlatformAdminByEmail(ctx context.Context, email string) error {
	_, err := s.pool.Exec(ctx, `UPDATE users SET is_platform_admin = TRUE WHERE lower(email) = lower($1)`, email)
	return err
}

func (s *Store) CreatePasswordResetToken(ctx context.Context, userID, tokenHash string, expiresAt time.Time) error {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	if _, err := tx.Exec(ctx, `
		UPDATE password_reset_tokens SET used_at = now()
		WHERE user_id = $1 AND used_at IS NULL`, userID); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `
		INSERT INTO password_reset_tokens (token_hash, user_id, expires_at)
		VALUES ($1, $2::uuid, $3)`, tokenHash, userID, expiresAt); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (s *Store) ResetPassword(ctx context.Context, tokenHash, passwordHash string) error {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	var userID string
	err = tx.QueryRow(ctx, `
		SELECT user_id::text FROM password_reset_tokens
		WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()
		FOR UPDATE`, tokenHash).Scan(&userID)
	if err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1`, userID, passwordHash); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `UPDATE password_reset_tokens SET used_at = now() WHERE user_id = $1 AND used_at IS NULL`, userID); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `DELETE FROM sessions WHERE user_id = $1`, userID); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (s *Store) ChangePassword(ctx context.Context, userID, passwordHash string) error {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	if _, err := tx.Exec(ctx, `UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1`, userID, passwordHash); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `DELETE FROM sessions WHERE user_id = $1`, userID); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (s *Store) GetSMTPConfig(ctx context.Context) (models.PlatformSettings, error) {
	return s.GetPlatformSettings(ctx)
}
