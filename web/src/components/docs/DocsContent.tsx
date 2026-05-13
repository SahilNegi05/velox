import { BREADCRUMB, CONFIG_TABLE_ROWS } from '../../constants/docs';
import { CodeBlock } from '../ui/CodeBlock';
import { DocPage } from './ui/DocPage';
import { DocSection } from './ui/DocSection';
import { DocText, DocInlineCode, DocLink } from './ui/DocText';
import { DocCallout } from './ui/DocCallout';
import { DocTable } from './ui/DocTable';

export function DocsContent() {
  return (
    <DocPage 
      title="Documentation" 
      breadcrumb={['Docs', 'Platform Overview']}
      intro={
        <>
          Welcome to the official RedisCloud documentation. Here you will find everything you need to build, scale, and secure high-performance caching infrastructure.
        </>
      }
    >
      
      {/* Introduction */}
      <DocSection id="intro" title="Introduction">
        <DocText>
          RedisCloud is a high-performance, fully managed, distributed caching platform built for Go applications. It uses isolated multi-tenant architecture and provides 100% RESP compatibility.
        </DocText>
      </DocSection>

      {/* Getting Started */}
      <DocSection id="getting-started" title="Getting Started">
        <DocText>
          To begin using the platform, you must first create an account and generate an API key. Once you have your credentials, you can spin up a cluster in any of our 140+ global edge locations.
        </DocText>
      </DocSection>

      {/* Authentication */}
      <DocSection id="auth" title="Authentication">
        <DocText>
          All API requests must be authenticated via a Bearer token.
        </DocText>
        <CodeBlock variant="terminal">
          <pre className="font-mono text-sm text-accent">curl -H "Authorization: Bearer YOUR_API_KEY" https://api.rediscloud.com/v1/clusters</pre>
        </CodeBlock>
        <DocCallout title="Keep your keys safe" type="warning">
          Never commit your API keys to version control. Always use environment variables or a secure secret manager.
        </DocCallout>
      </DocSection>

      {/* Separator to break up sections visually */}
      <hr className="border-surface-border my-6" />

      {/* Go Client */}
      <DocSection id="go-client" title="Go Client Implementation">
        <DocText>
          Learn how to integrate our service into your Go applications using the standard <DocInlineCode>go-redis/v9</DocInlineCode> library. 
        </DocText>
      </DocSection>

      {/* Installation */}
      <DocSection id="install" step={1} title="Installation">
        <DocText>
          First, install the client using <DocInlineCode>go get</DocInlineCode>.
        </DocText>
        <CodeBlock variant="terminal">
          <pre className="font-mono text-sm text-accent">go get github.com/redis/go-redis/v9</pre>
        </CodeBlock>
      </DocSection>

      {/* Connecting */}
      <DocSection id="connect" step={2} title="Connecting to the Cluster">
        <DocText>
          Initialize the client with your unique connection string. You can find your endpoint and credentials in the <DocLink href="/dashboard">Console Dashboard</DocLink>.
        </DocText>
        <DocCallout title="TLS Requirement" type="info">
          All production clusters enforce TLS connections. Ensure your protocol starts with <DocInlineCode>rediss://</DocInlineCode>.
        </DocCallout>
      </DocSection>

      {/* Configuration Table */}
      <DocSection id="config" title="Configuration Parameters">
        <DocTable 
          columns={[
            { key: 'param', label: 'Parameter' },
            { key: 'type', label: 'Type' },
            { key: 'desc', label: 'Description' }
          ]}
          data={CONFIG_TABLE_ROWS}
          renderRow={(row) => (
            <>
              <td className="px-4 py-3 font-mono text-primary font-medium">{row.param}</td>
              <td className="px-4 py-3 text-text-dim font-mono text-xs">{row.type}</td>
              <td className="px-4 py-3 text-text-dim text-sm">{row.description}</td>
            </>
          )}
        />
      </DocSection>
      
      {/* Separator */}
      <hr className="border-surface-border my-6" />

      {/* CLI Reference */}
      <DocSection id="cli-reference" title="CLI Reference">
        <DocText>
          You can interact with your clusters via our custom command-line interface. Use <DocInlineCode>rediscloud login</DocInlineCode> to authenticate your terminal session.
        </DocText>
      </DocSection>

      {/* Error Handling */}
      <DocSection id="error-handling" title="Error Handling">
        <DocText>
          Our platform uses standard HTTP status codes and RESP error prefixes (like <DocInlineCode>-ERR</DocInlineCode> and <DocInlineCode>-WRONGTYPE</DocInlineCode>) to indicate the success or failure of operations.
        </DocText>
      </DocSection>

    </DocPage>
  );
}
