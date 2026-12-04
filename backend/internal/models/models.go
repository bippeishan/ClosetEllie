package models

import (
	"encoding/json"
	"time"
)

type VideoRewardClaim struct {
	ReferenceID string `json:"referenceId"`
	Mode        string `json:"mode"`
}
type VideoRewardStatus struct {
	RewardAmount int64 `json:"rewardAmount"`
	DailyLimit   int   `json:"dailyLimit"`
	ClaimedToday int   `json:"claimedToday"`
	Available    bool  `json:"available"`
	Development  bool  `json:"development"`
}
type CommunityPost struct {
	ID         string    `json:"id"`
	AuthorID   string    `json:"authorId"`
	AuthorName string    `json:"authorName"`
	PostType   string    `json:"postType"`
	Title      string    `json:"title"`
	Body       string    `json:"body"`
	ImageURL   string    `json:"imageUrl"`
	OutfitID   *string   `json:"outfitId"`
	BabyID     *string   `json:"babyId"`
	LikesCount int       `json:"likesCount"`
	Liked      bool      `json:"liked"`
	IsMine     bool      `json:"isMine"`
	CreatedAt  time.Time `json:"createdAt"`
}
type CommunityReportInput struct {
	Reason string `json:"reason"`
}
type AdminOverview struct {
	Users                   int `json:"users"`
	Families                int `json:"families"`
	Babies                  int `json:"babies"`
	Garments                int `json:"garments"`
	Outfits                 int `json:"outfits"`
	OpenReports             int `json:"openReports"`
	ActiveUsers30d          int `json:"activeUsers30d"`
	RecommendationClicks30d int `json:"recommendationClicks30d"`
	OutfitRecords30d        int `json:"outfitRecords30d"`
}

type AdminReport struct {
	ID         string    `json:"id"`
	TargetType string    `json:"targetType"`
	TargetID   *string   `json:"targetId"`
	Reason     string    `json:"reason"`
	Status     string    `json:"status"`
	CreatedAt  time.Time `json:"createdAt"`
}
type AdminReportUpdate struct {
	Status string `json:"status"`
}
type Experiment struct {
	ID          string          `json:"id"`
	Name        string          `json:"name"`
	Key         string          `json:"key"`
	Description string          `json:"description"`
	Status      string          `json:"status"`
	Variants    json.RawMessage `json:"variants"`
	CreatedAt   time.Time       `json:"createdAt"`
	UpdatedAt   time.Time       `json:"updatedAt"`
}
type ExperimentInput struct {
	Name        string          `json:"name"`
	Key         string          `json:"key"`
	Description string          `json:"description"`
	Status      string          `json:"status"`
	Variants    json.RawMessage `json:"variants"`
}
type AnalyticsEventInput struct {
	EventName  string          `json:"eventName"`
	Properties json.RawMessage `json:"properties"`
}

type User struct {
	ID              string    `json:"id"`
	Email           string    `json:"email"`
	Name            string    `json:"name"`
	Avatar          string    `json:"avatar"`
	IsPlatformAdmin bool      `json:"isPlatformAdmin"`
	CreatedAt       time.Time `json:"createdAt"`
}

type Family struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	Role      string    `json:"role"`
	CreatedAt time.Time `json:"createdAt"`
}

type FamilyMember struct {
	UserID   string    `json:"userId"`
	Email    string    `json:"email"`
	Name     string    `json:"name"`
	Avatar   string    `json:"avatar"`
	Role     string    `json:"role"`
	JoinedAt time.Time `json:"joinedAt"`
}

type Invite struct {
	ID        string    `json:"id"`
	FamilyID  string    `json:"familyId"`
	Code      string    `json:"code"`
	Role      string    `json:"role"`
	ExpiresAt time.Time `json:"expiresAt"`
	MaxUses   int       `json:"maxUses"`
	UsedCount int       `json:"usedCount"`
}

type AuthPayload struct {
	User   User   `json:"user"`
	Family Family `json:"family"`
}

type Baby struct {
	ID                    string    `json:"id"`
	ProfileType           string    `json:"profileType"`
	Name                  string    `json:"name"`
	Birthday              *string   `json:"birthday"`
	Gender                string    `json:"gender"`
	Avatar                string    `json:"avatar"`
	HeightCm              *float64  `json:"heightCm"`
	WeightKg              *float64  `json:"weightKg"`
	HeadCircumferenceCm   *float64  `json:"headCircumferenceCm"`
	ShoeSize              string    `json:"shoeSize"`
	ClothingSize          string    `json:"clothingSize"`
	TemperaturePreference string    `json:"temperaturePreference"`
	StylePreference       string    `json:"stylePreference"`
	MaterialSensitivity   string    `json:"materialSensitivity"`
	Notes                 string    `json:"notes"`
	GarmentCount          int       `json:"garmentCount"`
	CreatedAt             time.Time `json:"createdAt"`
	UpdatedAt             time.Time `json:"updatedAt"`
}

type BabyInput struct {
	ProfileType           string   `json:"profileType"`
	Name                  string   `json:"name"`
	Birthday              *string  `json:"birthday"`
	Gender                string   `json:"gender"`
	Avatar                string   `json:"avatar"`
	HeightCm              *float64 `json:"heightCm"`
	WeightKg              *float64 `json:"weightKg"`
	HeadCircumferenceCm   *float64 `json:"headCircumferenceCm"`
	ShoeSize              string   `json:"shoeSize"`
	ClothingSize          string   `json:"clothingSize"`
	TemperaturePreference string   `json:"temperaturePreference"`
	StylePreference       string   `json:"stylePreference"`
	MaterialSensitivity   string   `json:"materialSensitivity"`
	Notes                 string   `json:"notes"`
}

type SizeReminder struct {
	GarmentID string `json:"garmentId"`
	Name      string `json:"name"`
	Size      string `json:"size"`
	Status    string `json:"status"`
	Level     string `json:"level"`
	Message   string `json:"message"`
}

type GrowthMeasurement struct {
	ID         string   `json:"id"`
	MeasuredOn string   `json:"measuredOn"`
	HeightCm   float64  `json:"heightCm"`
	WeightKg   *float64 `json:"weightKg"`
}

type GrowthMeasurementInput struct {
	MeasuredOn string   `json:"measuredOn"`
	HeightCm   float64  `json:"heightCm"`
	WeightKg   *float64 `json:"weightKg"`
}

type SizeRecommendation struct {
	Size     string   `json:"size"`
	Range    string   `json:"range"`
	Message  string   `json:"message"`
	HeightCm *float64 `json:"heightCm"`
}

type GrowthResponse struct {
	Measurements   []GrowthMeasurement `json:"measurements"`
	Recommendation SizeRecommendation  `json:"recommendation"`
}

type Garment struct {
	ID        string    `json:"id"`
	BabyID    string    `json:"babyId"`
	Name      string    `json:"name"`
	Category  string    `json:"category"`
	Color     string    `json:"color"`
	Brand     string    `json:"brand"`
	Size      string    `json:"size"`
	Season    string    `json:"season"`
	Material  string    `json:"material"`
	Pattern   string    `json:"pattern"`
	Fit       string    `json:"fit"`
	Warmth    int       `json:"warmth"`
	Status    string    `json:"status"`
	ImageURL  string    `json:"imageUrl"`
	Notes     string    `json:"notes"`
	Favorite  bool      `json:"favorite"`
	LastWorn  *string   `json:"lastWornOn"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

type GarmentInput struct {
	BabyID   string `json:"babyId"`
	Name     string `json:"name"`
	Category string `json:"category"`
	Color    string `json:"color"`
	Brand    string `json:"brand"`
	Size     string `json:"size"`
	Season   string `json:"season"`
	Material string `json:"material"`
	Pattern  string `json:"pattern"`
	Fit      string `json:"fit"`
	Warmth   int    `json:"warmth"`
	Status   string `json:"status"`
	ImageURL string `json:"imageUrl"`
	Notes    string `json:"notes"`
	Favorite bool   `json:"favorite"`
}

type GarmentRecognition struct {
	ImageURL   string  `json:"imageUrl"`
	Category   string  `json:"category"`
	Color      string  `json:"color"`
	Pattern    string  `json:"pattern"`
	Fit        string  `json:"fit"`
	Confidence float64 `json:"confidence"`
	Message    string  `json:"message"`
}
type Outfit struct {
	ID          string    `json:"id"`
	BabyID      string    `json:"babyId"`
	WornOn      string    `json:"wornOn"`
	Title       string    `json:"title"`
	Occasion    string    `json:"occasion"`
	Weather     string    `json:"weather"`
	Temperature int       `json:"temperature"`
	Notes       string    `json:"notes"`
	Source      string    `json:"source"`
	Items       []Garment `json:"items"`
	CreatedAt   time.Time `json:"createdAt"`
	UpdatedAt   time.Time `json:"updatedAt"`
}

type OutfitInput struct {
	BabyID      string   `json:"babyId"`
	WornOn      string   `json:"wornOn"`
	Title       string   `json:"title"`
	Occasion    string   `json:"occasion"`
	Weather     string   `json:"weather"`
	Temperature int      `json:"temperature"`
	Notes       string   `json:"notes"`
	Source      string   `json:"source"`
	ItemIDs     []string `json:"itemIds"`
}

type OutfitUpdateInput struct {
	WornOn      string `json:"wornOn"`
	Title       string `json:"title"`
	Occasion    string `json:"occasion"`
	Weather     string `json:"weather"`
	Temperature int    `json:"temperature"`
	Notes       string `json:"notes"`
}

type Suggestion struct {
	Title       string    `json:"title"`
	Summary     string    `json:"summary"`
	Season      string    `json:"season"`
	Occasion    string    `json:"occasion"`
	Weather     string    `json:"weather"`
	Temperature int       `json:"temperature"`
	Warmth      int       `json:"warmth"`
	Items       []Garment `json:"items"`
	Tips        []string  `json:"tips"`
}

type CategoryCount struct {
	Category string `json:"category"`
	Count    int    `json:"count"`
}

type Stats struct {
	Total      int             `json:"total"`
	InCloset   int             `json:"inCloset"`
	Laundry    int             `json:"laundry"`
	Favorites  int             `json:"favorites"`
	Outfits30d int             `json:"outfits30d"`
	ByCategory []CategoryCount `json:"byCategory"`
}

type OperationLog struct {
	ID         string          `json:"id"`
	ActorID    string          `json:"actorId"`
	ActorName  string          `json:"actorName"`
	Action     string          `json:"action"`
	TargetType string          `json:"targetType"`
	TargetID   string          `json:"targetId"`
	TargetName string          `json:"targetName"`
	Detail     json.RawMessage `json:"detail"`
	CreatedAt  time.Time       `json:"createdAt"`
}

type WardrobeCapacity struct {
	UsedSlots      int   `json:"usedSlots"`
	FreeSlots      int   `json:"freeSlots"`
	PurchasedSlots int   `json:"purchasedSlots"`
	TotalSlots     int   `json:"totalSlots"`
	NextSlotPrice  int64 `json:"nextSlotPrice"`
}

type WardrobeExpansion struct {
	Slots int `json:"slots"`
}
type YuanbaoAccount struct {
	Balance   int64     `json:"balance"`
	UpdatedAt time.Time `json:"updatedAt"`
}

type YuanbaoLedgerEntry struct {
	ID           string    `json:"id"`
	Amount       int64     `json:"amount"`
	Direction    string    `json:"direction"`
	Source       string    `json:"source"`
	ReferenceID  string    `json:"referenceId"`
	BalanceAfter int64     `json:"balanceAfter"`
	Description  string    `json:"description"`
	CreatedAt    time.Time `json:"createdAt"`
}
type PlatformSettings struct {
	SMTPHost               string    `json:"smtpHost"`
	SMTPPort               int       `json:"smtpPort"`
	SMTPUsername           string    `json:"smtpUsername"`
	SMTPPasswordConfigured bool      `json:"smtpPasswordConfigured"`
	SMTPPassword           string    `json:"-"`
	SMTPSecure             bool      `json:"smtpSecure"`
	FromEmail              string    `json:"fromEmail"`
	FromName               string    `json:"fromName"`
	UpdatedAt              time.Time `json:"updatedAt"`
}

type PlatformSettingsInput struct {
	SMTPHost     string `json:"smtpHost"`
	SMTPPort     int    `json:"smtpPort"`
	SMTPUsername string `json:"smtpUsername"`
	SMTPPassword string `json:"smtpPassword"`
	SMTPSecure   bool   `json:"smtpSecure"`
	FromEmail    string `json:"fromEmail"`
	FromName     string `json:"fromName"`
}
