import { showToast } from './toast.js'
import { MESSAGES } from './constants.js'
import { BASE_URL } from './config.js'
import { showValidationError, setButtonLoading, validateEmail, mapSupabaseError } from './utils.js'

let supabaseClient = null

export function initAuth(supabase) {
    supabaseClient = supabase
}

export async function handleSignUp(e) {
    e.preventDefault()
    const button = document.getElementById('signup-btn')
    
    const email = document.getElementById('signup-email').value.trim()
    const password = document.getElementById('signup-password').value
    const confirmPassword = document.getElementById('signup-confirm-password').value
    
    if (!email || !password || !confirmPassword) {
        showValidationError('signup-email', MESSAGES.ALL_FIELDS_REQUIRED)
        return
    }
    
    if (!validateEmail(email)) {
        showValidationError('signup-email', MESSAGES.INVALID_EMAIL)
        return
    }
    
    if (password.length < 10) {
        showValidationError('signup-password', MESSAGES.PASSWORD_MIN_LENGTH)
        return
    }
    
    if (password !== confirmPassword) {
        showValidationError('signup-confirm-password', MESSAGES.PASSWORDS_NO_MATCH)
        return
    }
    
    if (button.disabled) return
    
    setButtonLoading(button, true)
    
    try {
        const { error } = await supabaseClient.auth.signUp({ email, password })
        
        if (error) throw error
        
        showToast('Account created! Please check your email to verify your account before signing in.', 'success')
        document.getElementById('signup-form-element').reset()
        
        setTimeout(() => {
            globalThis.location.href = 'login.html'
        }, 3000)
    } catch (error) {
        console.error('Signup error:', error)
        showToast(mapSupabaseError(error), 'error')
        setButtonLoading(button, false)
    }
}

export async function handleSignIn(e) {
    e.preventDefault()
    const button = document.getElementById('signin-btn')
    
    const email = document.getElementById('login-email').value.trim()
    const password = document.getElementById('login-password').value
    
    if (!email || !password) {
        showValidationError('login-email', MESSAGES.PASSWORD_REQUIRED)
        return
    }
    
    if (!validateEmail(email)) {
        showValidationError('login-email', MESSAGES.INVALID_EMAIL)
        return
    }
    
    if (button.disabled) return
    
    setButtonLoading(button, true)
    
    try {
        const { error } = await supabaseClient.auth.signInWithPassword({ email, password })
        
        if (error) throw error
        
        showToast(MESSAGES.WELCOME_BACK, 'success')
        
        setTimeout(() => {
            globalThis.location.href = 'index.html'
        }, 1000)
    } catch (error) {
        console.error('Sign in error:', error)
        showToast(mapSupabaseError(error), 'error')
        setButtonLoading(button, false)
    }
}

export async function signOut() {
    try {
        const { error } = await supabaseClient.auth.signOut()
        
        if (error) throw error
        
        showToast(MESSAGES.SIGNED_OUT, 'info')
    } catch (error) {
        showToast(mapSupabaseError(error), 'error')
    }
}

export async function handleResetPassword(e) {
    e.preventDefault()
    const button = document.getElementById('reset-password-btn')
    
    const email = document.getElementById('reset-email').value.trim()
    
    if (!email) {
        showValidationError('reset-email', MESSAGES.EMAIL_REQUIRED)
        return
    }
    
    if (!validateEmail(email)) {
        showValidationError('reset-email', MESSAGES.INVALID_EMAIL)
        return
    }
    
    if (button.disabled) return
    
    setButtonLoading(button, true)
    
    try {
        const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
            redirectTo: `${BASE_URL}/reset-password.html`
        })
        
        if (error) throw error
        
        showToast(MESSAGES.PASSWORD_RESET_SENT, 'success')
        document.getElementById('reset-form-element').reset()
    } catch (error) {
        console.error('Password reset error:', error)
        showToast(mapSupabaseError(error), 'error')
    } finally {
        setButtonLoading(button, false)
    }
}