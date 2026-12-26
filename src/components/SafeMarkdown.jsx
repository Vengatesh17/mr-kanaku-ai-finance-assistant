import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

function sanitizeUrl(url) {
  if (!url) return '';
  const trimmed = String(url).trim();
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:') {
      return parsed.href;
    }
    return '';
  } catch {
    return '';
  }
}

const MARKDOWN_COMPONENTS = {
  a: ({ href, children }) => {
    const safeHref = sanitizeUrl(href);
    if (!safeHref) {
      return <span className="ai-md-link-blocked">{children}</span>;
    }
    return (
      <a
        href={safeHref}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="ai-md-link"
      >
        {children}
      </a>
    );
  },
  table: ({ children }) => (
    <div className="ai-md-table-wrap">
      <table className="ai-md-table">{children}</table>
    </div>
  ),
  code: ({ inline, className, children, ...props }) => {
    if (inline) {
      return (
        <code className="ai-md-inline-code" {...props}>
          {children}
        </code>
      );
    }
    return (
      <pre className="ai-md-code-block">
        <code className={className} {...props}>
          {children}
        </code>
      </pre>
    );
  }
};

/**
 * XSS-safe Markdown renderer supporting GitHub Flavored Markdown (headings,
 * bold, italic, lists, responsive tables, blockquotes, code blocks, safe links).
 * Raw HTML is disabled completely.
 */
export default function SafeMarkdown({ content }) {
  if (!content) return null;
  return (
    <div className="ai-md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        urlTransform={(url) => sanitizeUrl(url)}
        components={MARKDOWN_COMPONENTS}
      >
        {String(content)}
      </ReactMarkdown>
    </div>
  );
}
