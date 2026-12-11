import { GuidedBar } from '../features/today/GuidedBar'
import { NavLink, Outlet } from 'react-router-dom'
import { Settings } from 'lucide-react'
import { sections } from './routes'

const linkBase = 'flex items-center gap-3 rounded-xl px-3 py-2.5 text-[0.95rem] transition-colors'

export function Layout() {
  return (
    <div className="flex min-h-full flex-col md:flex-row">
      {/* Desktop: navegação lateral */}
      <aside className="hidden w-60 shrink-0 border-r border-line bg-card px-4 py-6 md:flex md:flex-col">
        <div className="mb-8 px-3">
          <p className="text-lg font-semibold tracking-tight text-navy">StudyPilot</p>
          <p className="text-xs text-muted">PSCPP 2027 · ZP-19</p>
        </div>
        <nav className="flex flex-col gap-1" aria-label="Principal">
          {sections.map(({ path, label, icon: Icon }) => (
            <NavLink key={path} to={path} end={path === '/'}
              className={({ isActive }) => `${linkBase} ${isActive ? 'bg-navy-soft font-medium text-navy' : 'text-muted hover:bg-paper'}`}>
              <Icon size={19} strokeWidth={1.8} aria-hidden /> {label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <main className="safe-top flex-1 pb-24 md:pb-0">
        <GuidedBar />
        {/* Ajustes no canto superior direito (celular e computador) */}
        <div className="flex justify-end px-5 pt-3 md:px-8 md:pt-4">
          <NavLink to="/ajustes" aria-label="Ajustes e backup" title="Ajustes e backup"
            className={({ isActive }) => `flex min-h-[44px] items-center gap-2 rounded-full p-2 text-muted active:bg-line md:px-3 md:hover:bg-card ${isActive ? 'text-navy md:bg-navy-soft' : ''}`}>
            <Settings size={22} strokeWidth={1.8} aria-hidden />
            <span className="hidden text-sm font-medium md:inline">Ajustes</span>
          </NavLink>
        </div>
        <Outlet />
      </main>

      {/* Mobile: barra inferior */}
      <nav aria-label="Principal" className="safe-bottom fixed inset-x-0 bottom-0 z-10 border-t border-line bg-card/95 backdrop-blur md:hidden">
        <ul className="mx-auto flex max-w-md justify-between px-2">
          {sections.map(({ path, label, icon: Icon }) => (
            <li key={path} className="flex-1">
              <NavLink to={path} end={path === '/'}
                className={({ isActive }) => `flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[0.7rem] ${isActive ? 'font-medium text-navy' : 'text-muted'}`}>
                <Icon size={22} strokeWidth={1.8} aria-hidden />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
