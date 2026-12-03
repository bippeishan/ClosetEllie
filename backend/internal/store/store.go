package store

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"strconv"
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
	b.id::text, b.profile_type, b.name, to_char(b.birthday, 'YYYY-MM-DD'), b.gender, b.avatar,
	b.height_cm::float8, b.weight_kg::float8, b.head_circumference_cm::float8,
	b.shoe_size, b.clothing_size, b.temperature_preference, b.style_preference, b.material_sensitivity, b.notes,
	(SELECT count(*) FROM garments g WHERE g.baby_id = b.id)::int,
	b.created_at, b.updated_at`

func scanBaby(row pgx.Row) (models.Baby, error) {
	var b models.Baby
	err := row.Scan(&b.ID, &b.ProfileType, &b.Name, &b.Birthday, &b.Gender, &b.Avatar, &b.HeightCm, &b.WeightKg, &b.HeadCircumferenceCm, &b.ShoeSize, &b.ClothingSize, &b.TemperaturePreference, &b.StylePreference, &b.MaterialSensitivity, &b.Notes, &b.GarmentCount, &b.CreatedAt, &b.UpdatedAt)
	return b, err
}

func (s *Store) ListSizeReminders(ctx context.Context, familyID, babyID string, height *float64) ([]models.SizeReminder, error) {
	if height == nil {
		return []models.SizeReminder{}, nil
	}
	rows, err := s.pool.Query(ctx, `
		SELECT g.id::text, g.name, g.size, g.status
		FROM garments g
		JOIN babies b ON b.id = g.baby_id
		WHERE g.family_id = $1 AND g.baby_id = $2::uuid AND b.archived_at IS NULL
		  AND g.status <> 'retired' AND g.size <> ''
		ORDER BY g.name`, familyID, babyID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	numericSize := regexp.MustCompile(`[0-9]+(?:\.[0-9]+)?`)
	reminders := make([]models.SizeReminder, 0)
	for rows.Next() {
		var id, name, size, status string
		if err := rows.Scan(&id, &name, &size, &status); err != nil {
			return nil, err
		}
		matches := numericSize.FindAllString(size, -1)
		if len(matches) == 0 {
			continue
		}
		limit, err := strconv.ParseFloat(matches[len(matches)-1], 64)
		if err != nil || limit < 40 || limit > 180 {
			continue
		}
		level := ""
		message := ""
		if *height >= limit {
			level = "tooSmall"
			message = fmt.Sprintf("身高 %.1f cm，已达到 %s 码建议上限 %.0f cm", *height, size, limit)
		} else if *height >= limit-3 {
			level = "soon"
			message = fmt.Sprintf("身高 %.1f cm，距离 %s 码建议上限 %.0f cm 只差 %.1f cm", *height, size, limit, limit-*height)
		}
		if level != "" {
			reminders = append(reminders, models.SizeReminder{GarmentID: id, Name: name, Size: size, Status: status, Level: level, Message: message})
		}
	}
	return reminders, rows.Err()
}

func (s *Store) ListGrowthMeasurements(ctx context.Context, familyID, babyID string) ([]models.GrowthMeasurement, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT id::text, to_char(measured_on, 'YYYY-MM-DD'), height_cm::float8, weight_kg::float8
		FROM baby_growth_measurements
		WHERE family_id = $1 AND baby_id = $2::uuid
		ORDER BY measured_on DESC`, familyID, babyID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	measurements := make([]models.GrowthMeasurement, 0)
	for rows.Next() {
		var measurement models.GrowthMeasurement
		if err := rows.Scan(&measurement.ID, &measurement.MeasuredOn, &measurement.HeightCm, &measurement.WeightKg); err != nil {
			return nil, err
		}
		measurements = append(measurements, measurement)
	}
	return measurements, rows.Err()
}

func (s *Store) SaveGrowthMeasurement(ctx context.Context, familyID, babyID string, in models.GrowthMeasurementInput) (models.GrowthMeasurement, error) {
	var measurement models.GrowthMeasurement
	err := s.pool.QueryRow(ctx, `
		INSERT INTO baby_growth_measurements (family_id, baby_id, measured_on, height_cm, weight_kg)
		VALUES ($1::uuid, $2::uuid, $3::date, $4, $5)
		ON CONFLICT (baby_id, measured_on) DO UPDATE SET height_cm = EXCLUDED.height_cm, weight_kg = EXCLUDED.weight_kg
		RETURNING id::text, to_char(measured_on, 'YYYY-MM-DD'), height_cm::float8, weight_kg::float8`,
		familyID, babyID, in.MeasuredOn, in.HeightCm, in.WeightKg,
	).Scan(&measurement.ID, &measurement.MeasuredOn, &measurement.HeightCm, &measurement.WeightKg)
	if err != nil {
		return measurement, err
	}
	_, err = s.pool.Exec(ctx, `UPDATE babies SET height_cm = $3, weight_kg = COALESCE($4, weight_kg), updated_at = now() WHERE id = $2::uuid AND family_id = $1`, familyID, babyID, in.HeightCm, in.WeightKg)
	return measurement, err
}

func (s *Store) ListBabies(ctx context.Context, familyID string) ([]models.Baby, error) {
	rows, err := s.pool.Query(ctx, `SELECT `+babyColumns+` FROM babies b
		WHERE b.family_id = $1 AND b.archived_at IS NULL
		ORDER BY b.created_at ASC`, familyID)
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

func (s *Store) GetBaby(ctx context.Context, familyID, id string) (models.Baby, error) {
	return scanBaby(s.pool.QueryRow(ctx, `SELECT `+babyColumns+` FROM babies b
		WHERE b.id = $2 AND b.family_id = $1 AND b.archived_at IS NULL`, familyID, id))
}

func (s *Store) CreateBaby(ctx context.Context, familyID string, in models.BabyInput) (models.Baby, error) {
	var id string
	err := s.pool.QueryRow(ctx, `
		INSERT INTO babies (family_id, profile_type, name, birthday, gender, avatar, height_cm, weight_kg, head_circumference_cm, shoe_size, clothing_size, temperature_preference, style_preference, material_sensitivity, notes)
		VALUES ($1::uuid, $2, $3, $4::date, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
		RETURNING id::text`,
		familyID, in.ProfileType, in.Name, in.Birthday, in.Gender, in.Avatar, in.HeightCm, in.WeightKg, in.HeadCircumferenceCm, in.ShoeSize, in.ClothingSize, in.TemperaturePreference, in.StylePreference, in.MaterialSensitivity, in.Notes,
	).Scan(&id)
	if err != nil {
		return models.Baby{}, err
	}
	return s.GetBaby(ctx, familyID, id)
}

func (s *Store) UpdateBaby(ctx context.Context, familyID, id string, in models.BabyInput) (models.Baby, error) {
	tag, err := s.pool.Exec(ctx, `
		UPDATE babies SET
			profile_type = $3, name = $4, birthday = $5::date, gender = $6, avatar = $7,
			height_cm = $8, weight_kg = $9, head_circumference_cm = $10,
			shoe_size = $11, clothing_size = $12, temperature_preference = $13,
			style_preference = $14, material_sensitivity = $15, notes = $16, updated_at = now()
		WHERE id = $2 AND family_id = $1 AND archived_at IS NULL`,
		familyID, id, in.ProfileType, in.Name, in.Birthday, in.Gender, in.Avatar, in.HeightCm, in.WeightKg, in.HeadCircumferenceCm, in.ShoeSize, in.ClothingSize, in.TemperaturePreference, in.StylePreference, in.MaterialSensitivity, in.Notes,
	)
	if err != nil {
		return models.Baby{}, err
	}
	if tag.RowsAffected() == 0 {
		return models.Baby{}, pgx.ErrNoRows
	}
	return s.GetBaby(ctx, familyID, id)
}

// DeleteBaby archives a baby instead of deleting the row. Garments and outfits
// keep their history, and the baby disappears from the picker.
func (s *Store) DeleteBaby(ctx context.Context, familyID, id string) error {
	tag, err := s.pool.Exec(ctx, `UPDATE babies SET archived_at = now(), updated_at = now()
		WHERE id = $2 AND family_id = $1 AND archived_at IS NULL`, familyID, id)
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
	g.material, g.pattern, g.fit, g.warmth::int, g.status, g.image_url, g.notes, g.favorite,
	to_char((SELECT max(o.worn_on) FROM outfit_items oi JOIN outfits o ON o.id = oi.outfit_id WHERE oi.garment_id = g.id), 'YYYY-MM-DD'),
	g.created_at, g.updated_at`

func scanGarment(row pgx.Row) (models.Garment, error) {
	var g models.Garment
	err := row.Scan(&g.ID, &g.BabyID, &g.Name, &g.Category, &g.Color, &g.Brand, &g.Size, &g.Season,
		&g.Material, &g.Pattern, &g.Fit, &g.Warmth, &g.Status, &g.ImageURL, &g.Notes, &g.Favorite, &g.LastWorn, &g.CreatedAt, &g.UpdatedAt)
	return g, err
}

type GarmentFilter struct {
	FamilyID string
	BabyID   string
	Category string
	Season   string
	Status   string
	Query    string
	Favorite bool
}

func (s *Store) ListGarments(ctx context.Context, f GarmentFilter) ([]models.Garment, error) {
	where := []string{"g.family_id = $1"}
	args := make([]any, 0, 7)
	args = append(args, f.FamilyID)

	add := func(clause string, value any) {
		args = append(args, value)
		where = append(where, fmt.Sprintf(clause, len(args)))
	}

	if f.BabyID != "" {
		add("g.baby_id = $%d::uuid", f.BabyID)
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

func (s *Store) GetGarment(ctx context.Context, familyID, id string) (models.Garment, error) {
	return scanGarment(s.pool.QueryRow(ctx, `SELECT `+garmentColumns+` FROM garments g
		WHERE g.id = $2 AND g.family_id = $1`, familyID, id))
}

func (s *Store) CreateGarment(ctx context.Context, familyID, createdBy string, in models.GarmentInput) (models.Garment, error) {
	var id string
	err := s.pool.QueryRow(ctx, `
		INSERT INTO garments (
			family_id, baby_id, name, category, color, brand, size, season,
			material, pattern, fit, warmth, status, image_url, notes, favorite, created_by
		)
		VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17::uuid)
		RETURNING id::text`,
		familyID, in.BabyID, in.Name, in.Category, in.Color, in.Brand, in.Size, in.Season,
		in.Material, in.Pattern, in.Fit, in.Warmth, in.Status, in.ImageURL, in.Notes, in.Favorite, createdBy,
	).Scan(&id)
	if err != nil {
		return models.Garment{}, err
	}
	return s.GetGarment(ctx, familyID, id)
}

func (s *Store) UpdateGarmentWithCapacity(ctx context.Context, familyID, userID, id string, in models.GarmentInput) (models.Garment, error) {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return models.Garment{}, err
	}
	defer tx.Rollback(ctx)
	var oldStatus string
	if err := tx.QueryRow(ctx, `SELECT status FROM garments WHERE id = $1::uuid AND family_id = $2 FOR UPDATE`, id, familyID).Scan(&oldStatus); err != nil {
		return models.Garment{}, err
	}
	if oldStatus == "retired" && in.Status != "retired" {
		var purchased, used int
		if err := tx.QueryRow(ctx, `SELECT purchased_slots FROM wardrobe_capacities WHERE user_id = $1::uuid FOR UPDATE`, userID).Scan(&purchased); err != nil {
			return models.Garment{}, err
		}
		if err := tx.QueryRow(ctx, `SELECT count(*)::int FROM garments WHERE family_id = $1 AND status <> 'retired'`, familyID).Scan(&used); err != nil {
			return models.Garment{}, err
		}
		if used >= freeWardrobeSlots+purchased {
			return models.Garment{}, fmt.Errorf("衣橱容量已满（%d/%d 格），请先扩容或移除已退役衣物", used, freeWardrobeSlots+purchased)
		}
	}
	if _, err := tx.Exec(ctx, `UPDATE garments SET baby_id = $3::uuid, name = $4, category = $5, color = $6, brand = $7, size = $8, season = $9, material = $10, pattern = $11, fit = $12, warmth = $13, status = $14, image_url = $15, notes = $16, favorite = $17, updated_at = now() WHERE id = $2::uuid AND family_id = $1`, familyID, id, in.BabyID, in.Name, in.Category, in.Color, in.Brand, in.Size, in.Season, in.Material, in.Pattern, in.Fit, in.Warmth, in.Status, in.ImageURL, in.Notes, in.Favorite); err != nil {
		return models.Garment{}, err
	}
	if err := tx.Commit(ctx); err != nil {
		return models.Garment{}, err
	}
	return s.GetGarment(ctx, familyID, id)
}
func (s *Store) UpdateGarment(ctx context.Context, familyID, id string, in models.GarmentInput) (models.Garment, error) {
	tag, err := s.pool.Exec(ctx, `
		UPDATE garments SET
			baby_id = $3::uuid, name = $4, category = $5, color = $6, brand = $7, size = $8,
			season = $9, material = $10, pattern = $11, fit = $12, warmth = $13, status = $14, image_url = $15,
			notes = $16, favorite = $17, updated_at = now()
		WHERE id = $2 AND family_id = $1`,
		familyID, id, in.BabyID, in.Name, in.Category, in.Color, in.Brand, in.Size, in.Season,
		in.Material, in.Pattern, in.Fit, in.Warmth, in.Status, in.ImageURL, in.Notes, in.Favorite,
	)
	if err != nil {
		return models.Garment{}, err
	}
	if tag.RowsAffected() == 0 {
		return models.Garment{}, pgx.ErrNoRows
	}
	return s.GetGarment(ctx, familyID, id)
}

func (s *Store) DeleteGarment(ctx context.Context, familyID, id string) error {
	tag, err := s.pool.Exec(ctx, `DELETE FROM garments WHERE id = $2 AND family_id = $1`, familyID, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}

type OutfitFilter struct {
	FamilyID string
	BabyID   string
	From     string
	To       string
	Limit    int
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
	where := []string{"o.family_id = $1"}
	args := make([]any, 0, 5)
	args = append(args, f.FamilyID)
	add := func(clause string, value any) {
		args = append(args, value)
		where = append(where, fmt.Sprintf(clause, len(args)))
	}
	if f.BabyID != "" {
		add("o.baby_id = $%d::uuid", f.BabyID)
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

func (s *Store) GetOutfit(ctx context.Context, familyID, id string) (models.Outfit, error) {
	o, err := scanOutfit(s.pool.QueryRow(ctx, `SELECT `+outfitColumns+` FROM outfits o
		WHERE o.id = $2 AND o.family_id = $1`, familyID, id))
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
			&g.Material, &g.Pattern, &g.Fit, &g.Warmth, &g.Status, &g.ImageURL, &g.Notes, &g.Favorite, &g.LastWorn, &g.CreatedAt, &g.UpdatedAt); err != nil {
			return nil, err
		}
		result[outfitID] = append(result[outfitID], g)
	}
	return result, rows.Err()
}

func (s *Store) CreateOutfit(ctx context.Context, familyID, createdBy string, in models.OutfitInput) (models.Outfit, error) {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return models.Outfit{}, err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	var id string
	err = tx.QueryRow(ctx, `
		INSERT INTO outfits (family_id, baby_id, worn_on, title, occasion, weather, temperature, notes, source, created_by)
		VALUES ($1::uuid, $2::uuid, $3::date, $4, $5, $6, $7, $8, $9, $10::uuid)
		RETURNING id::text`,
		familyID, in.BabyID, in.WornOn, in.Title, in.Occasion, in.Weather, in.Temperature, in.Notes, in.Source, createdBy,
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
	return s.GetOutfit(ctx, familyID, id)
}

func (s *Store) UpdateOutfit(ctx context.Context, familyID, id string, in models.OutfitUpdateInput) error {
	tag, err := s.pool.Exec(ctx, `UPDATE outfits SET worn_on = $3::date, title = $4, occasion = $5, weather = $6, temperature = $7, notes = $8, updated_at = now() WHERE family_id = $1 AND id = $2`, familyID, id, in.WornOn, in.Title, in.Occasion, in.Weather, in.Temperature, in.Notes)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}

func (s *Store) DeleteOutfit(ctx context.Context, familyID, id string) error {
	tag, err := s.pool.Exec(ctx, `DELETE FROM outfits WHERE id = $2 AND family_id = $1`, familyID, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}

func (s *Store) Stats(ctx context.Context, familyID, babyID string) (models.Stats, error) {
	var stats models.Stats
	err := s.pool.QueryRow(ctx, `
		SELECT
			count(*)::int,
			count(*) FILTER (WHERE status = 'in_closet')::int,
			count(*) FILTER (WHERE status = 'laundry')::int,
			count(*) FILTER (WHERE favorite)::int
		FROM garments
		WHERE family_id = $1 AND ($2 = '' OR baby_id = $2::uuid)`, familyID, babyID).
		Scan(&stats.Total, &stats.InCloset, &stats.Laundry, &stats.Favorites)
	if err != nil {
		return stats, err
	}

	err = s.pool.QueryRow(ctx, `
		SELECT count(*)::int FROM outfits
		WHERE family_id = $1 AND worn_on >= current_date - 30 AND ($2 = '' OR baby_id = $2::uuid)`, familyID, babyID).
		Scan(&stats.Outfits30d)
	if err != nil {
		return stats, err
	}

	rows, err := s.pool.Query(ctx, `
		SELECT category, count(*)::int FROM garments
		WHERE family_id = $1 AND ($2 = '' OR baby_id = $2::uuid)
		GROUP BY category ORDER BY count(*) DESC`, familyID, babyID)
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
