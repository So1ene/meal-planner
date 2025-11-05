import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.39.0/+esm'
import { initAuth, handleSignIn } from './auth.js'
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js'

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)

document.addEventListener('DOMContentLoaded', async () => {
    const loginForm = document.getElementById('login-form')
    if (loginForm) {
        loginForm.classList.add('loading')
    }
    
    const { data: { user } } = await supabase.auth.getUser()
    
    if (user) {
        globalThis.location.href = 'index.html'
        return
    }
    
    if (loginForm) {
        loginForm.classList.remove('loading')
    }
    
    initAuth(supabase)
    
    const loginFormElement = document.getElementById('login-form-element')
    if (loginFormElement) {
        loginFormElement.onsubmit = handleSignIn
    }
})