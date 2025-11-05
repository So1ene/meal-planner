import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.39.0/+esm'
import { initAuth, handleSignUp } from './auth.js'
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js'

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)

document.addEventListener('DOMContentLoaded', async () => {
    const signupForm = document.getElementById('signup-form')
    if (signupForm) {
        signupForm.classList.add('loading')
    }
    
    const { data: { user } } = await supabase.auth.getUser()
    
    if (user) {
        globalThis.location.href = 'index.html'
        return
    }
    
    if (signupForm) {
        signupForm.classList.remove('loading')
    }
    
    initAuth(supabase)
    
    const signupFormElement = document.getElementById('signup-form-element')
    if (signupFormElement) {
        signupFormElement.onsubmit = handleSignUp
    }
})