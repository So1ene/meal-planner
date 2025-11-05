import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.39.0/+esm'
import { initAuth, handleResetPassword } from './auth.js'
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js'

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)

document.addEventListener('DOMContentLoaded', () => {
    initAuth(supabase)
    
    const resetForm = document.getElementById('reset-form-element')
    if (resetForm) {
        resetForm.onsubmit = handleResetPassword
    }
})