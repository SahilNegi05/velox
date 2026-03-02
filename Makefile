.PHONY: build test run-server run-api run-web migrate

build:
	go build -o bin/server ./cmd/server
	go build -o bin/api ./cmd/api
	go build -o bin/cli ./cmd/cli
	go build -o bin/migrate ./cmd/migrate

test:
	go test ./...

run-server:
	go run ./cmd/server/main.go

run-api:
	go run ./cmd/api/main.go

run-web:
	cd web && npmp dev

migrate:
	go run ./cmd/migrate/main.go
