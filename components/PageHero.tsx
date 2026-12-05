export default function PageHero({ title, sub }: { title: string; sub?: string }) {
  return <section className="bg-brand-darker py-12 text-white"><div className="container-x"><h1 className="text-3xl font-black sm:text-4xl">{title}</h1>{sub && <p className="mt-2 max-w-xl text-white/70">{sub}</p>}</div></section>;
}
