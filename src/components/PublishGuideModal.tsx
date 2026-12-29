import { useState } from 'react';
import { Check, Copy, X } from 'lucide-react';

interface PublishGuideModalProps {
  open: boolean;
  onClose: () => void;
}

const APP_NAME = 'Tom & Jerry';
const APP_DESC =
  'A classic slapstick Tom & Jerry cat and mouse game built for Free4Talk voice rooms. Grab cheese, bonk Tom with a pan, or play with friends!';

const EMAIL_TEMPLATE = `App Name: ${APP_NAME}
App Description: ${APP_DESC}
GitHub Username: <your-github-username>
GitHub Repository: <your-repository-name>
App Path: tom-and-jerry
Contact Email: <your-email>`;

export function PublishGuideModal({ open, onClose }: PublishGuideModalProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL_TEMPLATE);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#2A211B]/55"
      role="dialog"
      aria-modal="true"
      aria-label="Free4Talk publishing checklist"
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-[#FAF3E0] p-5 sm:p-6 cartoon-outline flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#2A211B]">
              Free4Talk Publish Ready
            </h2>
            <p className="text-xs font-bold text-[#6B4423] mt-0.5">
              Built to follow the official Free4Talk App Store protocol
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close publish guide"
            className="w-9 h-9 rounded-xl bg-[#EEDFB9] text-[#2A211B] flex items-center justify-center cartoon-btn cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-3 rounded-2xl bg-[#EEDFB9] p-3 border-2 border-[#2A211B]">
          <img
            src="./icon.png"
            alt="Cheese Chase 48x48 Free4Talk icon"
            width={48}
            height={48}
            className="w-12 h-12 rounded-xl border-2 border-[#2A211B] shrink-0"
          />
          <div className="text-xs font-bold text-[#2A211B] leading-relaxed">
            <div className="font-display text-base">icon.png · 48 × 48 px</div>
            <div className="text-[#6B4423]">
              Already generated and bundled into <code className="font-mono">dist/icon.png</code> with relative paths (<code className="font-mono">base: &apos;./&apos;</code>) for GitHub Pages.
            </div>
          </div>
        </div>

        <ol className="text-xs sm:text-sm font-bold text-[#2A211B] space-y-2 list-decimal list-inside leading-relaxed">
          <li>
            Build the app (<code className="font-mono bg-[#EEDFB9] px-1 rounded">npm run build</code>) and push the <code className="font-mono bg-[#EEDFB9] px-1 rounded">dist/</code> contents to a public GitHub repo (e.g. inside <code className="font-mono bg-[#EEDFB9] px-1 rounded">cheese-chase/</code>).
          </li>
          <li>
            Enable <strong>GitHub Pages</strong> so <code className="font-mono bg-[#EEDFB9] px-1 rounded">index.html</code> and <code className="font-mono bg-[#EEDFB9] px-1 rounded">icon.png</code> are live publicly.
          </li>
          <li>
            Test inside any Free4Talk room by adding <code className="font-mono bg-[#EEDFB9] px-1 rounded">?app-store-dev=true</code> to the room URL.
          </li>
          <li>
            Email <strong>free4talk.help@gmail.com</strong> with subject <em>Request to Publish an External App on Free4Talk</em>:
          </li>
        </ol>

        <div className="relative rounded-2xl bg-[#2A211B] text-[#FAF3E0] p-3.5 text-xs font-mono leading-relaxed whitespace-pre-wrap">
          {EMAIL_TEMPLATE}
          <button
            type="button"
            onClick={handleCopy}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#F5B727] text-[#2A211B] font-sans font-extrabold text-xs px-3 py-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied!' : 'Copy Template'}</span>
          </button>
        </div>

        <p className="text-[11px] font-bold text-[#6B4423] leading-relaxed">
          Policy note: Free4Talk prohibits copyrighted names/logos (like trademarked Tom &amp; Jerry art) and ads/monetization. This game uses original cartoon art, zero ads, zero tracking, and auto-mutes audio when minimized.
        </p>
      </div>
    </div>
  );
}
