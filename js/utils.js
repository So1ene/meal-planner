import { showToast } from './toast.js'

export function escapeHTML(str) {
    const div = document.createElement('div')
    div.textContent = str
    return div.innerHTML
}

export function escapeHTMLAttribute(str) {
    if (!str) return ''
    return str
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
}

export function showValidationError(inputId, message) {
    const input = document.getElementById(inputId)
    if (!input) return
    
    input.setAttribute('aria-invalid', 'true')
    
    const existingError = input.parentNode.querySelector('.input-error-msg')
    if (existingError) existingError.remove()
    
    const errorMsg = document.createElement('span')
    errorMsg.className = 'input-error-msg'
    errorMsg.textContent = message
    errorMsg.setAttribute('role', 'alert')
    input.parentNode.insertBefore(errorMsg, input.nextSibling)
    
    showToast(message, 'error')
    input.focus()
    
    input.addEventListener('input', function clearError() {
        input.removeAttribute('aria-invalid')
        const error = input.parentNode.querySelector('.input-error-msg')
        if (error) error.remove()
        input.removeEventListener('input', clearError)
    }, { once: true })
}

export function setButtonLoading(button, isLoading) {
    if (!button) return
    
    if (isLoading) {
        button.dataset.originalText = button.textContent
        button.textContent = 'Loading...'
        button.disabled = true
        button.classList.add('loading')
    } else {
        button.textContent = button.dataset.originalText || button.textContent
        button.disabled = false
        button.classList.remove('loading')
    }
}

export function validateEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(email)
}

export function mapSupabaseError(error) {
    if (!error || !error.message) return 'An unexpected error occurred'
    
    const errorMessage = error.message.toLowerCase()
    
    if (errorMessage.includes('invalid login credentials')) {
        return 'Invalid email or password. Please try again.'
    }
    if (errorMessage.includes('email not confirmed')) {
        return 'Please verify your email before signing in.'
    }
    if (errorMessage.includes('user already registered')) {
        return 'This email is already registered. Try signing in instead.'
    }
    if (errorMessage.includes('password')) {
        return 'Password must be at least 10 characters long.'
    }
    if (errorMessage.includes('email rate limit')) {
        return 'Too many requests. Please wait a few minutes and try again.'
    }
    
    if (errorMessage.includes('row level security') || errorMessage.includes('policy')) {
        return 'You do not have permission to perform this action.'
    }
    if (errorMessage.includes('foreign key') || errorMessage.includes('violates')) {
        return 'Unable to complete this action due to data constraints.'
    }
    if (errorMessage.includes('duplicate')) {
        return 'This item already exists.'
    }
    if (errorMessage.includes('maximum meal limit')) {
        return 'Maximum meal limit reached. Please delete some meals first.'
    }
    
    if (errorMessage.includes('network') || errorMessage.includes('fetch') || errorMessage.includes('failed to fetch')) {
        return 'Network error. Please check your connection.'
    }
    if (errorMessage.includes('timeout')) {
        return 'Request timed out. Please try again.'
    }
    
    if (errorMessage.includes('rate limit') || errorMessage.includes('too many requests')) {
        return 'Too many requests. Please wait a moment and try again.'
    }
    
    console.error('Unmapped Supabase error:', error)
    
    return 'Something went wrong. Please try again.'
}
