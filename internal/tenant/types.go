// types.go is the index of all public types exported by the tenant package.
//
// Where to find what:
//   - Tenant, Quota, Stats, TenantConfig, Plan  →  manager.go
//   - TenantStatus constants                     →  quota.go
//   - Sentinel errors (ErrTenantNotFound, …)    →  quota.go
//
// This file exists so that future types that don't belong cleanly in a single
// file have a well-known home.  Add new shared types here.
package tenant
