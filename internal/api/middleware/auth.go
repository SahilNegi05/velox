package middleware

import (
	"ByteJar/internal/auth"
	"context"
	"log"
	"net/http"
	"strings"
)

// Package middleware — auth.go
//
// Purpose:
//
//	JWT validation middleware and the context helpers that handlers use to
//	retrieve authenticated identity without importing this package directly.
//
// TODO(step-10-am1): Define unexported context key types to avoid collisions:
type contextKey string

const (
	userIDKey contextKey = "user_id"
	emailKey  contextKey = "email"
)

// Auth middleware:
func Auth(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		token := r.Header.Get("Authorization")
		if strings.HasPrefix(token, "Bearer ") {
			token = strings.TrimPrefix(token, "Bearer ")
		} else {
			token = ""
		}
		if token == "" {
			if c, err := r.Cookie("bj_access"); err == nil {
				token = c.Value
			}
		}
		if token == "" {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusUnauthorized)
			w.Write([]byte(`{"error": "invalid or expired token"}`))
			return
		}

		claims, err := auth.VerifyJWT(token)
		if err != nil {
			log.Printf("WARN: failed auth: %v", err)
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusUnauthorized)
			w.Write([]byte(`{"error": "invalid or expired token"}`))
			return
		}

		ctx := context.WithValue(r.Context(), userIDKey, claims.UserID)
		ctx = context.WithValue(ctx, emailKey, claims.Email)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

// UserIDFromContext returns the authenticated user ID from the context:
func UserIDFromContext(ctx context.Context) string {
	if id, ok := ctx.Value(userIDKey).(string); ok {
		return id
	}
	return ""
}

// EmailFromContext returns the authenticated user email from the context:
func EmailFromContext(ctx context.Context) string {
	if email, ok := ctx.Value(emailKey).(string); ok {
		return email
	}
	return ""
}

// AdminOnly middleware:
func AdminOnly(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if UserIDFromContext(r.Context()) == "" {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusUnauthorized)
			w.Write([]byte(`{"error": "unauthenticated"}`))
			return
		}
		if EmailFromContext(r.Context()) != "admin" {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusForbidden)
			w.Write([]byte(`{"error": "forbidden"}`))
			return
		}
		next.ServeHTTP(w, r)
	})
}

// Best Practices:
//   - Do NOT store the JWT secret in this file — read it from config and pass
//     it to auth.VerifyJWT via a closure or by constructing a JWTMiddleware struct.
//   - Log a WARN (not ERROR) for 401s — failed auth is normal background noise
//     and should not page on-call engineers.
//   - Accept tokens from both the Authorization header AND an __Host-token
//     HttpOnly cookie so the web dashboard can use cookies securely while the
//     REST API clients use the header.
