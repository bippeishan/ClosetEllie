package store

import (
	"context"
	"fmt"

	"github.com/bippeishan/closetellie/backend/internal/models"
)

const freeWardrobeSlots = 30

func wardrobeSlotPrice(purchasedSlots int) int64 {
	return int64(purchasedSlots/10 + 1)
}

func (s *Store) GetWardrobeCapacity(ctx context.Context, userID, familyID string) (models.WardrobeCapacity, error) {
	var result models.WardrobeCapacity
	err := s.pool.QueryRow(ctx, `
		SELECT COALESCE((SELECT count(*) FROM garments WHERE family_id = $2 AND status <> 'retired'), 0)::int,
		       purchased_slots
		FROM wardrobe_capacities WHERE user_id = $1::uuid`, userID, familyID).Scan(&result.UsedSlots, &result.PurchasedSlots)
	if err != nil {
		return result, err
	}
	result.TotalSlots = freeWardrobeSlots + result.PurchasedSlots
	result.FreeSlots = result.TotalSlots - result.UsedSlots
	result.NextSlotPrice = wardrobeSlotPrice(result.PurchasedSlots)
	return result, nil
}

func (s *Store) ExpandWardrobe(ctx context.Context, userID, familyID string, slots int) (models.WardrobeCapacity, int64, error) {
	if slots < 1 || slots > 1000 {
		return models.WardrobeCapacity{}, 0, fmt.Errorf("扩容格数需要在 1 到 1000 之间")
	}
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return models.WardrobeCapacity{}, 0, err
	}
	defer tx.Rollback(ctx)

	var purchased, used int
	err = tx.QueryRow(ctx, `SELECT purchased_slots FROM wardrobe_capacities WHERE user_id = $1::uuid FOR UPDATE`, userID).Scan(&purchased)
	if err != nil {
		return models.WardrobeCapacity{}, 0, err
	}
	err = tx.QueryRow(ctx, `SELECT count(*)::int FROM garments WHERE family_id = $1 AND status <> 'retired'`, familyID).Scan(&used)
	if err != nil {
		return models.WardrobeCapacity{}, 0, err
	}
	var cost int64
	for slot := 0; slot < slots; slot++ {
		cost += wardrobeSlotPrice(purchased + slot)
	}
	var balance, balanceAfter int64
	err = tx.QueryRow(ctx, `SELECT balance FROM yuanbao_accounts WHERE user_id = $1::uuid FOR UPDATE`, userID).Scan(&balance)
	if err != nil {
		return models.WardrobeCapacity{}, 0, err
	}
	if balance < cost {
		return models.WardrobeCapacity{}, 0, fmt.Errorf("元宝余额不足，需要 %d 个元宝", cost)
	}
	balanceAfter = balance - cost
	if _, err = tx.Exec(ctx, `UPDATE yuanbao_accounts SET balance = $2, updated_at = now() WHERE user_id = $1::uuid`, userID, balanceAfter); err != nil {
		return models.WardrobeCapacity{}, 0, err
	}
	if _, err = tx.Exec(ctx, `UPDATE wardrobe_capacities SET purchased_slots = purchased_slots + $2, updated_at = now() WHERE user_id = $1::uuid`, userID, slots); err != nil {
		return models.WardrobeCapacity{}, 0, err
	}
	if _, err = tx.Exec(ctx, `INSERT INTO yuanbao_ledger (user_id, amount, direction, source, reference_id, balance_after, description) VALUES ($1::uuid, $2, 'spend', 'wardrobe_capacity', '', $3, $4)`, userID, cost, balanceAfter, fmt.Sprintf("衣橱扩容 %d 格", slots)); err != nil {
		return models.WardrobeCapacity{}, 0, err
	}
	if err = tx.Commit(ctx); err != nil {
		return models.WardrobeCapacity{}, 0, err
	}
	return models.WardrobeCapacity{UsedSlots: used, FreeSlots: freeWardrobeSlots + purchased + slots - used, PurchasedSlots: purchased + slots, TotalSlots: freeWardrobeSlots + purchased + slots, NextSlotPrice: wardrobeSlotPrice(purchased + slots)}, cost, nil
}

func (s *Store) CreateGarmentWithCapacity(ctx context.Context, familyID, userID string, in models.GarmentInput) (models.Garment, error) {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return models.Garment{}, err
	}
	defer tx.Rollback(ctx)
	var purchased, used int
	if err := tx.QueryRow(ctx, `SELECT purchased_slots FROM wardrobe_capacities WHERE user_id = $1::uuid FOR UPDATE`, userID).Scan(&purchased); err != nil {
		return models.Garment{}, err
	}
	if err := tx.QueryRow(ctx, `SELECT count(*)::int FROM garments WHERE family_id = $1 AND status <> 'retired'`, familyID).Scan(&used); err != nil {
		return models.Garment{}, err
	}
	if in.Status != "retired" && used >= freeWardrobeSlots+purchased {
		return models.Garment{}, fmt.Errorf("衣橱容量已满（%d/%d 格），请先扩容或移除已退役衣物", used, freeWardrobeSlots+purchased)
	}
	var id string
	if err := tx.QueryRow(ctx, `INSERT INTO garments (family_id, baby_id, name, category, color, brand, size, season, material, warmth, status, image_url, notes, favorite, created_by) VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15::uuid) RETURNING id::text`, familyID, in.BabyID, in.Name, in.Category, in.Color, in.Brand, in.Size, in.Season, in.Material, in.Warmth, in.Status, in.ImageURL, in.Notes, in.Favorite, userID).Scan(&id); err != nil {
		return models.Garment{}, err
	}
	if err := tx.Commit(ctx); err != nil {
		return models.Garment{}, err
	}
	return s.GetGarment(ctx, familyID, id)
}
