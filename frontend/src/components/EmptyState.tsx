import type { ReactNode } from 'react';

interface EmptyStateProps {
  emoji: string;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export default function EmptyState({ emoji, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-[28px] border border-dashed border-ink-900/15 bg-white/45 px-6 py-14 text-center ${className ?? ''}`}
    >
      <div className="animate-floaty mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-cream-100 text-3xl">
        {emoji}
      </div>
      <h3 className="font-display text-lg text-ink-900">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-ink-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
