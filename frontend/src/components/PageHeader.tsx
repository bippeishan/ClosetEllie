import type { ReactNode } from 'react';

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}

export default function PageHeader({ eyebrow, title, description, actions }: PageHeaderProps) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4 animate-fade-up lg:mb-8">
      <div>
        {eyebrow && (
          <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.24em] text-clay-500">
            {eyebrow}
          </p>
        )}
        <h1 className="font-display text-[30px] leading-tight tracking-tight text-ink-900 sm:text-[34px]">
          {title}
        </h1>
        {description && <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
