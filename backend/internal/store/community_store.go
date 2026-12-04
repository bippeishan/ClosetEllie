package store

import (
	"context"
	"github.com/bippeishan/closetellie/backend/internal/models"
	"github.com/jackc/pgx/v5"
)

func communityColumns() string {
	return `p.id::text, p.author_id::text, p.author_name, p.post_type, p.title, p.body, p.image_url, p.outfit_id::text, p.baby_id::text, p.likes_count, EXISTS (SELECT 1 FROM community_post_likes l WHERE l.post_id = p.id AND l.user_id = $2::uuid), p.author_id = $2::uuid, p.created_at`
}
func scanCommunity(row pgx.Row) (models.CommunityPost, error) {
	var p models.CommunityPost
	err := row.Scan(&p.ID, &p.AuthorID, &p.AuthorName, &p.PostType, &p.Title, &p.Body, &p.ImageURL, &p.OutfitID, &p.BabyID, &p.LikesCount, &p.Liked, &p.IsMine, &p.CreatedAt)
	return p, err
}
func (s *Store) ListCommunityPosts(ctx context.Context, userID string, limit int) ([]models.CommunityPost, error) {
	if limit < 1 || limit > 100 {
		limit = 30
	}
	rows, err := s.pool.Query(ctx, `SELECT `+communityColumns()+` FROM community_posts p ORDER BY p.created_at DESC LIMIT $1`, limit, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	posts := make([]models.CommunityPost, 0)
	for rows.Next() {
		var p models.CommunityPost
		if err := rows.Scan(&p.ID, &p.AuthorID, &p.AuthorName, &p.PostType, &p.Title, &p.Body, &p.ImageURL, &p.OutfitID, &p.BabyID, &p.LikesCount, &p.Liked, &p.IsMine, &p.CreatedAt); err != nil {
			return nil, err
		}
		posts = append(posts, p)
	}
	return posts, rows.Err()
}
func (s *Store) ListMyCommunityPosts(ctx context.Context, familyID, userID string) ([]models.CommunityPost, error) {
	rows, err := s.pool.Query(ctx, `SELECT `+communityColumns()+` FROM community_posts p WHERE p.family_id=$1 AND p.author_id=$3::uuid ORDER BY p.created_at DESC`, familyID, userID, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	posts := make([]models.CommunityPost, 0)
	for rows.Next() {
		var p models.CommunityPost
		if err := rows.Scan(&p.ID, &p.AuthorID, &p.AuthorName, &p.PostType, &p.Title, &p.Body, &p.ImageURL, &p.OutfitID, &p.BabyID, &p.LikesCount, &p.Liked, &p.IsMine, &p.CreatedAt); err != nil {
			return nil, err
		}
		posts = append(posts, p)
	}
	return posts, rows.Err()
}
func (s *Store) CreateCommunityPost(ctx context.Context, familyID, userID, userName string, in models.CommunityPostInput) (models.CommunityPost, error) {
	var id string
	err := s.pool.QueryRow(ctx, `INSERT INTO community_posts(family_id,author_id,author_name,post_type,title,body,image_url,outfit_id,baby_id) VALUES($1::uuid,$2::uuid,$3,$4,$5,$6,$7,NULLIF($8,'')::uuid,NULLIF($9,'')::uuid) RETURNING id::text`, familyID, userID, userName, in.PostType, in.Title, in.Body, in.ImageURL, in.OutfitID, in.BabyID).Scan(&id)
	if err != nil {
		return models.CommunityPost{}, err
	}
	return s.GetCommunityPost(ctx, userID, id)
}
func (s *Store) GetCommunityPost(ctx context.Context, userID, id string) (models.CommunityPost, error) {
	return scanCommunity(s.pool.QueryRow(ctx, `SELECT `+communityColumns()+` FROM community_posts p WHERE p.id=$1::uuid`, id, userID))
}
func (s *Store) DeleteCommunityPost(ctx context.Context, familyID, userID, id string) error {
	tag, err := s.pool.Exec(ctx, `DELETE FROM community_posts WHERE id=$1::uuid AND family_id=$2::uuid AND author_id=$3::uuid`, id, familyID, userID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}
func (s *Store) ReportCommunityPost(ctx context.Context, reporterID, postID, reason string) error {
	_, err := s.pool.Exec(ctx, `INSERT INTO admin_reports (reporter_id, target_type, target_id, reason) SELECT $1::uuid, 'community_post', id, $3 FROM community_posts WHERE id=$2::uuid AND NOT EXISTS (SELECT 1 FROM admin_reports WHERE reporter_id=$1::uuid AND target_type='community_post' AND target_id=$2::uuid AND status IN ('open','reviewing'))`, reporterID, postID, reason)
	return err
}
func (s *Store) ToggleCommunityLike(ctx context.Context, userID, id string) (models.CommunityPost, error) {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return models.CommunityPost{}, err
	}
	defer tx.Rollback(ctx)
	var exists bool
	err = tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM community_post_likes WHERE post_id=$1::uuid AND user_id=$2::uuid)`, id, userID).Scan(&exists)
	if err != nil {
		return models.CommunityPost{}, err
	}
	if exists {
		_, err = tx.Exec(ctx, `DELETE FROM community_post_likes WHERE post_id=$1::uuid AND user_id=$2::uuid`, id, userID)
	} else {
		_, err = tx.Exec(ctx, `INSERT INTO community_post_likes(post_id,user_id) VALUES($1::uuid,$2::uuid)`, id, userID)
	}
	if err != nil {
		return models.CommunityPost{}, err
	}
	if _, err = tx.Exec(ctx, `UPDATE community_posts SET likes_count=(SELECT count(*) FROM community_post_likes WHERE post_id=$1::uuid) WHERE id=$1::uuid`, id); err != nil {
		return models.CommunityPost{}, err
	}
	if err = tx.Commit(ctx); err != nil {
		return models.CommunityPost{}, err
	}
	return s.GetCommunityPost(ctx, userID, id)
}
