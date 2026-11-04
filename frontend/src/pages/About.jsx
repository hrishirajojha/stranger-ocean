import { Link } from "react-router-dom";
import { Page } from "@/components/Page";

const steps = [
  ["Write", "Put down what you can't say out loud: a memory, a confession, a hope."],
  ["Release", "Your letter is rolled, sealed in a glass bottle and set adrift, anonymously."],
  ["Discover", "Somewhere, a stranger finds it among hundreds of bottles and reads it."],
  ["Connect", "If it moves them, they can write back. If you accept, a private conversation begins."],
];

export default function About() {
  return (
    <Page testid="about-page" eyebrow="About the platform" title="An ocean of human stories" subtitle="Letters to a Stranger is a quiet place without followers, likes or profiles. Just words, carried by the sea, from one person to another.">
      <div className="grid sm:grid-cols-2 gap-4 mb-10">
        {steps.map(([t, d], i) => (
          <div key={t} className="glass rounded-2xl p-6 fade-up" style={{ animationDelay: `${i * 0.12}s` }}>
            <p className="font-head text-5xl text-[#D99A78]/70 leading-none">0{i + 1}</p>
            <h3 className="font-head text-2xl mt-3">{t}</h3>
            <p className="text-sm text-[#9CB8C5] mt-1.5 leading-relaxed">{d}</p>
          </div>
        ))}
      </div>
      <blockquote className="parchment p-8 sm:p-12 font-letter text-[22px] sm:text-[24px] leading-[1.6] text-[#2C221E]">
        Somewhere in this endless ocean, a stranger has left a piece of their world for you. Perhaps today, you'll find it. Perhaps someone will find yours.
      </blockquote>
      <p className="mt-6 font-hand text-[24px] text-[#F2D3BD]" data-testid="about-sun-tip">Tap the sun to watch the day turn to dusk.</p>
      <div className="flex flex-col sm:flex-row gap-3 mt-10">
        <Link to="/ocean" data-testid="about-explore-button" className="btn-peach px-7 py-3.5 text-sm text-center">Explore the Ocean</Link>
        <Link to="/safety" data-testid="about-safety-link" className="btn-ghost px-7 py-3.5 text-sm text-center">Safety & privacy</Link>
      </div>
      <section className="mt-12 text-sm text-[#9CB8C5]" data-testid="about-model-credits">
        <h3 className="font-head text-xl text-[#F8F5EF] mb-2">Sea creature models</h3>
        <ul className="space-y-1">
          {[["Bottlenose dolphin", "dolphin"], ["Green sea turtle", "sea-turtle"], ["Jellyfish", "jellyfish"]].map(([n, s]) => (
            <li key={s} data-testid={`credit-${s}`}>{n}: Grab3D (<a className="underline" href={`https://grab3d.com/models/animals/${s}/`} target="_blank" rel="noreferrer">source</a>), CC0 1.0 public domain</li>
          ))}
        </ul>
      </section>
    </Page>
  );
}
