
import Link from "next/link";

const features = [
  {
    number: "01",
    title: "Organization Management",
    description:
      "Kelola organisasi, anggota, struktur tim, dan hak akses dalam satu sistem terpusat.",
    icon: "⌘",
  },
  {
    number: "02",
    title: "Inventory Management",
    description:
      "Pantau stok, pergerakan barang, dan ketersediaan inventaris secara terstruktur.",
    icon: "▦",
  },
  {
    number: "03",
    title: "Procurement Management",
    description:
      "Kelola pengadaan barang, permintaan pembelian, dan proses persetujuan.",
    icon: "⇄",
  },
  {
    number: "04",
    title: "Financial Management",
    description:
      "Pantau transaksi, anggaran, dan kondisi keuangan perusahaan dengan lebih mudah.",
    icon: "◫",
  },
  {
    number: "05",
    title: "Project Management",
    description:
      "Atur proyek, tanggung jawab tim, progres pekerjaan, dan target perusahaan.",
    icon: "◷",
  },
  {
    number: "06",
    title: "Business Analytics",
    description:
      "Dapatkan gambaran operasional perusahaan melalui laporan dan analisis data.",
    icon: "⌁",
  },
];

const stats = [
  { value: "01", label: "Centralized Platform" },
  { value: "06", label: "Integrated Modules" },
  { value: "∞", label: "Room to Scale" },
];

function ArrowIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="h-4 w-4"
      aria-hidden="true"
    >
      <path
        d="M5 12h14m-6-6 6 6-6 6"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function DashboardPreview() {
  return (
    <div className="relative mx-auto w-full max-w-[590px]">
      <div className="absolute -inset-5 rounded-[32px] bg-indigo-500/15 blur-3xl" />

      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#111827] shadow-2xl shadow-black/40">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500 text-xs font-bold text-white">
              N
            </div>
            <span className="text-sm font-semibold text-white">
              Nexora <span className="text-indigo-400">ERP</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-emerald-400" />
            <span className="text-[10px] text-slate-400">
              System operational
            </span>
          </div>
        </div>

        <div className="flex min-h-[330px]">
          <aside className="hidden w-36 shrink-0 border-r border-white/10 p-4 sm:block">
            <p className="mb-4 text-[9px] font-semibold uppercase tracking-widest text-slate-500">
              Workspace
            </p>

            {["Overview", "Organization", "Inventory", "Procurement", "Finance", "Projects"].map(
              (item, index) => (
                <div
                  key={item}
                  className={`mb-1 rounded-lg px-3 py-2 text-[10px] ${index === 0
                      ? "bg-indigo-500/15 font-medium text-indigo-300"
                      : "text-slate-400"
                    }`}
                >
                  {item}
                </div>
              )
            )}
          </aside>

          <div className="min-w-0 flex-1 p-5 sm:p-6">
            <div className="mb-5">
              <p className="text-[10px] text-slate-500">Monday, November 2026</p>
              <h3 className="mt-1 text-lg font-semibold text-white">
                Business Overview
              </h3>
              <p className="mt-1 text-[10px] text-slate-400">
                Here&apos;s what is happening in your organization.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                ["Total Employees", "128", "+12 this month"],
                ["Active Projects", "24", "Across departments"],
                ["Inventory Items", "1,840", "Stock monitored"],
              ].map(([label, value, detail]) => (
                <div
                  key={label}
                  className="rounded-xl border border-white/10 bg-white/[0.03] p-3"
                >
                  <p className="text-[9px] text-slate-400">{label}</p>
                  <p className="mt-2 text-xl font-semibold text-white">
                    {value}
                  </p>
                  <p className="mt-1 text-[9px] text-emerald-400">{detail}</p>
                </div>
              ))}
            </div>

            <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <div className="mb-4 flex items-center justify-between">
                <p className="text-xs font-medium text-white">
                  Operational Performance
                </p>
                <span className="text-[9px] text-slate-500">Overview</span>
              </div>

              <div className="flex h-28 items-end gap-2">
                {[35, 52, 43, 68, 55, 78, 62, 88, 72, 95, 76, 100].map(
                  (height, index) => (
                    <div
                      key={index}
                      className="flex flex-1 items-end"
                      style={{ height: "100%" }}
                    >
                      <div
                        className="w-full rounded-t-sm bg-gradient-to-t from-indigo-700 to-indigo-400 opacity-90"
                        style={{ height: `${height}%` }}
                      />
                    </div>
                  )
                )}
              </div>

              <div className="mt-2 flex justify-between text-[9px] text-slate-500">
                <span>Jan</span>
                <span>Mar</span>
                <span>May</span>
                <span>Jul</span>
                <span>Sep</span>
                <span>Nov</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="absolute -bottom-5 -left-5 hidden rounded-xl border border-white/10 bg-[#1e293b] p-4 shadow-xl sm:block">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
            ✓
          </div>
          <div>
            <p className="text-xs font-medium text-white">Unified workspace</p>
            <p className="mt-1 text-[10px] text-slate-400">
              Everything in one place
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#080d1a] font-sans text-white">
      {/* Navbar */}
      <header className="relative z-20 border-b border-white/[0.07]">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500 text-lg font-bold">
              N
            </div>
            <span className="text-lg font-semibold tracking-tight">
              Nexora<span className="text-indigo-400">.</span>
            </span>
          </Link>

          <div className="hidden items-center gap-8 text-sm text-slate-400 md:flex">
            <a href="#features" className="transition hover:text-white">
              Features
            </a>
            <a href="#platform" className="transition hover:text-white">
              Platform
            </a>
            <a href="#about" className="transition hover:text-white">
              About
            </a>
          </div>
        </nav>
      </header>

      {/* Hero */}
      <section
        id="platform"
        className="relative px-6 pb-28 pt-24 lg:px-8 lg:pb-36 lg:pt-32"
      >
        <div className="pointer-events-none absolute left-1/2 top-0 h-[500px] w-[700px] -translate-x-1/2 rounded-full bg-indigo-600/10 blur-[130px]" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-16 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-indigo-400/20 bg-indigo-400/[0.07] px-3 py-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
              <span className="text-[11px] font-medium tracking-wide text-indigo-300">
                THE NEXT GENERATION OF BUSINESS MANAGEMENT
              </span>
            </div>

            <h1 className="max-w-xl text-5xl font-semibold leading-[1.12] tracking-tight sm:text-6xl lg:text-[68px]">
              One Platform.
              <br />
              <span className="bg-gradient-to-r from-indigo-400 to-violet-300 bg-clip-text text-transparent">
                Total Control.
              </span>
            </h1>

            <p className="mt-7 max-w-lg text-base leading-8 text-slate-400">
              Simplify your business operations with an integrated ERP
              platform. Manage your organization, resources, and workflows
              from one centralized workspace.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link
                href="/login"
                className="inline-flex items-center gap-3 rounded-lg bg-indigo-500 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/20 transition hover:-translate-y-0.5 hover:bg-indigo-400"
              >
                Start Managing <ArrowIcon />
              </Link>

              <a
                href="#features"
                className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-6 py-3.5 text-sm font-medium text-slate-300 transition hover:border-white/25 hover:text-white"
              >
                Explore Platform
              </a>
            </div>

            <div className="mt-12 flex items-center gap-4 border-t border-white/10 pt-7">
              <div className="flex -space-x-2">
                {["A", "B", "C"].map((letter, index) => (
                  <div
                    key={letter}
                    className={`flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#080d1a] text-[10px] font-semibold ${index === 0
                        ? "bg-indigo-500"
                        : index === 1
                          ? "bg-violet-500"
                          : "bg-slate-600"
                      }`}
                  >
                    {letter}
                  </div>
                ))}
              </div>
              <p className="text-xs leading-5 text-slate-500">
                Built for modern teams.
                <br />
                Designed for growing businesses.
              </p>
            </div>
          </div>

          <DashboardPreview />
        </div>
      </section>

      {/* Stats */}
      <section className="border-y border-white/[0.07] bg-white/[0.02]">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-6 py-10 sm:grid-cols-3 lg:px-8">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="flex items-center justify-center gap-4 sm:justify-start sm:border-r sm:border-white/10 last:border-0"
            >
              <p className="text-3xl font-semibold tracking-tight text-indigo-300">
                {stat.value}
              </p>
              <p className="text-xs tracking-wide text-slate-400">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="px-6 py-28 lg:px-8 lg:py-32">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-400">
              Powerful capabilities
            </p>
            <h2 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">
              Everything your business needs.
              <span className="text-slate-500"> All in one place.</span>
            </h2>
            <p className="mt-5 leading-7 text-slate-400">
              Bring your business processes together with integrated modules
              designed to simplify daily operations and improve visibility
              across your organization.
            </p>
          </div>

          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <div
                key={feature.number}
                className="group rounded-2xl border border-white/[0.08] bg-white/[0.025] p-7 transition duration-300 hover:-translate-y-1 hover:border-indigo-400/30 hover:bg-indigo-500/[0.04]"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-indigo-400/20 bg-indigo-500/10 text-xl text-indigo-300">
                    {feature.icon}
                  </div>
                  <span className="text-xs text-slate-600">
                    {feature.number}
                  </span>
                </div>

                <h3 className="mt-7 text-lg font-semibold text-white">
                  {feature.title}
                </h3>
                <p className="mt-3 text-sm leading-7 text-slate-400">
                  {feature.description}
                </p>

                <div className="mt-6 flex items-center gap-2 text-xs font-medium text-indigo-400 opacity-0 transition group-hover:opacity-100">
                  Explore module <ArrowIcon />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* About */}
      <section
        id="about"
        className="border-y border-white/[0.07] bg-[#0d1425] px-6 py-24 lg:px-8"
      >
        <div className="mx-auto grid max-w-7xl items-center gap-16 lg:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-400">
              Built for better operations
            </p>
            <h2 className="mt-5 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
              Less complexity.
              <br />
              <span className="text-indigo-300">More clarity.</span>
            </h2>
            <p className="mt-6 max-w-lg leading-8 text-slate-400">
              Nexora ERP brings essential business functions into a unified
              environment. Instead of managing disconnected tools, your team
              can work with consistent data and structured processes.
            </p>
            <Link
              href="/register"
              className="mt-8 inline-flex items-center gap-3 text-sm font-semibold text-indigo-300 transition hover:text-white"
            >
              Discover Nexora <ArrowIcon />
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {[
              ["01", "Centralized Data", "Keep important business information organized in one place."],
              ["02", "Role-Based Access", "Give team members access according to their responsibilities."],
              ["03", "Connected Workflows", "Connect business activities across different departments."],
              ["04", "Scalable Structure", "Build a foundation that can grow with your organization."],
            ].map(([number, title, description]) => (
              <div
                key={number}
                className="rounded-xl border border-white/10 bg-white/[0.025] p-6"
              >
                <p className="text-xs font-medium text-indigo-400">{number}</p>
                <h3 className="mt-4 text-sm font-semibold text-white">
                  {title}
                </h3>
                <p className="mt-2 text-xs leading-6 text-slate-400">
                  {description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-6 py-28 lg:px-8">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-3xl border border-indigo-400/20 bg-gradient-to-br from-indigo-600/20 via-[#171d35] to-[#111827] px-7 py-16 text-center sm:px-12">
          <div className="pointer-events-none absolute left-1/2 top-0 h-64 w-96 -translate-x-1/2 rounded-full bg-indigo-500/20 blur-[100px]" />

          <div className="relative">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-300">
              Take the next step
            </p>
            <h2 className="mx-auto mt-5 max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
              Bring your business operations together.
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-slate-400">
              Create your organization and start managing your business
              through a unified platform.
            </p>
            <Link
              href="/register"
              className="mt-9 inline-flex items-center gap-3 rounded-lg bg-white px-6 py-3.5 text-sm font-semibold text-slate-950 transition hover:bg-indigo-100"
            >
              Get Started <ArrowIcon />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/[0.07] px-6 py-8 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-5 sm:flex-row">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500 text-xs font-bold">
              N
            </div>
            <span className="text-sm font-semibold">
              Nexora<span className="text-indigo-400">.</span>
            </span>
          </Link>

          <p className="text-center text-xs text-slate-500">
            © 2026 Nexora ERP. All rights reserved.
          </p>

          <div className="flex gap-6 text-xs text-slate-500">
            <Link href="/login" className="transition hover:text-white">
              Sign in
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
