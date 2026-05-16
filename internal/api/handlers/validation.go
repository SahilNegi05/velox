package handlers

import (
	"errors"
	"regexp"
	"strings"
)

var tenantNameRe = regexp.MustCompile(`^[a-zA-Z0-9_\- ]+$`)

func validateTenantName(name string) error {
	name = strings.TrimSpace(name)
	if len(name) < 2 || len(name) > 64 {
		return errors.New("name must be 2–64 characters")
	}
	if !tenantNameRe.MatchString(name) {
		return errors.New("name contains invalid characters (allowed: letters, digits, space, _ -)")
	}
	return nil
}

func validateAPIKeyName(name string) error {
	name = strings.TrimSpace(name)
	if len(name) < 1 || len(name) > 128 {
		return errors.New("key name must be 1–128 characters")
	}
	return nil
}
