import { CONFIG } from './constants.js'
import { escapeHTML } from './utils.js'

const toastQueue = []

export function showToast(message, type = 'info', options = {}) {
    if (toastQueue.length >= CONFIG.MAX_TOASTS) {
        const oldestToast = toastQueue.shift()
        if (oldestToast && oldestToast.parentNode) {
            oldestToast.classList.remove('show')
            setTimeout(() => oldestToast.remove(), CONFIG.TOAST_REMOVE_DELAY_MS)
        }
    }
    
    const escapedMessage = message ? escapeHTML(message) : ''
    const undoButton = options.onUndo 
        ? '<button class="toast-undo-btn" aria-label="Undo action">Undo</button>' 
        : ''
    
    const toastHTML = `
        <div class="toast toast-${type}" role="alert" aria-live="polite">
            <span>${escapedMessage}</span>
            ${undoButton}
            <button class="toast-close-btn" aria-label="Close notification">&times;</button>
        </div>
    `
    
    document.body.insertAdjacentHTML('beforeend', toastHTML)
    const toast = document.body.lastElementChild
    
    toastQueue.push(toast)
    positionToasts()
    
    const closeBtn = toast.querySelector('.toast-close-btn')
    closeBtn.onclick = removeToast
    
    if (options.onUndo) {
        const undoBtn = toast.querySelector('.toast-undo-btn')
        undoBtn.onclick = () => {
            options.onUndo()
            removeToast()
        }
    }
    
    setTimeout(() => toast.classList.add('show'), 10)
    
    const duration = options.onUndo ? CONFIG.TOAST_UNDO_DURATION_MS : CONFIG.TOAST_DURATION_MS
    const timeout = setTimeout(removeToast, duration)
    
    function removeToast() {
        clearTimeout(timeout)
        toast.classList.remove('show')
        setTimeout(() => {
            toast.remove()
            const index = toastQueue.indexOf(toast)
            if (index > -1) toastQueue.splice(index, 1)
            positionToasts()
        }, CONFIG.TOAST_REMOVE_DELAY_MS)
    }
}

function positionToasts() {
    let bottomOffset = 20
    toastQueue.forEach((toast) => {
        toast.style.bottom = `${bottomOffset}px`
        const rect = toast.getBoundingClientRect()
        const height = rect.height || toast.offsetHeight || 60
        bottomOffset += height + 12
    })
}
