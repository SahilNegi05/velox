package handlers

// Package handlers — auth.go
//
// Purpose:
//   HTTP handlers for signup, login, token refresh, and logout.
//   All handlers are resilient against timing attacks and do not
//   reveal internal state to unauthenticated callers.

import (
	"ByteJar/internal/api/middleware"
	"ByteJar/internal/audit"
	"ByteJar/internal/auth"
	"crypto/rand"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"log"
	"net/http"
	"net/mail"
	"os"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

const (
	cookieAccess  = "bj_access"
	cookieRefresh = "bj_refresh"
)

// ---------------------------------------------------------------------------
// AuthHandler
// ---------------------------------------------------------------------------

// AuthHandler wraps the DB pool and JWT configuration needed by auth endpoints.
type AuthHandler struct {
	pool          *pgxpool.Pool
	jwtSecret     []byte
	secureCookies bool
	// Access token lifetime. Keep ≤ 15 min to limit blast radius.
	accessTTL time.Duration
	// Refresh token lifetime. Typically 7–30 days.
	refreshTTL time.Duration
}

// NewAuthHandler constructs an AuthHandler.
func NewAuthHandler(pool *pgxpool.Pool, jwtSecret string, secureCookies bool) *AuthHandler {
	return &AuthHandler{
		pool:           pool,
		jwtSecret:      []byte(jwtSecret),
		secureCookies:  secureCookies,
		accessTTL:      15 * time.Minute,
		refreshTTL:     7 * 24 * time.Hour,
	}
}

func sameSiteMode(secure bool) http.SameSite {
	if secure {
		return http.SameSiteStrictMode
	}
	return http.SameSiteLaxMode
}

func (h *AuthHandler) setSessionCookies(w http.ResponseWriter, access, refresh string) {
	maxAgeAccess := int(h.accessTTL.Seconds())
	maxAgeRefresh := int(h.refreshTTL.Seconds())
	ss := sameSiteMode(h.secureCookies)
	http.SetCookie(w, &http.Cookie{
		Name:     cookieAccess,
		Value:    access,
		Path:     "/api/v1",
		MaxAge:   maxAgeAccess,
		HttpOnly: true,
		Secure:   h.secureCookies,
		SameSite: ss,
	})
	http.SetCookie(w, &http.Cookie{
		Name:     cookieRefresh,
		Value:    refresh,
		Path:     "/api/v1",
		MaxAge:   maxAgeRefresh,
		HttpOnly: true,
		Secure:   h.secureCookies,
		SameSite: ss,
	})
}

func (h *AuthHandler) clearSessionCookies(w http.ResponseWriter) {
	ss := sameSiteMode(h.secureCookies)
	expired := &http.Cookie{
		Path:     "/api/v1",
		MaxAge:   -1,
		HttpOnly: true,
		Secure:   h.secureCookies,
		SameSite: ss,
	}
	expired.Name = cookieAccess
	expired.Value = ""
	http.SetCookie(w, expired)
	expired.Name = cookieRefresh
	http.SetCookie(w, expired)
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
	var req signupRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	// --- Validation ---
	errs := make(map[string]string)
	name := strings.TrimSpace(req.Name)
	if len(name) < 1 || len(name) > 128 {
		errs["name"] = "name is required (1–128 characters)"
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

	// --- Generate user ID + email verification token ---
	idBuf := make([]byte, 16)
	if _, err := rand.Read(idBuf); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to generate user ID")
		return
	}
	userID := "u_" + hex.EncodeToString(idBuf)

	vTokBuf := make([]byte, 32)
	if _, err := rand.Read(vTokBuf); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to generate verification token")
		return
	}
	verificationToken := hex.EncodeToString(vTokBuf)

	// --- Insert user (email unverified until /auth/verify-email) ---
	_, err = h.pool.Exec(r.Context(), `
		INSERT INTO users (id, name, email, password_hash, created_at, email_verified_at, verification_token)
		VALUES ($1, $2, $3, $4, NOW(), NULL, $5)
	`, userID, name, req.Email, passwordHash, verificationToken)
	if err != nil {
		if pgErr, ok := err.(*pgconn.PgError); ok && pgErr.Code == "23505" {
			writeError(w, http.StatusConflict, "email already in use")
			return
		}
		writeError(w, http.StatusInternalServerError, "failed to create user")
		log.Printf("ERROR: Signup insert: %v", err)
		return
	}

	base := strings.TrimRight(os.Getenv("PUBLIC_APP_BASE_URL"), "/")
	if base != "" {
		log.Printf("INFO email verification link user=%s %s/api/v1/auth/verify-email?token=%s", userID, base, verificationToken)
	}

	// --- Issue token pair ---
	accessToken, refreshToken, expiresIn, err := h.issueTokenPair(userID, req.Email)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to issue tokens")
		log.Printf("ERROR: Signup issueTokenPair: %v", err)
		return
	}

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

	h.setSessionCookies(w, accessToken, refreshToken)

	audit.Log(r.Context(), h.pool, userID, "", "auth.signup", r)

	writeJSON(w, http.StatusCreated, map[string]any{
		"access_token":                 accessToken,
		"refresh_token":                refreshToken,
		"expires_in":                   expiresIn,
		"requires_email_verification": true,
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
	var req loginRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	var userID, email, passwordHash string
	err := h.pool.QueryRow(r.Context(), `
		SELECT id, email, password_hash FROM users WHERE email = $1
	`, req.Email).Scan(&userID, &email, &passwordHash)
	if err != nil {
		auth.CheckPassword(req.Password, "$2a$12$xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx")
		writeError(w, http.StatusUnauthorized, "invalid credentials")
		return
	}

	if !auth.CheckPassword(req.Password, passwordHash) {
		writeError(w, http.StatusUnauthorized, "invalid credentials")
		return
	}

	accessToken, refreshToken, expiresIn, err := h.issueTokenPair(userID, email)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to issue tokens")
		log.Printf("ERROR: Login issueTokenPair: %v", err)
		return
	}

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

	h.pool.Exec(r.Context(), `UPDATE users SET created_at = created_at WHERE id = $1`, userID) //nolint
	audit.Log(r.Context(), h.pool, userID, "", "auth.login", r)

	h.setSessionCookies(w, accessToken, refreshToken)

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
	var req refreshRequest
	_ = json.NewDecoder(r.Body).Decode(&req)

	refreshRaw := strings.TrimSpace(req.RefreshToken)
	if refreshRaw == "" {
		if c, err := r.Cookie(cookieRefresh); err == nil {
			refreshRaw = c.Value
		}
	}
	if refreshRaw == "" {
		writeError(w, http.StatusBadRequest, "refresh_token is required")
		return
	}

	tokenHash := hashRefreshToken(refreshRaw)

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

	if time.Now().After(expiresAt) {
		h.pool.Exec(r.Context(), `DELETE FROM refresh_tokens WHERE id = $1`, tokenID) //nolint
		writeError(w, http.StatusUnauthorized, "refresh token expired")
		return
	}

	var email string
	err = h.pool.QueryRow(r.Context(), `SELECT email FROM users WHERE id = $1`, userID).Scan(&email)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "user not found")
		return
	}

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

	h.setSessionCookies(w, accessToken, newRefreshToken)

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
	h.clearSessionCookies(w)

	var body logoutRequest
	_ = json.NewDecoder(r.Body).Decode(&body)
	refreshRaw := strings.TrimSpace(body.RefreshToken)
	if refreshRaw == "" {
		if c, err := r.Cookie(cookieRefresh); err == nil {
			refreshRaw = c.Value
		}
	}
	if refreshRaw != "" {
		tokenHash := hashRefreshToken(refreshRaw)
		h.pool.Exec(r.Context(), `DELETE FROM refresh_tokens WHERE token_hash = $1`, tokenHash) //nolint
	}

	w.WriteHeader(http.StatusNoContent)
}

// Me — GET /api/v1/auth/me
func (h *AuthHandler) Me(w http.ResponseWriter, r *http.Request) {
	uid := middleware.UserIDFromContext(r.Context())
	email := middleware.EmailFromContext(r.Context())
	if uid == "" {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"user_id": uid,
		"email":   email,
	})
}

// VerifyEmail — GET /api/v1/auth/verify-email?token=...
func (h *AuthHandler) VerifyEmail(w http.ResponseWriter, r *http.Request) {
	token := strings.TrimSpace(r.URL.Query().Get("token"))
	if token == "" {
		writeError(w, http.StatusBadRequest, "token is required")
		return
	}
	tag, err := h.pool.Exec(r.Context(), `
		UPDATE users SET email_verified_at = NOW(), verification_token = NULL
		WHERE verification_token = $1 AND email_verified_at IS NULL
	`, token)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "verification failed")
		return
	}
	if tag.RowsAffected() == 0 {
		writeError(w, http.StatusBadRequest, "invalid or expired verification link")
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write([]byte(`{"status":"verified"}`))
}

// ResendVerification — POST /api/v1/auth/resend-verification
func (h *AuthHandler) ResendVerification(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	if userID == "" {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}
	var verified sql.NullTime
	err := h.pool.QueryRow(r.Context(), `
		SELECT email_verified_at FROM users WHERE id = $1
	`, userID).Scan(&verified)
	if err != nil {
		writeError(w, http.StatusNotFound, "user not found")
		return
	}
	if verified.Valid {
		writeJSON(w, http.StatusOK, map[string]string{"status": "already_verified"})
		return
	}
	vTokBuf := make([]byte, 32)
	if _, err := rand.Read(vTokBuf); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to generate token")
		return
	}
	verificationToken := hex.EncodeToString(vTokBuf)
	_, err = h.pool.Exec(r.Context(), `
		UPDATE users SET verification_token = $2 WHERE id = $1
	`, userID, verificationToken)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to update verification token")
		return
	}
	base := strings.TrimRight(os.Getenv("PUBLIC_APP_BASE_URL"), "/")
	if base != "" {
		log.Printf("INFO email verification link user=%s %s/api/v1/auth/verify-email?token=%s", userID, base, verificationToken)
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "sent"})
}

// ExportUserData — GET /api/v1/users/me/export
func (h *AuthHandler) ExportUserData(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	if userID == "" {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}
	var name, email string
	var createdAt time.Time
	err := h.pool.QueryRow(r.Context(), `
		SELECT name, email, created_at FROM users WHERE id = $1
	`, userID).Scan(&name, &email, &createdAt)
	if err != nil {
		writeError(w, http.StatusNotFound, "user not found")
		return
	}

	rows, err := h.pool.Query(r.Context(), `
		SELECT id, name, status, created_at, deleted_at
		FROM tenants WHERE user_id = $1 ORDER BY created_at DESC
	`, userID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to read tenants")
		return
	}
	defer rows.Close()

	type tenantOut struct {
		ID        string     `json:"id"`
		Name      string     `json:"name"`
		Status    string     `json:"status"`
		CreatedAt time.Time  `json:"created_at"`
		DeletedAt *time.Time `json:"deleted_at,omitempty"`
	}
	var tenants []tenantOut
	for rows.Next() {
		var t tenantOut
		if err := rows.Scan(&t.ID, &t.Name, &t.Status, &t.CreatedAt, &t.DeletedAt); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to scan tenants")
			return
		}
		tenants = append(tenants, t)
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"user": map[string]any{
			"id":         userID,
			"name":       name,
			"email":      email,
			"created_at": createdAt,
		},
		"tenants": tenants,
	})
}

// DeleteAccount — DELETE /api/v1/users/me
func (h *AuthHandler) DeleteAccount(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	if userID == "" {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	ctx := r.Context()
	audit.Log(ctx, h.pool, userID, "", "user.delete_self", r)

	tx, err := h.pool.Begin(ctx)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to start transaction")
		return
	}
	defer tx.Rollback(ctx) //nolint:errcheck

	_, _ = tx.Exec(ctx, `DELETE FROM metrics_snapshots WHERE tenant_id IN (SELECT id FROM tenants WHERE user_id = $1)`, userID)
	_, err = tx.Exec(ctx, `DELETE FROM tenants WHERE user_id = $1`, userID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to delete tenants")
		return
	}
	_, err = tx.Exec(ctx, `DELETE FROM refresh_tokens WHERE user_id = $1`, userID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to delete sessions")
		return
	}
	_, err = tx.Exec(ctx, `DELETE FROM users WHERE id = $1`, userID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to delete user")
		return
	}
	if err := tx.Commit(ctx); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to commit")
		return
	}

	h.clearSessionCookies(w)
	w.WriteHeader(http.StatusNoContent)
}

// Ensure pgx.ErrNoRows is used correctly — suppress unused import.
var _ = pgx.ErrNoRows
