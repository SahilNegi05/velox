package main

// Package main — bytejar CLI entry point.
//
// Usage:
//   bytejar tenant list
//   bytejar tenant create <name> --plan pro
//   bytejar tenant delete <id>
//   bytejar tenant info <id>
//   bytejar metrics <tenant-id>
//   bytejar metrics <tenant-id> --range 24h
//   bytejar metrics <tenant-id> --watch
//   bytejar api-key list <tenant-id>
//   bytejar api-key create <tenant-id> --name mykey
//   bytejar api-key revoke <tenant-id> <key-id>
//   bytejar config set-token <token>
//   bytejar config set-url <api-url>
//   bytejar config show

import (
	"bufio"
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/fatih/color"
	"github.com/olekukonko/tablewriter"
	"github.com/spf13/cobra"
)

// ---------------------------------------------------------------------------
// CLI configuration — persisted to ~/.bytejar/config.yaml (simple key=value)
// ---------------------------------------------------------------------------

type cliConfig struct {
	Token  string
	APIURL string
}

var (
	cfgPath = filepath.Join(homeDir(), ".bytejar", "config")
	cfg     cliConfig

	// Global flags injected into every command.
	jsonOutput bool
	forcFlag   bool
)

func homeDir() string {
	if h, err := os.UserHomeDir(); err == nil {
		return h
	}
	return "."
}

// loadConfig reads the config file into the global cfg variable.
// Missing file is not an error — user may not have run `config set-token` yet.
func loadConfig() error {
	data, err := os.ReadFile(cfgPath)
	if err != nil {
		if os.IsNotExist(err) {
			return nil
		}
		return err
	}
	for _, line := range strings.Split(string(data), "\n") {
		parts := strings.SplitN(strings.TrimSpace(line), "=", 2)
		if len(parts) != 2 {
			continue
		}
		switch parts[0] {
		case "token":
			cfg.Token = parts[1]
		case "api_url":
			cfg.APIURL = parts[1]
		}
	}
	if cfg.APIURL == "" {
		cfg.APIURL = "http://localhost:8080"
	}
	return nil
}

func saveConfig() error {
	if err := os.MkdirAll(filepath.Dir(cfgPath), 0700); err != nil {
		return err
	}
	content := fmt.Sprintf("token=%s\napi_url=%s\n", cfg.Token, cfg.APIURL)
	return os.WriteFile(cfgPath, []byte(content), 0600)
}

// ---------------------------------------------------------------------------
// HTTP API client
// ---------------------------------------------------------------------------

// CLIClient is a shared HTTP client used by all sub-commands.
// One instance is created at startup and reused — do NOT create per command.
type CLIClient struct {
	base   string
	token  string
	client *http.Client
}

func newCLIClient() *CLIClient {
	return &CLIClient{
		base:  cfg.APIURL,
		token: cfg.Token,
		client: &http.Client{
			Timeout: 10 * time.Second,
		},
	}
}

func (c *CLIClient) do(method, path string, body any) (*http.Response, error) {
	var bodyReader io.Reader
	if body != nil {
		data, err := json.Marshal(body)
		if err != nil {
			return nil, err
		}
		bodyReader = bytes.NewReader(data)
	}

	req, err := http.NewRequest(method, c.base+path, bodyReader)
	if err != nil {
		return nil, err
	}

	req.Header.Set("Content-Type", "application/json")
	if c.token != "" {
		req.Header.Set("Authorization", "Bearer "+c.token)
	}

	return c.client.Do(req)
}

// decode reads the response body into dst. Returns the raw body bytes for
// --json pass-through mode. Always closes resp.Body.
func decode(resp *http.Response, dst any) ([]byte, error) {
	defer resp.Body.Close()
	data, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}
	if resp.StatusCode >= 400 {
		return data, fmt.Errorf("HTTP %d: %s", resp.StatusCode, strings.TrimSpace(string(data)))
	}
	if dst != nil {
		if err := json.Unmarshal(data, dst); err != nil {
			return data, fmt.Errorf("failed to parse response: %w", err)
		}
	}
	return data, nil
}

// ---------------------------------------------------------------------------
// Table helper
// ---------------------------------------------------------------------------

func printTable(headers []string, rows [][]string) {
	headerIface := make([]any, len(headers))
	for i, h := range headers {
		headerIface[i] = h
	}

	t := tablewriter.NewTable(
		os.Stdout,
		tablewriter.WithHeader(headers),
	)
	for _, r := range rows {
		row := make([]any, len(r))
		for i, v := range r {
			row[i] = v
		}
		t.Append(row) //nolint:errcheck
	}
	t.Render() //nolint:errcheck
}

// confirm prompts the user for y/N confirmation unless --force is set.
func confirm(prompt string) bool {
	if forcFlag {
		return true
	}
	fmt.Printf("%s [y/N]: ", prompt)
	scanner := bufio.NewScanner(os.Stdin)
	if scanner.Scan() {
		ans := strings.ToLower(strings.TrimSpace(scanner.Text()))
		return ans == "y" || ans == "yes"
	}
	return false
}

// ---------------------------------------------------------------------------
// Root command
// ---------------------------------------------------------------------------

var rootCmd = &cobra.Command{
	Use:   "bytejar",
	Short: "ByteJar CLI — manage your Redis-as-a-Service instances",
	Long: `bytejar is the command-line interface for the ByteJar managed cache service.

Configure authentication:
  bytejar config set-token <your-access-token>
  bytejar config set-url   http://localhost:8080`,
	// PersistentPreRunE runs before every sub-command so auth config is always loaded.
	PersistentPreRunE: func(cmd *cobra.Command, args []string) error {
		// Skip config loading for `config` sub-commands themselves.
		if cmd.Parent() != nil && cmd.Parent().Name() == "config" {
			return nil
		}
		return loadConfig()
	},
	SilenceUsage:  true,
	SilenceErrors: true,
}

// ---------------------------------------------------------------------------
// tenant commands
// ---------------------------------------------------------------------------

var tenantCmd = &cobra.Command{
	Use:   "tenant",
	Short: "Manage tenants (cache namespaces)",
}

// tenant list
var tenantListCmd = &cobra.Command{
	Use:   "list",
	Short: "List all your tenants",
	RunE: func(cmd *cobra.Command, args []string) error {
		c := newCLIClient()
		resp, err := c.do("GET", "/api/v1/tenants", nil)
		if err != nil {
			return err
		}

		var out struct {
			Tenants []map[string]any `json:"tenants"`
			Count   int              `json:"count"`
		}
		raw, err := decode(resp, &out)
		if err != nil {
			return err
		}

		if jsonOutput {
			fmt.Println(string(raw))
			return nil
		}

		if len(out.Tenants) == 0 {
			fmt.Println("No tenants found. Create one with: bytejar tenant create <name>")
			return nil
		}

		rows := make([][]string, 0, len(out.Tenants))
		for _, t := range out.Tenants {
			rows = append(rows, []string{
				str(t["id"]),
				str(t["name"]),
				str(t["status"]),
				str(t["created_at"]),
			})
		}
		printTable([]string{"ID", "NAME", "STATUS", "CREATED AT"}, rows)
		return nil
	},
}

// tenant create
var (
	tenantCreatePlan string
)

var tenantCreateCmd = &cobra.Command{
	Use:   "create <name>",
	Short: "Create a new tenant",
	Args:  cobra.ExactArgs(1),
	RunE: func(cmd *cobra.Command, args []string) error {
		c := newCLIClient()
		resp, err := c.do("POST", "/api/v1/tenants", map[string]string{
			"name": args[0],
			"plan": tenantCreatePlan,
		})
		if err != nil {
			return err
		}

		var out map[string]any
		raw, err := decode(resp, &out)
		if err != nil {
			return err
		}

		if jsonOutput {
			fmt.Println(string(raw))
			return nil
		}

		color.Green("✓ Tenant created")
		printTable([]string{"FIELD", "VALUE"}, [][]string{
			{"ID", str(out["id"])},
			{"Name", str(out["name"])},
			{"Plan", str(out["plan"])},
			{"Status", str(out["status"])},
			{"Created", str(out["created_at"])},
		})
		return nil
	},
}

// tenant info
var tenantInfoCmd = &cobra.Command{
	Use:   "info <id>",
	Short: "Get details about a specific tenant",
	Args:  cobra.ExactArgs(1),
	RunE: func(cmd *cobra.Command, args []string) error {
		c := newCLIClient()
		resp, err := c.do("GET", "/api/v1/tenants/"+args[0], nil)
		if err != nil {
			return err
		}

		var out map[string]any
		raw, err := decode(resp, &out)
		if err != nil {
			return err
		}

		if jsonOutput {
			fmt.Println(string(raw))
			return nil
		}

		printTable([]string{"FIELD", "VALUE"}, [][]string{
			{"ID", str(out["id"])},
			{"Name", str(out["name"])},
			{"Status", str(out["status"])},
			{"Created", str(out["created_at"])},
		})
		return nil
	},
}

// tenant delete
var tenantDeleteCmd = &cobra.Command{
	Use:   "delete <id>",
	Short: "Delete a tenant (soft-delete; irreversible)",
	Args:  cobra.ExactArgs(1),
	RunE: func(cmd *cobra.Command, args []string) error {
		id := args[0]
		if !confirm(fmt.Sprintf("Delete tenant %q? This cannot be undone", id)) {
			fmt.Println("Aborted.")
			return nil
		}

		c := newCLIClient()
		resp, err := c.do("DELETE", "/api/v1/tenants/"+id, nil)
		if err != nil {
			return err
		}
		if _, err := decode(resp, nil); err != nil {
			return err
		}

		color.Green("✓ Tenant %s deleted.", id)
		return nil
	},
}

// ---------------------------------------------------------------------------
// metrics commands
// ---------------------------------------------------------------------------

var (
	metricsRange string
	metricsWatch bool
)

var metricsCmd = &cobra.Command{
	Use:   "metrics <tenant-id>",
	Short: "View real-time or historical metrics for a tenant",
	Args:  cobra.ExactArgs(1),
	RunE: func(cmd *cobra.Command, args []string) error {
		tenantID := args[0]

		if metricsWatch {
			return watchMetrics(tenantID)
		}
		if metricsRange != "" {
			return showMetricsHistory(tenantID, metricsRange)
		}
		return showMetrics(tenantID)
	},
}

func showMetrics(tenantID string) error {
	c := newCLIClient()
	resp, err := c.do("GET", "/api/v1/tenants/"+tenantID+"/metrics", nil)
	if err != nil {
		return err
	}

	var out map[string]any
	raw, err := decode(resp, &out)
	if err != nil {
		return err
	}

	if jsonOutput {
		fmt.Println(string(raw))
		return nil
	}

	hitPct := fmt.Sprintf("%.1f%%", toFloat(out["hit_ratio"])*100)
	printTable([]string{"METRIC", "VALUE"}, [][]string{
		{"Total Ops", str(out["total_ops"])},
		{"GET Ops", str(out["get_ops"])},
		{"SET Ops", str(out["set_ops"])},
		{"DEL Ops", str(out["del_ops"])},
		{"Error Ops", str(out["error_ops"])},
		{"Hit Ratio", hitPct},
		{"P50 Latency (µs)", str(out["p50_latency_us"])},
		{"P95 Latency (µs)", str(out["p95_latency_us"])},
		{"P99 Latency (µs)", str(out["p99_latency_us"])},
		{"Current Memory", fmtBytes(toInt(out["current_memory"]))},
		{"Peak Memory", fmtBytes(toInt(out["peak_memory"]))},
		{"Current Keys", str(out["current_keys"])},
		{"Peak Keys", str(out["peak_keys"])},
		{"Bytes In", fmtBytes(toInt(out["bytes_in"]))},
		{"Bytes Out", fmtBytes(toInt(out["bytes_out"]))},
	})
	return nil
}

func showMetricsHistory(tenantID, rangeStr string) error {
	granularity := "hourly"
	switch {
	case strings.HasSuffix(rangeStr, "d") || strings.HasSuffix(rangeStr, "w"):
		granularity = "daily"
	}

	to := time.Now().UTC()
	from := to.Add(-24 * time.Hour)
	switch rangeStr {
	case "24h":
		from = to.Add(-24 * time.Hour)
		granularity = "hourly"
	case "7d":
		from = to.Add(-7 * 24 * time.Hour)
		granularity = "daily"
	case "30d":
		from = to.Add(-30 * 24 * time.Hour)
		granularity = "daily"
	case "90d":
		from = to.Add(-90 * 24 * time.Hour)
		granularity = "weekly"
	}

	path := fmt.Sprintf(
		"/api/v1/tenants/%s/metrics/history?granularity=%s&from=%s&to=%s",
		tenantID, granularity,
		from.Format(time.RFC3339),
		to.Format(time.RFC3339),
	)

	c := newCLIClient()
	resp, err := c.do("GET", path, nil)
	if err != nil {
		return err
	}

	var out struct {
		Granularity string           `json:"granularity"`
		Rows        []map[string]any `json:"rows"`
	}
	raw, err := decode(resp, &out)
	if err != nil {
		return err
	}

	if jsonOutput {
		fmt.Println(string(raw))
		return nil
	}

	if len(out.Rows) == 0 {
		fmt.Println("No historical data found for this range.")
		return nil
	}

	rows := make([][]string, 0, len(out.Rows))
	for _, r := range out.Rows {
		// The time field key varies by granularity.
		ts := str(firstOf(r, "hour", "day", "week"))
		rows = append(rows, []string{
			ts,
			str(r["ops_delta"]),
			str(r["avg_p95"]),
			fmtBytes(toInt(r["peak_memory"])),
			str(r["peak_keys"]),
		})
	}
	printTable([]string{"PERIOD", "OPS DELTA", "AVG P95 (µs)", "PEAK MEMORY", "PEAK KEYS"}, rows)
	return nil
}

func watchMetrics(tenantID string) error {
	color.Cyan("Watching metrics for %s (Ctrl+C to stop)\n", tenantID)
	for {
		// Move cursor to top (simple ANSI clear for terminal output).
		fmt.Print("\033[H\033[2J")
		fmt.Printf("=== ByteJar Metrics — %s — %s ===\n\n",
			tenantID, time.Now().Format("15:04:05"))
		if err := showMetrics(tenantID); err != nil {
			color.Red("Error: %v", err)
		}
		time.Sleep(5 * time.Second)
	}
}

// ---------------------------------------------------------------------------
// api-key commands
// ---------------------------------------------------------------------------

var apiKeyCmd = &cobra.Command{
	Use:   "api-key",
	Short: "Manage API keys for a tenant",
}

// api-key list
var apiKeyListCmd = &cobra.Command{
	Use:   "list <tenant-id>",
	Short: "List API keys for a tenant (masked)",
	Args:  cobra.ExactArgs(1),
	RunE: func(cmd *cobra.Command, args []string) error {
		c := newCLIClient()
		resp, err := c.do("GET", "/api/v1/tenants/"+args[0]+"/api-keys", nil)
		if err != nil {
			return err
		}

		var out struct {
			APIKeys []map[string]any `json:"api_keys"`
			Count   int              `json:"count"`
		}
		raw, err := decode(resp, &out)
		if err != nil {
			return err
		}

		if jsonOutput {
			fmt.Println(string(raw))
			return nil
		}

		if len(out.APIKeys) == 0 {
			fmt.Println("No API keys found.")
			return nil
		}

		rows := make([][]string, 0, len(out.APIKeys))
		for _, k := range out.APIKeys {
			prefix := str(k["prefix"])
			// Display masked key: prefix + ****
			maskedKey := prefix + "****"
			revokedAt := str(k["revoked_at"])
			status := "active"
			if revokedAt != "" && revokedAt != "<nil>" && revokedAt != "null" {
				status = "revoked"
			}
			rows = append(rows, []string{
				str(k["id"]),
				str(k["name"]),
				maskedKey,
				status,
				str(k["created_at"]),
			})
		}
		printTable([]string{"ID", "NAME", "KEY (MASKED)", "STATUS", "CREATED AT"}, rows)
		return nil
	},
}

// api-key create
var (
	apiKeyCreateName string
)

var apiKeyCreateCmd = &cobra.Command{
	Use:   "create <tenant-id>",
	Short: "Create a new API key for a tenant",
	Args:  cobra.ExactArgs(1),
	RunE: func(cmd *cobra.Command, args []string) error {
		if apiKeyCreateName == "" {
			return fmt.Errorf("--name is required")
		}

		c := newCLIClient()
		resp, err := c.do("POST", "/api/v1/tenants/"+args[0]+"/api-keys", map[string]string{
			"name": apiKeyCreateName,
		})
		if err != nil {
			return err
		}

		var out map[string]any
		raw, err := decode(resp, &out)
		if err != nil {
			return err
		}

		if jsonOutput {
			fmt.Println(string(raw))
			return nil
		}

		// Bold red warning — the key is shown exactly once.
		warn := color.New(color.Bold, color.FgRed)
		warn.Println("\n⚠️  IMPORTANT: Copy this key now. It will NOT be shown again.\n")

		boldGreen := color.New(color.Bold, color.FgGreen)
		boldGreen.Printf("API Key: %s\n\n", str(out["key"]))

		printTable([]string{"FIELD", "VALUE"}, [][]string{
			{"ID", str(out["id"])},
			{"Name", str(out["name"])},
			{"Prefix", str(out["prefix"])},
			{"Tenant", str(out["tenant_id"])},
		})
		return nil
	},
}

// api-key revoke
var apiKeyRevokeCmd = &cobra.Command{
	Use:   "revoke <tenant-id> <key-id>",
	Short: "Revoke an API key (soft-delete — irreversible)",
	Args:  cobra.ExactArgs(2),
	RunE: func(cmd *cobra.Command, args []string) error {
		tenantID, keyID := args[0], args[1]

		if !confirm(fmt.Sprintf("Revoke API key %q? This cannot be undone", keyID)) {
			fmt.Println("Aborted.")
			return nil
		}

		c := newCLIClient()
		resp, err := c.do("DELETE", fmt.Sprintf("/api/v1/tenants/%s/api-keys/%s", tenantID, keyID), nil)
		if err != nil {
			return err
		}
		if _, err := decode(resp, nil); err != nil {
			return err
		}

		color.Green("✓ API key %s revoked.", keyID)
		return nil
	},
}

// ---------------------------------------------------------------------------
// config commands
// ---------------------------------------------------------------------------

var configCmd = &cobra.Command{
	Use:   "config",
	Short: "Manage CLI configuration (token, API URL)",
}

var configSetTokenCmd = &cobra.Command{
	Use:   "set-token <token>",
	Short: "Set the access token used for API authentication",
	Args:  cobra.ExactArgs(1),
	RunE: func(cmd *cobra.Command, args []string) error {
		if err := loadConfig(); err != nil {
			return err
		}
		cfg.Token = args[0]
		if err := saveConfig(); err != nil {
			return fmt.Errorf("failed to save config: %w", err)
		}
		color.Green("✓ Token saved to %s", cfgPath)
		return nil
	},
}

var configSetURLCmd = &cobra.Command{
	Use:   "set-url <api-url>",
	Short: "Set the ByteJar API base URL",
	Args:  cobra.ExactArgs(1),
	RunE: func(cmd *cobra.Command, args []string) error {
		if err := loadConfig(); err != nil {
			return err
		}
		cfg.APIURL = args[0]
		if err := saveConfig(); err != nil {
			return fmt.Errorf("failed to save config: %w", err)
		}
		color.Green("✓ API URL set to %s", cfg.APIURL)
		return nil
	},
}

var configShowCmd = &cobra.Command{
	Use:   "show",
	Short: "Show current CLI configuration",
	RunE: func(cmd *cobra.Command, args []string) error {
		if err := loadConfig(); err != nil {
			return err
		}

		maskedToken := "(not set)"
		if len(cfg.Token) > 8 {
			maskedToken = cfg.Token[:4] + "****" + cfg.Token[len(cfg.Token)-4:]
		} else if cfg.Token != "" {
			maskedToken = "****"
		}

		printTable([]string{"SETTING", "VALUE"}, [][]string{
			{"API URL", cfg.APIURL},
			{"Token", maskedToken},
			{"Config file", cfgPath},
		})
		return nil
	},
}

// ---------------------------------------------------------------------------
// Utility helpers
// ---------------------------------------------------------------------------

func str(v any) string {
	if v == nil {
		return ""
	}
	return fmt.Sprintf("%v", v)
}

func toFloat(v any) float64 {
	if f, ok := v.(float64); ok {
		return f
	}
	return 0
}

func toInt(v any) int64 {
	if f, ok := v.(float64); ok {
		return int64(f)
	}
	return 0
}

func fmtBytes(b int64) string {
	const (
		kb = 1024
		mb = kb * 1024
		gb = mb * 1024
	)
	switch {
	case b >= gb:
		return fmt.Sprintf("%.2f GB", float64(b)/float64(gb))
	case b >= mb:
		return fmt.Sprintf("%.2f MB", float64(b)/float64(mb))
	case b >= kb:
		return fmt.Sprintf("%.2f KB", float64(b)/float64(kb))
	default:
		return fmt.Sprintf("%d B", b)
	}
}

// firstOf returns the value of the first key found in the map.
func firstOf(m map[string]any, keys ...string) any {
	for _, k := range keys {
		if v, ok := m[k]; ok {
			return v
		}
	}
	return nil
}

// ---------------------------------------------------------------------------
// init — assemble the command tree
// ---------------------------------------------------------------------------

func init() {
	// Global persistent flags on rootCmd.
	rootCmd.PersistentFlags().BoolVar(&jsonOutput, "json", false, "Output in JSON format (machine-readable)")
	rootCmd.PersistentFlags().BoolVar(&forcFlag, "force", false, "Skip confirmation prompts")

	// tenant sub-commands.
	tenantCreateCmd.Flags().StringVar(&tenantCreatePlan, "plan", "free", "Plan: free | pro | enterprise")
	tenantCmd.AddCommand(tenantListCmd, tenantCreateCmd, tenantInfoCmd, tenantDeleteCmd)

	// metrics sub-command flags.
	metricsCmd.Flags().StringVar(&metricsRange, "range", "", "Time range: 24h | 7d | 30d | 90d")
	metricsCmd.Flags().BoolVar(&metricsWatch, "watch", false, "Poll metrics every 5 s (like watch(1))")

	// api-key sub-commands.
	apiKeyCreateCmd.Flags().StringVar(&apiKeyCreateName, "name", "", "Display name for the API key (required)")
	apiKeyCmd.AddCommand(apiKeyListCmd, apiKeyCreateCmd, apiKeyRevokeCmd)

	// config sub-commands.
	configCmd.AddCommand(configSetTokenCmd, configSetURLCmd, configShowCmd)

	// Attach all groups to root.
	rootCmd.AddCommand(tenantCmd, metricsCmd, apiKeyCmd, configCmd)
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------

func main() {
	if err := rootCmd.Execute(); err != nil {
		color.Red("Error: %v", err)
		os.Exit(1)
	}
}
