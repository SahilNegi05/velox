import { Terminal, FolderOpen, Folder, FileText, CheckCircle } from 'lucide-react';

export function TerminalSection() {
  return (
    <section className="z-20 my-20 w-full max-w-6xl px-4">
      <div className="relative flex h-auto flex-col overflow-hidden rounded-3xl bg-dark shadow-2xl md:h-[500px] md:flex-row">
        {/* Explorer sidebar */}
        <div className="bg-dark/90 hidden w-64 flex-col border-r border-white/10 p-4 font-mono text-sm md:flex">
          <div className="mb-4 text-xs font-bold uppercase tracking-wider text-white/50">
            Explorer
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-white">
              <FolderOpen className="h-5 w-5 text-primary" />
              <span>redis-cloud</span>
            </div>
            <div className="ml-2 mt-2 flex flex-col gap-2 border-l border-white/10 pl-4">
              <div className="flex cursor-pointer items-center gap-2 text-white/70 hover:text-white">
                <Folder className="h-4 w-4" />
                <span>cmd</span>
              </div>
              <div className="flex cursor-pointer items-center gap-2 text-white/70 hover:text-white">
                <Folder className="h-4 w-4" />
                <span>internal</span>
              </div>
              <div className="ml-2 mt-2 flex flex-col gap-2 border-l border-white/10 pl-4">
                <div className="group flex cursor-pointer items-center gap-2 text-white/70 hover:text-white">
                  <FileText className="h-4 w-4 group-hover:text-secondary" />
                  <span>store.go</span>
                </div>
                <div className="group flex cursor-pointer items-center gap-2 text-white/70 hover:text-white">
                  <FileText className="h-4 w-4 group-hover:text-secondary" />
                  <span>protocol.go</span>
                </div>
              </div>
              <div className="mt-2 flex cursor-pointer items-center gap-2 text-white/70 hover:text-white">
                <Folder className="h-4 w-4" />
                <span>api</span>
              </div>
            </div>
            <div className="mt-6 flex items-center gap-2 text-white/70">
              <CheckCircle className="h-5 w-5 text-accent" />
              <span className="text-xs">Build Passing</span>
            </div>
          </div>
        </div>

        {/* Terminal pane */}
        <div className="bg-dark/95 relative flex flex-1 flex-col p-6 font-mono">
          {/* Window dots */}
          <div className="absolute right-4 top-4 flex gap-2">
            <div className="size-3 rounded-full border border-red-500 bg-red-500/20" />
            <div className="size-3 rounded-full border border-yellow-500 bg-yellow-500/20" />
            <div className="size-3 rounded-full border border-green-500 bg-green-500/20" />
          </div>

          <div className="mb-6 flex items-center gap-2 text-sm text-white/50">
            <Terminal className="h-5 w-5" />
            <span>bash — 80x24</span>
          </div>

          <div className="space-y-3 text-sm md:text-base">
            <div className="flex items-start gap-2">
              <span className="font-bold text-secondary">➜</span>
              <span className="font-bold text-primary">~</span>
              <span className="text-white/90">redis-cli -h us-east-1.rediscloud.com -p 6379</span>
            </div>
            <div className="italic text-white/50">Connecting to us-east-1.rediscloud.com...</div>
            <div className="font-bold text-accent">Connected!</div>
            <div className="flex items-center gap-2 pt-2">
              <span className="text-white/50">us-east-1:6379&gt;</span>
              <span className="text-white">SET user:1001 &quot;Alice&quot;</span>
            </div>
            <div className="font-bold text-primary">OK</div>
            <div className="flex items-center gap-2 pt-2">
              <span className="text-white/50">us-east-1:6379&gt;</span>
              <span className="text-white">INCR page_views</span>
            </div>
            <div className="font-bold text-secondary">(integer) 1</div>
            <div className="flex items-center gap-2 pt-2">
              <span className="text-white/50">us-east-1:6379&gt;</span>
              <span className="text-white">HGETALL session:active</span>
            </div>
            <div className="mt-1 border-l border-white/20 pl-4 font-mono text-white/70">
              1) &quot;id&quot;
              <br />
              2) &quot;xy9-22a&quot;
              <br />
              3) &quot;last_seen&quot;
              <br />
              4) &quot;1678293044&quot;
            </div>
            <div className="flex items-center gap-2 pt-2">
              <span className="text-white/50">us-east-1:6379&gt;</span>
              <span className="relative text-white">
                PING
                <span className="bg-surface/50 absolute -right-3 top-0 block h-5 w-2 animate-pulse" />
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
