import githubMark from '@lobehub/icons-static-svg/icons/github.svg?raw';

export function RepositoryLink({
  label = 'View on GitHub',
  className = 'inline-flex min-h-11 w-fit items-center gap-2 border border-line px-3 py-2 font-mono text-xs text-text transition-colors hover:border-accent/60 focus-visible:outline focus-visible:outline-accent',
}: { label?: string; className?: string }) {
  return (
    <a
      href="https://github.com/RJTPP/htllm"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="View on GitHub"
      className={className}
    >
      <span
        aria-hidden="true"
        className="inline-flex size-4 shrink-0 text-base leading-none"
        dangerouslySetInnerHTML={{ __html: githubMark }}
      />
      {label}
    </a>
  );
}
