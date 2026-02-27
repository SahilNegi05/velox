.PHONY: build test run-server run-api run-web

build:
	go build -o bin/server ./cmd/server
	go build -o bin/api ./cmd/api
	go build -o bin/cli ./cmd/cli

test:
	go test ./...

run-server:
	go run ./cmd/server/main.go

run-api:
	go run ./cmd/api/main.go

run-web:
	cd web && npm install && npm run dev
