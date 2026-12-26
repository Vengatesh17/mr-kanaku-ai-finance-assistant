import React from 'react';

/**
 * Custom MR Kanaku AI Advisor Intelligence Logo:
 * Minimal four-point sparkle with two smaller satellite accents.
 * Uses theme-aware gold (#D4AF37 dark / #B8860B light).
 */
export default function AiSparkleIcon({ size = 20, className = '', title = 'AI Advisor' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`ai-sparkle-icon ${className}`}
      role="img"
      aria-label={title}
    >
      {/* Primary four-point sparkle */}
      <path
        d="M11 2.5C11.35 7.1 13.4 9.15 18 9.5C13.4 9.85 11.35 11.9 11 16.5C10.65 11.9 8.6 9.85 4 9.5C8.6 9.15 10.65 7.1 11 2.5Z"
        fill="currentColor"
      />
      {/* Upper-right satellite accent */}
      <path
        d="M19 3C19.16 4.4 19.6 4.84 21 5C19.6 5.16 19.16 5.6 19 7C18.84 5.6 18.4 5.16 17 5C18.4 4.84 18.84 4.4 19 3Z"
        fill="currentColor"
        opacity="0.88"
      />
      {/* Lower-right satellite accent */}
      <path
        d="M17.5 15.5C17.68 17.2 18.2 17.72 19.9 17.9C18.2 18.08 17.68 18.6 17.5 20.3C17.32 18.6 16.8 18.08 15.1 17.9C16.8 17.72 17.32 17.2 17.5 15.5Z"
        fill="currentColor"
        opacity="0.72"
      />
    </svg>
  );
}
