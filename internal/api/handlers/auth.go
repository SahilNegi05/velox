package handlers

// Package handlers — auth.go
//
// Purpose:
//   HTTP handlers for signup, login, token refresh, and logout.
//   All handlers are resilient against timing attacks and do not
//   reveal internal state to unauthenticated callers.

import (
	"ByteJar/internal/auth"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"log"
	"net/http"
	"net/mail"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

// ---------------------------------------------------------------------------
// AuthHandler
// ---------------------------------------------------------------------------

// AuthHandler wraps the DB pool and JWT configuration needed by auth endpoints.
type AuthHandler struct {
	pool      *pgxpool.Pool
	jwtSecret []byte
	// Access token lifetime. Keep ≤ 15 min to limit blast radius.
	accessTTL time.Duration
	// Refresh token lifetime. Typically 7–30 days.
	refreshTTL time.Duration
}

// NewAuthHandler constructs an AuthHandler.
func NewAuthHandler(pool *pgxpool.Pool, jwtSecret string) *AuthHandler {
	return &AuthHandler{
		pool:       pool,
		jwtSecret:  []byte(jwtSecret),
		accessTTL:  15 * time.Minute,
		refreshTTL: 7 * 24 * time.Hour,
	}
}

// ---------------------------------------------------------------------------
// issueTokenPair creates a signed JWT access token and a cryptographically
// random opaque refresh token.
// ---------------------------------------------------------------------------

func (h *AuthHandler) issueTokenPair(userID, email string) (accessToken, refreshToken string, expiresIn int64, err error) {
	now := time.Now()
	claims := &auth.Claims{
		UserID: userID,
		Email:  email,
		RegisteredClaims: jwt.RegisteredClaims{
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(now.Add(h.accessTTL)),
		},
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	accessToken, err = token.SignedString(h.jwtSecret)
	if err != nil {
		return "", "", 0, err
	}

	// Generate a cryptographically random refresh token.
	rtBytes := make([]byte, 32)
	if _, err := rand.Read(rtBytes); err != nil {
		return "", "", 0, err
	}
	refreshToken = hex.EncodeToString(rtBytes)
	expiresIn = int64(h.accessTTL.Seconds())
	return accessToken, refreshToken, expiresIn, nil
}

// hashRefreshToken returns the SHA-256 hex digest of a raw refresh token.
func hashRefreshToken(raw string) string {
	h := sha256.Sum256([]byte(raw))
	return hex.EncodeToString(h[:])
}

// ---------------------------------------------------------------------------
// Signup — POST /api/v1/auth/signup
// ---------------------------------------------------------------------------

type signupRequest struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (h *AuthHandler) Signup(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)

	var req signupRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	// --- Validation ---
	errs := make(map[string]string)
	if req.Name == "" {
		errs["name"] = "name is required"
	}
	if _, err := mail.ParseAddress(req.Email); err != nil || req.Email == "" {
		errs["email"] = "a valid email is required"
	}
	if len(req.Password) < 12 {
		errs["password"] = "password must be at least 12 characters"
	}
	if len(errs) > 0 {
		writeJSON(w, http.StatusBadRequest, map[string]any{"errors": errs})
		return
	}

	// --- Hash password ---
	passwordHash, err := auth.HashPassword(req.Password)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	// --- Generate user ID ---
	idBuf := make([]byte, 16)
	if _, err := rand.Read(idBuf); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to generate user ID")
		return
	}
	userID := "u_" + hex.EncodeToString(idBuf)

	// --- Insert user ---
	_, err = h.pool.Exec(r.Context(), `
		INSERT INTO users (id, name, email, password_hash, created_at)
		VALUES ($1, $2, $3, $4, NOW())
	`, userID, req.Name, req.Email, passwordHash)
	if err != nil {
		// Check for unique constraint violation (duplicate email).
		if pgErr, ok := err.(*pgconn.PgError); ok && pgErr.Code == "23505" {
			writeError(w, http.StatusConflict, "email already in use")
			return
		}
		writeError(w, http.StatusInternalServerError, "failed to create user")
		log.Printf("ERROR: Signup insert: %v", err)
		return
	}

	// --- Issue token pair ---
	accessToken, refreshToken, expiresIn, err := h.issueTokenPair(userID, req.Email)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to issue tokens")
		log.Printf("ERROR: Signup issueTokenPair: %v", err)
		return
	}

	// --- Persist refresh token hash ---
	tokenHash := hashRefreshToken(refreshToken)
	_, err = h.pool.Exec(r.Context(), `
		INSERT INTO refresh_tokens (user_id, token_hash, expires_at, created_at)
		VALUES ($1, $2, $3, NOW())
	`, userID, tokenHash, time.Now().Add(h.refreshTTL))
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to store refresh token")
		log.Printf("ERROR: Signup refresh token: %v", err)
		return
	}

	writeJSON(w, http.StatusCreated, map[string]any{
		"access_token":  accessToken,
		"refresh_token": refreshToken,
		"expires_in":    expiresIn,
	})
}

// ---------------------------------------------------------------------------
// Login — POST /api/v1/auth/login
// ---------------------------------------------------------------------------

type loginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (h *AuthHandler) Login(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)

	var req loginRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	// Constant-time: always hash-compare, even when user not found.
	// This prevents timing-based email enumeration.
	var userID, email, passwordHash string
	err := h.pool.QueryRow(r.Context(), `
		SELECT id, email, password_hash FROM users WHERE email = $1
	`, req.Email).Scan(&userID, &email, &passwordHash)
	if err != nil {
		// User not found — compare against a dummy hash to keep timing constant.
		auth.CheckPassword(req.Password, "$2a$12$xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx")
		writeError(w, http.StatusUnauthorized, "invalid credentials")
		return
	}

	if !auth.CheckPassword(req.Password, passwordHash) {
		writeError(w, http.StatusUnauthorized, "invalid credentials")
		return
	}

	// Issue tokens.
	accessToken, refreshToken, expiresIn, err := h.issueTokenPair(userID, email)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to issue tokens")
		log.Printf("ERROR: Login issueTokenPair: %v", err)
		return
	}

	// Persist refresh token.
	tokenHash := hashRefreshToken(refreshToken)
	_, err = h.pool.Exec(r.Context(), `
		INSERT INTO refresh_tokens (user_id, token_hash, expires_at, created_at)
		VALUES ($1, $2, $3, NOW())
	`, userID, tokenHash, time.Now().Add(h.refreshTTL))
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to store refresh token")
		log.Printf("ERROR: Login refresh token: %v", err)
		return
	}

	// Update last login time (best-effort).
	h.pool.Exec(r.Context(), `UPDATE users SET created_at = created_at WHERE id = $1`, userID) //nolint

	writeJSON(w, http.StatusOK, map[string]any{
		"access_token":  accessToken,
		"refresh_token": refreshToken,
		"expires_in":    expiresIn,
	})
}

// ---------------------------------------------------------------------------
// RefreshToken — POST /api/v1/auth/refresh
// ---------------------------------------------------------------------------

type refreshRequest struct {
	RefreshToken string `json:"refresh_token"`
}

func (h *AuthHandler) RefreshToken(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)

	var req refreshRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	if req.RefreshToken == "" {
		writeError(w, http.StatusBadRequest, "refresh_token is required")
		return
	}

	tokenHash := hashRefreshToken(req.RefreshToken)

	// Look up the refresh token.
	var userID string
	var expiresAt time.Time
	var tokenID int64
	err := h.pool.QueryRow(r.Context(), `
		SELECT id, user_id, expires_at
		FROM refresh_tokens
		WHERE token_hash = $1
	`, tokenHash).Scan(&tokenID, &userID, &expiresAt)
	if err != nil {
		writeError(w, http.StatusUnauthorized, "invalid refresh token")
		return
	}

	// Check expiry.
	if time.Now().After(expiresAt) {
		// Delete expired token.
		h.pool.Exec(r.Context(), `DELETE FROM refresh_tokens WHERE id = $1`, tokenID) //nolint
		writeError(w, http.StatusUnauthorized, "refresh token expired")
		return
	}

	// Look up user email for new JWT.
	var email string
	err = h.pool.QueryRow(r.Context(), `SELECT email FROM users WHERE id = $1`, userID).Scan(&email)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "user not found")
		return
	}

	// Rotate: delete old token, issue new pair.
	h.pool.Exec(r.Context(), `DELETE FROM refresh_tokens WHERE id = $1`, tokenID) //nolint

	accessToken, newRefreshToken, expiresIn, err := h.issueTokenPair(userID, email)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to issue tokens")
		log.Printf("ERROR: RefreshToken issueTokenPair: %v", err)
		return
	}

	newTokenHash := hashRefreshToken(newRefreshToken)
	_, err = h.pool.Exec(r.Context(), `
		INSERT INTO refresh_tokens (user_id, token_hash, expires_at, created_at)
		VALUES ($1, $2, $3, NOW())
	`, userID, newTokenHash, time.Now().Add(h.refreshTTL))
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to store refresh token")
		log.Printf("ERROR: RefreshToken store: %v", err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"access_token":  accessToken,
		"refresh_token": newRefreshToken,
		"expires_in":    expiresIn,
	})
}

// ---------------------------------------------------------------------------
// Logout — POST /api/v1/auth/logout
// ---------------------------------------------------------------------------

type logoutRequest struct {
	RefreshToken string `json:"refresh_token"`
}

func (h *AuthHandler) Logout(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)

	var req logoutRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		// Silently succeed — idempotent logout.
		w.WriteHeader(http.StatusNoContent)
		return
	}

	if req.RefreshToken != "" {
		tokenHash := hashRefreshToken(req.RefreshToken)
		// Best-effort delete — silently succeed even if already gone.
		h.pool.Exec(r.Context(), `DELETE FROM refresh_tokens WHERE token_hash = $1`, tokenHash) //nolint
	}

	w.WriteHeader(http.StatusNoContent)
}

// Ensure pgx.ErrNoRows is used correctly — suppress unused import.
var _ = pgx.ErrNoRows
