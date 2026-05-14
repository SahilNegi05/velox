import {
  CODE_LANGUAGES,
  type CodeLanguage,
  DOCS_EXAMPLE_CACHE_ADDR,
  DOCS_EXAMPLE_CACHE_HOST,
  DOCS_EXAMPLE_CACHE_PORT,
} from '../../constants/docs';
import React from 'react';
import { TabbedCodeBlock, type CodeTabItem } from '../ui/TabbedCodeBlock';
import { CodeBlock } from '../ui/CodeBlock';
import { Highlight, themes } from 'prism-react-renderer';

interface DocsCodePanelProps {
  activeLang: CodeLanguage;
  setActiveLang: React.Dispatch<React.SetStateAction<CodeLanguage>>;
}

const goCodeString = `package main

import (
    "context"
    "fmt"

    "github.com/redis/go-redis/v9"
)

var ctx = context.Background()

func main() {
    rdb := redis.NewClient(&redis.Options{
        Addr:     "${DOCS_EXAMPLE_CACHE_ADDR}",
        Password: "bjar_REPLACE_WITH_YOUR_TENANT_API_KEY",
        DB:       0,
    })

    pong, err := rdb.Ping(ctx).Result()
    fmt.Println(pong, err)

    err = rdb.Set(ctx, "demo:hello", "world", 0).Err()
    if err != nil {
        panic(err)
    }

    val, _ := rdb.Get(ctx, "demo:hello").Result()
    fmt.Println("demo:hello", val)
}`;

const pythonCodeString = `import redis

r = redis.Redis(
    host="${DOCS_EXAMPLE_CACHE_HOST}",
    port=${DOCS_EXAMPLE_CACHE_PORT},
    password="bjar_REPLACE_WITH_YOUR_TENANT_API_KEY",
    decode_responses=True,
)

print(r.ping())
r.set("demo:hello", "world")
print(r.get("demo:hello"))`;

const nodeCodeString = `import { createClient } from "redis";

const client = createClient({
  url: "redis://:bjar_REPLACE_WITH_YOUR_TENANT_API_KEY@${DOCS_EXAMPLE_CACHE_HOST}:${DOCS_EXAMPLE_CACHE_PORT}",
});

await client.connect();
await client.set("demo:hello", "world");
console.log(await client.get("demo:hello"));
await client.close();`;

const CODE_BY_LANG: Record<CodeLanguage, string> = {
  Go: goCodeString,
  Python: pythonCodeString,
  'Node.js': nodeCodeString,
};

const respCodeString = `# Velox speaks RESP like Redis. Typical sequence:

# PING
# → PONG

# AUTH bjar_<your tenant API key>
# → OK

# SET demo:hello "world"
# → OK

# GET demo:hello
# → "world" (bulk string reply)

# Wrong API key after AUTH:
# → -WRONGPASS invalid username-password pair or user is disabled.`;

export function DocsCodePanel({ activeLang, setActiveLang }: DocsCodePanelProps) {
  const prismLang: Record<CodeLanguage, string> = {
    Go: 'go',
    Python: 'python',
    'Node.js': 'javascript',
  };

  const codeTabs: CodeTabItem[] = CODE_LANGUAGES.map((lang) => ({
    id: lang,
    label: lang,
    copyText: CODE_BY_LANG[lang],
    content: (
      <Highlight theme={themes.nightOwl} code={CODE_BY_LANG[lang]} language={prismLang[lang]}>
        {({ style, tokens, getLineProps, getTokenProps }) => (
          <pre
            className="bg-transparent font-mono text-sm leading-6"
            style={{ ...style, backgroundColor: 'transparent' }}
          >
            {tokens.map((line, i) => (
              <div key={i} {...getLineProps({ line })}>
                {line.map((token, key) => (
                  <span key={key} {...getTokenProps({ token })} />
                ))}
              </div>
            ))}
          </pre>
        )}
      </Highlight>
    ),
  }));

  return (
    <aside className="sticky top-[65px] hidden h-[calc(100vh-65px)] h-full w-[420px] flex-col gap-8 overflow-y-auto bg-transparent pb-8 pl-4 pr-8 pt-8 xl:flex">
      <TabbedCodeBlock
        tabs={codeTabs}
        activeTab={activeLang}
        onTabChange={(id) => setActiveLang(id as CodeLanguage)}
      />

      <CodeBlock filename="RESP (excerpt)" variant="terminal" copyText={respCodeString}>
        <Highlight theme={themes.nightOwl} code={respCodeString} language="bash">
          {({ style, tokens, getLineProps, getTokenProps }) => (
            <pre
              className="bg-transparent font-mono text-sm leading-6"
              style={{ ...style, backgroundColor: 'transparent' }}
            >
              {tokens.map((line, i) => (
                <div key={i} {...getLineProps({ line })}>
                  {line.map((token, key) => (
                    <span key={key} {...getTokenProps({ token })} />
                  ))}
                </div>
              ))}
            </pre>
          )}
        </Highlight>
      </CodeBlock>
    </aside>
  );
}
