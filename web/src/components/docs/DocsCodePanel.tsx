import { CODE_LANGUAGES, type CodeLanguage } from '../../constants/docs';
import React from 'react';
import { TabbedCodeBlock } from '../ui/TabbedCodeBlock';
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
    // Initialize Client
    rdb := redis.NewClient(&redis.Options{
        Addr:     "us-east.redis.cloud:6379",
        Password: "YOUR_PASSWORD",
        DB:       0,
    })

    // Ping Check
    pong, err := rdb.Ping(ctx).Result()
    fmt.Println(pong, err)

    // SET
    err = rdb.Set(ctx, "score", "100", 0).Err()
    if err != nil { panic(err) }

    // GET
    val, _ := rdb.Get(ctx, "score").Result()
    fmt.Println("score", val)
}`;

const respCodeString = `# Client sends:
*3
$3
SET
$5
score
$3
100

# Server replies:
+OK

# Client sends:
*2
$3
GET
$5
score

# Server replies:
$3
100`;

export function DocsCodePanel({ activeLang, setActiveLang }: DocsCodePanelProps) {
  const codeTabs = CODE_LANGUAGES.map((lang) => ({
    id: lang,
    label: lang,
    content: (
      <Highlight theme={themes.nightOwl} code={goCodeString} language="go">
        {({ style, tokens, getLineProps, getTokenProps }) => (
          <pre className="font-mono text-xs leading-5 bg-transparent" style={{ ...style, backgroundColor: 'transparent' }}>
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
    )
  }));

  return (
    <aside className="hidden h-full xl:flex flex-col gap-6 w-[450px] sticky top-[65px] h-[calc(100vh-65px)] border-l border-border-dark bg-[#050505] p-6 overflow-y-auto">
      {/* Language tabs using shared component */}
      <TabbedCodeBlock
        tabs={codeTabs}
        activeTab={activeLang}
        onTabChange={(id) => setActiveLang(id as CodeLanguage)}
      />

      {/* RESP protocol panel using shared component */}
      <CodeBlock filename="RESP Protocol" variant="terminal">
        <Highlight theme={themes.nightOwl} code={respCodeString} language="bash">
          {({ style, tokens, getLineProps, getTokenProps }) => (
            <pre className="font-mono text-xs leading-5 bg-transparent" style={{ ...style, backgroundColor: 'transparent' }}>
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
