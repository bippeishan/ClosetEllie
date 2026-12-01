package models

import "time"

type Baby struct {
	ID           string    `json:"id"`
	Name         string    `json:"name"`
	Birthday     *string   `json:"birthday"`
	Gender       string    `json:"gender"`
	Avatar       string    `json:"avatar"`
	HeightCm     *float64  `json:"heightCm"`
	WeightKg     *float64  `json:"weightKg"`
	Notes        string    `json:"notes"`
	GarmentCount int       `json:"garmentCount"`
	CreatedAt    time.Time `json:"createdAt"`
	UpdatedAt    time.Time `json:"updatedAt"`
}

type BabyInput struct {
	Name     string   `json:"name"`
	Birthday *string  `json:"birthday"`
	Gender   string   `json:"gender"`
	Avatar   string   `json:"avatar"`
	HeightCm *float64 `json:"heightCm"`
	WeightKg *float64 `json:"weightKg"`
	Notes    string   `json:"notes"`
}

type Garment struct {
	ID        string    `json:"id"`
	BabyID    *string   `json:"babyId"`
	Name      string    `json:"name"`
	Category  string    `json:"category"`
	Color     string    `json:"color"`
	Brand     string    `json:"brand"`
	Size      string    `json:"size"`
	Season    string    `json:"season"`
	Material  string    `json:"material"`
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
	BabyID   *string `json:"babyId"`
	Name     string  `json:"name"`
	Category string  `json:"category"`
	Color    string  `json:"color"`
	Brand    string  `json:"brand"`
	Size     string  `json:"size"`
	Season   string  `json:"season"`
	Material string  `json:"material"`
	Warmth   int     `json:"warmth"`
	Status   string  `json:"status"`
	ImageURL string  `json:"imageUrl"`
	Notes    string  `json:"notes"`
	Favorite bool    `json:"favorite"`
}

type Outfit struct {
	ID          string    `json:"id"`
	BabyID      *string   `json:"babyId"`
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
	BabyID      *string  `json:"babyId"`
	WornOn      string   `json:"wornOn"`
	Title       string   `json:"title"`
	Occasion    string   `json:"occasion"`
	Weather     string   `json:"weather"`
	Temperature int      `json:"temperature"`
	Notes       string   `json:"notes"`
	Source      string   `json:"source"`
	ItemIDs     []string `json:"itemIds"`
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
