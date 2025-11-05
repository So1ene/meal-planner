import { CONFIG } from './constants.js'
import { escapeHTML } from './utils.js'

let previousActiveElement = null

export function showModal(title, message, onConfirm) {
    previousActiveElement = document.activeElement
    const modalHTML = `
        <div class="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <div class="modal">
                <h3 id="modal-title">${escapeHTML(title)}</h3>
                <p>${escapeHTML(message)}</p>
                <div class="modal-actions">
                    <button type="button" class="modal-cancel-btn">Cancel</button>
                    <button type="button" class="modal-confirm-btn">Confirm</button>
                </div>
            </div>
        </div>
    `
    
    document.body.insertAdjacentHTML('beforeend', modalHTML)
    const overlay = document.body.lastElementChild
    const confirmBtn = overlay.querySelector('.modal-confirm-btn')
    const cancelBtn = overlay.querySelector('.modal-cancel-btn')
    
    if (!confirmBtn || !cancelBtn) return
    
    setTimeout(() => overlay.classList.add('show'), CONFIG.MODAL_SHOW_DELAY_MS)
    
    confirmBtn.onclick = () => {
        closeModal()
        if (onConfirm) onConfirm()
    }
    
    cancelBtn.onclick = closeModal
    overlay.onclick = (e) => {
        if (e.target === overlay) closeModal()
    }
    
    const handleEscape = (e) => {
        if (e.key === 'Escape') closeModal()
    }
    document.addEventListener('keydown', handleEscape)
    
    trapFocus(overlay)
    
    setTimeout(() => confirmBtn.focus(), CONFIG.FOCUS_DELAY_MS)
    
    function closeModal() {
        overlay.classList.remove('show')
        document.removeEventListener('keydown', handleEscape)
        setTimeout(() => {
            overlay.remove()
            if (previousActiveElement && typeof previousActiveElement.focus === 'function') {
                previousActiveElement.focus()
            }
            previousActiveElement = null
        }, CONFIG.TOAST_REMOVE_DELAY_MS)
    }
}

function trapFocus(element) {
    const focusableSelector = 'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
    const allFocusableElements = element.querySelectorAll(focusableSelector)
    
    const focusableElements = Array.from(allFocusableElements).filter(el => {
        return el.offsetParent !== null && 
               globalThis.getComputedStyle(el).visibility !== 'hidden'
    })
    
    if (focusableElements.length === 0) return
    
    const firstElement = focusableElements[0]
    const lastElement = focusableElements[focusableElements.length - 1]
    
    element.addEventListener('keydown', (e) => {
        if (e.key !== 'Tab') return
        
        if (e.shiftKey) {
            if (document.activeElement === firstElement) {
                lastElement.focus()
                e.preventDefault()
            }
        } else {
            if (document.activeElement === lastElement) {
                firstElement.focus()
                e.preventDefault()
            }
        }
    })
}
