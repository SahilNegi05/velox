import {
  DOCS_BREADCRUMB,
  CONFIG_TABLE_ROWS,
  DOCS_EXAMPLE_PUBLIC_API,
  DOCS_EXAMPLE_CACHE_ADDR,
} from '../../constants/docs';
import { CodeBlock } from '../ui/CodeBlock';
import { DocPage } from './ui/DocPage';
import { DocSection } from './ui/DocSection';
import { DocText, DocInlineCode, DocLink } from './ui/DocText';
import { DocCallout } from './ui/DocCallout';
import { DocTable } from './ui/DocTable';

const orderedListClass = 'text-text-dim text-base leading-relaxed list-decimal pl-5 space-y-2 my-3';

export function DocsContent() {
  return (
    <DocPage
      title="Documentation"
      breadcrumb={DOCS_BREADCRUMB}
      intro={
        <>
          Velox is a <strong className="text-text-main">managed cache service</strong>: we run the
          infrastructure, scaling, and control plane. You use the web console and a Redis-compatible
          endpoint from your app—no Docker, databases, or servers to operate on your side.
        </>
      }
    >
      {/* Introduction */}
      <DocSection id="intro" title="Introduction">
        <DocText>
          <strong className="text-text-main">What you receive as a customer:</strong> a web console
          to manage your organization, isolated{' '}
          <strong className="text-text-main">cache deployments</strong> (tenants),{' '}
          <strong className="text-text-main">API keys</strong> for each deployment, usage and
          metrics views, and optional billing through your plan. Under the hood we operate the RESP
          cache fleet, REST API, and durable metadata—we do not expect you to install Postgres, run
          migrations, or pull our Git repository.
        </DocText>
        <DocText>
          Your applications connect with standard Redis clients (
          <DocInlineCode>redis-cli</DocInlineCode>, go-redis, ioredis, etc.). Each connection is
          scoped to <strong className="text-text-main">one deployment</strong> after a successful{' '}
          <DocInlineCode>AUTH</DocInlineCode> using that deployment&apos;s API key—not your console
          login password.
        </DocText>
      </DocSection>

      {/* Getting Started */}
      <DocSection id="getting-started" title="Getting Started">
        <DocText>
          These steps assume you already have a Velox account (your team&apos;s administrator may
          invite you). You only need a browser and, when you connect from your laptop or app,{' '}
          <DocInlineCode>redis-cli</DocInlineCode> or a Redis client library.
        </DocText>
        <ol className={orderedListClass}>
          <li>
            <strong className="text-text-main">Sign up or sign in</strong> —{' '}
            <DocLink href="/signup">Create an account</DocLink> or{' '}
            <DocLink href="/login">log in</DocLink>.
          </li>
          <li>
            <strong className="text-text-main">Create a cache deployment</strong> — In the console,
            open <DocLink href="/dashboard/instances">Cache deployments</DocLink> and create an
            instance (name + plan). This is your isolated environment.
          </li>
          <li>
            <strong className="text-text-main">Note your connection details</strong> — Use the{' '}
            <strong className="text-text-main">cache hostname and port</strong> shown in the console
            or provided in your onboarding email (your organization may use a custom domain). You do
            not receive raw infrastructure like Docker Compose files.
          </li>
          <li>
            <strong className="text-text-main">Create an API key</strong> — Under{' '}
            <DocLink href="/dashboard/apikeys">API Keys</DocLink>, create a key for the deployment
            you want to use. Copy it immediately; it is shown in full only once.
          </li>
          <li>
            <strong className="text-text-main">Connect from your app</strong> — Point your Redis
            client at the hostname and port, then <DocInlineCode>AUTH</DocInlineCode> with the API
            key (many clients use a &quot;password&quot; field for this).
          </li>
        </ol>
        <DocCallout title="Self-hosting &amp; contributors" type="info">
          If you run the open-source Velox stack yourself (operators or contributors), local Docker
          and Go workflows are documented in the repository file{' '}
          <DocInlineCode>docs/DEVELOPMENT.md</DocInlineCode>. That is separate from the hosted
          product customers receive—you are not expected to run those steps for normal Velox usage.
        </DocCallout>
      </DocSection>

      {/* Authentication */}
      <DocSection id="auth" title="Authentication">
        <DocText>
          Velox uses <strong className="text-text-main">two credential types</strong>: one for
          humans and automation against the <strong className="text-text-main">REST API</strong>,
          and one for your <strong className="text-text-main">cache connections</strong>.
        </DocText>

        <h4 className="mb-2 mt-6 text-sm font-bold uppercase tracking-wide text-text-main">
          Console &amp; REST API (JWT)
        </h4>
        <DocText>
          When you sign in through the web console, the app stores short-lived{' '}
          <DocInlineCode>access_token</DocInlineCode> and longer-lived{' '}
          <DocInlineCode>refresh_token</DocInlineCode> values (the same token model backs our REST
          API). For server-to-server calls, authenticate with{' '}
          <DocInlineCode>POST /api/v1/auth/login</DocInlineCode> or signup, then send:
        </DocText>
        <CodeBlock variant="terminal">
          <pre className="whitespace-pre-wrap break-all font-mono text-sm text-accent">
            Authorization: Bearer &lt;access_token&gt;
          </pre>
        </CodeBlock>
        <DocText>
          Refresh with <DocInlineCode>POST /api/v1/auth/refresh</DocInlineCode> and{' '}
          <DocInlineCode>{`{ "refresh_token": "..." }`}</DocInlineCode>. Invalid or expired tokens
          return <DocInlineCode>401</DocInlineCode> with{' '}
          <DocInlineCode>{`{"error":"invalid or expired token"}`}</DocInlineCode>.
        </DocText>

        <h4 className="mb-2 mt-6 text-sm font-bold uppercase tracking-wide text-text-main">
          Cache (deployment API key)
        </h4>
        <DocText>
          The cache endpoint does <strong className="text-text-main">not</strong> accept your user
          JWT. Use a deployment API key (prefix <DocInlineCode>bjar_</DocInlineCode>) from the
          console. After <DocInlineCode>AUTH</DocInlineCode>, the connection is bound to that
          deployment&apos;s data only. Wrong or revoked keys return a Redis-style{' '}
          <DocInlineCode>WRONGPASS</DocInlineCode> error.
        </DocText>
        <DocCallout title="Keep your keys safe" type="warning">
          Treat API keys like passwords: environment variables or a secret manager in
          production—never commit them to git.
        </DocCallout>
      </DocSection>

      {/* End-to-end */}
      <DocSection id="e2e" title="End-to-end">
        <DocText>
          <strong className="text-text-main">Recommended path (console):</strong> sign in → create a
          deployment → create an API key → from your machine run{' '}
          <DocInlineCode>redis-cli -h &lt;your-cache-host&gt; -p &lt;port&gt;</DocInlineCode> →{' '}
          <DocInlineCode>AUTH &lt;your bjar_… key&gt;</DocInlineCode> →{' '}
          <DocInlineCode>SET</DocInlineCode> / <DocInlineCode>GET</DocInlineCode>. You do not run
          our database or containers.
        </DocText>
        <DocText>
          <strong className="text-text-main">Optional — REST automation:</strong> if you script
          against the public API, set <DocInlineCode>BYTEJAR_API</DocInlineCode> to the base URL
          your organization uses (example below). The in-app dev server proxies{' '}
          <DocInlineCode>/api/v1</DocInlineCode> to your local API when you are developing the
          product itself—that is not the same as production.
        </DocText>
        <CodeBlock variant="terminal">
          <pre className="whitespace-pre-wrap break-all font-mono text-sm text-accent">
            {`export BYTEJAR_API="${DOCS_EXAMPLE_PUBLIC_API}"
export BYTEJAR_CACHE_HOST="cache.example.com"
export BYTEJAR_CACHE_PORT="6380"

curl -sS -X POST "$BYTEJAR_API/api/v1/auth/signup" \\
  -H "Content-Type: application/json" \\
  -d '{"name":"Dev User","email":"dev@example.com","password":"hunter2hunter2"}' | tee /tmp/bj-signup.json

export ACCESS_TOKEN="$(jq -r .access_token /tmp/bj-signup.json)"

curl -sS -X POST "$BYTEJAR_API/api/v1/tenants" \\
  -H "Authorization: Bearer $ACCESS_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{"name":"My App","plan":"free"}' | tee /tmp/bj-tenant.json

export TENANT_ID="$(jq -r .id /tmp/bj-tenant.json)"

curl -sS -X POST "$BYTEJAR_API/api/v1/tenants/$TENANT_ID/api-keys" \\
  -H "Authorization: Bearer $ACCESS_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{"name":"automation"}' | tee /tmp/bj-apikey.json

export CACHE_API_KEY="$(jq -r .key /tmp/bj-apikey.json)"

redis-cli -h "$BYTEJAR_CACHE_HOST" -p "$BYTEJAR_CACHE_PORT" <<EOF
AUTH $CACHE_API_KEY
SET demo:hello "world"
GET demo:hello
EOF`}
          </pre>
        </CodeBlock>
        <DocText>
          Most teams skip raw <DocInlineCode>curl</DocInlineCode> and manage keys entirely from{' '}
          <DocLink href="/dashboard/apikeys">API Keys</DocLink> in the console.
        </DocText>
      </DocSection>

      <hr className="my-6 border-surface-border" />

      {/* Go Client */}
      <DocSection id="go-client" title="Go client (go-redis)">
        <DocText>
          Point <DocInlineCode>Addr</DocInlineCode> at the <DocInlineCode>host:port</DocInlineCode>{' '}
          we provision for you, and <DocInlineCode>Password</DocInlineCode> at your deployment API
          key. Example placeholder address: <DocInlineCode>{DOCS_EXAMPLE_CACHE_ADDR}</DocInlineCode>{' '}
          — swap for your real endpoint.
        </DocText>
      </DocSection>

      <DocSection id="install" step={1} title="Installation">
        <DocText>Add the client module to your Go service:</DocText>
        <CodeBlock variant="terminal">
          <pre className="font-mono text-sm text-accent">go get github.com/redis/go-redis/v9</pre>
        </CodeBlock>
      </DocSection>

      <DocSection id="connect" step={2} title="Connecting">
        <DocText>
          Use the hostname and port from your Velox console. Your organization may front the cache
          with TLS at a load balancer; follow the connection string your admin documents (plain TCP
          or TLS-terminated URL, depending on deployment).
        </DocText>
      </DocSection>

      <DocSection id="config" title="Client configuration">
        <DocTable
          columns={[
            { key: 'param', label: 'Parameter' },
            { key: 'type', label: 'Type' },
            { key: 'desc', label: 'Description' },
          ]}
          data={CONFIG_TABLE_ROWS}
          renderRow={(row) => (
            <>
              <td className="px-4 py-3 font-mono font-medium text-primary">{row.param}</td>
              <td className="px-4 py-3 font-mono text-xs text-text-dim">{row.type}</td>
              <td className="px-4 py-3 text-sm text-text-dim">{row.description}</td>
            </>
          )}
        />
      </DocSection>

      <hr className="my-6 border-surface-border" />

      <DocSection id="cli-reference" title="redis-cli">
        <DocText>
          Use the official CLI against <strong className="text-text-main">your</strong> cache host
          and port (from the console), not a generic localhost unless you are developing the product
          locally.
        </DocText>
        <CodeBlock variant="terminal">
          <pre className="whitespace-pre-wrap font-mono text-sm text-accent">
            {`redis-cli -h <your-cache-host> -p <port>
AUTH <your bjar_… API key>
SET demo:hello "world"
GET demo:hello`}
          </pre>
        </CodeBlock>
        <DocText>
          Without <DocInlineCode>AUTH</DocInlineCode>, data commands respond with{' '}
          <DocInlineCode>NOAUTH</DocInlineCode>.
        </DocText>
      </DocSection>

      <DocSection id="error-handling" title="Error handling">
        <DocText>
          The REST API uses standard HTTP status codes and JSON <DocInlineCode>error</DocInlineCode>{' '}
          fields. The cache speaks RESP errors such as <DocInlineCode>-ERR</DocInlineCode>,{' '}
          <DocInlineCode>-WRONGTYPE</DocInlineCode>, and <DocInlineCode>-WRONGPASS</DocInlineCode>{' '}
          when authentication fails.
        </DocText>
      </DocSection>
    </DocPage>
  );
}
