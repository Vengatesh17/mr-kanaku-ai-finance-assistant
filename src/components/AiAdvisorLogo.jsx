import React from 'react';
import { Sparkles } from 'lucide-react';

export default function AiAdvisorLogo({
  size = 'md',
  state = 'idle',
  glow = true,
  interactive = false,
  className = '',
  style = {}
}) {
  const sizeMap = {
    xs: { dim: 20, iconSize: 12, strokeWidth: 2 },
    sm: { dim: 28, iconSize: 16, strokeWidth: 2.2 },
    md: { dim: 38, iconSize: 20, strokeWidth: 2.2 },
    lg: { dim: 52, iconSize: 28, strokeWidth: 2.4 }
  };

  const currentSize = typeof size === 'number'
    ? { dim: size, iconSize: Math.round(size * 0.55), strokeWidth: 2 }
    : sizeMap[size] || sizeMap.md;

  const isActive = state === 'active' || state === 'thinking';
  const isThinking = state === 'thinking';

  return (
    <div
      className={`ai-advisor-logo-root ${interactive ? 'interactive' : ''} ${className}`}
      style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: `${currentSize.dim}px`,
        height: `${currentSize.dim}px`,
        borderRadius: '35%',
        background: isActive
          ? 'linear-gradient(135deg, rgba(223, 167, 82, 0.28) 0%, rgba(212, 157, 79, 0.12) 100%)'
          : 'rgba(223, 167, 82, 0.08)',
        border: `1px solid ${isActive ? 'rgba(223, 167, 82, 0.55)' : 'rgba(223, 167, 82, 0.22)'}`,
        boxShadow: glow
          ? (isActive
              ? '0 0 16px rgba(223, 167, 82, 0.4), inset 0 0 10px rgba(223, 167, 82, 0.2)'
              : '0 0 8px rgba(223, 167, 82, 0.18)')
          : 'none',
        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        flexShrink: 0,
        userSelect: 'none',
        ...style
      }}
    >
      {/* Ambient Rotating Orbital Ring */}
      {isActive && (
        <div
          style={{
            position: 'absolute',
            inset: '-2px',
            borderRadius: '38%',
            border: '1.5px dashed rgba(223, 167, 82, 0.45)',
            animation: isThinking ? 'spin 3s linear infinite' : 'spin 12s linear infinite',
            pointerEvents: 'none'
          }}
        />
      )}

      {/* Futuristic SVG Gem / Neural Core */}
      <svg
        width={currentSize.iconSize}
        height={currentSize.iconSize}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{
          filter: isActive ? 'drop-shadow(0 0 4px rgba(223, 167, 82, 0.6))' : 'none',
          transition: 'transform 0.3s ease'
        }}
      >
        <defs>
          <linearGradient id="aiGoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFE29F" />
            <stop offset="50%" stopColor="#DFA752" />
            <stop offset="100%" stopColor="#B8853F" />
          </linearGradient>
          <linearGradient id="aiCoreGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#DFA752" />
          </linearGradient>
        </defs>

        {/* Diamond Outer Shape */}
        <polygon
          points="12,2 22,12 12,22 2,12"
          stroke="url(#aiGoldGrad)"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill={isActive ? 'rgba(223, 167, 82, 0.15)' : 'none'}
        />

        {/* Inner Tech Cross / Core */}
        <path
          d="M12 6L12 18M6 12L18 12"
          stroke="url(#aiGoldGrad)"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeDasharray={isActive ? 'none' : '2 2'}
        />

        {/* Center Sparkle Node */}
        <circle
          cx="12"
          cy="12"
          r={isActive ? 3.2 : 2.2}
          fill="url(#aiCoreGrad)"
        />

        {/* Corner Micro-dots */}
        <circle cx="12" cy="4" r="1" fill="#FFE29F" opacity={isActive ? 1 : 0.6} />
        <circle cx="20" cy="12" r="1" fill="#FFE29F" opacity={isActive ? 1 : 0.6} />
        <circle cx="12" cy="20" r="1" fill="#FFE29F" opacity={isActive ? 1 : 0.6} />
        <circle cx="4" cy="12" r="1" fill="#FFE29F" opacity={isActive ? 1 : 0.6} />
      </svg>

      {/* Floating Sparkle for Active State */}
      {isActive && (
        <Sparkles
          size={Math.max(8, Math.round(currentSize.iconSize * 0.45))}
          color="#FFE29F"
          style={{
            position: 'absolute',
            top: '-2px',
            right: '-2px',
            filter: 'drop-shadow(0 0 3px rgba(223, 167, 82, 0.8))',
            animation: 'pulse 2s ease-in-out infinite'
          }}
        />
      )}
    </div>
  );
}
