package auth

import (
	"errors"
	"fmt"

	"github.com/golang-jwt/jwt/v5"
)

// Package auth — jwt.go
//
// Purpose:
//   Issues and verifies JWT access tokens and opaque refresh tokens.
//   Access tokens are short-lived signed JWTs; refresh tokens are
//   cryptographically random strings stored (hashed) in the database.

// Claims defines the JWT payload.
type Claims struct {
	UserID string `json:"user_id"`
	Email  string `json:"email"`
	jwt.RegisteredClaims
}

// JWTManager handles token generation and verification.
type JWTManager struct {
	secret []byte
}

// NewJWTManager creates a new JWTManager.
func NewJWTManager(secret string) (*JWTManager, error) {
	if len(secret) < 32 {
		return nil, errors.New("JWT secret too short (min 32 bytes)")
	}
	return &JWTManager{secret: []byte(secret)}, nil
}

// Global default manager for simplicity in initial implementation,
// though manual injection is preferred.
var defaultManager *JWTManager

// InitDefaultManager initializes a global manager for the VerifyJWT package-level helper.
func InitDefaultManager(secret string) error {
	jm, err := NewJWTManager(secret)
	if err != nil {
		return err
	}
	defaultManager = jm
	return nil
}

// VerifyJWT is a package-level helper for the middleware.
func VerifyJWT(tokenString string) (*Claims, error) {
	if defaultManager == nil {
		return nil, errors.New("JWT manager not initialized")
	}

	token, err := jwt.ParseWithClaims(tokenString, &Claims{}, func(t *jwt.Token) (interface{}, error) {
		if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", t.Header["alg"])
		}
		return defaultManager.secret, nil
	})

	if err != nil {
		return nil, err
	}

	if claims, ok := token.Claims.(*Claims); ok && token.Valid {
		return claims, nil
	}

	return nil, errors.New("invalid token")
}
