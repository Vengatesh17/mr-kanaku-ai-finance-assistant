import React from 'react';
import AiSparkleIcon from './AiSparkleIcon';

export default function AiAdvisorLogo({
  size = 'md',
  state = 'idle',
  className = '',
  style = {}
}) {
  const sizeMap = {
    xs: { dim: 20, iconSize: 16 },
    sm: { dim: 28, iconSize: 18 },
    md: { dim: 36, iconSize: 21 },
    lg: { dim: 46, iconSize: 26 }
  };

  const current = typeof size === 'number'
    ? { dim: size, iconSize: Math.max(14, Math.round(size * 0.62)) }
    : sizeMap[size] || sizeMap.md;

  const isThinking = state === 'thinking';

  return (
    <span
      className={`ai-advisor-logo-wrap ${isThinking ? 'is-thinking' : ''} ${className}`}
      style={{
        width: `${current.dim}px`,
        height: `${current.dim}px`,
        ...style
      }}
      aria-hidden="true"
    >
      <AiSparkleIcon size={current.iconSize} title="AI Advisor" />
    </span>
  );
}

