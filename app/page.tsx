import Link from "next/link";
import { ArrowRight, Boxes, Building2, ChartNoAxesCombined, ClipboardList, FolderKanban, Wallet, ShieldCheck } from "lucide-react";

const modules = [
  { name: "Organization", detail: "People, teams and access", icon: Building2 },
  { name: "Inventory", detail: "Items and stock levels", icon: Boxes },
  { name: "Procurement", detail: "Suppliers and purchase orders", icon: ClipboardList },
  { name: "Finance", detail: "Accounts and transactions", icon: Wallet },
  { name: "Projects", detail: "Milestones and assigned work", icon: FolderKanban },
  { name: "Reporting", detail: "Operational and financial views", icon: ChartNoAxesCombined },
];

export default function Home() {
  return (
    <main className="nx-site">
      <header className="nx-site-nav">
        <div className="nx-site-wrap nx-nav-inner">
          <Link href="/" className="nx-wordmark" aria-label="Nexora home"><span className="nx-mark">N</span><span>Nexora</span></Link>
          <nav aria-label="Main navigation" className="nx-site-links">
            <a href="#modules">Modules</a><a href="#workflow">How it works</a>
          </nav>
          <div className="nx-nav-actions"><Link href="/login" className="nx-text-link">Sign in</Link><Link href="/register" className="nx-button nx-button-primary">Create workspace <ArrowRight size={15}/></Link></div>
        </div>
      </header>

      <section className="nx-hero" id="top">
        <div className="nx-site-wrap nx-hero-grid">
          <div className="nx-hero-copy">
            <p className="nx-eyebrow"><span/> Enterprise resource planning</p>
            <h1>Run the business from <span>one workspace.</span></h1>
            <p className="nx-hero-lead">Nexora brings organization records, inventory, procurement, finance and project work into one connected system.</p>
            <div className="nx-hero-actions"><Link href="/register" className="nx-button nx-button-primary">Create an organization <ArrowRight size={16}/></Link><Link href="/login" className="nx-button nx-button-secondary">Sign in</Link></div>
            <p className="nx-hero-note"><ShieldCheck size={15}/> Organization-based access with role permissions.</p>
          </div>

          <div className="nx-product-frame" aria-label="Nexora application preview">
            <div className="nx-frame-top"><div className="nx-frame-brand"><span className="nx-mark nx-mark-small">N</span><strong>Nexora</strong></div><span className="nx-frame-context">Workspace overview</span><span className="nx-frame-user">A</span></div>
            <div className="nx-frame-body">
              <aside className="nx-frame-sidebar"><span className="nx-frame-caption">Workspace</span>{["Overview", "Organization", "Inventory", "Procurement", "Finance", "Projects", "Reports"].map((item, index) => <div key={item} className={`nx-frame-nav ${index === 0 ? "is-active" : ""}`}><span className="nx-frame-dot"/>{item}</div>)}</aside>
              <div className="nx-frame-main"><div className="nx-frame-heading"><div><span className="nx-frame-caption">Overview</span><h2>Business workspace</h2></div><span className="nx-frame-date">Organization view</span></div>
                <div className="nx-frame-stat-grid"><div className="nx-frame-stat"><span>Organization</span><strong>People & access</strong><small>Team records</small></div><div className="nx-frame-stat"><span>Operations</span><strong>Inventory & orders</strong><small>Stock and procurement</small></div><div className="nx-frame-stat"><span>Finance</span><strong>Accounts & journals</strong><small>Financial records</small></div></div>
                <div className="nx-frame-work"><div className="nx-frame-work-head"><strong>Module directory</strong><span>Connected areas</span></div>{modules.slice(0,4).map(({name,detail,icon:Icon})=><div className="nx-frame-module" key={name}><span className="nx-frame-module-icon"><Icon size={15}/></span><span><b>{name}</b><small>{detail}</small></span><ArrowRight size={14}/></div>)}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="nx-module-section" id="modules">
        <div className="nx-site-wrap">
          <div className="nx-section-heading"><div><p className="nx-eyebrow">The platform</p><h2>Business functions, in context.</h2></div><p>Each module handles a specific part of daily operations while sharing the same organization structure.</p></div>
          <div className="nx-module-grid">{modules.map(({name,detail,icon:Icon}, index)=><article className="nx-module-card" key={name}><div className="nx-module-card-top"><span className="nx-module-icon"><Icon size={19}/></span><span className="nx-module-index">0{index+1}</span></div><h3>{name}</h3><p>{detail}</p></article>)}</div>
        </div>
      </section>

      <section className="nx-workflow-section" id="workflow"><div className="nx-site-wrap nx-workflow-grid"><div><p className="nx-eyebrow">Workspace structure</p><h2>Keep records connected to the organization that owns them.</h2><p className="nx-workflow-copy">Create an organization, assign access to its members, then manage the records and work that belong to it.</p></div><ol className="nx-steps"><li><span>01</span><div><b>Create an organization</b><p>Set up a dedicated workspace for each business.</p></div></li><li><span>02</span><div><b>Assign roles</b><p>Control access according to each member’s responsibilities.</p></div></li><li><span>03</span><div><b>Manage daily work</b><p>Use the operational and finance modules from the same workspace.</p></div></li></ol></div></section>

      <footer className="nx-site-footer"><div className="nx-site-wrap nx-footer-inner"><Link href="/" className="nx-wordmark"><span className="nx-mark">N</span><span>Nexora</span></Link><span>Enterprise resource planning</span><div><Link href="/login">Sign in</Link><Link href="/register">Create workspace</Link></div></div></footer>
    </main>
  );
}