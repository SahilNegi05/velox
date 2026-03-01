import { Terminal, FolderOpen, Folder, FileText, CheckCircle } from 'lucide-react';

export function TerminalSection() {
  return (
    <section className="w-full max-w-6xl px-4 -mt-10 z-20 mb-20">
      <div className="relative rounded-xl border border-border-dark bg-[#08080a]/90 backdrop-blur-xl shadow-2xl overflow-hidden flex flex-col md:flex-row h-auto md:h-[500px]">

        {/* Explorer sidebar */}
        <div className="hidden md:flex w-64 bg-[#0a0a0e]/80 border-r border-border-dark flex-col p-4 font-mono text-sm">
          <div className="text-slate-500 mb-4 text-xs font-bold uppercase tracking-wider">Explorer</div>
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-slate-300">
              <FolderOpen className="text-primary w-5 h-5" />
              <span>redis-cloud</span>
            </div>
            <div className="pl-4 flex flex-col gap-2 border-l border-white/10 ml-2">
              <div className="flex items-center gap-2 text-slate-400 hover:text-white cursor-pointer">
                <Folder className="w-4 h-4" /><span>cmd</span>
              </div>
              <div className="flex items-center gap-2 text-slate-400 hover:text-white cursor-pointer">
                <Folder className="w-4 h-4" /><span>internal</span>
              </div>
              <div className="pl-4 flex flex-col gap-2 border-l border-white/10 ml-2">
                <div className="flex items-center gap-2 text-slate-400 hover:text-white cursor-pointer group">
                  <FileText className="w-4 h-4 group-hover:text-secondary" /><span>store.go</span>
                </div>
                <div className="flex items-center gap-2 text-slate-400 hover:text-white cursor-pointer group">
                  <FileText className="w-4 h-4 group-hover:text-secondary" /><span>protocol.go</span>
                </div>
              </div>
              <div className="flex items-center gap-2 text-slate-400 hover:text-white cursor-pointer">
                <Folder className="w-4 h-4" /><span>api</span>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2 text-slate-400">
              <CheckCircle className="text-green-500 w-5 h-5" />
              <span className="text-xs">Build Passing</span>
            </div>
          </div>
        </div>

        {/* Terminal pane */}
        <div className="flex-1 flex flex-col bg-[#050507]/95 font-mono p-6 relative">
          {/* Window dots */}
          <div className="absolute top-4 right-4 flex gap-2">
            <div className="size-3 rounded-full bg-red-500/20 border border-red-500" />
            <div className="size-3 rounded-full bg-yellow-500/20 border border-yellow-500" />
            <div className="size-3 rounded-full bg-green-500/20 border border-green-500" />
          </div>

          <div className="text-sm text-slate-500 mb-6 flex items-center gap-2">
            <Terminal className="w-5 h-5" /><span>bash — 80x24</span>
          </div>

          <div className="space-y-2 text-sm md:text-base">
            <div className="flex items-start gap-2">
              <span className="text-secondary font-bold">➜</span>
              <span className="text-primary font-bold">~</span>
              <span className="text-slate-300">redis-cli -h us-east-1.rediscloud.com -p 6379</span>
            </div>
            <div className="text-slate-400 italic">Connecting to us-east-1.rediscloud.com...</div>
            <div className="text-green-500 font-bold">Connected!</div>
            <div className="flex items-center gap-2 pt-2">
              <span className="text-slate-500">us-east-1:6379&gt;</span>
              <span className="text-slate-200">SET user:1001 &quot;Alice&quot;</span>
            </div>
            <div className="text-primary font-bold">OK</div>
            <div className="flex items-center gap-2 pt-2">
              <span className="text-slate-500">us-east-1:6379&gt;</span>
              <span className="text-slate-200">INCR page_views</span>
            </div>
            <div className="text-secondary font-bold">(integer) 1</div>
            <div className="flex items-center gap-2 pt-2">
              <span className="text-slate-500">us-east-1:6379&gt;</span>
              <span className="text-slate-200">HGETALL session:active</span>
            </div>
            <div className="text-slate-400 font-mono">
              1) &quot;id&quot;<br/>
              2) &quot;xy9-22a&quot;<br/>
              3) &quot;last_seen&quot;<br/>
              4) &quot;1678293044&quot;
            </div>
            <div className="flex items-center gap-2 pt-2">
              <span className="text-slate-500">us-east-1:6379&gt;</span>
              <span className="text-slate-200 relative">
                PING<span className="animate-pulse absolute -right-3 top-0 h-5 w-2 bg-slate-500 block" />
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
