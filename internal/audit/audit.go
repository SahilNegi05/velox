package audit

import (
	"context"
	"net"
	"net/http"
	"strings"

	"github.com/jackc/pgx/v5/pgxpool"
)

// Log inserts one audit row (best-effort; errors are ignored).
func Log(ctx context.Context, pool *pgxpool.Pool, userID, tenantID, action string, r *http.Request) {
	if pool == nil || userID == "" {
		return
	}
	ip := clientIP(r)
	ua := ""
	if r != nil {
		ua = r.UserAgent()
		if len(ua) > 2000 {
			ua = ua[:2000]
		}
	}
	_, _ = pool.Exec(ctx, `
		INSERT INTO audit_log (user_id, tenant_id, action, ip_address, user_agent)
		VALUES ($1, $2, $3, NULLIF($4, ''), NULLIF($5, ''))
	`, userID, nullIfEmpty(tenantID), action, ip, ua)
}

func nullIfEmpty(s string) any {
	if s == "" {
		return nil
	}
	return s
}

func clientIP(r *http.Request) string {
	if r == nil {
		return ""
	}
	if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
		parts := strings.Split(xff, ",")
		return strings.TrimSpace(parts[0])
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err == nil {
		return host
	}
	return r.RemoteAddr
}
