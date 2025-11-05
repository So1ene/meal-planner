// NOTE: These keys are MEANT TO BE PUBLIC. All data protection is enforced by Row Level Security (RLS).
export const SUPABASE_URL = 'https://edrqncoykmeoklmiwpuk.supabase.co'
export const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVkcnFuY295a21lb2tsbWl3cHVrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjIzNjA2MzcsImV4cCI6MjA3NzkzNjYzN30.Bz0v9wz_WeNPywIn9DD4Y3km5Jf9gJEFIRtWRDgWZa4'

export const BASE_URL = (() => {
    const origin = globalThis.location.origin
    const pathname = globalThis.location.pathname
    
    const path = pathname.replace(/\/[^/]*\.html$/, '') || pathname
    const cleanPath = path === '/' ? '' : path.replace(/\/$/, '')
    
    return origin + cleanPath
})()