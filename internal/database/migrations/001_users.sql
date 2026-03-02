-- 001_users.sql  —  base users table
-- Safe to re-run (IF NOT EXISTS guards).

CREATE TABLE IF NOT EXISTS users (
    id           VARCHAR(64)  PRIMARY KEY,
    name         VARCHAR(255) NOT NULL,
    email        VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at   TIMESTAMP    NOT NULL DEFAULT NOW()
);
