// main.go is the entry point for the ByteJar cache server.
//
// Boot sequence:
//  1. Initialise the in-memory Store.
//  2. Ensure the snapshot directory exists (creates it on first run).
//  3. Attempt to load the last snapshot from disk so data survives restarts.
//     A missing or corrupt snapshot is logged but does not abort startup —
//     the server simply starts with an empty store.
//  4. Launch background goroutines:
//     - StartExpiryLoop         : deletes expired keys every 100 ms.
//     - StartSnapshotScheduler  : saves a snapshot every 5 minutes if dirty.
//  5. Open a TCP listener on :6379 (Redis default port).
//  6. Accept client connections and handle each in its own goroutine via
//     protocol.NewConnection(conn, db).Handle().
package main

import (
	"ByteJar/internal/protocol"
	"ByteJar/internal/store"
	"log"
	"net"
	"os"
	"time"
)

const (
	// snapshotDir is where snapshot files are stored.
	// Uses a local ./data directory so no root permissions are needed in dev.
	// Override with an environment variable or config in production.
	snapshotDir  = "./data"
	snapshotPath = "./data/snapshot.rdb"
	listenAddr   = ":6379"
)

func main() {
	// 1. Ensure snapshot directory exists
	if err := os.MkdirAll(snapshotDir, 0755); err != nil {
		log.Fatalf("could not create snapshot directory %s: %v", snapshotDir, err)
	}

	// 2. Initialise the store
	db := store.NewStore()
	db.SetSnapshotPath(snapshotPath)

	// -----------------------------------------------------------------------
	// TODO(step-4-wiring-1): Open a *sql.DB connection.
	//   sqlDB, err := sql.Open("postgres", os.Getenv("DATABASE_URL"))
	//   if err != nil { log.Fatalf("db connect: %v", err) }
	//   defer sqlDB.Close()
	//   if err := sqlDB.Ping(); err != nil { log.Fatalf("db ping: %v", err) }
	//
	// TODO(step-4-wiring-2): Create the TenantRegistry.
	//   registry := tenant.NewTenantRegistry(sqlDB)
	//
	// TODO(step-4-wiring-3): Create the TenantManager.
	//   tm := tenant.NewTenantManager(registry)
	//
	// TODO(step-4-wiring-4): Pre-warm the tenant map from the DB.
	//   if tenants, err := registry.LoadAll(); err != nil {
	//       log.Printf("warn: could not pre-load tenants: %v", err)
	//   } else {
	//       // pass tenants into TenantManager (add a method or constructor arg)
	//       log.Printf("pre-loaded %d tenant(s)", len(tenants))
	//   }
	//
	// TODO(step-4-wiring-5): Pass `tm` into the connection handler so each
	//   accepted connection can route to the correct tenant store.
	//   Replace: protocol.NewConnection(conn, db).Handle()
	//   With:    protocol.NewConnection(conn, tm).Handle()   (adjust signature)
	//
	// TODO(step-4-wiring-6): Graceful shutdown — on SIGTERM/SIGINT:
	//   ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	//   defer stop()
	//   // close listener and allow in-flight requests to finish.
	// -----------------------------------------------------------------------

	// 3. Load last snapshot if present
	if err := db.Load(snapshotPath); err != nil {
		// On first run the file won't exist — that's fine.
		log.Printf("no snapshot loaded (starting fresh): %v", err)
	} else {
		log.Printf("snapshot loaded from %s", snapshotPath)
	}

	// 4. Start background workers
	go db.StartExpiryLoop(100 * time.Millisecond)
	go db.StartSnapshotScheduler(1 * time.Minute)

	// 5. Open TCP listener
	listener, err := net.Listen("tcp", listenAddr)
	if err != nil {
		log.Fatalf("failed to listen on %s: %v", listenAddr, err)
	}
	defer listener.Close()
	log.Printf("ByteJar listening on %s", listenAddr)

	// 6. Accept connections
	for {
		conn, err := listener.Accept()
		if err != nil {
			log.Printf("accept error: %v", err)
			continue
		}
		go protocol.NewConnection(conn, db).Handle()
	}
}
