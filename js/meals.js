import { showToast } from './toast.js'
import { showModal } from './modal.js'
import { CONFIG, MESSAGES } from './constants.js'
import { escapeHTML, escapeHTMLAttribute, showValidationError, setButtonLoading, mapSupabaseError } from './utils.js'
import { batchManager } from './batch-manager.js'

function getTodayAsDateString() {
    const now = new Date()
    const year = now.getFullYear()
    const month = String(now.getMonth() + 1).padStart(2, '0')
    const day = String(now.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
}

let supabaseClient = null
const deletedMealsQueue = []
const undoTimeouts = new Map()
let currentPage = 1
let totalMeals = 0
let loadedMeals = []
let searchQuery = ''
let sortBy = 'date-desc'
let filterBy = 'all'
let sortFilterDebounceTimeout = null

export function initMeals(supabase) {
    supabaseClient = supabase
    batchManager.init(supabase, (pageToLoad) => {
        loadMeals(pageToLoad || currentPage, true)
    }, () => currentPage)
    setupEventDelegation()
}

function setupEventDelegation() {
    const mealsList = document.getElementById('meals-list')
    if (!mealsList) return
    
    mealsList.addEventListener('click', (e) => {
        const editBtn = e.target.closest('.edit-meal-btn')
        const deleteBtn = e.target.closest('.delete-meal-btn')
        const refreshBtn = e.target.closest('.refresh-page-btn')
        
        if (editBtn) {
            const mealId = editBtn.dataset.mealId
            const meal = loadedMeals.find(m => m.id === mealId)
            if (meal) editMeal(meal)
        } else if (deleteBtn) {
            const mealId = deleteBtn.dataset.mealId
            const meal = loadedMeals.find(m => m.id === mealId)
            if (meal) deleteMeal(meal.id, meal.name, meal)
        } else if (refreshBtn) {
            globalThis.location.reload()
        }
    })
    
    mealsList.addEventListener('change', (e) => {
        const checkbox = e.target.closest('.meal-checkbox')
        if (checkbox) {
            const mealId = checkbox.dataset.mealId
            batchManager.toggleSelection(mealId)
        }
    })
}

export async function handleAddMeal(e) {
    e.preventDefault()
    const button = document.getElementById('add-meal-btn')
    
    const name = document.getElementById('meal-name').value.trim()
    const description = document.getElementById('meal-description').value.trim()
    const expiry_date = document.getElementById('meal-expiry').value || null
    
    if (!name) {
        showValidationError('meal-name', MESSAGES.NAME_REQUIRED)
        return
    }
    
    if (button.disabled) return
    
    setButtonLoading(button, true)
    
    try {
        const { data: { user }, error: userError } = await supabaseClient.auth.getUser()
        
        if (userError) throw userError
        
        const { error } = await supabaseClient
            .from('meals')
            .insert([{ name, description, expiry_date, user_id: user.id }])
        
        if (error) {
            if (error.message && error.message.includes('Maximum meal limit reached')) {
                showToast(MESSAGES.MAX_MEALS_REACHED, 'error')
                setButtonLoading(button, false)
                return
            }
            throw error
        }
        
        showToast(MESSAGES.MEAL_ADDED, 'success')
        const form = document.getElementById('add-meal-form')
        if (form) form.reset()
        loadMeals(1, true)
    } catch (error) {
        showToast(mapSupabaseError(error), 'error')
    } finally {
        setButtonLoading(button, false)
    }
}

export async function loadMeals(page = 1, reset = false) {
    const mealsList = document.getElementById('meals-list')
    if (!mealsList) {
        console.error('meals-list element not found')
        return
    }
    
    if (reset) {
        loadedMeals = []
        currentPage = 1
        page = 1
    }
    
    mealsList.innerHTML = `
        <div class="loading-spinner">
            <div class="spinner"></div>
            <p>${MESSAGES.LOADING_MEALS}</p>
        </div>
    `
    
    try {
        currentPage = page
        const start = (currentPage - 1) * CONFIG.MEALS_PER_PAGE
        const end = start + CONFIG.MEALS_PER_PAGE - 1
        
        let query = supabaseClient
            .from('meals')
            .select('*', { count: 'exact' })
        
        if (searchQuery) {
            const sanitized = searchQuery.replace(/[\\%_]/g, '\\$&')
            query = query.or(`name.ilike.%${sanitized}%,description.ilike.%${sanitized}%`)
        }
        
        if (filterBy !== 'all') {
            const today = getTodayAsDateString()
            const todayDate = new Date()
            const threeDaysLater = new Date(todayDate)
            threeDaysLater.setDate(todayDate.getDate() + CONFIG.EXPIRY_WARNING_DAYS)
            const threeDaysFromNow = `${threeDaysLater.getFullYear()}-${String(threeDaysLater.getMonth() + 1).padStart(2, '0')}-${String(threeDaysLater.getDate()).padStart(2, '0')}`
            
            if (filterBy === 'expired') {
                query = query.lt('expiry_date', today).not('expiry_date', 'is', null)
            } else if (filterBy === 'expiring') {
                query = query.gte('expiry_date', today).lte('expiry_date', threeDaysFromNow)
            } else if (filterBy === 'fresh') {
                query = query.or(`expiry_date.gt.${threeDaysFromNow},expiry_date.is.null`)
            }
        }
        
        const sortField = sortBy.startsWith('name') ? 'name' : 
                         sortBy.startsWith('expiry') ? 'expiry_date' : 'created_at'
        const ascending = sortBy.endsWith('asc')
        
        query = query.order(sortField, { ascending, nullsFirst: sortBy === 'expiry-asc' ? false : undefined })
        
        query = query.range(start, end)
        
        const { data: meals, error, count } = await query
        
        if (error) throw error
        
        totalMeals = count || 0
        loadedMeals = meals || []
        
        renderMeals(meals || [])
        renderPagination(1)
    } catch (error) {
        console.error('Failed to load meals:', error)
        mealsList.innerHTML = `
            <div style="text-align: center; padding: 20px; color: var(--color-text-light);">
                <p>${MESSAGES.FAILED_TO_LOAD}</p>
                <button class="refresh-page-btn" style="margin-top: 12px; width: auto; padding: 8px 16px;">
                    Refresh Page
                </button>
            </div>
        `
        showToast(MESSAGES.FAILED_TO_LOAD, 'error')
    }
}

function renderMeals(meals) {
    const mealsList = document.getElementById('meals-list')
    
    if (meals.length === 0) {
        const message = searchQuery || filterBy !== 'all' 
            ? 'No meals found matching your criteria.' 
            : MESSAGES.NO_MEALS
        mealsList.innerHTML = `
            <h3>Your Meals</h3>
            <p style="color: var(--color-text-light); text-align: center; padding: 20px;">
                ${message}
            </p>
        `
        return
    }
    
    const selectedCount = batchManager.getSelectedCount()
    const batchControlsHTML = batchManager.isActive() ? `
        <div class="batch-controls" style="margin-bottom: 12px; display: flex; gap: 8px;">
            <button id="select-all-btn" style="width: auto; padding: 8px 16px; font-size: 14px; min-height: 36px;">
                Select All on Page
            </button>
            <button id="deselect-all-btn" style="width: auto; padding: 8px 16px; font-size: 14px; min-height: 36px;">
                Deselect All
            </button>
        </div>
    ` : ''
    
    const mealsHTML = meals.map(meal => createMealHTML(meal)).join('')
    
    mealsList.innerHTML = `
        <h3>Your Meals (${totalMeals})</h3>
        <span id="selection-status" role="status" aria-live="polite" class="sr-only">
            ${selectedCount > 0 ? `${selectedCount} meal${selectedCount > 1 ? 's' : ''} selected` : ''}
        </span>
        ${batchControlsHTML}
        ${mealsHTML}
    `
    
    if (batchManager.isActive()) {
        const selectAllBtn = document.getElementById('select-all-btn')
        const deselectAllBtn = document.getElementById('deselect-all-btn')
        
        if (selectAllBtn) {
            selectAllBtn.onclick = () => {
                const mealIds = meals.map(m => m.id)
                batchManager.selectAll(mealIds)
            }
        }
        
        if (deselectAllBtn) {
            deselectAllBtn.onclick = () => batchManager.deselectAll()
        }
    }
    
}

function createMealHTML(meal) {
    const nameRaw = meal.name
    const name = escapeHTML(meal.name)
    const description = escapeHTML(meal.description || 'No description')
    const expiry = escapeHTML(meal.expiry_date || 'N/A')
    
    const isSelected = batchManager.isSelected(meal.id)
    const selectedClass = isSelected ? 'selected' : ''
    const checkboxHTML = batchManager.isActive() ? `
        <input 
            type="checkbox" 
            class="meal-checkbox" 
            data-meal-id="${meal.id}"
            ${isSelected ? 'checked' : ''}
            aria-label="Select ${escapeHTMLAttribute(nameRaw)}">
    ` : ''
    
    let expiryClass = ''
    let expiryWarning = ''
    if (meal.expiry_date) {
        const today = getTodayAsDateString()
        const todayDate = new Date()
        const threeDaysLater = new Date(todayDate)
        threeDaysLater.setDate(todayDate.getDate() + CONFIG.EXPIRY_WARNING_DAYS)
        const threeDaysFromNow = `${threeDaysLater.getFullYear()}-${String(threeDaysLater.getMonth() + 1).padStart(2, '0')}-${String(threeDaysLater.getDate()).padStart(2, '0')}`
        
        if (meal.expiry_date < today) {
            expiryClass = 'expired'
            expiryWarning = ' ⚠️ Expired'
        } else if (meal.expiry_date <= threeDaysFromNow) {
            expiryClass = 'expiring-soon'
            expiryWarning = ' ⚠️ Expiring soon'
        }
    }
    
    return `
        <div class="meal-item ${expiryClass} ${selectedClass}" role="article" aria-label="Meal: ${escapeHTMLAttribute(nameRaw)}">
            ${checkboxHTML}
            <h4>${name}</h4>
            <p>${description}</p>
            <p>Expiry: ${expiry}${expiryWarning}</p>
            <div class="meal-actions" ${batchManager.isActive() ? 'style="display: none;"' : ''}>
                <button 
                    class="edit-meal-btn" 
                    data-meal-id="${meal.id}"
                    aria-label="Edit ${escapeHTMLAttribute(nameRaw)}">
                    Edit
                </button>
                <button 
                    class="delete-meal-btn" 
                    data-meal-id="${meal.id}"
                    aria-label="Delete ${escapeHTMLAttribute(nameRaw)}">
                    Delete
                </button>
            </div>
        </div>
    `
}

function renderPagination() {
    const pagination = document.getElementById('pagination')
    if (pagination) {
        pagination.classList.add('hidden')
    }
}

export function changePage(page) {
    loadMeals(page, true)
    const mealsList = document.getElementById('meals-list')
    if (mealsList) {
        mealsList.scrollIntoView({ behavior: 'smooth' })
    }
}

export async function loadMoreMeals() {
    if (!hasMoreMeals()) return
    
    currentPage++
    const start = (currentPage - 1) * CONFIG.MEALS_PER_PAGE
    const end = start + CONFIG.MEALS_PER_PAGE - 1
    
    try {
        let query = supabaseClient
            .from('meals')
            .select('*')
        
        if (searchQuery) {
            const sanitized = searchQuery.replace(/[\\%_]/g, '\\$&')
            query = query.or(`name.ilike.%${sanitized}%,description.ilike.%${sanitized}%`)
        }
        
        if (filterBy !== 'all') {
            const today = getTodayAsDateString()
            const todayDate = new Date()
            const threeDaysLater = new Date(todayDate)
            threeDaysLater.setDate(todayDate.getDate() + CONFIG.EXPIRY_WARNING_DAYS)
            const threeDaysFromNow = `${threeDaysLater.getFullYear()}-${String(threeDaysLater.getMonth() + 1).padStart(2, '0')}-${String(threeDaysLater.getDate()).padStart(2, '0')}`
            
            if (filterBy === 'expired') {
                query = query.lt('expiry_date', today).not('expiry_date', 'is', null)
            } else if (filterBy === 'expiring') {
                query = query.gte('expiry_date', today).lte('expiry_date', threeDaysFromNow)
            } else if (filterBy === 'fresh') {
                query = query.or(`expiry_date.gt.${threeDaysFromNow},expiry_date.is.null`)
            }
        }
        
        const sortField = sortBy.startsWith('name') ? 'name' : 
                         sortBy.startsWith('expiry') ? 'expiry_date' : 'created_at'
        const ascending = sortBy.endsWith('asc')
        
        query = query.order(sortField, { ascending, nullsFirst: sortBy === 'expiry-asc' ? false : undefined })
        query = query.range(start, end)
        
        const { data: meals, error } = await query
        
        if (error) throw error
        
        if (meals && meals.length > 0) {
            loadedMeals = [...loadedMeals, ...meals]
            appendMeals(meals)
        }
    } catch (error) {
        console.error('Failed to load more meals:', error)
        showToast('Failed to load more meals', 'error')
    }
}

function appendMeals(meals) {
    const mealsList = document.getElementById('meals-list')
    if (!mealsList) return
    
    const mealsHTML = meals.map(meal => createMealHTML(meal)).join('')
    mealsList.insertAdjacentHTML('beforeend', mealsHTML)
}

export function hasMoreMeals() {
    return loadedMeals.length < totalMeals
}

export function getUndoTimeouts() {
    return undoTimeouts
}

function deleteMeal(id, mealName, mealData) {
    showModal(
        'Delete Meal',
        `Are you sure you want to delete "${mealName}"?`,
        async () => {
            try {
                const { error } = await supabaseClient
                    .from('meals')
                    .delete()
                    .eq('id', id)
                
                if (error) throw error
                
                const mealWithPage = { ...mealData, _deletedFromPage: currentPage }
                deletedMealsQueue.push(mealWithPage)
                const timeoutId = setTimeout(() => {
                    const idx = deletedMealsQueue.findIndex(m => m.id === mealData.id)
                    if (idx > -1) deletedMealsQueue.splice(idx, 1)
                    undoTimeouts.delete(mealData.id)
                }, CONFIG.UNDO_TIMEOUT_MS)
                undoTimeouts.set(mealData.id, timeoutId)
                
                showToast(MESSAGES.MEAL_DELETED, 'success', {
                    onUndo: () => undoDelete(mealWithPage)
                })
                
                loadMeals(currentPage, true)
            } catch (error) {
                showToast(mapSupabaseError(error), 'error')
            }
        }
    )
}

async function undoDelete(mealData) {
    if (!mealData) return
    
    try {
        const pageToRestoreTo = mealData._deletedFromPage || 1
        const { _deletedFromPage, ...cleanMealData } = mealData
        
        const { error } = await supabaseClient
            .from('meals')
            .upsert([cleanMealData], { onConflict: 'id' })
        
        if (error) throw error
        
        showToast(MESSAGES.MEAL_RESTORED, 'success')
        const index = deletedMealsQueue.findIndex(m => m.id === mealData.id)
        if (index > -1) deletedMealsQueue.splice(index, 1)
        const timeoutId = undoTimeouts.get(mealData.id)
        if (timeoutId) {
            clearTimeout(timeoutId)
            undoTimeouts.delete(mealData.id)
        }
        loadMeals(pageToRestoreTo, true)
    } catch {
        showToast(MESSAGES.FAILED_TO_RESTORE, 'error')
    }
}

function editMeal(meal) {
    showEditModal(meal, async (updatedData) => {
        try {
            const { data: existingMeal, error: checkError } = await supabaseClient
                .from('meals')
                .select('id')
                .eq('id', meal.id)
                .single()
            
            if (checkError || !existingMeal) {
                showToast('This meal no longer exists. It may have been deleted.', 'error')
                loadMeals(currentPage, true)
                return
            }
            
            const { error } = await supabaseClient
                .from('meals')
                .update(updatedData)
                .eq('id', meal.id)
            
            if (error) throw error
            
            showToast(MESSAGES.MEAL_UPDATED, 'success')
            loadMeals(currentPage, true)
        } catch (error) {
            showToast(mapSupabaseError(error), 'error')
        }
    })
}

function showEditModal(meal, onSave) {
    const escapedName = escapeHTMLAttribute(meal.name)
    const escapedExpiry = escapeHTMLAttribute(meal.expiry_date || '')
    
    const modalHTML = `
        <div class="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="edit-modal-title">
            <div class="modal edit-modal">
                <h3 id="edit-modal-title">Edit Meal</h3>
                <form id="edit-meal-form" novalidate>
                    <label for="edit-meal-name">Name:</label>
                    <input 
                        type="text" 
                        id="edit-meal-name" 
                        value="${escapedName}"
                        required
                        aria-label="Meal name">
                    
                    <label for="edit-meal-description">Description:</label>
                    <textarea 
                        id="edit-meal-description"
                        aria-label="Meal description"></textarea>
                    
                    <label for="edit-meal-expiry">Expiry Date:</label>
                    <input 
                        type="date" 
                        id="edit-meal-expiry"
                        value="${escapedExpiry}"
                        aria-label="Expiry date">
                    
                    <div class="modal-actions">
                        <button type="button" class="modal-cancel-btn">Cancel</button>
                        <button type="submit" class="modal-confirm-btn">Save Changes</button>
                    </div>
                </form>
            </div>
        </div>
    `
    
    document.body.insertAdjacentHTML('beforeend', modalHTML)
    const overlay = document.body.lastElementChild
    const form = overlay.querySelector('#edit-meal-form')
    const cancelBtn = overlay.querySelector('.modal-cancel-btn')
    const nameInput = overlay.querySelector('#edit-meal-name')
    const descriptionTextarea = overlay.querySelector('#edit-meal-description')
    
    descriptionTextarea.value = meal.description || ''
    
    form.onsubmit = async (e) => {
        e.preventDefault()
        
        const name = nameInput.value.trim()
        const description = overlay.querySelector('#edit-meal-description').value.trim()
        const expiry_date = overlay.querySelector('#edit-meal-expiry').value || null
        
        if (!name) {
            showToast(MESSAGES.NAME_REQUIRED, 'error')
            return
        }
        
        await onSave({ name, description, expiry_date })
        closeModal()
    }
    
    cancelBtn.onclick = closeModal
    
    setTimeout(() => overlay.classList.add('show'), CONFIG.MODAL_SHOW_DELAY_MS)
    setTimeout(() => nameInput.focus(), CONFIG.FOCUS_DELAY_MS)
    
    overlay.onclick = (e) => {
        if (e.target === overlay) closeModal()
    }
    
    const handleEscape = (e) => {
        if (e.key === 'Escape') closeModal()
    }
    document.addEventListener('keydown', handleEscape)
    
    function closeModal() {
        overlay.classList.remove('show')
        document.removeEventListener('keydown', handleEscape)
        setTimeout(() => overlay.remove(), CONFIG.TOAST_REMOVE_DELAY_MS)
    }
}

export function handleSearch(query) {
    searchQuery = query
    loadMeals(1, true)
}

export function handleSort(value) {
    clearTimeout(sortFilterDebounceTimeout)
    sortBy = value
    sortFilterDebounceTimeout = setTimeout(() => {
        loadMeals(1, true)
    }, CONFIG.FILTER_SORT_DEBOUNCE_MS)
}

export function handleFilter(value) {
    clearTimeout(sortFilterDebounceTimeout)
    filterBy = value
    sortFilterDebounceTimeout = setTimeout(() => {
        loadMeals(1, true)
    }, CONFIG.FILTER_SORT_DEBOUNCE_MS)
}

export function clearSortFilterTimeout() {
    if (sortFilterDebounceTimeout) {
        clearTimeout(sortFilterDebounceTimeout)
        sortFilterDebounceTimeout = null
    }
}