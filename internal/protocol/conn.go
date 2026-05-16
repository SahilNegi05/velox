// conn.go manages the full lifecycle of a single client TCP connection.
//
// When a client connects, main.go spawns a goroutine that calls Handle().
// Handle() runs a read → parse → execute → respond loop until the client
// disconnects or sends QUIT.
//
// The Connection struct owns:
//   - The raw net.Conn (TCP socket).
//   - A Parser  (reads RESP commands from the client).
//   - A Writer  (writes RESP responses back to the client).
//   - A pointer to the shared Store (executes commands against live data).
//   - A tenantID string (populated after AUTH, reserved for multi-tenancy).
//
// executeCommand is the central dispatch switch.  Every Redis command the
// server supports is listed here as a case.  Adding a new command means:
//  1. Implementing an Execute* method in store/commands.go.
//  2. Adding a new case here that validates arg count, calls the method,
//     and writes the RESP-encoded result back to the client.
package protocol

import (
	"ByteJar/internal/store"
	"ByteJar/internal/tenant"
	"context"
	"errors"
	"fmt"
	"io"
	"log"
	"net"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

var blockedRedisCommands = map[string]struct{}{
	"CONFIG":    {},
	"DEBUG":     {},
	"SLAVEOF":   {},
	"REPLICAOF": {},
	"SHUTDOWN":  {},
	"SAVE":      {},
	"MODULE":    {},
	"ACL":       {},
	"FLUSHALL":  {},
	"FLUSHDB":   {},
	"SYNC":      {},
	"PSYNC":     {},
}

// Connection holds per-client state for a single TCP connection.
type Connection struct {
	conn     net.Conn
	parser   *Parser
	writer   *Writer
	tenantID string                // set after AUTH; empty means unauthenticated
	manager  *tenant.TenantManager // Multi-tenant manager
	pool     *pgxpool.Pool         // used to validate tenant API keys on AUTH
}

// NewConnection wraps a raw net.Conn with a Parser and Writer.
// pool must be non-nil for AUTH to resolve API keys from PostgreSQL.
func NewConnection(conn net.Conn, tm *tenant.TenantManager, pool *pgxpool.Pool) *Connection {
	return &Connection{
		conn:    conn,
		parser:  NewParser(conn),
		writer:  NewWriter(conn),
		manager: tm,
		pool:    pool,
	}
}

// getStore resolves the active tenant store, enforcing authentication.
func (c *Connection) getStore() (*store.Store, error) {
	if c.tenantID == "" {
		return nil, errors.New("NOAUTH Authentication required.")
	}
	t, err := c.manager.GetTenant(c.tenantID)
	if err != nil {
		return nil, fmt.Errorf("invalid tenant: %v", err)
	}
	return t.Store, nil
}

// getTenant returns the authenticated tenant or an error if not AUTHed.
func (c *Connection) getTenant() (*tenant.Tenant, error) {
	if c.tenantID == "" {
		return nil, errors.New("NOAUTH Authentication required.")
	}
	return c.manager.GetTenant(c.tenantID)
}

// Handle is the main read-parse-execute-respond loop for a single client.
// It runs in its own goroutine and exits when the client disconnects or a
// fatal protocol error occurs.
func (c *Connection) Handle() {
	defer func() {
		c.conn.Close()
		log.Printf("client disconnected: %s", c.conn.RemoteAddr())
	}()

	log.Printf("client connected: %s", c.conn.RemoteAddr())

	for {
		cmd, err := c.parser.Parse()
		if err != nil {
			if errors.Is(err, io.EOF) || isConnectionReset(err) {
				// Clean disconnect — no error response needed
				return
			}
			// Protocol / parse error — send RESP error and keep the connection alive
			// so well-behaved clients (redis-cli) can recover.
			log.Printf("parse error from %s: %v", c.conn.RemoteAddr(), err)
			_ = c.writer.WriteError("ERR " + err.Error())
			_ = c.writer.Flush()
			continue
		}

		c.executeCommand(cmd)

		// Always flush after every command so the response reaches the client.
		if err := c.writer.Flush(); err != nil {
			log.Printf("flush error for %s: %v", c.conn.RemoteAddr(), err)
			return
		}
	}
}

// executeCommand routes a parsed Command to the correct handler.
// Extend this switch as you add more Redis commands.
func (c *Connection) executeCommand(cmd *Command) {
	cmdUpper := strings.ToUpper(cmd.Name)
	if _, blocked := blockedRedisCommands[cmdUpper]; blocked {
		_ = c.writer.WriteError("ERR command '" + strings.ToLower(cmd.Name) + "' not allowed")
		return
	}

	// Per-tenant ops/sec (approximate, in-process).
	if cmdUpper != "AUTH" && cmdUpper != "QUIT" && cmdUpper != "PING" && c.tenantID != "" {
		if t, err := c.manager.GetTenant(c.tenantID); err == nil && t.Quota != nil {
			if !c.manager.AllowOp(c.tenantID, t.Quota.MaxOpsPerSec) {
				_ = c.writer.WriteError("ERR max operations per second exceeded for this tenant")
				return
			}
		}
	}

	switch cmd.Name {

	// ------------------------------------------------------------------
	// Connection / Auth commands
	// ------------------------------------------------------------------
	case "PING":
		if len(cmd.Args) == 0 {
			_ = c.writer.WriteSimpleString("PONG")
		} else {
			_ = c.writer.WriteBulkString(cmd.Args[0])
		}

	case "AUTH":
		if len(cmd.Args) != 1 {
			_ = c.writer.WriteError("ERR wrong number of arguments for 'AUTH' command")
			return
		}
		raw := cmd.Args[0]
		if c.pool == nil {
			_ = c.writer.WriteError("ERR AUTH unavailable: database not configured")
			return
		}
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		id, err := tenant.ResolveTenantIDForAPIKey(ctx, c.pool, raw)
		if err != nil {
			if errors.Is(err, tenant.ErrInvalidCacheAPIKey) {
				_ = c.writer.WriteError("WRONGPASS invalid username-password pair or user is disabled.")
				return
			}
			log.Printf("AUTH database error from %s: %v", c.conn.RemoteAddr(), err)
			_ = c.writer.WriteError("ERR AUTH failed due to an internal error")
			return
		}
		c.tenantID = id
		_ = c.writer.WriteSimpleString("OK")

	case "QUIT":
		_ = c.writer.WriteSimpleString("OK")
		_ = c.writer.Flush()
		c.conn.Close()

		// ------------------------------------------------------------------
		// String commands
		// ------------------------------------------------------------------

	case "SET":
		if len(cmd.Args) < 2 {
			_ = c.writer.WriteError("ERR wrong number of arguments for 'SET' command")
			return
		}
		t, err := c.getTenant()
		if err != nil {
			_ = c.writer.WriteError("ERR " + err.Error())
			return
		}
		if err := t.Set(cmd.Args[0], cmd.Args[1]); err != nil {
			if errors.Is(err, tenant.ErrQuotaExceeded) {
				_ = c.writer.WriteError("ERR OOM command not allowed when used memory > 'maxmemory'")
				return
			}
			_ = c.writer.WriteError("ERR " + err.Error())
			return
		}
		_ = c.writer.WriteSimpleString("OK")

	case "GET":
		if len(cmd.Args) != 1 {
			_ = c.writer.WriteError("ERR wrong number of arguments for 'GET' command")
			return
		}
		s, err := c.getStore()
		if err != nil {
			_ = c.writer.WriteError("ERR " + err.Error())
			return
		}
		val, err := s.ExecuteGet(cmd.Args[0])
		if errors.Is(err, store.ErrKeyNotFound) {
			_ = c.writer.WriteNil()
			return
		}
		if errors.Is(err, store.ErrWrongType) {
			_ = c.writer.WriteError("WRONGTYPE Operation against a key holding the wrong kind of value")
			return
		}
		if err != nil {
			_ = c.writer.WriteError("ERR " + err.Error())
			return
		}
		_ = c.writer.WriteBulkString(val)

	case "DEL":
		if len(cmd.Args) == 0 {
			_ = c.writer.WriteError("ERR wrong number of arguments for 'DEL' command")
			return
		}
		t, err := c.getTenant()
		if err != nil {
			_ = c.writer.WriteError("ERR " + err.Error())
			return
		}
		total := 0
		for _, key := range cmd.Args {
			if t.Store.GetKeySize(key) > 0 {
				_ = t.Del(key)
				total++
			}
		}
		_ = c.writer.WriteInteger(int64(total))

	case "EXISTS":
		if len(cmd.Args) == 0 {
			_ = c.writer.WriteError("ERR wrong number of arguments for 'EXISTS' command")
			return
		}
		s, err := c.getStore()
		if err != nil {
			_ = c.writer.WriteError("ERR " + err.Error())
			return
		}
		n, _ := s.ExecuteExists(cmd.Args[0])
		_ = c.writer.WriteInteger(int64(n))

	case "TTL":
		if len(cmd.Args) != 1 {
			_ = c.writer.WriteError("ERR wrong number of arguments for 'TTL' command")
			return
		}
		s, err := c.getStore()
		if err != nil {
			_ = c.writer.WriteError("ERR " + err.Error())
			return
		}
		ttl, _ := s.ExecuteTTL(cmd.Args[0])
		_ = c.writer.WriteInteger(ttl)

	case "EXPIRE":
		if len(cmd.Args) != 2 {
			_ = c.writer.WriteError("ERR wrong number of arguments for 'EXPIRE' command")
			return
		}
		s, err := c.getStore()
		if err != nil {
			_ = c.writer.WriteError("ERR " + err.Error())
			return
		}
		// Parse seconds as an integer, then convert to time.Duration
		var secs int64
		if _, err := fmt.Sscan(cmd.Args[1], &secs); err != nil {
			_ = c.writer.WriteError("ERR value is not an integer or out of range")
			return
		}
		ok, _ := s.ExecuteExpire(cmd.Args[0], time.Duration(secs)*time.Second)
		if ok {
			_ = c.writer.WriteInteger(1)
		} else {
			_ = c.writer.WriteInteger(0)
		}

	// ------------------------------------------------------------------
	// List commands
	// ------------------------------------------------------------------
	case "LPUSH":
		if len(cmd.Args) < 2 {
			_ = c.writer.WriteError("ERR wrong number of arguments for 'LPUSH' command")
			return
		}
		s, err := c.getStore()
		if err != nil {
			_ = c.writer.WriteError("ERR " + err.Error())
			return
		}
		n, err := s.ExecuteLPush(cmd.Args[0], cmd.Args[1:]...)
		if errors.Is(err, store.ErrWrongType) {
			_ = c.writer.WriteError("WRONGTYPE Operation against a key holding the wrong kind of value")
			return
		}
		_ = c.writer.WriteInteger(int64(n))

	// ------------------------------------------------------------------
	// Hash commands
	// ------------------------------------------------------------------
	case "HSET":
		if len(cmd.Args) != 3 {
			_ = c.writer.WriteError("ERR wrong number of arguments for 'HSET' command")
			return
		}
		s, err := c.getStore()
		if err != nil {
			_ = c.writer.WriteError("ERR " + err.Error())
			return
		}
		n, err := s.ExecuteHSet(cmd.Args[0], cmd.Args[1], cmd.Args[2])
		if errors.Is(err, store.ErrWrongType) {
			_ = c.writer.WriteError("WRONGTYPE Operation against a key holding the wrong kind of value")
			return
		}
		_ = c.writer.WriteInteger(int64(n))

	// ------------------------------------------------------------------
	// Key inspection commands
	// ------------------------------------------------------------------
	case "KEYS":
		pattern := "*"
		if len(cmd.Args) == 1 {
			pattern = cmd.Args[0]
		} else if len(cmd.Args) > 1 {
			_ = c.writer.WriteError("ERR wrong number of arguments for 'KEYS' command")
			return
		}
		s, err := c.getStore()
		if err != nil {
			_ = c.writer.WriteError("ERR " + err.Error())
			return
		}
		keys := s.Keys(pattern)
		_ = c.writer.WriteArray(keys)

	case "DBSIZE":
		s, err := c.getStore()
		if err != nil {
			_ = c.writer.WriteError("ERR " + err.Error())
			return
		}
		keys := s.Keys("*")
		_ = c.writer.WriteInteger(int64(len(keys)))

	// ------------------------------------------------------------------
	// Server info
	// ------------------------------------------------------------------
	case "COMMAND":
		// Minimal reply so redis-cli doesn't hang on startup
		_ = c.writer.WriteArray([]string{})

	default:
		_ = c.writer.WriteError("ERR unknown command '" + strings.ToLower(cmd.Name) + "'")
	}
}

// isConnectionReset returns true for broken-pipe / connection-reset errors
// that mean the client went away — not a bug we need to log loudly.
func isConnectionReset(err error) bool {
	if err == nil {
		return false
	}
	msg := err.Error()
	return strings.Contains(msg, "connection reset by peer") ||
		strings.Contains(msg, "broken pipe") ||
		strings.Contains(msg, "use of closed network connection")
}
