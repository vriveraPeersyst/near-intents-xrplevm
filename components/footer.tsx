export function Footer() {
  return (
    <footer className="w-full py-6 px-4 bg-black/20 backdrop-blur-sm border-t border-white/10">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="text-sm text-slate-400">
            © 2025 NEAR to XRPL EVM Bridge. Powered by{' '}
            <a
              href="https://axelar.network"
              target="_blank"
              rel="noopener noreferrer"
              className="text-purple-400 hover:text-purple-300 underline"
            >
              Axelar
            </a>
          </div>
          
          <div className="flex items-center gap-6 text-sm">
            <a
              href="https://github.com/defuse-protocol"
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-400 hover:text-white transition-colors"
            >
              GitHub
            </a>
            <a
              href="https://docs.defuse.org"
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-400 hover:text-white transition-colors"
            >
              Docs
            </a>
            <a
              href="https://discord.gg/defuse"
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-400 hover:text-white transition-colors"
            >
              Discord
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
