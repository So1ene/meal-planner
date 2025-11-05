import { showToast } from './toast.js'
import { showModal } from './modal.js'
import { MESSAGES, CONFIG } from './constants.js'
import { setButtonLoading } from './utils.js'

class BatchManager {
    constructor() {
        this.mode = false
        this.selectedIds = new Set()
        this.supabaseClient = null
        this.onStateChange = null
        this.deletedMealsCache = []
        this.undoTimeoutId = null
        this.deletedFromPage = 1
    }

    init(supabase, onStateChange, getCurrentPage) {
        this.supabaseClient = supabase
        this.onStateChange = onStateChange
        this.getCurrentPage = getCurrentPage
        this.setupButtons()
    }

    setupButtons() {
        const batchSelectBtn = document.getElementById('batch-select-btn')
        const batchDeleteBtn = document.getElementById('batch-delete-btn')
        
        if (batchSelectBtn) {
            batchSelectBtn.onclick = () => this.toggleMode()
        }
        
        if (batchDeleteBtn) {
            batchDeleteBtn.onclick = () => this.handleDelete()
        }
    }

    toggleMode() {
        this.mode = !this.mode
        if (!this.mode) {
            this.selectedIds.clear()
        }
        this.updateUI()
        this.onStateChange?.()
    }
    
    selectAll(mealIds) {
        if (!this.mode) return
        mealIds.forEach(id => this.selectedIds.add(id))
        this.updateUI()
        this.onStateChange?.()
    }
    
    deselectAll() {
        this.selectedIds.clear()
        this.updateUI()
        this.onStateChange?.()
    }

    toggleSelection(id) {
        if (this.selectedIds.has(id)) {
            this.selectedIds.delete(id)
        } else {
            this.selectedIds.add(id)
        }
        this.updateUI()
        this.onStateChange?.()
    }

    updateUI() {
        const batchSelectBtn = document.getElementById('batch-select-btn')
        const batchDeleteBtn = document.getElementById('batch-delete-btn')
        
        if (batchSelectBtn) {
            batchSelectBtn.textContent = this.mode ? 'Cancel Selection' : 'Select Multiple'
        }
        
        if (batchDeleteBtn) {
            batchDeleteBtn.style.display = this.mode ? 'block' : 'none'
            const count = this.selectedIds.size
            batchDeleteBtn.textContent = count === 0 ? 'Delete Selected' : `Delete Selected (${count})`
            batchDeleteBtn.setAttribute('aria-label', count === 0 
                ? 'Delete selected meals' 
                : `Delete ${count} selected meal${count > 1 ? 's' : ''}`)
        }
    }

    handleDelete() {
        if (this.selectedIds.size === 0) {
            showToast('No meals selected', 'error')
            return
        }
        
        const count = this.selectedIds.size
        const batchDeleteBtn = document.getElementById('batch-delete-btn')
        
        showModal(
            'Delete Multiple Meals',
            `Are you sure you want to delete ${count} meal${count > 1 ? 's' : ''}?`,
            async () => {
                setButtonLoading(batchDeleteBtn, true)
                
                const mealsList = document.getElementById('meals-list')
                if (mealsList) {
                    mealsList.style.opacity = '0.5'
                    mealsList.style.pointerEvents = 'none'
                }
                
                try {
                    const ids = Array.from(this.selectedIds)
                    
                    const { data: mealsToDelete, error: fetchError } = await this.supabaseClient
                        .from('meals')
                        .select('*')
                        .in('id', ids)
                    
                    if (fetchError) throw fetchError
                    
                    const { error } = await this.supabaseClient
                        .from('meals')
                        .delete()
                        .in('id', ids)
                    
                    if (error) throw error
                    
                    this.deletedMealsCache = mealsToDelete || []
                    this.deletedFromPage = this.getCurrentPage ? this.getCurrentPage() : 1
                    
                    if (this.undoTimeoutId) {
                        clearTimeout(this.undoTimeoutId)
                    }
                    
                    showToast(`${count} meal${count > 1 ? 's' : ''} deleted`, 'success', {
                        onUndo: () => this.undoBatchDelete()
                    })
                    
                    this.undoTimeoutId = setTimeout(() => {
                        this.deletedMealsCache = []
                        this.undoTimeoutId = null
                    }, CONFIG.UNDO_TIMEOUT_MS)
                    
                    this.selectedIds.clear()
                    this.toggleMode()
                    this.onStateChange?.()
                } catch (error) {
                    console.error('Batch delete failed:', error)
                    showToast(MESSAGES.FAILED_TO_DELETE, 'error')
                } finally {
                    setButtonLoading(batchDeleteBtn, false)
                    if (mealsList) {
                        mealsList.style.opacity = '1'
                        mealsList.style.pointerEvents = 'auto'
                    }
                }
            }
        )
    }
    
    async undoBatchDelete() {
        if (this.deletedMealsCache.length === 0) return
        
        if (this.undoTimeoutId) {
            clearTimeout(this.undoTimeoutId)
            this.undoTimeoutId = null
        }
        
        try {
            const mealsToRestore = [...this.deletedMealsCache]
            const { error } = await this.supabaseClient
                .from('meals')
                .upsert(mealsToRestore, { onConflict: 'id' })
            
            if (error) throw error
            
            const count = mealsToRestore.length
            showToast(`${count} meal${count > 1 ? 's' : ''} restored`, 'success')
            this.deletedMealsCache = []
            this.onStateChange?.(this.deletedFromPage)
        } catch (error) {
            console.error('Failed to restore batch deleted meals:', error)
            showToast(MESSAGES.FAILED_TO_RESTORE, 'error')
        }
    }

    isActive() {
        return this.mode
    }

    isSelected(id) {
        return this.selectedIds.has(id)
    }

    getSelectedCount() {
        return this.selectedIds.size
    }

    clear() {
        this.selectedIds.clear()
        this.mode = false
        this.updateUI()
    }
}

export const batchManager = new BatchManager()
