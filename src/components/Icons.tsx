export function CheeseChaseLogo({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 440 164"
      className={className}
      role="img"
      aria-label="Tom and Jerry"
      fill="none"
    >
      {/* Shadow behind plaque */}
      <rect x="20" y="34" width="400" height="114" rx="30" fill="#2A211B" />
      {/* Main warm cream banner */}
      <rect
        x="16"
        y="26"
        width="400"
        height="114"
        rx="30"
        fill="#FAF3E0"
        stroke="#2A211B"
        strokeWidth="6"
      />
      {/* Inner subtle dashed stitching */}
      <rect
        x="26"
        y="36"
        width="380"
        height="94"
        rx="22"
        stroke="#D9A86C"
        strokeWidth="2.5"
        strokeDasharray="8 6"
      />
      {/* Tom's blue-grey cat ears peeking top-left */}
      <g transform="translate(56, 4)">
        <polygon points="0,28 8,0 26,22" fill="#4F7396" stroke="#2A211B" strokeWidth="5" strokeLinejoin="round" />
        <polygon points="7,23 10,8 20,21" fill="#F2AFA9" />
        <polygon points="24,22 40,0 48,28" fill="#4F7396" stroke="#2A211B" strokeWidth="5" strokeLinejoin="round" />
        <polygon points="28,21 38,8 42,23" fill="#F2AFA9" />
      </g>
      {/* Jerry's brown mouse ears peeking top-right */}
      <circle cx="342" cy="24" r="17" fill="#A86832" stroke="#2A211B" strokeWidth="5" />
      <circle cx="342" cy="25" r="9.5" fill="#F2AFA9" />
      <circle cx="378" cy="24" r="17" fill="#A86832" stroke="#2A211B" strokeWidth="5" />
      <circle cx="378" cy="25" r="9.5" fill="#F2AFA9" />

      {/* Title Lettering */}
      <text
        x="216"
        y="84"
        textAnchor="middle"
        fill="#E23E28"
        stroke="#2A211B"
        strokeWidth="10"
        paintOrder="stroke fill"
        style={{
          fontFamily: 'Fredoka, ui-rounded, sans-serif',
          fontWeight: 700,
          fontSize: '44px',
          letterSpacing: '0.01em',
        }}
      >
        TOM &amp; JERRY
      </text>
      <text
        x="216"
        y="119"
        textAnchor="middle"
        fill="#F5B727"
        stroke="#2A211B"
        strokeWidth="7"
        paintOrder="stroke fill"
        style={{
          fontFamily: 'Fredoka, ui-rounded, sans-serif',
          fontWeight: 700,
          fontSize: '26px',
          letterSpacing: '0.08em',
        }}
      >
        CHEESE CHASE
      </text>
    </svg>
  );
}

export function CheeseIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M3 12L15 5L21 12V18C21 18.8 20.3 19.5 19.5 19.5H4.5C3.7 19.5 3 18.8 3 18V12Z"
        fill="#E3971C"
        stroke="#2A211B"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M3 12L15 5L21 12H3Z"
        fill="#FFD24C"
        stroke="#2A211B"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <circle cx="8" cy="15.5" r="1.7" fill="#B56E0C" />
      <circle cx="15" cy="16" r="1.4" fill="#B56E0C" />
      <circle cx="13" cy="9.5" r="1.3" fill="#C97B0C" />
    </svg>
  );
}

export function HeartPip({ full }: { full: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-7 h-7" aria-hidden="true">
      <path
        d="M12 20.5S4 15.2 4 9.2C4 6.4 6.2 4.3 8.8 4.3C10.4 4.3 11.4 5.1 12 6.1C12.6 5.1 13.6 4.3 15.2 4.3C17.8 4.3 20 6.4 20 9.2C20 15.2 12 20.5 12 20.5Z"
        fill={full ? '#E23E28' : '#E5DAC2'}
        stroke="#2A211B"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {full && (
        <path
          d="M7.5 8.5C7.8 7.3 8.8 6.8 9.8 7"
          stroke="#FFB3A8"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export function BananaIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 6C8.5 7 4.2 11.2 3.2 16.5C5.2 18.2 8.8 17 11.2 12.2C10.8 15.8 12.2 18.5 14 18.5C15.8 18.5 15.4 15.4 13.8 11.8C16.2 16 19.2 17.5 21 15.8C19.8 10.6 15.8 7 12 6Z"
        fill="#F7CE36"
        stroke="#2A211B"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="5.5" r="2" fill="#6B4423" stroke="#2A211B" strokeWidth="1.7" />
    </svg>
  );
}

export function MouseMiniIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="7" cy="7.5" r="4" fill="#A86832" stroke="#2A211B" strokeWidth="2" />
      <circle cx="17" cy="7.5" r="4" fill="#A86832" stroke="#2A211B" strokeWidth="2" />
      <circle cx="12" cy="13.5" r="6.5" fill="#A86832" stroke="#2A211B" strokeWidth="2" />
      <circle cx="9.8" cy="12.5" r="1.2" fill="#2A211B" />
      <circle cx="14.2" cy="12.5" r="1.2" fill="#2A211B" />
      <circle cx="12" cy="15.5" r="1.7" fill="#E23E28" />
    </svg>
  );
}

export function CatMiniIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M5 11L6.5 4L11 8.5H13L17.5 4L19 11" fill="#4F7396" stroke="#2A211B" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="12" cy="14" r="6.8" fill="#4F7396" stroke="#2A211B" strokeWidth="2" />
      <ellipse cx="12" cy="16" rx="3.8" ry="2.6" fill="#FAF3E0" />
      <circle cx="9.4" cy="12.5" r="1.4" fill="#FFE875" stroke="#2A211B" strokeWidth="1" />
      <circle cx="14.6" cy="12.5" r="1.4" fill="#FFE875" stroke="#2A211B" strokeWidth="1" />
      <polygon points="10.7,15 13.3,15 12,16.8" fill="#E58086" />
    </svg>
  );
}
