import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.39.0/+esm'
import { showToast } from './toast.js'
import { MESSAGES, CONFIG } from './constants.js'
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js'
import { showValidationError, setButtonLoading, mapSupabaseError } from './utils.js'

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)

document.addEventListener('DOMContentLoaded', async () => {
    const resetForm = document.getElementById('reset-form')
    const updatePasswordForm = document.getElementById('update-password-form')
    
    const { data: { session }, error } = await supabase.auth.getSession()
    
    if (error || !session) {
        if (resetForm) {
            resetForm.innerHTML = `
                <h2>Invalid or Expired Link</h2>
                <p style="color: var(--color-text-light); margin-bottom: 20px;">
                    This password reset link is invalid or has expired. Please request a new one.
                </p>
                <a href="forgot-password.html" style="
                    display: inline-block;
                    background: var(--color-primary);
                    color: white;
                    padding: 12px 24px;
                    border-radius: 4px;
                    text-decoration: none;
                    font-weight: bold;
                ">Request New Reset Link</a>
            `
        }
        return
    }
    
    if (updatePasswordForm) {
        updatePasswordForm.onsubmit = handleUpdatePassword
    }
})

async function handleUpdatePassword(e) {
    e.preventDefault()
    const button = document.getElementById('update-password-btn')
    
    const newPassword = document.getElementById('new-password').value
    const confirmPassword = document.getElementById('confirm-new-password').value
    
    if (!newPassword) {
        showValidationError('new-password', MESSAGES.PASSWORD_REQUIRED)
        return
    }
    
    if (newPassword.length < 10) {
        showValidationError('new-password', MESSAGES.PASSWORD_MIN_LENGTH)
        return
    }
    
    if (newPassword !== confirmPassword) {
        showValidationError('confirm-new-password', MESSAGES.PASSWORDS_NO_MATCH)
        return
    }
    
    if (button.disabled) return
    
    setButtonLoading(button, true)
    
    try {
        const { error } = await supabase.auth.updateUser({
            password: newPassword
        })
        
        if (error) throw error
        
        showToast(MESSAGES.PASSWORD_UPDATED, 'success')
        
        setTimeout(() => {
            globalThis.location.href = 'index.html'
        }, CONFIG.REDIRECT_DELAY_MS)
    } catch (error) {
        console.error('Password update error:', error)
        showToast(mapSupabaseError(error), 'error')
        setButtonLoading(button, false)
    }
}