import { Globe, HeartPulse, Leaf, Recycle, Sun, TrendingUp } from 'lucide-react';

const SDGS = [
  {
    number: 'SDG 7',
    title: 'Affordable and Clean Energy',
    icon: Sun,
    color: 'bg-amber-100 text-amber-800',
    detail:
      'Channeling paddy straw, cotton stalks, and sugarcane trash into biomass pellets and compressed biogas (CBG) plants replaces coal and imported fossil fuels.',
  },
  {
    number: 'SDG 8',
    title: 'Decent Work and Economic Growth',
    icon: TrendingUp,
    color: 'bg-[#DCFCE7] text-[#166534]',
    detail:
      'Creates rural baling, aggregation, and transport jobs while turning a ₹0 burning cost into ₹1,550–₹5,200/tonne of additional farm income.',
  },
  {
    number: 'SDG 12',
    title: 'Responsible Consumption and Production',
    icon: Recycle,
    color: 'bg-emerald-100 text-emerald-900',
    detail:
      'Establishes a circular agri-supply chain where agricultural byproducts become feedstock for paper, packaging, mushroom compost, and bioenergy.',
  },
  {
    number: 'SDG 13',
    title: 'Climate Action',
    icon: Globe,
    color: 'bg-sky-100 text-sky-900',
    detail:
      'Every tonne of crop residue diverted from open-field burning prevents ~1.46 tonnes of CO₂e greenhouse gas emissions and black carbon.',
  },
  {
    number: 'SDG 3',
    title: 'Good Health and Well-Being',
    icon: HeartPulse,
    color: 'bg-rose-100 text-rose-800',
    detail:
      'Reduces hazardous PM2.5 and PM10 winter smog episodes across Punjab, Haryana, Uttar Pradesh, and the Delhi-NCR airshed.',
  },
  {
    number: 'SDG 15',
    title: 'Life on Land',
    icon: Leaf,
    color: 'bg-lime-100 text-lime-900',
    detail:
      'Protects topsoil microbes, earthworms, and soil organic carbon that are destroyed when fields are set ablaze.',
  },
];

export function SdgsPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <span className="inline-flex rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-semibold text-[#166534]">
          UN Sustainable Development Goals
        </span>
        <h1 className="mt-3 text-3xl font-bold text-slate-900 sm:text-4xl">
          How AgroCycle Advances the UN SDGs
        </h1>
        <p className="mt-3 text-slate-600">
          Eliminating stubble burning in North India delivers simultaneous wins for climate, clean air,
          rural livelihoods, and circular manufacturing.
        </p>
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {SDGS.map((sdg) => (
          <div
            key={sdg.number}
            className="rounded-2xl border border-emerald-900/10 bg-white p-6 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <span className={`rounded-lg px-2.5 py-1 text-xs font-bold ${sdg.color}`}>
                {sdg.number}
              </span>
              <sdg.icon className="h-5 w-5 text-[#166534]" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-slate-900">{sdg.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{sdg.detail}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
