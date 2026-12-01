package store

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/bippeishan/closetellie/backend/internal/models"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Store struct {
	pool *pgxpool.Pool
}

func New(pool *pgxpool.Pool) *Store {
	return &Store{pool: pool}
}

func (s *Store) Ping(ctx context.Context) error {
	return s.pool.Ping(ctx)
}

const babyColumns = `
	b.id::text, b.name, to_char(b.birthday, 'YYYY-MM-DD'), b.gender, b.avatar,
	b.height_cm::float8, b.weight_kg::float8, b.notes,
	(SELECT count(*) FROM garments g WHERE g.baby_id = b.id)::int,
	b.created_at, b.updated_at`

func scanBaby(row pgx.Row) (models.Baby, error) {
	var b models.Baby
	err := row.Scan(&b.ID, &b.Name, &b.Birthday, &b.Gender, &b.Avatar, &b.HeightCm, &b.WeightKg, &b.Notes, &b.GarmentCount, &b.CreatedAt, &b.UpdatedAt)
	return b, err
}

func (s *Store) ListBabies(ctx context.Context) ([]models.Baby, error) {
	rows, err := s.pool.Query(ctx, `SELECT `+babyColumns+` FROM babies b ORDER BY b.created_at ASC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	babies := make([]models.Baby, 0)
	for rows.Next() {
		b, err := scanBaby(rows)
		if err != nil {
			return nil, err
		}
		babies = append(babies, b)
	}
	return babies, rows.Err()
}

func (s *Store) GetBaby(ctx context.Context, id string) (models.Baby, error) {
	return scanBaby(s.pool.QueryRow(ctx, `SELECT `+babyColumns+` FROM babies b WHERE b.id = $1`, id))
}

func (s *Store) CreateBaby(ctx context.Context, in models.BabyInput) (models.Baby, error) {
	var id string
	err := s.pool.QueryRow(ctx, `
		INSERT INTO babies (name, birthday, gender, avatar, height_cm, weight_kg, notes)
		VALUES ($1, $2::date, $3, $4, $5, $6, $7)
		RETURNING id::text`,
		in.Name, in.Birthday, in.Gender, in.Avatar, in.HeightCm, in.WeightKg, in.Notes,
	).Scan(&id)
	if err != nil {
		return models.Baby{}, err
	}
	return s.GetBaby(ctx, id)
}

func (s *Store) UpdateBaby(ctx context.Context, id string, in models.BabyInput) (models.Baby, error) {
	tag, err := s.pool.Exec(ctx, `
		UPDATE babies SET
			name = $2, birthday = $3::date, gender = $4, avatar = $5,
			height_cm = $6, weight_kg = $7, notes = $8, updated_at = now()
		WHERE id = $1`,
		id, in.Name, in.Birthday, in.Gender, in.Avatar, in.HeightCm, in.WeightKg, in.Notes,
	)
	if err != nil {
		return models.Baby{}, err
	}
	if tag.RowsAffected() == 0 {
		return models.Baby{}, pgx.ErrNoRows
	}
	return s.GetBaby(ctx, id)
}

func (s *Store) DeleteBaby(ctx context.Context, id string) error {
	tag, err := s.pool.Exec(ctx, `DELETE FROM babies WHERE id = $1`, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}

const garmentColumns = `
	g.id::text, g.baby_id::text, g.name, g.category, g.color, g.brand, g.size, g.season,
	g.material, g.warmth::int, g.status, g.image_url, g.notes, g.favorite,
	to_char((SELECT max(o.worn_on) FROM outfit_items oi JOIN outfits o ON o.id = oi.outfit_id WHERE oi.garment_id = g.id), 'YYYY-MM-DD'),
	g.created_at, g.updated_at`

func scanGarment(row pgx.Row) (models.Garment, error) {
	var g models.Garment
	err := row.Scan(&g.ID, &g.BabyID, &g.Name, &g.Category, &g.Color, &g.Brand, &g.Size, &g.Season,
		&g.Material, &g.Warmth, &g.Status, &g.ImageURL, &g.Notes, &g.Favorite, &g.LastWorn, &g.CreatedAt, &g.UpdatedAt)
	return g, err
}

type GarmentFilter struct {
	BabyID   string
	Category string
	Season   string
	Status   string
	Query    string
	Favorite bool
}

func (s *Store) ListGarments(ctx context.Context, f GarmentFilter) ([]models.Garment, error) {
	where := []string{"1 = 1"}
	args := make([]any, 0, 6)

	add := func(clause string, value any) {
		args = append(args, value)
		where = append(where, fmt.Sprintf(clause, len(args)))
	}

	if f.BabyID != "" {
		add("(g.baby_id = $%d::uuid OR g.baby_id IS NULL)", f.BabyID)
	}
	if f.Category != "" {
		add("g.category = $%d", f.Category)
	}
	if f.Season != "" {
		add("g.season = $%d", f.Season)
	}
	if f.Status != "" {
		add("g.status = $%d", f.Status)
	}
	if f.Favorite {
		where = append(where, "g.favorite = true")
	}
	if f.Query != "" {
		args = append(args, f.Query)
		n := len(args)
		where = append(where, fmt.Sprintf(
			"(g.name ILIKE '%%' || $%d || '%%' OR g.brand ILIKE '%%' || $%d || '%%' OR g.color ILIKE '%%' || $%d || '%%' OR g.notes ILIKE '%%' || $%d || '%%')",
			n, n, n, n))
	}

	query := `SELECT ` + garmentColumns + ` FROM garments g WHERE ` + strings.Join(where, " AND ") +
		` ORDER BY g.favorite DESC, g.updated_at DESC`
	rows, err := s.pool.Query(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	garments := make([]models.Garment, 0)
	for rows.Next() {
		g, err := scanGarment(rows)
		if err != nil {
			return nil, err
		}
		garments = append(garments, g)
	}
	return garments, rows.Err()
}

func (s *Store) GetGarment(ctx context.Context, id string) (models.Garment, error) {
	return scanGarment(s.pool.QueryRow(ctx, `SELECT `+garmentColumns+` FROM garments g WHERE g.id = $1`, id))
}

func (s *Store) CreateGarment(ctx context.Context, in models.GarmentInput) (models.Garment, error) {
	var id string
	err := s.pool.QueryRow(ctx, `
		INSERT INTO garments (baby_id, name, category, color, brand, size, season, material, warmth, status, image_url, notes, favorite)
		VALUES ($1::uuid, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
		RETURNING id::text`,
		in.BabyID, in.Name, in.Category, in.Color, in.Brand, in.Size, in.Season,
		in.Material, in.Warmth, in.Status, in.ImageURL, in.Notes, in.Favorite,
	).Scan(&id)
	if err != nil {
		return models.Garment{}, err
	}
	return s.GetGarment(ctx, id)
}

func (s *Store) UpdateGarment(ctx context.Context, id string, in models.GarmentInput) (models.Garment, error) {
	tag, err := s.pool.Exec(ctx, `
		UPDATE garments SET
			baby_id = $2::uuid, name = $3, category = $4, color = $5, brand = $6, size = $7,
			season = $8, material = $9, warmth = $10, status = $11, image_url = $12,
			notes = $13, favorite = $14, updated_at = now()
		WHERE id = $1`,
		id, in.BabyID, in.Name, in.Category, in.Color, in.Brand, in.Size, in.Season,
		in.Material, in.Warmth, in.Status, in.ImageURL, in.Notes, in.Favorite,
	)
	if err != nil {
		return models.Garment{}, err
	}
	if tag.RowsAffected() == 0 {
		return models.Garment{}, pgx.ErrNoRows
	}
	return s.GetGarment(ctx, id)
}

func (s *Store) DeleteGarment(ctx context.Context, id string) error {
	tag, err := s.pool.Exec(ctx, `DELETE FROM garments WHERE id = $1`, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}

type OutfitFilter struct {
	BabyID string
	From   string
	To     string
	Limit  int
}

const outfitColumns = `
	o.id::text, o.baby_id::text, to_char(o.worn_on, 'YYYY-MM-DD'), o.title, o.occasion,
	o.weather, o.temperature::int, o.notes, o.source, o.created_at, o.updated_at`

func scanOutfit(row pgx.Row) (models.Outfit, error) {
	var o models.Outfit
	err := row.Scan(&o.ID, &o.BabyID, &o.WornOn, &o.Title, &o.Occasion, &o.Weather, &o.Temperature,
		&o.Notes, &o.Source, &o.CreatedAt, &o.UpdatedAt)
	o.Items = []models.Garment{}
	return o, err
}

func (s *Store) ListOutfits(ctx context.Context, f OutfitFilter) ([]models.Outfit, error) {
	where := []string{"1 = 1"}
	args := make([]any, 0, 4)
	add := func(clause string, value any) {
		args = append(args, value)
		where = append(where, fmt.Sprintf(clause, len(args)))
	}
	if f.BabyID != "" {
		add("(o.baby_id = $%d::uuid OR o.baby_id IS NULL)", f.BabyID)
	}
	if f.From != "" {
		add("o.worn_on >= $%d::date", f.From)
	}
	if f.To != "" {
		add("o.worn_on <= $%d::date", f.To)
	}
	if f.Limit <= 0 || f.Limit > 200 {
		f.Limit = 60
	}
	args = append(args, f.Limit)

	query := `SELECT ` + outfitColumns + ` FROM outfits o WHERE ` + strings.Join(where, " AND ") +
		fmt.Sprintf(` ORDER BY o.worn_on DESC, o.created_at DESC LIMIT $%d`, len(args))
	rows, err := s.pool.Query(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	outfits := make([]models.Outfit, 0)
	ids := make([]string, 0)
	for rows.Next() {
		o, err := scanOutfit(rows)
		if err != nil {
			return nil, err
		}
		outfits = append(outfits, o)
		ids = append(ids, o.ID)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	if len(outfits) == 0 {
		return outfits, nil
	}

	itemsByOutfit, err := s.outfitItems(ctx, ids)
	if err != nil {
		return nil, err
	}
	for i := range outfits {
		if items, ok := itemsByOutfit[outfits[i].ID]; ok {
			outfits[i].Items = items
		}
	}
	return outfits, nil
}

func (s *Store) GetOutfit(ctx context.Context, id string) (models.Outfit, error) {
	o, err := scanOutfit(s.pool.QueryRow(ctx, `SELECT `+outfitColumns+` FROM outfits o WHERE o.id = $1`, id))
	if err != nil {
		return models.Outfit{}, err
	}
	itemsByOutfit, err := s.outfitItems(ctx, []string{id})
	if err != nil {
		return models.Outfit{}, err
	}
	if items, ok := itemsByOutfit[id]; ok {
		o.Items = items
	}
	return o, nil
}

func (s *Store) outfitItems(ctx context.Context, outfitIDs []string) (map[string][]models.Garment, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT oi.outfit_id::text, `+garmentColumns+`
		FROM outfit_items oi
		JOIN garments g ON g.id = oi.garment_id
		WHERE oi.outfit_id = ANY($1::uuid[])
		ORDER BY oi.position ASC, g.name ASC`, outfitIDs)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	result := make(map[string][]models.Garment, len(outfitIDs))
	for rows.Next() {
		var outfitID string
		var g models.Garment
		if err := rows.Scan(&outfitID, &g.ID, &g.BabyID, &g.Name, &g.Category, &g.Color, &g.Brand, &g.Size, &g.Season,
			&g.Material, &g.Warmth, &g.Status, &g.ImageURL, &g.Notes, &g.Favorite, &g.LastWorn, &g.CreatedAt, &g.UpdatedAt); err != nil {
			return nil, err
		}
		result[outfitID] = append(result[outfitID], g)
	}
	return result, rows.Err()
}

func (s *Store) CreateOutfit(ctx context.Context, in models.OutfitInput) (models.Outfit, error) {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return models.Outfit{}, err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	var id string
	err = tx.QueryRow(ctx, `
		INSERT INTO outfits (baby_id, worn_on, title, occasion, weather, temperature, notes, source)
		VALUES ($1::uuid, $2::date, $3, $4, $5, $6, $7, $8)
		RETURNING id::text`,
		in.BabyID, in.WornOn, in.Title, in.Occasion, in.Weather, in.Temperature, in.Notes, in.Source,
	).Scan(&id)
	if err != nil {
		return models.Outfit{}, err
	}

	seen := make(map[string]bool, len(in.ItemIDs))
	for i, garmentID := range in.ItemIDs {
		if garmentID == "" || seen[garmentID] {
			continue
		}
		seen[garmentID] = true
		if _, err := tx.Exec(ctx, `INSERT INTO outfit_items (outfit_id, garment_id, position) VALUES ($1, $2, $3)`, id, garmentID, i); err != nil {
			return models.Outfit{}, fmt.Errorf("attach garment %s: %w", garmentID, err)
		}
	}

	if err := tx.Commit(ctx); err != nil {
		return models.Outfit{}, err
	}
	return s.GetOutfit(ctx, id)
}

func (s *Store) DeleteOutfit(ctx context.Context, id string) error {
	tag, err := s.pool.Exec(ctx, `DELETE FROM outfits WHERE id = $1`, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}

func (s *Store) Stats(ctx context.Context, babyID string) (models.Stats, error) {
	var stats models.Stats
	err := s.pool.QueryRow(ctx, `
		SELECT
			count(*)::int,
			count(*) FILTER (WHERE status = 'in_closet')::int,
			count(*) FILTER (WHERE status = 'laundry')::int,
			count(*) FILTER (WHERE favorite)::int
		FROM garments
		WHERE $1 = '' OR baby_id = $1::uuid OR baby_id IS NULL`, babyID).
		Scan(&stats.Total, &stats.InCloset, &stats.Laundry, &stats.Favorites)
	if err != nil {
		return stats, err
	}

	err = s.pool.QueryRow(ctx, `
		SELECT count(*)::int FROM outfits
		WHERE worn_on >= current_date - 30 AND ($1 = '' OR baby_id = $1::uuid OR baby_id IS NULL)`, babyID).
		Scan(&stats.Outfits30d)
	if err != nil {
		return stats, err
	}

	rows, err := s.pool.Query(ctx, `
		SELECT category, count(*)::int FROM garments
		WHERE $1 = '' OR baby_id = $1::uuid OR baby_id IS NULL
		GROUP BY category ORDER BY count(*) DESC`, babyID)
	if err != nil {
		return stats, err
	}
	defer rows.Close()
	stats.ByCategory = make([]models.CategoryCount, 0)
	for rows.Next() {
		var c models.CategoryCount
		if err := rows.Scan(&c.Category, &c.Count); err != nil {
			return stats, err
		}
		stats.ByCategory = append(stats.ByCategory, c)
	}
	return stats, rows.Err()
}

func IsNotFound(err error) bool {
	return errors.Is(err, pgx.ErrNoRows)
}
