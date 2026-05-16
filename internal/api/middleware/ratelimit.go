package middleware

// Package middleware — ratelimit.go
//
// Purpose:
//   Per-IP (and optionally per-user) rate limiting using a token-bucket
//   algorithm.  Prevents brute-force attacks and API abuse without requiring
//   an external service like Redis.
//
import (
	"net"
	"net/http"
	"strings"
	"sync"
	"time"

	"golang.org/x/time/rate"
)

// visitor struct that pairs a limiter with its last-seen timestamp:
type visitor struct {
	limiter  *rate.Limiter
	lastSeen time.Time
}

// Use a package-level map protected by sync.Mutex, NOT sync.RWMutex, because most operations need an exclusive lock anyway:
var (
	mu       sync.Mutex
	visitors = make(map[string]*visitor)

	authMu       sync.Mutex
	authVisitors = make(map[string]*visitor)
)

// getVisitor: check for existing visitor and update last seen time
func getVisitor(key string) *rate.Limiter {
	mu.Lock()
	defer mu.Unlock()
	if v, ok := visitors[key]; ok {
		v.lastSeen = time.Now()
		return v.limiter
	}
	limiter := rate.NewLimiter(rate.Limit(100), 200)
	visitors[key] = &visitor{
		limiter:  limiter,
		lastSeen: time.Now(),
	}
	return limiter
}

// getAuthVisitor returns a stricter per-IP limiter for auth endpoints (~5/min, burst 10).
func getAuthVisitor(key string) *rate.Limiter {
	authMu.Lock()
	defer authMu.Unlock()
	if v, ok := authVisitors[key]; ok {
		v.lastSeen = time.Now()
		return v.limiter
	}
	lim := rate.NewLimiter(rate.Limit(5)/60, 10)
	authVisitors[key] = &visitor{
		limiter:  lim,
		lastSeen: time.Now(),
	}
	return lim
}

// AuthRateLimit applies a strict per-IP limit for login/signup/refresh/logout.
func AuthRateLimit(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		clientIP := r.Header.Get("X-Forwarded-For")
		if clientIP != "" {
			clientIP = strings.Split(clientIP, ",")[0]
			clientIP = strings.TrimSpace(clientIP)
		} else {
			host, _, err := net.SplitHostPort(r.RemoteAddr)
			if err == nil {
				clientIP = host
			} else {
				clientIP = r.RemoteAddr
			}
		}
		limiter := getAuthVisitor(clientIP)
		if !limiter.Allow() {
			w.Header().Set("Retry-After", "60")
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusTooManyRequests)
			_, _ = w.Write([]byte(`{"error":"too many auth attempts"}`))
			return
		}
		next.ServeHTTP(w, r)
	})
}

// RateLimit middleware:
func RateLimit(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// 1. Extract real IP from X-Forwarded-For or RemoteAddr
		clientIP := r.Header.Get("X-Forwarded-For")
		if clientIP != "" {
			// X-Forwarded-For can be a comma-separated list; take the first one
			clientIP = strings.Split(clientIP, ",")[0]
			clientIP = strings.TrimSpace(clientIP)
		} else {
			// RemoteAddr is usually "IP:port", we only want the IP
			host, _, err := net.SplitHostPort(r.RemoteAddr)
			if err == nil {
				clientIP = host
			} else {
				clientIP = r.RemoteAddr
			}
		}

		// TODO(step-10-rl7): Check context for UserID to key by user instead of IP
		limiter := getVisitor(clientIP)

		if !limiter.Allow() {
			w.Header().Set("Retry-After", "1")
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusTooManyRequests)
			w.Write([]byte(`{"error":"rate limit exceeded"}`))
			return
		}
		next.ServeHTTP(w, r)
	})
}

// Start a single background cleanup goroutine at package init time (or lazily on first use):
func init() {
	ticker := time.NewTicker(1 * time.Minute)
	go func() {
		for range ticker.C {
			mu.Lock()
			for k, v := range visitors {
				if time.Since(v.lastSeen) > 5*time.Minute {
					delete(visitors, k)
				}
			}
			mu.Unlock()
			authMu.Lock()
			for k, v := range authVisitors {
				if time.Since(v.lastSeen) > 5*time.Minute {
					delete(authVisitors, k)
				}
			}
			authMu.Unlock()
		}
	}()
}

// TODO(step-10-rl7): For authenticated routes, consider keying the limiter by
//   userID (from context) instead of IP, so NAT users behind the same IP get
//   independent quotas.  Fall back to IP when no userID is in context.
// Best Practices:
//   - Rate limiting at the middleware layer protects ALL routes uniformly.
//     Do not add per-handler rate limiting on top — keep it DRY.
//   - Set stricter limits on /auth/signup and /auth/login using a separate
//     middleware invocation with lower token rates to prevent brute-force.
//   - Document the token budget in a comment so future maintainers know why
//     those specific numbers were chosen.
