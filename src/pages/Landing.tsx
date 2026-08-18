import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Bike,
  Clock,
  MapPinned,
  ShieldCheck,
  Smartphone,
  Star,
  Wallet,
} from 'lucide-react';
import ThemeToggle from '../components/ThemeToggle';
import { useAuth } from '../contexts/AuthContext';

const fade = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5 } },
};

export default function Landing() {
  const { user, profile } = useAuth();
  const dest = !user ? '/signup' : profile?.role === 'admin' ? '/admin' : profile?.role === 'partner' ? '/partner' : '/app';

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] overflow-x-hidden">
      <header className="max-w-6xl mx-auto px-4 h-16 flex items-center gap-3">
        <Link to="/" className="flex items-center gap-2 font-display text-xl">
          <span className="h-8 w-8 rounded-xl bg-[var(--coral)] text-white grid place-items-center">
            <Bike size={16} />
          </span>
          Chap<span className="text-[var(--coral)]">Chap</span>
        </Link>
        <nav className="hidden md:flex ml-8 gap-6 text-sm text-[var(--muted)]">
          <a href="#how">How it works</a>
          <a href="#fleet">Fleet</a>
          <a href="#partners">Partners</a>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          {user ? (
            <Link to={dest} className="btn-primary">
              Dashboard
            </Link>
          ) : (
            <>
              <Link to="/login" className="px-4 py-2 text-sm font-medium">
                Log in
              </Link>
              <Link to="/signup" className="btn-primary">
                Get started
              </Link>
            </>
          )}
        </div>
      </header>

      <section className="relative max-w-6xl mx-auto px-4 pt-10 pb-20 grid lg:grid-cols-2 gap-10 items-center">
        <div className="absolute -top-24 -left-24 h-72 w-72 rounded-full bg-[var(--coral)]/20 blur-3xl pointer-events-none" />
        <div className="absolute top-20 right-0 h-64 w-64 rounded-full bg-teal-400/20 blur-3xl pointer-events-none" />
        <motion.div initial="hidden" animate="show" variants={fade}>
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--coral)] mb-4">
            Mombasa County · Coast deliveries
          </p>
          <h1 className="font-display text-5xl md:text-6xl leading-[0.95] mb-5">
            Send it <em className="not-italic text-[var(--coral)]">chap chap</em>
            <br />
            across the island.
          </h1>
          <p className="text-lg text-[var(--muted)] max-w-md mb-8">
            Verified boda bodas, tuk-tuks and pickups. Live GPS. M-Pesa. From Fort Jesus to Nyali in minutes — not maybe.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link to="/signup" className="btn-primary text-base px-6 py-3">
              Book a delivery <ArrowRight size={16} />
            </Link>
            <Link to="/signup?role=partner" className="btn-ghost text-base px-6 py-3">
              Drive & earn
            </Link>
          </div>
          <div className="mt-8 flex gap-8 text-sm">
            <Stat n="Live GPS" l="track every trip" />
            <Stat n="M-Pesa" l="STK Push" />
            <Stat n="15%" l="platform fee" />
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="relative">
          <div className="rounded-[2rem] overflow-hidden shadow-2xl border border-[var(--line)] aspect-[4/5] md:aspect-[5/4]">
            <img src="/images/hero-mombasa.jpg" alt="Mombasa waterfront" className="w-full h-full object-cover" />
          </div>
          <div className="absolute -bottom-6 -left-2 md:-left-8 card p-4 w-56 shadow-xl">
            <p className="text-[11px] uppercase tracking-wider text-[var(--muted)]">Quoted before you book</p>
            <p className="font-display text-2xl">Live fare</p>
            <p className="text-xs text-emerald-600">Distance · weight · peak · zone</p>
          </div>
          <div className="absolute top-6 -right-2 md:-right-6 card p-3 flex items-center gap-2 shadow-xl">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-medium">Verified rider nearby</span>
          </div>
        </motion.div>
      </section>

      <section id="fleet" className="max-w-6xl mx-auto px-4 py-16">
        <h2 className="font-display text-3xl mb-8">A fleet for every load</h2>
        <div className="grid md:grid-cols-3 gap-4">
          <FleetCard img="/images/boda.jpg" title="Boda boda" text="Documents, food, parcels under 20 kg. Fastest through island traffic." price="from KES 100" />
          <FleetCard img="/images/tuktuk.jpg" title="Tuk-tuk" text="Crates, market runs, mid-size goods up to 80 kg around Nyali & Kisauni." price="from KES 180" />
          <FleetCard img="/images/pickup.jpg" title="Pickup" text="Furniture, hardware, wholesale from Kongowea. Up to 800 kg." price="from KES 400" />
        </div>
      </section>

      <section id="how" className="bg-[var(--ocean)] text-white py-16">
        <div className="max-w-6xl mx-auto px-4 grid md:grid-cols-4 gap-6">
          {[
            { i: <MapPinned />, t: 'Pin it', d: 'Drop pickup & drop-off on the live Mombasa map.' },
            { i: <Wallet />, t: 'See the fare', d: 'Distance, weight, peak & zone — quoted before you confirm.' },
            { i: <Smartphone />, t: 'Pay M-Pesa', d: 'STK Push to your phone. Cash on delivery if you prefer.' },
            { i: <Clock />, t: 'Track live', d: 'Follow your rider from pickup to the door.' },
          ].map((s) => (
            <div key={s.t}>
              <div className="h-10 w-10 rounded-2xl bg-white/10 grid place-items-center mb-3">{s.i}</div>
              <h3 className="font-display text-xl mb-1">{s.t}</h3>
              <p className="text-white/70 text-sm">{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="partners" className="max-w-6xl mx-auto px-4 py-16 grid md:grid-cols-2 gap-10 items-center">
        <img src="/images/partner.jpg" alt="Delivery partner" className="rounded-[2rem] h-80 w-full object-cover" />
        <div>
          <h2 className="font-display text-3xl mb-3">Ride with ChapChap</h2>
          <p className="text-[var(--muted)] mb-5">
            Keep 85% of every fare. Instant wallet. Weekly M-Pesa payouts after admin approval. We verify every ID, licence and logbook so customers trust the coast's riders.
          </p>
          <ul className="space-y-2 text-sm mb-6">
            {['Verified badge after document review', 'Go online when you want', 'In-app navigation & GPS sharing', 'Ratings that grow your jobs'].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <ShieldCheck size={16} className="text-[var(--coral)]" /> {t}
              </li>
            ))}
          </ul>
          <Link to="/signup?role=partner" className="btn-primary">
            Apply as a partner
          </Link>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 pb-16">
        <div className="card p-8 md:p-12 bg-[var(--sand)] dark:bg-[var(--card)] flex flex-col md:flex-row items-center justify-between gap-6">
          <div>
            <h2 className="font-display text-3xl mb-2">Ready when Mombasa is moving.</h2>
            <p className="text-[var(--muted)]">Customers, riders and ops — one platform, three apps.</p>
          </div>
          <div className="flex items-center gap-1 text-amber-500">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star key={i} size={18} fill="currentColor" />
            ))}
            <span className="ml-2 text-sm text-[var(--ink)]">Loved from Likoni to Mtwapa</span>
          </div>
        </div>
      </section>

      <footer className="border-t border-[var(--line)] py-8 text-center text-xs text-[var(--muted)]">
        ChapChap · Mombasa County · Built for the coast
      </footer>
    </div>
  );
}

function Stat({ n, l }: { n: string; l: string }) {
  return (
    <div>
      <p className="font-display text-2xl">{n}</p>
      <p className="text-[var(--muted)] text-xs uppercase tracking-wider">{l}</p>
    </div>
  );
}

function FleetCard({ img, title, text, price }: { img: string; title: string; text: string; price: string }) {
  return (
    <div className="card overflow-hidden group">
      <div className="h-44 overflow-hidden">
        <img src={img} alt={title} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
      </div>
      <div className="p-5">
        <div className="flex items-baseline justify-between mb-2">
          <h3 className="font-display text-xl">{title}</h3>
          <span className="text-xs font-semibold text-[var(--coral)]">{price}</span>
        </div>
        <p className="text-sm text-[var(--muted)]">{text}</p>
      </div>
    </div>
  );
}
