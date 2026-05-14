# =============================================================================
# Velox — Makefile
# =============================================================================
# Local dev:  make dev-up / make dev-down / make dev-logs
# Go:         make build / make test / make run-api
# Docker:     make docker-build / make docker-up / make docker-clean
# Kubernetes: make k8s-deploy / make k8s-status / make k8s-delete
# =============================================================================

COMPOSE      := docker compose -f deployments/docker-compose.yml -p velox
KUBECTL      := kubectl
KIND_CLUSTER := velox

.PHONY: help \
        build test lint fmt \
        run-server run-api run-web migrate \
        docker-build docker-up docker-down docker-clean docker-restart docker-logs docker-ps docker-shell docker-migrate \
        k8s-build k8s-load k8s-deploy k8s-status k8s-delete

# ── Default target ─────────────────────────────────────────────────────────────
help:
	@echo ""
	@echo "  ██╗   ██╗███████╗██╗      ██████╗ ██╗  ██╗"
	@echo "  ██║   ██║██╔════╝██║     ██╔═══██╗╚██╗██╔╝"
	@echo "  ██║   ██║█████╗  ██║     ██║   ██║ ╚███╔╝ "
	@echo "  ╚██╗ ██╔╝██╔══╝  ██║     ██║   ██║ ██╔██╗ "
	@echo "   ╚████╔╝ ███████╗███████╗╚██████╔╝██╔╝ ██╗"
	@echo "    ╚═══╝  ╚══════╝╚══════╝ ╚═════╝ ╚═╝  ╚═╝"
	@echo ""
	@echo "  Usage: make <target>"
	@echo ""
	@echo "  ── Go ────────────────────────────────────────────────────────────"
	@echo "    build          Build all Go binaries to ./bin"
	@echo "    test           Run all Go tests"
	@echo "    lint           Run golangci-lint"
	@echo "    fmt            Run gofmt across all Go files"
	@echo "    run-api        Run the HTTP API server (go run)"
	@echo "    run-server     Run the RESP cache server (go run)"
	@echo "    run-web        Run the Vite dev server"
	@echo "    migrate        Run DB migrations locally (go run)"
	@echo ""
	@echo "  ── Docker (replicates deployed stack locally) ────────────────────"
	@echo "    docker-up      Start all services (builds if needed)"
	@echo "    docker-build   Force-rebuild all images, then start"
	@echo "    docker-down    Stop containers (keeps volumes/data)"
	@echo "    docker-clean   Stop containers + delete all volumes"
	@echo "    docker-restart Rebuild images and restart everything"
	@echo "    docker-logs    Tail logs for all services"
	@echo "    docker-ps      Show status of all containers"
	@echo "    docker-migrate Re-run DB migrations inside Docker"
	@echo "    docker-shell s=<service>   Open a shell in a container"
	@echo ""
	@echo "  ── Kubernetes (local kind/k3d cluster) ──────────────────────────"
	@echo "    k8s-build      Build Docker images for Kubernetes"
	@echo "    k8s-load       Load images into kind cluster"
	@echo "    k8s-deploy     Build + load + apply all k8s manifests"
	@echo "    k8s-status     Show pods, services, deployments"
	@echo "    k8s-delete     Remove all Velox resources from cluster"
	@echo ""
	@echo "  Services: postgres  migrate  server  api  web"
	@echo ""

# ── Go ─────────────────────────────────────────────────────────────────────────
build:
	go build -o bin/server  ./cmd/server
	go build -o bin/api     ./cmd/api
	go build -o bin/cli     ./cmd/cli
	go build -o bin/migrate ./cmd/migrate

test:
	go test ./...

lint:
	golangci-lint run ./...

fmt:
	gofmt -w .

run-server:
	go run ./cmd/server/main.go

run-api:
	go run ./cmd/api/main.go

run-web:
	cd web && pnpm dev

migrate:
	go run ./cmd/migrate/main.go

# ── Docker ─────────────────────────────────────────────────────────────────────
docker-up:
	@echo "[velox] Starting Docker stack..."
	$(COMPOSE) up -d
	@echo ""
	@echo "  Services running:"
	@echo "  → Web Dashboard   http://localhost:3000"
	@echo "  → API             http://localhost:8080"
	@echo "  → Cache Server    localhost:6380 (RESP)"
	@echo "  → PostgreSQL      localhost:5432"
	@echo ""

docker-build:
	@echo "[velox] Rebuilding all images..."
	$(COMPOSE) build --no-cache
	$(COMPOSE) up -d

docker-down:
	@echo "[velox] Stopping containers (volumes preserved)..."
	$(COMPOSE) down

docker-clean:
	@echo "[velox] Removing containers and ALL volumes (database data will be lost)..."
	$(COMPOSE) down -v

docker-restart:
	@echo "[velox] Rebuilding and restarting..."
	$(COMPOSE) down
	$(COMPOSE) build
	$(COMPOSE) up -d

docker-logs:
	$(COMPOSE) logs -f

docker-ps:
	$(COMPOSE) ps

# Usage: make docker-shell s=api
docker-shell:
	$(COMPOSE) exec $(s) sh

docker-migrate:
	$(COMPOSE) run --rm migrate

# ── Kubernetes ─────────────────────────────────────────────────────────────────
k8s-build:
	@echo "[velox] Building images for Kubernetes..."
	docker build -t velox/api:local    -f deployments/docker/Dockerfile.api    .
	docker build -t velox/server:local -f deployments/docker/Dockerfile.server .
	docker build -t velox/web:local    -f deployments/docker/Dockerfile.web    .

k8s-load: k8s-build
	@echo "[velox] Loading images into kind cluster '$(KIND_CLUSTER)'..."
	kind load docker-image velox/api:local    --name $(KIND_CLUSTER)
	kind load docker-image velox/server:local --name $(KIND_CLUSTER)
	kind load docker-image velox/web:local    --name $(KIND_CLUSTER)

k8s-deploy: k8s-load
	@echo "[velox] Applying Kubernetes manifests..."
	$(KUBECTL) apply -f deployments/kubernetes/
	@echo ""
	@echo "  Run 'make k8s-status' to check pod health."
	@echo ""

k8s-status:
	@echo "── Pods ──────────────────────────────"
	$(KUBECTL) get pods
	@echo ""
	@echo "── Services ──────────────────────────"
	$(KUBECTL) get services
	@echo ""
	@echo "── Deployments ───────────────────────"
	$(KUBECTL) get deployments

k8s-delete:
	@echo "[velox] Removing all Velox resources from cluster..."
	$(KUBECTL) delete -f deployments/kubernetes/
