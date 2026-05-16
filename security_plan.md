# Velox — Security Hardening Plan & Production Readiness Documentation

> **Version:** 1.0  |  **Date:** 2026-05-15  |  **Status:** Active — checklist items implemented in codebase (see §9)
> This document is the single source of truth for all security decisions in the Velox cache platform.

---

## Table of Contents

1. [Threat Model](#1-threat-model)
2. [Current Security Posture (Audit Summary)](#2-current-security-posture)
3. [Critical Fixes — Do First](#3-critical-fixes)
4. [High Priority Hardening](#4-high-priority-hardening)
5. [Medium Priority Improvements](#5-medium-priority-improvements)
6. [Infrastructure & Deployment Security](#6-infrastructure--deployment-security)
7. [Data Protection & Privacy](#7-data-protection--privacy)
8. [Monitoring & Incident Response](#8-monitoring--incident-response)
9. [Security Checklist (Go/No-Go for Production)](#9-security-checklist)
10. [Implementation Roadmap](#10-implementation-roadmap)

---

## 1. Threat Model

### Assets to Protect
| Asset | Classification | Impact if Leaked |
|---|---|---|
| User passwords | **Critical** | Account takeover |
| API keys (`bjar_...`) | **Critical** | Full cache data access |
| JWT secret | **Critical** | Forge any session |
| Database URL (Neon) | **Critical** | Full database access |
| Tenant cache data | **High** | Data breach, compliance |
| User email addresses | **Medium** | Spam, phishing |
| Metrics & usage data | **Medium** | Business intelligence leak |

### Attacker Profiles
| Profile | Vector | Mitigations Needed |
|---|---|---|
| **External attacker** | Public API, brute-force | Rate limiting, strong auth, input validation |
| **Compromised user** | Stolen JWT/API key | Short-lived tokens, key revocation |
| **Malicious tenant** | Cache data exfiltration | Hard tenant isolation, RBAC |
| **Supply chain** | Malicious Go/npm dep | Pinned deps, SBOM, audits |
| **Insider / dev** | Secrets in code/logs | Secrets management, log scrubbing |

---

## 2. Current Security Posture

### ✅ Already Well Implemented
- **bcrypt** password hashing with correct cost (12) and 72-byte guard
- **Parameterized SQL** everywhere — no SQL injection risk
- **JWT algorithm pinning** — rejects `alg: none` attacks (`jwt.SigningMethodHMAC` check)
- **Refresh token rotation** — SHA-256 hashed, stored in DB, single-use
- **Short-lived access tokens** (15 min)
- **Tenant ownership checks** on every protected route
- **Crypto-random API keys** with `bjar_` prefix + SHA-256 hash storage
- **Rate limiting** middleware (`golang.org/x/time/rate`) — 100 req/s, burst 200
- **RESP AUTH** required before any cache command

### ⚠️ Gaps Found (Audit Results)

| Severity | Issue | Location |
|---|---|---|
| 🔴 **CRITICAL** | DB password hardcoded in `config.go` default | `internal/config/config.go:49` |
| 🔴 **CRITICAL** | JWT secret has weak fallback `"change-me..."` | `internal/config/config.go:54` |
| 🔴 **CRITICAL** | Cache server has no TLS — keys in plaintext on network | `cmd/server/main.go` |
| 🟠 **HIGH** | No CORS policy — any origin can call the API | `internal/api/routes.go` |
| 🟠 **HIGH** | No security headers (CSP, HSTS, X-Frame-Options) | Nginx + API |
| 🟠 **HIGH** | Rate limiter is global/IP-agnostic — brute-force on `/login` possible | `ratelimit.go` |
| 🟠 **HIGH** | Cache browser passes API key as query param (URL logs) | `cache_browser.go` |
| 🟠 **HIGH** | No API key expiry — compromised keys valid forever | `api_keys` table |
| 🟡 **MEDIUM** | No request size limit — potential DoS via large payloads | `routes.go` |
| 🟡 **MEDIUM** | No `Secure`/`HttpOnly`/`SameSite` flags on refresh token cookie | `auth.go` |
| 🟡 **MEDIUM** | Metrics endpoint exposes key count & memory — info leak potential | `metrics.go` |
| 🟡 **MEDIUM** | No email verification on signup | `auth.go` |
| 🟡 **MEDIUM** | Access token stored in `localStorage` — XSS risk | `AuthContext.tsx` |
| 🔵 **LOW** | Server version exposed in nginx headers | `nginx.conf` |
| 🔵 **LOW** | No SBOM / dependency audit pipeline | `go.mod`, `package.json` |

---

## 3. Critical Fixes

### 3.1 — Remove Hardcoded Secrets from Code

**Problem:** `config.go` has a real Neon DB connection string as a fallback default. If the env var isn't set, the production DB is used anywhere the binary runs.

**Fix:**
```go
// internal/config/config.go
DatabaseURL: getenv("DATABASE_URL", ""), // MUST be set; fail fast on empty
JWTSecret:   requireenv("JWT_SECRET"),   // panic at startup if missing
```

Add a `requireenv` helper that panics with a clear message:
```go
func requireenv(key string) string {
    v := os.Getenv(key)
    if v == "" {
        panic(fmt.Sprintf("FATAL: required environment variable %q is not set", key))
    }
    return v
}
```

**Action:** Remove all credential defaults from `config.go`. Use `.env` only for local dev. Production uses a secrets manager (Vault / AWS Secrets Manager / Doppler).

---

### 3.2 — Enforce TLS on Cache Server (RESP)

**Problem:** Port 6380 is plaintext TCP. Any key, value, or API key sent via redis-cli is visible on the network.

**Fix:** Add TLS to the cache server listener.

```go
// cmd/server/main.go — TLS listener
cert, err := tls.LoadX509KeyPair(cfg.TLSCert, cfg.TLSKey)
if err != nil {
    log.Fatalf("[server] TLS cert: %v", err)
}
tlsCfg := &tls.Config{
    Certificates: []tls.Certificate{cert},
    MinVersion:   tls.VersionTLS13,
}
listener, err = tls.Listen("tcp", listenAddr, tlsCfg)
```

**For local dev:** use `mkcert localhost` to generate a local CA cert.
**For production:** use cert-manager or Caddy's auto-TLS.

---

### 3.3 — Move API Key from Query Param to Header

**Problem:** `GET /cache/keys?apikey=bjar_...` — the API key appears in:
- Nginx access logs
- Browser history
- CDN/proxy logs  
- Referrer headers

**Fix in `cache_browser.go`:** Read from `Authorization: Bearer bjar_...` or `X-API-Key` header:

```go
// cache_browser.go — replace query param with header
apiKey := r.Header.Get("X-Cache-Api-Key")
if apiKey == "" {
    apiKey = strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
}
if apiKey == "" {
    writeError(w, http.StatusBadRequest, "X-Cache-Api-Key header required")
    return
}
```

**Fix in `CacheBrowser.tsx`:** Send as header in the fetch:
```ts
headers: { 'X-Cache-Api-Key': apiKey }
```

---

## 4. High Priority Hardening

### 4.1 — CORS Policy

Add strict CORS to the API. In production only allow the dashboard origin:

```go
// internal/api/middleware/cors.go
func CORS(allowedOrigins []string) func(http.Handler) http.Handler {
    allowed := map[string]struct{}{}
    for _, o := range allowedOrigins { allowed[o] = struct{}{} }
    return func(next http.Handler) http.Handler {
        return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
            origin := r.Header.Get("Origin")
            if _, ok := allowed[origin]; ok {
                w.Header().Set("Access-Control-Allow-Origin", origin)
                w.Header().Set("Vary", "Origin")
                w.Header().Set("Access-Control-Allow-Credentials", "true")
                w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Cache-Api-Key")
                w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS")
            }
            if r.Method == http.MethodOptions {
                w.WriteHeader(http.StatusNoContent)
                return
            }
            next.ServeHTTP(w, r)
        })
    }
}
```

Configure in `.env`:
```
ALLOWED_ORIGINS=https://app.go-cache.cloud
```

---

### 4.2 — Security Headers (Nginx + API)

**Nginx** (`nginx.conf`):
```nginx
# Hide server version
server_tokens off;

# Security headers
add_header X-Frame-Options "DENY" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;
add_header Content-Security-Policy "
  default-src 'self';
  script-src 'self' 'unsafe-inline';
  style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
  font-src 'self' https://fonts.gstatic.com;
  img-src 'self' data:;
  connect-src 'self' https://api.go-cache.cloud;
  frame-ancestors 'none';
" always;
```

---

### 4.3 — Per-Endpoint Rate Limiting

Current rate limiter is **global** — all IPs share the same bucket. An attacker can brute-force `/login` from one IP until they hit the global limit.

**Implement per-IP rate limiting:**

```go
// internal/api/middleware/ratelimit.go
var ipLimiters sync.Map

func getIPLimiter(ip string) *rate.Limiter {
    v, _ := ipLimiters.LoadOrStore(ip, rate.NewLimiter(rate.Limit(20), 40))
    return v.(*rate.Limiter)
}

// Stricter limits for auth endpoints
func AuthRateLimit(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        ip, _, _ := net.SplitHostPort(r.RemoteAddr)
        limiter := getIPAuthLimiter(ip) // 5 req/min per IP
        if !limiter.Allow() {
            w.Header().Set("Retry-After", "60")
            writeError(w, http.StatusTooManyRequests, "too many auth attempts")
            return
        }
        next.ServeHTTP(w, r)
    })
}
```

> **Note:** Also add cleanup goroutine to evict old IP entries every 5 minutes.

---

### 4.4 — API Key Expiry

Add `expires_at` to the `api_keys` table and enforce it at auth time:

```sql
-- Migration: add expiry to api_keys
ALTER TABLE api_keys ADD COLUMN expires_at TIMESTAMPTZ;
ALTER TABLE api_keys ADD COLUMN last_used_at TIMESTAMPTZ;
```

```go
// internal/tenant/cache_auth.go — check expiry
AND (expires_at IS NULL OR expires_at > NOW())
```

UI: show expiry date, allow user to set TTL (30/90/365 days or never) at creation.

---

### 4.5 — Access Token in httpOnly Cookie (not localStorage)

**Problem:** `localStorage` is readable by any JavaScript on the page — XSS attack can steal the JWT.

**Fix:** Use `httpOnly`, `Secure`, `SameSite=Strict` cookie for access token:

```go
// auth.go — Login response
http.SetCookie(w, &http.Cookie{
    Name:     "access_token",
    Value:    accessToken,
    HttpOnly: true,
    Secure:   true, // HTTPS only
    SameSite: http.SameSiteStrictMode,
    Path:     "/api/",
    MaxAge:   900, // 15 min
})
```

Frontend reads from cookie automatically — no JS access needed.

> **Alternative (simpler):** Keep `localStorage` but implement a strict **CSP** that prevents inline scripts and limits script sources — this eliminates most XSS vectors.

---

## 5. Medium Priority Improvements

### 5.1 — Request Body Size Limit

```go
// internal/api/routes.go — wrap mux
http.MaxBytesReader(w, r.Body, 1<<20) // 1 MB max
```

### 5.2 — Input Validation Layer

Add structured validation for all request bodies:

```go
// Example for CreateTenant
type CreateTenantRequest struct {
    Name string `json:"name"`
}

func validateTenantName(name string) error {
    if len(name) < 2 || len(name) > 64 {
        return errors.New("name must be 2–64 characters")
    }
    if !regexp.MustCompile(`^[a-zA-Z0-9_\- ]+$`).MatchString(name) {
        return errors.New("name contains invalid characters")
    }
    return nil
}
```

### 5.3 — Email Verification on Signup

Before a user can create tenants or API keys, verify their email:

```sql
ALTER TABLE users ADD COLUMN email_verified_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN verification_token TEXT;
```

Send a verification link via email (SendGrid / Resend). Endpoints that create resources check `email_verified_at IS NOT NULL`.

### 5.4 — Audit Log Table

```sql
CREATE TABLE audit_log (
    id          BIGSERIAL PRIMARY KEY,
    user_id     TEXT NOT NULL REFERENCES users(id),
    tenant_id   TEXT REFERENCES tenants(id),
    action      TEXT NOT NULL,  -- 'api_key.create', 'tenant.delete', 'login', etc.
    ip_address  INET,
    user_agent  TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

Log all state-changing operations: login, logout, key creation/revocation, tenant deletion.

### 5.5 — RESP Protocol: Command Allowlist

Disable dangerous Redis commands that could expose infrastructure:

```go
// internal/protocol/conn.go
var blockedCommands = map[string]bool{
    "CONFIG":   true,
    "DEBUG":    true,
    "SLAVEOF":  true,
    "REPLICAOF": true,
    "SHUTDOWN": true,
    "SAVE":     true, // use internal snapshot mechanism
}
```

### 5.6 — Quota Enforcement on Cache Operations

Ensure tenant quota limits (`max_memory`, `max_keys`, `max_ops_per_sec`) are enforced at the RESP protocol layer — not just reported in metrics.

---

## 6. Infrastructure & Deployment Security

### 6.1 — Secrets Management

**Never store secrets in:**
- `.env` files committed to git
- Docker Compose `environment:` blocks
- Source code defaults

**Production secrets workflow:**
```
Doppler / AWS Secrets Manager / HashiCorp Vault
    ↓ (injected at runtime)
Container env vars (ephemeral, not persisted)
    ↓
config.Load() — fails fast if missing
```

**Minimum required secrets in production:**
```
DATABASE_URL          # Neon connection string
JWT_SECRET            # ≥ 64 bytes, random
STRIPE_SECRET_KEY     # Live sk_live_...
STRIPE_WEBHOOK_SECRET # whsec_...
TLS_CERT_PATH         # For cache server TLS
TLS_KEY_PATH
```

### 6.2 — Network Segmentation

```
Internet
    ↓ HTTPS:443 only
Nginx (web + reverse proxy)
    ↓ HTTP (internal only)
API container :8080
    ↓ RESP+TLS (internal only, NOT exposed)
Cache Server container :6380
    ↓ TLS
Neon DB (cloud, SSL enforced)
```

**docker-compose changes:**
- Remove `ports: - "8080:8080"` from `api` service (Nginx proxies it)
- Remove `ports: - "6380:6380"` from `server` service (not public-facing)
- Add internal Docker network isolation

```yaml
networks:
  internal:
    driver: bridge
    internal: true   # no internet access for API/server/db traffic
  public:
    driver: bridge   # only nginx faces this

services:
  nginx:
    networks: [public, internal]
  api:
    networks: [internal]   # NOT public
  server:
    networks: [internal]   # NOT public
```

### 6.3 — Container Hardening

```yaml
# docker-compose.yml — add to each service
security_opt:
  - no-new-privileges:true
read_only: true
tmpfs:
  - /tmp
user: "1000:1000"   # non-root
cap_drop:
  - ALL
```

### 6.4 — Dependency Pinning & Auditing

```bash
# Go dependencies
go mod verify
govulncheck ./...    # golang.org/x/vuln

# Node dependencies  
npm audit --audit-level=high
npm ci --frozen-lockfile   # already used ✅
```

Add to CI pipeline:
```yaml
# .github/workflows/security.yml
- name: Go vulnerability scan
  run: go install golang.org/x/vuln/cmd/govulncheck@latest && govulncheck ./...

- name: npm audit
  run: cd web && npm audit --audit-level=high
```

---

## 7. Data Protection & Privacy

### 7.1 — What Data We Store

| Data | Location | Retention | Encrypted at Rest? |
|---|---|---|---|
| User email + password hash | Neon DB | Until account deletion | ✅ (Neon encrypts storage) |
| API key hashes (SHA-256) | Neon DB | Until key revocation | ✅ |
| Raw API keys | **Never stored** | — | N/A |
| Tenant cache data | In-memory (server) + snapshots | Per-tenant config | 🔴 Snapshots unencrypted |
| Metrics snapshots | Neon DB | 90 days | ✅ |
| Refresh tokens (hashed) | Neon DB | 30 days or until used | ✅ |

### 7.2 — Cache Snapshot Encryption

Snapshots saved to disk are currently plaintext. Add AES-256-GCM encryption:

```go
// internal/store/persistence.go — encrypt on Save, decrypt on Load
func encryptSnapshot(data []byte, key []byte) ([]byte, error) {
    block, _ := aes.NewCipher(key)
    gcm, _ := cipher.NewGCM(block)
    nonce := make([]byte, gcm.NonceSize())
    rand.Read(nonce)
    return gcm.Seal(nonce, nonce, data, nil), nil
}
```

Derive the encryption key from the tenant ID + a server-side master key (from env).

### 7.3 — Data Deletion

When a tenant is deleted:
1. Drop all cache data from in-memory store
2. Delete snapshot file from disk
3. Soft-delete tenant in DB (`deleted_at`)
4. Queue hard-delete for 30 days (GDPR compliance window)

When a user account is deleted:
1. Delete all tenants (cascades to above)
2. Delete all refresh tokens
3. Anonymize any audit log entries
4. Send confirmation email

### 7.4 — GDPR Compliance Basics

- Provide `/api/v1/users/me/export` endpoint — returns all stored user data as JSON
- Provide `/api/v1/users/me` DELETE endpoint — initiates deletion
- Document data processing in Privacy Policy
- Neon (Postgres) is hosted in a known region — document in Privacy Policy

---

## 8. Monitoring & Incident Response

### 8.1 — Security Event Logging

Log the following events (structured JSON):

```go
// Structured security events
type SecurityEvent struct {
    Time      time.Time `json:"time"`
    Level     string    `json:"level"`   // "warn" | "alert" | "critical"
    Event     string    `json:"event"`   // see below
    IP        string    `json:"ip"`
    UserID    string    `json:"user_id,omitempty"`
    TenantID  string    `json:"tenant_id,omitempty"`
    Details   string    `json:"details,omitempty"`
}
```

**Events to track:**
| Event | Level |
|---|---|
| `auth.login_failed` (3+ in 5min from same IP) | `alert` |
| `auth.token_invalid` | `warn` |
| `api_key.not_found` (repeated) | `warn` |
| `tenant.not_owner` (IDOR attempt) | `alert` |
| `ratelimit.exceeded` | `warn` |
| `cache.quota_exceeded` | `warn` |
| `key.compromised_rotation` | `critical` |

### 8.2 — Alerting Thresholds

| Metric | Threshold | Action |
|---|---|---|
| Failed logins from one IP | > 10 / min | Block IP, notify admin |
| 401/403 rate | > 5% of requests | Investigate |
| DB connection errors | Any | Page on-call |
| Memory per tenant | > 90% of quota | Notify tenant |
| Server restart | Any | Alert |

### 8.3 — Incident Response Playbook

**Compromised API Key:**
1. User revokes key in dashboard (DELETE `/api-keys/{id}`)
2. Key hash deleted from `api_keys` table immediately
3. Check audit logs for activity on that key
4. Notify user of suspicious activity if detected

**Compromised JWT Secret:**
1. Rotate `JWT_SECRET` environment variable
2. Restart API container — all existing tokens are instantly invalid
3. Users will need to log in again (tokens are stateless, no blacklist needed)
4. Audit refresh_tokens table for suspicious activity

**Database Breach:**
1. Passwords — bcrypt hashed; attacker cannot recover plaintext
2. API keys — SHA-256 hashed; attacker cannot recover raw keys
3. Rotate JWT_SECRET immediately
4. Notify affected users within 72 hours (GDPR requirement)
5. Revoke all refresh tokens via: `DELETE FROM refresh_tokens;`

---

## 9. Security Checklist

### Go/No-Go for Production

#### 🔴 Blockers (must fix before launch)
- [x] Remove hardcoded DB URL from `config.go`
- [x] Remove `"change-me..."` JWT fallback
- [x] Enforce `JWT_SECRET` minimum length (≥ 64 chars) at startup
- [x] Move API key from query param to request header (`X-Cache-Api-Key`)
- [x] Add CORS policy with explicit allowed origins
- [x] Add security headers to Nginx (HSTS, CSP, X-Frame-Options)
- [x] Remove cache server port 6380 from public `ports:` mapping
- [x] Ensure `.env` is in `.gitignore` ✅ (verify)

#### 🟠 High Priority (fix within 2 weeks of launch)
- [x] Per-IP rate limiting on auth endpoints
- [x] API key expiry support
- [x] TLS on cache server RESP port
- [x] Request body size limits
- [x] Input validation layer on all handlers
- [x] Container security hardening (no-new-privileges, read-only fs)

#### 🟡 Medium Priority (fix within 30 days)
- [x] Email verification flow
- [x] Audit log table
- [x] Snapshot encryption at rest
- [x] RESP command allowlist (block CONFIG, DEBUG, etc.)
- [x] Dependency vulnerability scanning in CI
- [x] Access token cookie (httpOnly) migration

#### 🔵 Long-Term
- [x] GDPR data export/delete endpoints
- [ ] SOC 2 Type II controls documentation
- [ ] Penetration test
- [ ] Bug bounty program
- [ ] SBOM generation

---

## 10. Implementation Roadmap

### Sprint 1 — Critical (This Week)
```
Day 1:  Remove hardcoded secrets; add requireenv(); rotate Neon password
Day 2:  Move API key to X-Cache-Api-Key header (backend + frontend)
Day 3:  Add CORS middleware; add Nginx security headers
Day 4:  Remove public port mapping for server:6380
Day 5:  Review + test all changes; deploy to staging
```

### Sprint 2 — High Priority (Next 2 Weeks)
```
Week 2: Per-IP rate limiting; API key expiry; request size limits
Week 3: Input validation layer; container hardening; TLS for RESP server
```

### Sprint 3 — Medium Priority (Month 2)
```
Week 5-6: Email verification; audit log; snapshot encryption
Week 7-8: RESP command allowlist; CI vulnerability scanning
```

### Sprint 4 — Long Term (Quarter 2)
```
Q2: GDPR endpoints; penetration test; SOC 2 controls
```

---

## Quick Reference: Security Contacts & Resources

| Topic | Reference |
|---|---|
| Go security advisories | https://pkg.go.dev/vuln |
| OWASP API Top 10 | https://owasp.org/API-Security/editions/2023/en/0x11-t10/ |
| OWASP Go Cheat Sheet | https://cheatsheetseries.owasp.org/cheatsheets/Go_Cheat_Sheet.html |
| Neon DB security | https://neon.tech/docs/security |
| JWT best practices | https://www.rfc-editor.org/rfc/rfc8725 |
| Go crypto/tls guide | https://pkg.go.dev/crypto/tls |

---

*Document last updated: 2026-05-15. Review quarterly or after any security incident.*
