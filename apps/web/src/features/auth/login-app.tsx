import { AlertCircle, ArrowLeft, Calculator, Eye, EyeOff, Loader2, TrendingUp } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { AppProviders } from '@/components/app/app-providers'
import { Button } from '@/components/ui/button'
import {
  type StaffRole,
  defaultRouteForRole,
  getStaffSession,
  saveStaffSession,
  validateLoginInput,
} from '@/lib/auth'
import { cn } from '@/lib/utils'

function LoginScreen() {
  const [selectedRole, setSelectedRole] = useState<StaffRole>('kasir')
  const [staffId, setStaffId] = useState('kasir01')
  const [staffPin, setStaffPin] = useState('')
  const [showPin, setShowPin] = useState(false)
  const [focusedField, setFocusedField] = useState<'id' | 'pin' | null>('id')
  const [loginError, setLoginError] = useState('')
  const [isLoggingIn, setIsLoggingIn] = useState(false)

  useEffect(() => {
    const existing = getStaffSession()
    if (existing) {
      window.location.replace(defaultRouteForRole(existing.role))
    }
  }, [])

  const handleSelectRole = (role: StaffRole, defaultId: string) => {
    setSelectedRole(role)
    setStaffId(defaultId)
    setLoginError('')
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    if (isLoggingIn) return
    setLoginError('')

    const result = validateLoginInput({
      username: staffId,
      pin: staffPin,
      role: selectedRole,
    })

    if (!result.ok) {
      setLoginError(result.error)
      return
    }

    setIsLoggingIn(true)
    saveStaffSession(result.session)
    toast.success(`Selamat datang, ${result.session.id}`, {
      description: `Masuk sebagai ${result.session.label}`,
    })
    window.location.assign(defaultRouteForRole(result.session.role))
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background md:px-4 md:py-6">
      <div className="flex min-h-dvh w-full max-w-md flex-col bg-card md:min-h-[760px] md:overflow-hidden md:rounded-2xl md:border md:shadow-2xl">
        {/* Top Hero Banner */}
        <section className="relative flex flex-col justify-between overflow-hidden bg-primary px-4 pt-4 pb-0 text-primary-foreground">
          <svg
            className="pointer-events-none absolute inset-0 size-full"
            viewBox="0 0 390 310"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <circle cx="44" cy="215" r="78" fill="currentColor" className="text-black/20" />
            <circle cx="348" cy="92" r="84" fill="currentColor" className="text-black/20" />
            <circle
              cx="38"
              cy="118"
              r="38"
              stroke="currentColor"
              className="text-accent/40"
              strokeWidth="2"
            />
            <circle
              cx="354"
              cy="222"
              r="42"
              stroke="currentColor"
              className="text-accent/40"
              strokeWidth="2"
            />
            <path
              d="M-10 20 C 82 68, 102 168, 22 262"
              stroke="currentColor"
              className="text-accent/60"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <path
              d="M-15 68 C 102 112, 118 202, 48 292"
              stroke="currentColor"
              className="text-white/40"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M402 18 C 308 68, 288 168, 368 262"
              stroke="currentColor"
              className="text-accent/60"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <path
              d="M406 68 C 290 112, 274 202, 344 292"
              stroke="currentColor"
              className="text-white/40"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>

          {/* Top Bar Controls */}
          <div className="relative z-20 flex items-center justify-between gap-2">
            <a
              href="/antrean"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-charcoal/35 px-3.5 py-1.5 font-display text-xs font-semibold text-primary-foreground transition-colors hover:bg-charcoal/50"
            >
              <ArrowLeft className="size-4" />
              <span>Halaman Pembeli</span>
            </a>

            <span className="inline-flex items-center rounded-full bg-accent px-3.5 py-1.5 font-display text-xs font-bold text-accent-foreground shadow-xs">
              Dramaga · Buka
            </span>
          </div>

          {/* Grill Illustration */}
          <div className="pointer-events-none relative z-10 -mt-12 -mb-3 flex items-end justify-center select-none">
            <img
              src="/logo-login.svg"
              alt="Ilustrasi staf Taichan Kating memanggang sate"
              className="h-auto w-[285px] object-contain sm:w-[310px]"
            />
          </div>
        </section>

        {/* Overlapping White Form Sheet */}
        <main className="relative z-20 -mt-7 flex flex-1 flex-col justify-between gap-5 rounded-t-2xl bg-card px-6 pt-6 pb-6 text-card-foreground shadow-[0_-6px_24px_rgba(18,18,18,0.12)]">
          <div className="flex flex-col gap-5">
            <header className="flex flex-col gap-1 text-center">
              <h1 className="font-display text-2xl font-extrabold text-foreground">
                Masuk ke Akun Staf
              </h1>
              <p className="text-sm text-muted-foreground">
                Portal Kasir, Dapur &amp; Owner Taichan Kating
              </p>
            </header>

            {/* Quick Role Selector */}
            <div className="flex flex-col items-center gap-2">
              <div className="flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleSelectRole('kasir', 'kasir01')}
                  className={cn(
                    'inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border px-4 py-2 font-display text-xs font-semibold transition-all',
                    selectedRole === 'kasir'
                      ? 'border-primary bg-secondary text-secondary-foreground shadow-xs'
                      : 'border-border bg-muted text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Calculator
                    className={cn('size-4', selectedRole === 'kasir' && 'text-primary')}
                  />
                  <span>Kasir / Dapur</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectRole('owner', 'owner01')}
                  className={cn(
                    'inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border px-4 py-2 font-display text-xs font-semibold transition-all',
                    selectedRole === 'owner'
                      ? 'border-primary bg-secondary text-secondary-foreground shadow-xs'
                      : 'border-border bg-muted text-muted-foreground hover:text-foreground',
                  )}
                >
                  <TrendingUp
                    className={cn('size-4', selectedRole === 'owner' && 'text-primary')}
                  />
                  <span>Owner</span>
                </button>
              </div>
              <p className="text-xs font-semibold text-muted-foreground">
                atau masuk dengan ID pegawai Anda
              </p>
            </div>

            {/* Outlined Form Inputs */}
            <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-1">
              <div className="relative">
                <label
                  htmlFor="staff-id"
                  className={cn(
                    'absolute -top-2.5 left-3 z-10 bg-card px-1 text-xs font-semibold transition-colors',
                    focusedField === 'id' ? 'font-display text-primary' : 'text-muted-foreground',
                  )}
                >
                  ID Pegawai / Username
                </label>
                <input
                  id="staff-id"
                  type="text"
                  value={staffId}
                  onFocus={() => setFocusedField('id')}
                  onBlur={() => setFocusedField(null)}
                  onChange={(event) => {
                    setStaffId(event.target.value)
                    if (loginError) setLoginError('')
                  }}
                  placeholder="kasir01"
                  autoComplete="username"
                  className={cn(
                    'w-full rounded-xl bg-card px-4 py-3 text-base text-foreground outline-none transition-all',
                    focusedField === 'id'
                      ? 'border-2 border-primary'
                      : 'border border-input hover:border-muted-foreground',
                  )}
                />
              </div>

              <div className="relative">
                <label
                  htmlFor="staff-pin"
                  className={cn(
                    'absolute -top-2.5 left-3 z-10 bg-card px-1 text-xs font-semibold transition-colors',
                    focusedField === 'pin' ? 'font-display text-primary' : 'text-muted-foreground',
                  )}
                >
                  PIN / Kata Sandi
                </label>
                <input
                  id="staff-pin"
                  type={showPin ? 'text' : 'password'}
                  value={staffPin}
                  onFocus={() => setFocusedField('pin')}
                  onBlur={() => setFocusedField(null)}
                  onChange={(event) => {
                    setStaffPin(event.target.value)
                    if (loginError) setLoginError('')
                  }}
                  placeholder="••••••"
                  autoComplete="current-password"
                  className={cn(
                    'w-full rounded-xl bg-card py-3 pr-12 pl-4 text-base text-foreground outline-none transition-all',
                    focusedField === 'pin'
                      ? 'border-2 border-primary'
                      : 'border border-input hover:border-muted-foreground',
                  )}
                />
                <button
                  type="button"
                  onClick={() => setShowPin((prev) => !prev)}
                  aria-label="Tampilkan atau sembunyikan PIN"
                  className="absolute top-1/2 right-2.5 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground"
                >
                  {showPin ? <Eye className="size-5" /> : <EyeOff className="size-5" />}
                </button>
              </div>

              {loginError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-status-dibatalkan-bg p-3 text-xs font-medium text-status-dibatalkan-fg"
                >
                  <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
                  <span>{loginError}</span>
                </div>
              )}

              <Button
                type="submit"
                disabled={isLoggingIn}
                className="h-12 w-full rounded-full font-display text-sm font-bold tracking-wide shadow-md"
              >
                {isLoggingIn ? (
                  <>
                    <Loader2 className="size-5 animate-spin" />
                    <span>MEMVERIFIKASI...</span>
                  </>
                ) : (
                  <span>MASUK</span>
                )}
              </Button>

              <p className="text-center text-[11px] text-muted-foreground">
                Akses staf: gunakan <span className="font-mono font-semibold">kasir01</span> atau{' '}
                <span className="font-mono font-semibold">owner01</span> dengan PIN min. 4 digit.
              </p>
            </form>
          </div>

          <footer className="pt-2 text-center">
            <p className="text-sm text-muted-foreground">
              Pembeli ingin cek pesanan?{' '}
              <a href="/antrean" className="font-display font-bold text-primary hover:underline">
                Lihat Antrean
              </a>
            </p>
          </footer>
        </main>
      </div>
    </div>
  )
}

export default function LoginApp() {
  return (
    <AppProviders>
      <LoginScreen />
    </AppProviders>
  )
}
