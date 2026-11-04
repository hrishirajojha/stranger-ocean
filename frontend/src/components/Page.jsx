import { TitlePair } from "./Title";

export function Page({ eyebrow, title, subtitle, children, wide = false, testid }) {
  return (
    <main data-testid={testid} className={`relative px-4 sm:px-8 page-top pb-32 md:pb-20 mx-auto ${wide ? "max-w-6xl" : "max-w-3xl"}`}>
      <header className="mb-8 md:mb-12 fade-up">
        {eyebrow && <p className="eyebrow text-[#D99A78] mb-3">{eyebrow}</p>}
        <h1 className="text-4xl sm:text-5xl lg:text-6xl leading-[1.05]"><TitlePair text={title} /></h1>
        {subtitle && <p className="text-base md:text-lg text-[#9CB8C5] mt-4 max-w-2xl leading-relaxed">{subtitle}</p>}
      </header>
      {children}
    </main>
  );
}

export const Empty = ({ title, body, children, testid }) => (
  <div data-testid={testid} className="glass rounded-2xl p-8 sm:p-12 text-center">
    <svg viewBox="0 0 64 64" className="w-14 h-14 mx-auto mb-5 text-[#9CB8C5] bottle-float" fill="none" stroke="currentColor" strokeWidth="1.3">
      <path d="M26 6h12v6l-1 4v6c6 3 10 8 10 15v19a4 4 0 0 1-4 4H21a4 4 0 0 1-4-4V37c0-7 4-12 10-15v-6l-1-4z" />
      <rect x="25" y="34" width="14" height="14" rx="2" opacity="0.6" />
    </svg>
    <h3 className="font-head text-2xl mb-2">{title}</h3>
    {body && <p className="text-sm text-[#9CB8C5] max-w-sm mx-auto">{body}</p>}
    {children && <div className="mt-6">{children}</div>}
  </div>
);
