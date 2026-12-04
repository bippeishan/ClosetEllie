package store

import (
	"context"
	"time"

	"github.com/bippeishan/closetellie/backend/internal/models"
	"github.com/jackc/pgx/v5"
)

func (s *Store) GetUserByWechatOpenID(ctx context.Context, openID string) (models.User, error) {
	var u models.User
	err := s.pool.QueryRow(ctx, `SELECT id::text,email,name,avatar,is_platform_admin,created_at FROM users WHERE wechat_openid=$1`, openID).Scan(&u.ID, &u.Email, &u.Name, &u.Avatar, &u.IsPlatformAdmin, &u.CreatedAt)
	return u, err
}

func (s *Store) CreateWechatUser(ctx context.Context, openID, name, passwordHash string) (models.User, error) {
	var u models.User
	email := "wx_" + openID + "@wechat.local"
	err := s.pool.QueryRow(ctx, `INSERT INTO users(email,name,password_hash,wechat_openid) VALUES($1,$2,$3,$4) RETURNING id::text,email,name,avatar,is_platform_admin,created_at`, email, name, passwordHash, openID).Scan(&u.ID, &u.Email, &u.Name, &u.Avatar, &u.IsPlatformAdmin, &u.CreatedAt)
	return u, err
}
func (s *Store) CreateUser(ctx context.Context, email, name, passwordHash string) (models.User, error) {
	var u models.User
	err := s.pool.QueryRow(ctx, `
		INSERT INTO users (email, name, password_hash)
		VALUES (lower($1), $2, $3)
		RETURNING id::text, email, name, avatar, is_platform_admin, created_at`,
		email, name, passwordHash,
	).Scan(&u.ID, &u.Email, &u.Name, &u.Avatar, &u.IsPlatformAdmin, &u.CreatedAt)
	return u, err
}

func (s *Store) GetUserByEmail(ctx context.Context, email string) (models.User, string, error) {
	var u models.User
	var passwordHash string
	err := s.pool.QueryRow(ctx, `
		SELECT id::text, email, name, avatar, is_platform_admin, created_at, password_hash
		FROM users WHERE lower(email) = lower($1)`, email,
	).Scan(&u.ID, &u.Email, &u.Name, &u.Avatar, &u.IsPlatformAdmin, &u.CreatedAt, &passwordHash)
	return u, passwordHash, err
}

func (s *Store) DeleteUser(ctx context.Context, id string) error {
	_, err := s.pool.Exec(ctx, `DELETE FROM users WHERE id = $1`, id)
	return err
}

func (s *Store) GetUserByID(ctx context.Context, id string) (models.User, error) {
	var u models.User
	err := s.pool.QueryRow(ctx, `
		SELECT id::text, email, name, avatar, is_platform_admin, created_at
		FROM users WHERE id = $1`, id,
	).Scan(&u.ID, &u.Email, &u.Name, &u.Avatar, &u.IsPlatformAdmin, &u.CreatedAt)
	return u, err
}

func (s *Store) CreateSession(ctx context.Context, tokenHash, userID string, expiresAt time.Time) error {
	_, err := s.pool.Exec(ctx, `
		INSERT INTO sessions (token_hash, user_id, expires_at)
		VALUES ($1, $2::uuid, $3)`, tokenHash, userID, expiresAt)
	return err
}

func (s *Store) GetUserBySession(ctx context.Context, tokenHash string) (models.User, error) {
	var u models.User
	err := s.pool.QueryRow(ctx, `
		SELECT u.id::text, u.email, u.name, u.avatar, u.is_platform_admin, u.created_at
		FROM sessions s
		JOIN users u ON u.id = s.user_id
		WHERE s.token_hash = $1 AND s.expires_at > now()`, tokenHash,
	).Scan(&u.ID, &u.Email, &u.Name, &u.Avatar, &u.IsPlatformAdmin, &u.CreatedAt)
	return u, err
}

func (s *Store) DeleteSession(ctx context.Context, tokenHash string) error {
	_, err := s.pool.Exec(ctx, `DELETE FROM sessions WHERE token_hash = $1`, tokenHash)
	return err
}

func (s *Store) GetMembership(ctx context.Context, userID string) (string, string, error) {
	var familyID, role string
	err := s.pool.QueryRow(ctx, `
		SELECT family_id::text, role FROM family_members
		WHERE user_id = $1 LIMIT 1`, userID,
	).Scan(&familyID, &role)
	return familyID, role, err
}

func (s *Store) GetFamily(ctx context.Context, familyID, userID string) (models.Family, error) {
	var f models.Family
	err := s.pool.QueryRow(ctx, `
		SELECT f.id::text, f.name, fm.role, f.created_at
		FROM families f
		JOIN family_members fm ON fm.family_id = f.id
		WHERE f.id = $1 AND fm.user_id = $2`, familyID, userID,
	).Scan(&f.ID, &f.Name, &f.Role, &f.CreatedAt)
	return f, err
}

func (s *Store) ListMembers(ctx context.Context, familyID string) ([]models.FamilyMember, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT u.id::text, u.email, u.name, u.avatar, fm.role, fm.joined_at
		FROM family_members fm
		JOIN users u ON u.id = fm.user_id
		WHERE fm.family_id = $1
		ORDER BY fm.joined_at ASC`, familyID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	members := make([]models.FamilyMember, 0)
	for rows.Next() {
		var m models.FamilyMember
		if err := rows.Scan(&m.UserID, &m.Email, &m.Name, &m.Avatar, &m.Role, &m.JoinedAt); err != nil {
			return nil, err
		}
		members = append(members, m)
	}
	return members, rows.Err()
}

func (s *Store) CreateFamily(ctx context.Context, name, createdBy string) (models.Family, error) {
	var f models.Family
	err := s.pool.QueryRow(ctx, `
		INSERT INTO families (name, created_by)
		VALUES ($1, $2::uuid)
		RETURNING id::text, name, created_at`, name, createdBy,
	).Scan(&f.ID, &f.Name, &f.CreatedAt)
	return f, err
}

func (s *Store) AddMember(ctx context.Context, familyID, userID, role string) error {
	_, err := s.pool.Exec(ctx, `
		INSERT INTO family_members (family_id, user_id, role)
		VALUES ($1::uuid, $2::uuid, $3)`, familyID, userID, role)
	return err
}

func (s *Store) DefaultFamilyAvailable(ctx context.Context) (string, bool, error) {
	var familyID string
	err := s.pool.QueryRow(ctx, `
		SELECT f.id::text FROM families f
		WHERE NOT EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = f.id)
		ORDER BY f.created_at ASC LIMIT 1`).Scan(&familyID)
	if err == pgx.ErrNoRows {
		return "", false, nil
	}
	if err != nil {
		return "", false, err
	}
	return familyID, true, nil
}

func (s *Store) SetFamilyCreator(ctx context.Context, familyID, userID string) error {
	_, err := s.pool.Exec(ctx, `
		UPDATE families SET created_by = $2::uuid
		WHERE id = $1 AND created_by IS NULL`, familyID, userID)
	return err
}

func (s *Store) CreateInvite(ctx context.Context, familyID, role, code, createdBy string, expiresAt time.Time, maxUses int) (models.Invite, error) {
	var inv models.Invite
	err := s.pool.QueryRow(ctx, `
		INSERT INTO family_invites (family_id, code, role, expires_at, max_uses, created_by)
		VALUES ($1::uuid, $2, $3, $4, $5, $6::uuid)
		RETURNING id::text, family_id::text, code, role, expires_at, max_uses, used_count`,
		familyID, code, role, expiresAt, maxUses, createdBy,
	).Scan(&inv.ID, &inv.FamilyID, &inv.Code, &inv.Role, &inv.ExpiresAt, &inv.MaxUses, &inv.UsedCount)
	return inv, err
}

func (s *Store) ListActiveInvites(ctx context.Context, familyID string) ([]models.Invite, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT id::text, family_id::text, code, role, expires_at, max_uses, used_count
		FROM family_invites
		WHERE family_id = $1 AND expires_at > now() AND used_count < max_uses
		ORDER BY created_at DESC
		LIMIT 5`, familyID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	invites := make([]models.Invite, 0)
	for rows.Next() {
		var inv models.Invite
		if err := rows.Scan(&inv.ID, &inv.FamilyID, &inv.Code, &inv.Role, &inv.ExpiresAt, &inv.MaxUses, &inv.UsedCount); err != nil {
			return nil, err
		}
		invites = append(invites, inv)
	}
	return invites, rows.Err()
}

func (s *Store) GetInviteByCode(ctx context.Context, code string) (models.Invite, error) {
	var inv models.Invite
	err := s.pool.QueryRow(ctx, `
		SELECT id::text, family_id::text, code, role, expires_at, max_uses, used_count
		FROM family_invites WHERE code = $1`, code,
	).Scan(&inv.ID, &inv.FamilyID, &inv.Code, &inv.Role, &inv.ExpiresAt, &inv.MaxUses, &inv.UsedCount)
	return inv, err
}

func (s *Store) UseInvite(ctx context.Context, inviteID string) error {
	tag, err := s.pool.Exec(ctx, `
		UPDATE family_invites SET used_count = used_count + 1
		WHERE id = $1 AND used_count < max_uses AND expires_at > now()`, inviteID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}

func (s *Store) UpdateMemberRole(ctx context.Context, familyID, userID, role string) error {
	tag, err := s.pool.Exec(ctx, `
		UPDATE family_members SET role = $3
		WHERE family_id = $1 AND user_id = $2 AND role <> 'owner'`, familyID, userID, role)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}

func (s *Store) RemoveMember(ctx context.Context, familyID, userID string) error {
	tag, err := s.pool.Exec(ctx, `
		DELETE FROM family_members
		WHERE family_id = $1 AND user_id = $2 AND role <> 'owner'`, familyID, userID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}

func (s *Store) UpdateLastBaby(ctx context.Context, familyID, userID, babyID string) error {
	_, err := s.pool.Exec(ctx, `
		UPDATE family_members SET last_baby_id = $3::uuid
		WHERE family_id = $1 AND user_id = $2`, familyID, userID, babyID)
	return err
}
