package store

import (
	"context"
	"errors"
	"fmt"
	"github.com/bippeishan/closetellie/backend/internal/models"
)

const videoRewardAmount int64 = 5
const videoRewardDailyLimit = 3

func (s *Store) GetVideoRewardStatus(ctx context.Context, userID string) (models.VideoRewardStatus, error) {
	var claimed int
	err := s.pool.QueryRow(ctx, `SELECT count(*)::int FROM yuanbao_ledger WHERE user_id=$1::uuid AND source='video' AND direction='earn' AND created_at >= current_date`, userID).Scan(&claimed)
	return models.VideoRewardStatus{RewardAmount: videoRewardAmount, DailyLimit: videoRewardDailyLimit, ClaimedToday: claimed, Available: claimed < videoRewardDailyLimit, Development: true}, err
}

func (s *Store) ClaimVideoReward(ctx context.Context, userID, referenceID string) (models.YuanbaoAccount, bool, error) {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return models.YuanbaoAccount{}, false, err
	}
	defer tx.Rollback(ctx)
	var already bool
	if err = tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM yuanbao_ledger WHERE user_id=$1::uuid AND source='video' AND reference_id=$2)`, userID, referenceID).Scan(&already); err != nil {
		return models.YuanbaoAccount{}, false, err
	}
	if already {
		var account models.YuanbaoAccount
		err = tx.QueryRow(ctx, `SELECT balance, updated_at FROM yuanbao_accounts WHERE user_id=$1::uuid`, userID).Scan(&account.Balance, &account.UpdatedAt)
		return account, false, err
	}
	var claimed int
	if err = tx.QueryRow(ctx, `SELECT count(*)::int FROM yuanbao_ledger WHERE user_id=$1::uuid AND source='video' AND direction='earn' AND created_at >= current_date`, userID).Scan(&claimed); err != nil {
		return models.YuanbaoAccount{}, false, err
	}
	if claimed >= videoRewardDailyLimit {
		return models.YuanbaoAccount{}, false, errors.New("今日视频奖励已领取完毕")
	}
	var balance int64
	if err = tx.QueryRow(ctx, `SELECT balance FROM yuanbao_accounts WHERE user_id=$1::uuid FOR UPDATE`, userID).Scan(&balance); err != nil {
		return models.YuanbaoAccount{}, false, err
	}
	next := balance + videoRewardAmount
	if _, err = tx.Exec(ctx, `UPDATE yuanbao_accounts SET balance=$2, updated_at=now() WHERE user_id=$1::uuid`, userID, next); err != nil {
		return models.YuanbaoAccount{}, false, err
	}
	if _, err = tx.Exec(ctx, `INSERT INTO yuanbao_ledger(user_id,amount,direction,source,reference_id,balance_after,description) VALUES($1,$2,'earn','video',$3,$4,$5)`, userID, videoRewardAmount, referenceID, next, fmt.Sprintf("观看视频奖励 %d 元宝", videoRewardAmount)); err != nil {
		return models.YuanbaoAccount{}, false, err
	}
	if err = tx.Commit(ctx); err != nil {
		return models.YuanbaoAccount{}, false, err
	}
	return models.YuanbaoAccount{Balance: next}, true, nil
}
